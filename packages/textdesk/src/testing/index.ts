import type { InputEvent, KeyEvent, MouseEvent } from '../core/events.js';
import { keyEvent } from '../core/events.js';
import { normalizeKey } from '../core/keys.js';
import { ScreenBuffer } from '../screen/buffer.js';
import { DEFAULT_CAPABILITIES, type Capabilities, type Terminal, type TerminalHandlers } from '../term/terminal.js';
import type { Application } from '../view/application.js';

/** A terminal without a screen, for tests. */
export class TestTerminal implements Terminal {
    cols: number;
    rows: number;
    capabilities: Capabilities;
    /** Everything the application has written. */
    output = '';
    /** Number of writes, which is one for every frame. */
    writes = 0;
    copied: string[] = [];
    /** What the system clipboard holds. Null when it can not be read. */
    clipboard: string | null = null;
    title = '';
    started = false;
    ready = true;
    private handlers: TerminalHandlers | null = null;
    private waiting: (() => void)[] = [];

    constructor(cols = 80, rows = 25, capabilities: Partial<Capabilities> = {}) {
        this.cols = cols;
        this.rows = rows;
        this.capabilities = { ...DEFAULT_CAPABILITIES, ...capabilities };
    }

    async start(handlers: TerminalHandlers): Promise<void> {
        this.handlers = handlers;
        this.started = true;
    }

    stop(): void {
        this.handlers = null;
        this.started = false;
    }

    write(data: string): void {
        this.output += data;
        this.writes++;
    }

    whenReady(callback: () => void): void {
        this.waiting.push(callback);
    }

    /** Makes the terminal busy or ready, as a slow connection does. */
    setReady(ready: boolean): void {
        this.ready = ready;
        if (ready) {
            this.waiting.splice(0).forEach(callback => callback());
        }
    }

    copy(text: string): void {
        this.copied.push(text);
        this.clipboard = text;
    }

    async paste(): Promise<string | null> {
        return this.clipboard;
    }

    setTitle(title: string): void {
        this.title = title;
    }

    send(event: InputEvent): void {
        this.handlers?.onEvent(event);
    }

    close(): void {
        this.handlers?.onClose();
    }
}

const NAMED = /^(Enter|Esc|Tab|Backspace|Insert|Delete|Home|End|PageUp|PageDown|Up|Down|Left|Right|F\d+)$/;

/** Makes the event of a key by its name, for example `Ctrl+C`, `F10`, `a` or `Space`. */
export function toKeyEvent(name: string): KeyEvent {
    const full = normalizeKey(name);
    const modifiers = { ctrl: /(^|\+)Ctrl\+/.test(full), alt: /(^|\+)Alt\+/.test(full), shift: /(^|\+)Shift\+/.test(full) };
    const base = full.replace(/^(Ctrl\+)?(Alt\+)?(Shift\+)?/, '');
    const types = !modifiers.ctrl && !modifiers.alt && !NAMED.test(base);
    if (!types) {
        return keyEvent(base, '', modifiers);
    }
    const char = base === 'Space' ? ' ' : base;
    return { type: 'key', key: base, char, ...modifiers };
}

/**
 * Drives an application in a test: sends keys and clicks, and reads the screen as text.
 *
 *     const test = await startApp(new MyApp({ terminal: new TestTerminal(100, 30) }));
 *     await test.press('F10', 'Down', 'Enter');
 *     assert.match(test.screen(), /Saved/);
 */
export class AppDriver<A extends Application = Application> {
    readonly app: A;
    readonly terminal: TestTerminal;
    /** Resolves with the result of `run()`. */
    readonly done: Promise<unknown>;

    constructor(app: A, terminal: TestTerminal, done: Promise<unknown>) {
        this.app = app;
        this.terminal = terminal;
        this.done = done;
    }

    /** Waits until everything that has been started is done, apart from timers. */
    async settle(): Promise<void> {
        for (let i = 0; i < 5; i++) {
            await new Promise(resolve => setImmediate(resolve));
        }
    }

    /** Presses keys one after another. */
    async press(...keys: string[]): Promise<void> {
        for (const name of keys) {
            this.terminal.send(toKeyEvent(name));
            await this.settle();
        }
    }

    /** Types a text, letter by letter. */
    async type(text: string): Promise<void> {
        await this.press(...Array.from(text, char => (char === ' ' ? 'Space' : char)));
    }

    async paste(text: string): Promise<void> {
        this.terminal.send({ type: 'paste', text });
        await this.settle();
    }

    async mouse(action: MouseEvent['action'], x: number, y: number, options: Partial<MouseEvent> = {}): Promise<void> {
        const event: MouseEvent = {
            type: 'mouse',
            action,
            x,
            y,
            button: action === 'wheel' ? 'none' : 'left',
            clicks: action === 'down' ? 1 : 0,
            wheel: 0,
            horizontal: false,
            ctrl: false,
            alt: false,
            shift: false,
            ...options
        };
        this.terminal.send(event);
        await this.settle();
    }

    /** Clicks at a point of the screen. */
    async click(x: number, y: number, options: Partial<MouseEvent> = {}): Promise<void> {
        await this.mouse('down', x, y, options);
        await this.mouse('up', x, y, options);
    }

    /** Clicks on the first place where a text is shown. */
    async clickText(text: string, options: Partial<MouseEvent> = {}): Promise<void> {
        const { x, y } = this.locate(text);
        await this.click(x, y, options);
    }

    async drag(from: readonly [number, number], to: readonly [number, number]): Promise<void> {
        await this.mouse('down', ...from);
        await this.mouse('drag', ...to);
        await this.mouse('up', ...to);
    }

    async resize(cols: number, rows: number): Promise<void> {
        this.terminal.cols = cols;
        this.terminal.rows = rows;
        this.terminal.send({ type: 'resize', cols, rows });
        await this.settle();
    }

    /** The present state as a grid of characters and colours. */
    buffer(): ScreenBuffer {
        const buffer = new ScreenBuffer(this.terminal.cols, this.terminal.rows);
        this.app.drawTo(buffer);
        return buffer;
    }

    /** The screen as text. */
    screen(): string {
        return this.buffer().toString();
    }

    /** Position of a text on the screen. Throws when it is not there. */
    locate(text: string): { x: number; y: number } {
        const buffer = this.buffer();
        for (let y = 0; y < buffer.height; y++) {
            const cells = buffer.chars.slice(y * buffer.width, (y + 1) * buffer.width);
            const index = cells.join('').indexOf(text);
            if (index >= 0) {
                let [x, length] = [0, 0];
                while (length < index) {
                    length += cells[x++].length;
                }
                return { x, y };
            }
        }
        throw new Error(`Not on the screen: ${text}\n${buffer.toString()}`);
    }

    /** True when a text is on the screen. */
    shows(text: string): boolean {
        return this.screen().includes(text);
    }

    /** Ends the application. */
    async stop(): Promise<void> {
        this.terminal.close();
        await this.done;
    }
}

/** Starts an application that was made with a `TestTerminal`. */
export async function startApp<A extends Application>(app: A): Promise<AppDriver<A>> {
    const terminal = (app as unknown as { terminal: unknown }).terminal;
    if (!(terminal instanceof TestTerminal)) {
        throw new Error('Make the application with { terminal: new TestTerminal() }');
    }
    const driver = new AppDriver(app, terminal, app.run());
    // An error while starting would otherwise only show up when the test waits for the end
    driver.done.catch(() => {});
    await driver.settle();
    return driver;
}
