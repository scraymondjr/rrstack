"""Runs one program in a terminal of its own, for terminals.mjs, because Node cannot open one itself.
Input lines are JSON: {"d": base64 keys} or {"s": [rows, columns]}. Output is exactly what the program draws."""
import base64, fcntl, json, os, pty, select, signal, struct, sys, termios

rows, cols, argv = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3:]
pid, fd = pty.fork()
if pid == 0:
    os.execvp(argv[0], argv)


def size(r, c):
    fcntl.ioctl(fd, termios.TIOCSWINSZ, struct.pack('HHHH', r, c, 0, 0))


size(rows, cols)
os.kill(pid, signal.SIGWINCH)
buf = b''
while True:
    ready, _, _ = select.select([fd, 0], [], [])
    if fd in ready:
        try:
            data = os.read(fd, 65536)
        except OSError:
            break
        if not data:
            break
        while data:
            data = data[os.write(1, data):]
    if 0 in ready:
        got = os.read(0, 65536)
        if not got:
            break
        buf += got
        *lines, buf = buf.split(b'\n')
        for line in lines:
            m = json.loads(line)
            if 's' in m:
                size(*m['s'])
            else:
                keys = base64.b64decode(m['d'])
                while keys:
                    keys = keys[os.write(fd, keys):]
try:
    os.kill(pid, signal.SIGHUP)
except ProcessLookupError:
    pass
