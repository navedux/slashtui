# Runs a command in a real terminal session, types scripted keys, saves every byte it prints.
# usage: run-in-terminal.py columns rows output-file '[[when, "keys"], ...]' command...
# `when` is how many ms after the last keys, or a text that has to be printed after them. A text also works on a slow computer.
# It answers "where is the cursor" the way terminals do. SILENT=1 makes it one that answers nothing.
# ANSWER_BG=fafa/fafa/fafa answers what the background colour is.
import fcntl, json, os, pty, select, struct, sys, termios, time

columns, rows, output, steps, command = int(sys.argv[1]), int(sys.argv[2]), sys.argv[3], json.loads(sys.argv[4]), sys.argv[5:]
longest = 20

child, terminal = pty.fork()
if child == 0:
    os.environ['TERM'] = 'xterm-256color'
    os.environ['COLORTERM'] = 'truecolor'
    os.environ.pop('CI', None)
    os.execvp(command[0], command)

fcntl.ioctl(terminal, termios.TIOCSWINSZ, struct.pack('HHHH', rows, columns, 0, 0))
answers = not os.environ.get('SILENT')
background = os.environ.get('ANSWER_BG')
began = last = time.time()
seen, heard = b'', 0
while True:
    now = time.time()
    while steps and (steps[0][0].encode() in seen[heard:] if isinstance(steps[0][0], str) else (now - last) * 1000 >= steps[0][0]):
        os.write(terminal, steps.pop(0)[1].encode('utf-8').decode('unicode_escape').encode('latin1'))
        last, heard = now, len(seen)
    ready, _, _ = select.select([terminal], [], [], 0.02)
    if ready:
        try:
            data = os.read(terminal, 65536)
        except OSError:
            break
        if not data:
            break
        seen += data
        if answers:
            os.write(terminal, data.count(b'\x1b[6n') * (b'\x1b[%d;%dR' % (rows, columns)))
        if background and b'\x1b]11;?' in data:
            os.write(terminal, b'\x1b]11;rgb:%s\x1b\\' % background.encode())
    if now - began > longest:
        os.kill(child, 9)
        break

_, status = os.waitpid(child, 0)
with open(output, 'wb') as file:
    file.write(seen)
print(json.dumps({'exit': os.waitstatus_to_exitcode(status), 'bytes': len(seen)}))
