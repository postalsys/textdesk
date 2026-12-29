"""Does on Windows what host.py does elsewhere: runs a program in a pseudo-terminal for the tests. Needs pywinpty.

Usage and messages are those of host.py. The only signal is SIGBREAK, which is Ctrl+Break.

The program is started by a process of its own in the pseudo-terminal, which looks at the console before and after.
Both write to files in a folder, because everything they print would be on the screen.
"""
import ctypes
import json
import os
import signal
import subprocess
import sys
import tempfile
import threading
import time

BREAK, REPORT = "break", "report.json"


def console_modes():
    """The modes of the input and the output of the console."""
    kernel32 = ctypes.windll.kernel32
    kernel32.CreateFileW.restype = ctypes.c_void_p
    modes = []
    for name in ("CONIN$", "CONOUT$"):
        handle = ctypes.c_void_p(kernel32.CreateFileW(name, 0xC0000000, 3, None, 3, 0, None))
        mode = ctypes.c_uint32()
        kernel32.GetConsoleMode(handle, ctypes.byref(mode))
        kernel32.CloseHandle(handle)
        modes.append(mode.value)
    return modes


def restored(before, after):
    """True when nothing has changed. "plain" when lines can be typed as usual, but extras such as the insert mode are gone:
    before 22.17 and 24.2, Node.js itself forgets these when it leaves the raw mode."""
    if after == before:
        return True
    processed, line, echo, vt_input = 1, 2, 4, 0x200
    typed = after[0] & (processed | line | echo | vt_input) == processed | line | echo
    return "plain" if typed and after[1] == before[1] else {"before": before, "after": after}


def lead(folder, program):
    """Starts the program, waits for it and reports how it left the console."""
    done = threading.Event()

    def on_control(kind):
        # Closing the window ends this process as soon as this returns, so the report has to be written first
        if kind == 2:
            done.wait(10)
        return True

    handler = ctypes.WINFUNCTYPE(ctypes.c_int, ctypes.c_uint32)(on_control)
    ctypes.windll.kernel32.SetConsoleCtrlHandler(handler, True)
    before = console_modes()
    child = subprocess.Popen(program)
    while child.poll() is None:
        if os.path.exists(os.path.join(folder, BREAK)):
            os.remove(os.path.join(folder, BREAK))
            # To every process in this console. The handler above keeps this one alive
            ctypes.windll.kernel32.GenerateConsoleCtrlEvent(signal.CTRL_BREAK_EVENT, 0)
        time.sleep(0.02)
    result = {"exit": child.returncode, "signal": 0, "restored": restored(before, console_modes())}
    temporary = os.path.join(folder, "report.tmp")
    with open(temporary, "w", encoding="utf-8") as file:
        json.dump(result, file)
    os.replace(temporary, os.path.join(folder, REPORT))
    done.set()


def main():
    import winpty

    cols, rows = int(sys.argv[1]), int(sys.argv[2])
    folder = tempfile.mkdtemp()
    report = os.path.join(folder, REPORT)
    terminal = winpty.PTY(cols, rows, backend=winpty.Backend.ConPTY)
    command = subprocess.list2cmdline([os.path.abspath(__file__), "--lead", folder, *sys.argv[3:]])
    environment = "\0".join(f"{key}={value}" for key, value in os.environ.items()) + "\0"
    terminal.spawn(sys.executable, cmdline=" " + command, env=environment)
    closed = threading.Event()

    def listen():
        for line in sys.stdin:
            message = json.loads(line)
            if "input" in message and terminal:
                terminal.write(message["input"])
            if "size" in message and terminal:
                terminal.set_size(*message["size"])
            if message.get("signal") == "SIGBREAK":
                open(os.path.join(folder, BREAK), "w").close()
            if message.get("hangup"):
                closed.set()
        # The test has gone
        os._exit(1)

    sys.stdin.reconfigure(encoding="utf-8")
    threading.Thread(target=listen, daemon=True).start()
    ended = None
    while True:
        if closed.is_set():
            # Closes the window: nothing holds the pseudo-terminal any more
            terminal = None
        data = ""
        if terminal:
            try:
                data = terminal.read(blocking=False)
            except winpty.WinptyError:
                terminal = None
        if data:
            sys.stdout.buffer.write(data.encode("utf-8", "replace"))
            sys.stdout.buffer.flush()
            continue
        if os.path.exists(report):
            # What the program printed last may still be on its way
            ended = ended or time.time()
            if time.time() - ended > 0.5:
                break
        time.sleep(0.005)
    with open(report, encoding="utf-8") as file:
        sys.stderr.write(file.read())
    sys.stderr.flush()
    os._exit(0)


if sys.argv[1] == "--lead":
    lead(sys.argv[2], sys.argv[3:])
else:
    main()
