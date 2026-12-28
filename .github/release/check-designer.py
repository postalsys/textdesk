"""Uses the designer as a person would, in a pseudo-terminal: starts a new dialog, opens a menu with the
mouse, moves a button, saves and leaves.

Usage: check-designer.py <binary>
On Windows it needs pywinpty, elsewhere nothing.
"""

import json
import os
import re
import sys
import tempfile
import threading
import time

COLS, ROWS = 120, 32
PATIENCE = 15
WINDOWS = os.name == "nt"


class Program:
    """A program in a pseudo-terminal. `output` is everything it has written."""

    def __init__(self, command, folder):
        self.output = ""
        self.answered = 0
        env = dict(os.environ, TERM="xterm-256color", COLORTERM="truecolor")
        if WINDOWS:
            import winpty

            self.process = winpty.PtyProcess.spawn(command, cwd=folder, env=env, dimensions=(ROWS, COLS))
        else:
            import fcntl
            import pty
            import struct
            import termios

            self.pid, self.terminal = pty.fork()
            if self.pid == 0:
                fcntl.ioctl(0, termios.TIOCSWINSZ, struct.pack("HHHH", ROWS, COLS, 0, 0))
                os.chdir(folder)
                os.execve(command[0], command, env)
        threading.Thread(target=self.read, daemon=True).start()

    def read(self):
        while True:
            try:
                data = self.process.read(65536) if WINDOWS else os.read(self.terminal, 65536).decode("utf-8", "replace")
            except (EOFError, OSError):
                return
            if not data:
                return
            self.output += data
            # The question about the device attributes, which every terminal answers. The designer waits for it
            asked = len(re.findall(r"\x1b\[0?c", self.output))
            if asked > self.answered:
                self.answered = asked
                self.send("\x1b[?62;22c")

    def send(self, text):
        if WINDOWS:
            self.process.write(text)
        else:
            os.write(self.terminal, text.encode())

    @property
    def text(self):
        """What was drawn, without the escape sequences."""
        return re.sub(r"\x1b(\[[0-?]*[ -/]*[@-~]|\][^\x07\x1b]*(\x07|\x1b\\)|P[^\x1b]*\x1b\\|.)", "", self.output)

    def wait(self):
        """The exit status, or None when the program does not end."""
        end = time.time() + PATIENCE
        while time.time() < end:
            if WINDOWS:
                if not self.process.isalive():
                    return self.process.exitstatus
            else:
                pid, status = os.waitpid(self.pid, os.WNOHANG)
                if pid:
                    return os.waitstatus_to_exitcode(status)
            time.sleep(0.05)
        return None


def main():
    folder = tempfile.mkdtemp()
    file = os.path.join(folder, "check.form.json")
    program = Program([os.path.abspath(sys.argv[1]), file], folder)

    def fail(message):
        print(f"::error::{message}")
        print(repr(program.output[-3000:]))
        sys.exit(1)

    def expect(what, condition):
        end = time.time() + PATIENCE
        while not condition():
            if time.time() > end:
                fail(what)
            time.sleep(0.05)
        # The next key is not part of what the last one did
        time.sleep(0.4)

    expect("The designer did not draw a new form", lambda: "check.form.json" in program.text and "Inspector: form" in program.text)
    # A click on File in the menu bar
    program.send("\x1b[<0;5;1M\x1b[<0;5;1m")
    end = time.time() + 3
    while "Save as..." not in program.text and time.time() < end:
        time.sleep(0.05)
    if "Save as..." in program.text:
        program.send("\x1b")
        time.sleep(0.4)
        print("takes the mouse")
    elif WINDOWS:
        print("::notice::Mouse clicks do not arrive on Windows")
    else:
        fail("A click did not open the menu")
    program.send("\t")
    expect("Tab did not select a control", lambda: "Inspector: button" in program.text)
    program.send("\x1b[C")
    time.sleep(0.4)
    program.send("\x1bOQ")
    expect("F2 did not save the form and its types", lambda: os.path.exists(file) and os.path.exists(file[:-5] + ".ts"))
    with open(file, encoding="utf-8") as saved:
        place = json.load(saved)["controls"][0]["at"]
    if place != [12, 8]:
        fail(f"The button is at {place}, the right arrow should have moved it to [12, 8]")
    program.send("\x1bx")
    status = program.wait()
    if status != 0:
        fail(f"Alt+X did not end the designer, exit status {status}")
    print("draws, takes keys, saves and ends")


main()
