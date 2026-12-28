"""Runs a program in a pseudo-terminal for the tests.

Usage: host.py cols rows program args...
Reads JSON lines from stdin: {"input": text}, {"size": [cols, rows]} or {"hangup": true}.
Writes what the program prints to stdout, and its exit status and the state of the terminal line to stderr.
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


cols, rows = int(sys.argv[1]), int(sys.argv[2])
master, slave = pty.openpty()
set_size(master, cols, rows)
before = termios.tcgetattr(slave)
child = os.fork()
if child == 0:
    os.setsid()
    fcntl.ioctl(slave, termios.TIOCSCTTY, 0)
    for fd in (0, 1, 2):
        os.dup2(slave, fd)
    os.close(master)
    os.execvp(sys.argv[3], sys.argv[3:])

pending = b""
status = None
hung_up = False
# macOS reports the end of the program as an endless series of empty reads
closed = False
while True:
    sources = [0] if hung_up or closed else [0, master]
    ready, _, _ = select.select(sources, [], [], 0.02)
    if master in ready:
        try:
            data = os.read(master, 65536)
        except OSError:
            data = b""
        closed = not data
        sys.stdout.buffer.write(data)
        sys.stdout.buffer.flush()
    if 0 in ready:
        chunk = os.read(0, 65536)
        if not chunk:
            os.kill(child, signal.SIGKILL)
            break
        pending += chunk
        *lines, pending = pending.split(b"\n")
        for line in lines:
            message = json.loads(line)
            if "input" in message:
                os.write(master, message["input"].encode())
            if "size" in message:
                set_size(master, *message["size"])
                os.kill(child, signal.SIGWINCH)
            if message.get("signal"):
                os.kill(child, getattr(signal, message["signal"]))
            if message.get("hangup"):
                os.close(slave)
                os.close(master)
                hung_up = True
    if status is None:
        done, code = os.waitpid(child, os.WNOHANG)
        if done:
            status = code
    elif closed or hung_up or master not in ready:
        break

after = before if hung_up else termios.tcgetattr(slave)
result = {"exit": os.WEXITSTATUS(status or 0), "signal": os.WTERMSIG(status or 0), "restored": before[:4] == after[:4]}
sys.stderr.write(json.dumps(result))
