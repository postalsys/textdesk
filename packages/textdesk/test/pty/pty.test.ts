import assert from 'node:assert/strict';
import { spawn, spawnSync, type ChildProcess } from 'node:child_process';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import graphemes from '@xterm/addon-unicode-graphemes';
import xterm from '@xterm/headless';

const file = (name: string): string => fileURLToPath(new URL(name, import.meta.url));
const WINDOWS = process.platform === 'win32';
const PYTHON = WINDOWS ? 'python' : 'python3';
const missing = spawnSync(PYTHON, ['-c', WINDOWS ? 'import winpty' : '']).status === 0 ? false : WINDOWS ? 'needs Python with pywinpty' : 'needs python3';
// Node.js 22.17 and 24.2 were the first to pass on the mouse on Windows
const [major = 0, minor = 0] = process.versions.node.split('.').map(Number);
const MOUSE = !WINDOWS || major > 24 || (major === 24 && minor >= 2) || (major === 22 && minor >= 17);
/** The same versions were the first to leave the console exactly as it was, see host-windows.py. */
const RESTORED = MOUSE || 'plain';
/** The terminal of Windows says nothing about itself. */
const TERM = WINDOWS ? { TERM: '', COLORTERM: '' } : { TERM: 'xterm-256color', COLORTERM: '' };

interface Ending {
    exit: number;
    signal: number;
    restored: boolean | 'plain';
}

/** A program in a pseudo-terminal, with a real emulator as its screen: the emulator answers the questions of the program. */
class Session {
    readonly emulator: InstanceType<typeof xterm.Terminal>;
    readonly ended: Promise<Ending>;
    output = '';
    private child: ChildProcess;

    constructor(mode: string, options: { cols?: number; rows?: number; mute?: boolean; env?: NodeJS.ProcessEnv } = {}) {
        const { cols = 90, rows = 26 } = options;
        this.emulator = new xterm.Terminal({ cols, rows, allowProposedApi: true });
        this.emulator.loadAddon(new graphemes.UnicodeGraphemesAddon());
        const args = [file(WINDOWS ? 'host-windows.py' : 'host.py'), String(cols), String(rows), process.execPath, '--import', 'tsx', file('app.ts'), mode];
        const env = { ...process.env, ...TERM, NO_COLOR: '', NODE_OPTIONS: '', ...options.env };
        this.child = spawn(PYTHON, args, { env, stdio: ['pipe', 'pipe', 'pipe'] });
        this.child.stdout!.on('data', (data: Buffer) => {
            this.output += data.toString('latin1');
            this.emulator.write(data);
        });
        if (!options.mute) {
            this.emulator.onData(data => this.send({ input: data }));
        }
        let report = '';
        this.child.stderr!.on('data', data => (report += data));
        // The emulator draws in the background, so the last output may not be on its screen yet when the program ends
        this.ended = new Promise(resolve => this.child.on('close', () => this.emulator.write('', () => resolve(JSON.parse(report || '{}') as Ending))));
    }

    send(message: object): void {
        if (this.child.stdin!.writable) {
            this.child.stdin!.write(`${JSON.stringify(message)}\n`);
        }
    }

    type(input: string): void {
        this.send({ input });
    }

    resize(cols: number, rows: number): void {
        this.emulator.resize(cols, rows);
        this.send({ size: [cols, rows] });
    }

    screen(): string {
        const { active } = this.emulator.buffer;
        return Array.from({ length: this.emulator.rows }, (_, y) => active.getLine(active.viewportY + y)?.translateToString(true) ?? '').join('\n');
    }

    async waitFor(text: string | RegExp): Promise<void> {
        const end = Date.now() + 15000;
        const found = (): boolean => (typeof text === 'string' ? this.screen().includes(text) : text.test(this.screen()));
        while (!found()) {
            assert.ok(Date.now() < end, `Not shown: ${text}\n${this.screen()}`);
            await new Promise(resolve => setTimeout(resolve, 20));
        }
    }

    async waitForNo(text: string): Promise<void> {
        for (const end = Date.now() + 15000; this.screen().includes(text);) {
            assert.ok(Date.now() < end, `Still shown: ${text}\n${this.screen()}`);
            await new Promise(resolve => setTimeout(resolve, 20));
        }
    }

    kill(): void {
        this.child.kill();
    }
}

