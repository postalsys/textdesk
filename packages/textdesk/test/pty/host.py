"""Runs a program in a pseudo-terminal for the tests.

Usage: host.py cols rows program args...
Reads JSON lines from stdin: {"input": text}, {"size": [cols, rows]}, {"signal": name} or {"hangup": true}.
Writes what the program prints to stdout, and its exit status and the state of the terminal line to stderr.

The program is not the leader of the terminal session. That is a process of its own, which looks at the
terminal after the program has ended: macOS takes the terminal away as soon as the leader ends.
"""
import fcntl
import json
import os
import pty
import select
import signal
import struct
import sys
import termios


def set_size(fd, cols, rows):
    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack("HHHH", rows, cols, 0, 0))


def lead(slave, report, program):
    """The session leader: starts the program, waits for it and reports how it left the terminal."""
    os.setsid()
    fcntl.ioctl(slave, termios.TIOCSCTTY, 0)
    before = termios.tcgetattr(slave)
    child = os.fork()
    if child == 0:
        for fd in (0, 1, 2):
            os.dup2(slave, fd)
        os.execvp(program[0], program)
    # A closed window sends this signal to everybody in the session
    signal.signal(signal.SIGHUP, signal.SIG_IGN)
    os.write(report, f"{child}\n".encode())
    _, status = os.waitpid(child, 0)
    try:
        restored = termios.tcgetattr(slave)[:4] == before[:4]
    except (termios.error, OSError):
        restored = None
    exited = os.WIFEXITED(status)
    result = {
        "exit": os.WEXITSTATUS(status) if exited else 0,
        "signal": 0 if exited else os.WTERMSIG(status),
        "restored": restored,
    }
    os.write(report, json.dumps(result).encode())
    os._exit(0)


def main():
    cols, rows = int(sys.argv[1]), int(sys.argv[2])
    master, slave = pty.openpty()
    set_size(master, cols, rows)
    reader, writer = os.pipe()
    if os.fork() == 0:
        os.close(master)
        os.close(reader)
        lead(slave, writer, sys.argv[3:])
    os.close(slave)
    os.close(writer)

    report = b""
    pending = b""
    # None once it has been closed
    screen = master
    while True:
        sources = [0, reader] + ([] if screen is None else [screen])
        ready, _, _ = select.select(sources, [], [])
        if screen in ready:
            try:
                data = os.read(screen, 65536)
            except OSError:
                data = b""
            sys.stdout.buffer.write(data)
            sys.stdout.buffer.flush()
            if not data:
                os.close(screen)
                screen = None
            # Everything the program has printed comes before its report
            continue
        if reader in ready:
            data = os.read(reader, 65536)
            report += data
            if not data:
                break
        if 0 in ready:
            chunk = os.read(0, 65536)
            child = int(report.split(b"\n")[0] or 0)
            if not chunk:
                if child:
                    os.kill(child, signal.SIGKILL)
                break
            pending += chunk
            *lines, pending = pending.split(b"\n")
            for line in lines:
                message = json.loads(line)
                if "input" in message and screen is not None:
                    os.write(screen, message["input"].encode())
                if "size" in message and screen is not None:
                    set_size(screen, *message["size"])
                if message.get("signal"):
                    os.kill(child, getattr(signal, message["signal"]))
                if message.get("hangup") and screen is not None:
                    os.close(screen)
                    screen = None
    sys.stderr.write(report.split(b"\n", 1)[-1].decode())


main()
