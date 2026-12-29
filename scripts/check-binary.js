// Starts a program in a pseudo-terminal, waits until all patterns are on the screen, presses Alt+X and expects a clean end.
// Usage: node scripts/check-binary.js <program> <regular expression>...

import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const [program, ...texts] = process.argv.slice(2);
const patterns = texts.map(text => new RegExp(text));
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'packages', 'textdesk');
const { Terminal } = createRequire(path.join(root, 'package.json'))('@xterm/headless');
const emulator = new Terminal({ cols: 120, rows: 36, allowProposedApi: true });

// On Windows this needs pywinpty
const windows = process.platform === 'win32';
const host = path.join(root, 'test', 'pty', windows ? 'host-windows.py' : 'host.py');
const child = spawn(windows ? 'python' : 'python3', [host, '120', '36', path.resolve(program)], {
    env: { ...process.env, TERM: 'xterm-256color' },
    stdio: ['pipe', 'pipe', 'pipe']
});
const send = input => child.stdin.writable && child.stdin.write(`${JSON.stringify({ input })}\n`);
const screen = () => Array.from({ length: 36 }, (_, y) => emulator.buffer.active.getLine(y).translateToString(true)).join('\n');

emulator.onData(send);
let report = '';
let leaving = false;
child.stderr.on('data', data => (report += data));
child.stdout.on('data', data =>
    emulator.write(data, () => {
        if (!leaving && patterns.every(pattern => pattern.test(screen()))) {
            leaving = true;
            console.log(screen());
            send('\x1bx');
        }
    })
);
const timer = setTimeout(() => {
    console.error(`${leaving ? 'The program did not end' : `Not all of these were shown: ${texts.join(', ')}`}:\n${screen()}`);
    child.kill();
    process.exit(1);
}, 20000);
child.on('close', () => {
    clearTimeout(timer);
    const { exit, signal, restored } = JSON.parse(report);
    console.log(report);
    process.exit(leaving && exit === 0 && signal === 0 && restored ? 0 : 1);
});