describe('In a real pseudo-terminal', { skip: missing, concurrency: 4 }, () => {
    const sessions: Session[] = [];
    const open = (...args: ConstructorParameters<typeof Session>): Session => {
        const session = new Session(...args);
        sessions.push(session);
        return session;
    };
    after(() => sessions.forEach(session => session.kill()));

    /** The emulator is back on its normal screen, with the cursor shown and all reports switched off. */
    const assertClean = (session: Session): void => {
        const { emulator } = session;
        assert.equal(emulator.buffer.active.type, 'normal');
        assert.equal(emulator.modes.mouseTrackingMode, 'none');
        assert.equal(emulator.modes.bracketedPasteMode, false);
        assert.equal(emulator.modes.wraparoundMode, true);
        assert.ok(session.output.lastIndexOf('\x1b[?25h') > session.output.lastIndexOf('\x1b[?25l'));
    };

    it('draws, reacts to keys, the mouse and a new size, and leaves everything as it was', async () => {
        // This emulator shows 24-bit colours but does not say so when asked, like the terminal of VS Code
        const session = open('', { env: { COLORTERM: 'truecolor' } });
        await session.waitFor(/connected +█+/);
        assert.match(session.screen(), /võru 漢字/);
        assert.match(session.screen(), /"colors":"truecolor"/);
        session.type('\x1b[21~');
        await session.waitFor('Message');
        session.type('m');
        await session.waitFor('Hello from a real terminal');
        session.type('\r');
        await session.waitForNo('Hello from a real terminal');
        // A click on the folded or full menu bar
        session.type(MOUSE ? '\x1b[<0;5;1M\x1b[<0;5;1m' : '\x1bf');
        await session.waitFor('Exit');
        session.type('\x1b');
        await new Promise(resolve => setTimeout(resolve, 150));
        session.resize(50, 18);
        await session.waitFor(/╚═{48}╝/);
        session.type('\x1bx');
        assert.deepEqual(await session.ended, { exit: 0, signal: 0, restored: RESTORED });
        assert.match(session.screen(), /ended undefined/);
        assertClean(session);
    });

    for (const [mode, exit, message] of [
        ['throw', 1, 'thrown on purpose'],
        ['outside', 1, 'thrown outside'],
        ['exit', 3, '']
    ] as const) {
        it(`restores the terminal when the program ends by "${mode}", and the message can be read`, async () => {
            const session = open(mode);
            assert.deepEqual(await session.ended, { exit, signal: 0, restored: RESTORED });
            assertClean(session);
            assert.ok(session.screen().includes(message));
        });
    }

    for (const [signal, number] of [
        ['SIGTERM', 15],
        ['SIGHUP', 1],
        ['SIGINT', 2]
    ] as const) {
        it(`restores the terminal on ${signal} and dies of it`, { skip: WINDOWS && 'Windows has no signals' }, async () => {
            const session = open('');
            await session.waitFor('connected');
            session.send({ signal });
            assert.deepEqual(await session.ended, { exit: 0, signal: number, restored: RESTORED });
            assertClean(session);
        });
    }

    it('restores the terminal on Ctrl+Break', { skip: !WINDOWS && 'only on Windows' }, async () => {
        const session = open('');
        await session.waitFor('connected');
        session.send({ signal: 'SIGBREAK' });
        assert.deepEqual(await session.ended, { exit: 128 + 21, signal: 0, restored: RESTORED });
        assertClean(session);
    });

    it('ends quietly when the window is closed', async () => {
        const session = open('');
        await session.waitFor('connected');
        session.send({ hangup: true });
        const { exit, signal } = await session.ended;
        assert.ok(WINDOWS ? exit === 0 || exit === 128 + 1 : (exit === 0 && signal === 0) || signal === 1, `${exit} ${signal}`);
    });

    it('starts in a terminal that answers nothing, with the colours the environment promises', async () => {
        const session = open('', { mute: true });
        await session.waitFor('connected');
        assert.match(session.output, WINDOWS ? /38;2;\d+;\d+;\d+;48;2;0;0;170m/ : /38;5;\d+;48;5;19m/);
        session.type('\x1bx');
        assert.equal((await session.ended).exit, 0);
    });

    it('obeys NO_COLOR', async () => {
        const session = open('', { env: { NO_COLOR: '1' } });
        await session.waitFor('connected');
        assert.match(session.screen(), /"colors":"mono"/);
        assert.doesNotMatch(session.output.split('connected')[1] ?? '', /\x1b\[[34]8;/);
        session.type('\x1bx');
        await session.ended;
    });
});
