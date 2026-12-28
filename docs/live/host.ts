// Runs one program in the page: demo.html#name=charts. The name is in the fragment, which survives every redirect. The program believes that it runs in Node.js, in a terminal.
import { FitAddon } from '@xterm/addon-fit';
import { UnicodeGraphemesAddon } from '@xterm/addon-unicode-graphemes';
import { WebglAddon } from '@xterm/addon-webgl';
import { Terminal } from '@xterm/xterm';

type Listener = (...args: any[]) => void;

/** The few methods of an event emitter that the framework calls on `process` and its streams. */
class Emitter {
    private listeners = new Map<string, Set<Listener>>();

    on(name: string, listener: Listener): this {
        this.listeners.set(name, (this.listeners.get(name) ?? new Set()).add(listener));
        return this;
    }

    off(name: string, listener: Listener): this {
        this.listeners.get(name)?.delete(listener);
        return this;
    }

    listenerCount(name: string): number {
        return this.listeners.get(name)?.size ?? 0;
    }

    emit(name: string, ...args: unknown[]): void {
        [...(this.listeners.get(name) ?? [])].forEach(listener => listener(...args));
    }
}

const FONT = 'IBM Plex Mono';
const query = new URLSearchParams(location.hash.slice(1));
// Only the name of a file next to this one
const name = (query.get('name') ?? '').replace(/[^a-z-]/g, '');

await Promise.all([document.fonts.load(`14px '${FONT}'`, 'a'), document.fonts.load(`14px '${FONT}'`, 'š')]);

const term = new Terminal({
    fontFamily: `'${FONT}', 'DejaVu Sans Mono', Menlo, Consolas, monospace`,
    fontSize: 14,
    allowProposedApi: true,
    scrollback: 0,
    // Alt has to reach the program on a Mac
    macOptionIsMeta: true,
    theme: { background: '#0000aa' }
});
const fit = new FitAddon();
term.open(document.getElementById('screen')!);
term.loadAddon(fit);
term.loadAddon(new UnicodeGraphemesAddon());
try {
    // Draws frames and blocks without gaps
    term.loadAddon(new WebglAddon());
} catch {
    // Without WebGL the terminal draws them with the font
}
fit.fit();

// What the program copies, sent as an escape sequence, goes to the clipboard of the visitor
term.parser.registerOscHandler(52, data => {
    const text = data.split(';')[1] ?? '';
    void navigator.clipboard?.writeText(new TextDecoder().decode(Uint8Array.from(atob(text), char => char.charCodeAt(0)))).catch(() => {});
    return true;
});

let ended = false;

const stdin = Object.assign(new Emitter(), {
    isTTY: true,
    setRawMode: () => {},
    resume: () => {},
    // The framework lets go of the input when the program is over
    pause: () => {
        ended = true;
        term.write('\x1b[H\x1b[2JThe program has ended.\r\n\r\nPress Enter to start it again.');
        parent.postMessage({ demo: name, state: 'ended' }, location.origin);
    }
});

const stdout = Object.assign(new Emitter(), {
    isTTY: true,
    writableNeedDrain: false,
    columns: term.cols,
    rows: term.rows,
    write: (data: string) => term.write(data)
});

const send = (data: string): void => {
    if (!ended) {
        stdin.emit('data', data);
    } else if (data === '\r') {
        location.reload();
    }
};
term.onData(send);
term.onBinary(send);

new ResizeObserver(() => fit.fit()).observe(document.getElementById('screen')!);
term.onResize(({ cols, rows }) => {
    Object.assign(stdout, { columns: cols, rows });
    stdout.emit('resize');
});

Object.assign(globalThis, {
    // For scripts/check-live.mts, which reads the screen
    terminal: term,
    process: Object.assign(new Emitter(), {
        stdin,
        stdout,
        argv: ['node', name, ...query.getAll('arg')],
        env: { TERM: 'xterm-256color', COLORTERM: 'truecolor', TERM_PROGRAM: 'xterm.js in this page' },
        platform: 'linux',
        // The folder of the files in node/fs.ts
        cwd: () => '/home/demo',
        pid: 1,
        kill: async (pid: number) => (await import('./machine.ts')).stopProcess(pid)
    }),
    // For the escape sequence of the clipboard
    Buffer: { from: (text: string) => ({ toString: () => btoa(String.fromCharCode(...new TextEncoder().encode(text))) }) }
});

// In a frame the page around it decides when the program gets the keys
window.addEventListener('focus', () => term.focus());
if (document.hasFocus()) {
    term.focus();
}

/** Programs that show values over time start with a history: that many updates follow each other at once. */
const UPDATES: Record<string, number> = { monitor: 45, 'first-dashboard': 47 };
let updates = UPDATES[name] ?? 0;
const { setTimeout: realTimeout } = window;
let probing = true;
Object.assign(globalThis, {
    setTimeout: (action: () => void, delay = 0) => {
        // The first long timer is the limit for the answers of the terminal, which has to stay as it is
        const isUpdate = delay >= 1000 && !probing;
        probing &&= delay < 1000;
        return realTimeout(action, isUpdate && updates-- > 0 ? 0 : delay);
    }
});

try {
    await import(new URL(`./${name}.js`, import.meta.url).href);
} catch (error) {
    if (!ended) {
        term.write(`\x1b[0m\x1b[H\x1b[2J${error instanceof Error ? error.message : String(error)}`);
    }
}
