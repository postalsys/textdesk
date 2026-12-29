import { cm, type Command } from '../core/commands.js';
import type { InputEvent, KeyEvent, MouseEvent } from '../core/events.js';
import { contains, type Rect } from '../core/geometry.js';
import { normalizeKey } from '../core/keys.js';
import { format, strings, type Strings } from '../core/strings.js';
import { borlandTheme, themes, type Theme } from '../core/theme.js';
import { ScreenBuffer } from '../screen/buffer.js';
import { Renderer, type CursorState } from '../screen/renderer.js';
import { NodeTerminal } from '../term/node-terminal.js';
import type { Terminal } from '../term/terminal.js';
import { Canvas } from './canvas.js';
import { Desktop } from './desktop.js';
import { Group } from './group.js';
import type { Menu, MenuBar } from './menu.js';
import { MenuPopup } from './menu.js';
import type { StatusLine } from './status-line.js';
import type { View } from './view.js';
import { Window } from './window.js';

export interface ApplicationOptions {
    /** Where the application runs. The terminal of the process when left out. */
    terminal?: Terminal;
    theme?: Theme | string;
    /** Title of the terminal window. */
    title?: string;
}

/** @internal The terminal of each application, for the test driver. */
export const terminals = new WeakMap<object, Terminal>();

/** The smallest terminal an application is drawn in. */
const MIN_COLS = 40;
const MIN_ROWS = 15;
/** At most this many redraws per second. */
const FRAME_TIME = 1000 / 60;

type Handler = (data?: any) => unknown;

/** A function that is repeated, never twice at the same time. */
class Source {
    again: () => void = () => {};
    private timer: NodeJS.Timeout | null = null;
    private busy = false;
    private stopped = false;
    private readonly interval: number;
    private readonly action: () => unknown;
    private readonly timers: Set<NodeJS.Timeout>;

    constructor(interval: number, action: () => unknown, timers: Set<NodeJS.Timeout>) {
        this.interval = interval;
        this.action = action;
        this.timers = timers;
    }

    private forget(): void {
        if (this.timer) {
            clearTimeout(this.timer);
            this.timers.delete(this.timer);
            this.timer = null;
        }
    }

    async run(): Promise<void> {
        if (this.busy || this.stopped) {
            return;
        }
        this.busy = true;
        this.forget();
        try {
            await this.action();
        } finally {
            this.busy = false;
            if (!this.stopped) {
                this.timer = setTimeout(this.again, this.interval);
                this.timers.add(this.timer);
            }
        }
    }

    stop(): void {
        this.stopped = true;
        this.forget();
    }
}

/**
 * The program: menu bar, desktop, status line and the loop that ties them to the terminal. Make a class
 * that extends it, set `main`, `menu`, `status` and `commands`, and call `run()`.
 */
export class Application {
    readonly desktop: Desktop = new Desktop();
    /** The view that fills the desktop, usually a `Grid`. */
    main: View | null = null;
    menu: MenuBar | null = null;
    status: StatusLine | null = null;
    /** What to do for each command. A promise may be returned, and its errors end up in `onError`. */
    commands: Record<Command, Handler> = {};
    /** Texts for F1, by topic. The topic `index` opens when the focused view has none of its own. */
    helpTopics: Record<string, string> = {};
    readonly strings: Strings = strings;
    title: string;

    #terminal: Terminal;
    #palette: Theme;
    #renderer: Renderer | null = null;
    #popups: View[] = [];
    #disabled = new Set<Command>();
    #hintText = '';
    #capture: View | null = null;
    #timers = new Set<NodeJS.Timeout>();
    #sources = new Set<() => void>();
    #stops = new Set<() => void>();
    #frame: NodeJS.Timeout | null = null;
    #lastFrame = 0;
    #running = false;
    #finish: ((result: unknown) => void) | null = null;
    #fail: ((error: unknown) => void) | null = null;
    #escaped = false;
    #interrupted = 0;
    #focusDepth = 0;
    #focusBefore: View[] = [];
    #leaving = false;

    constructor(options: ApplicationOptions = {}) {
        this.#terminal = options.terminal ?? new NodeTerminal();
        terminals.set(this, this.#terminal);
        this.title = options.title ?? '';
        const theme = options.theme ?? borlandTheme;
        this.#palette = typeof theme === 'string' ? (themes[theme] ?? borlandTheme) : theme;
        this.desktop.host = this;
        this.desktop.pane = 'blue';
    }

    // ---- For applications to override ----

    /** Called once the screen is ready. */
    onStart(): unknown {
        return undefined;
    }

    /** Called before the application ends. Return false to stay. */
    onQuit(): boolean | Promise<boolean> {
        return true;
    }

    /** Called for keys that nothing else has used. */
    onKey(_event: KeyEvent): boolean {
        return false;
    }

    /** Called for errors in commands, timers and `onStart`. The default ends the application with the error. */
    onError(error: unknown): void {
        this.#running = false;
        this.#fail?.(error);
    }

    // ---- Running ----

    /** Shows the application and resolves when it ends, with the value given to `quit`. */
    async run<T = void>(): Promise<T> {
        if (this.#running) {
            throw new Error('The application is already running');
        }
        const ended = new Promise<T>((resolve, reject) => {
            this.#finish = result => resolve(result as T);
            this.#fail = reject;
        });
        await this.#terminal.start({
            onEvent: event => this.guard(() => this.dispatch(event)),
            onRefresh: () => this.refreshScreen(),
            onClose: () => this.#stop(undefined)
        });
        this.#running = true;
        const { capabilities } = this.#terminal;
        this.#renderer = new Renderer({
            depth: capabilities.colors,
            sync: capabilities.sync,
            uncertainWidth: !capabilities.narrowFrames,
            splitEmoji: !capabilities.joinedEmoji,
            narrowSymbols: !capabilities.wideSymbols,
            flagLetters: !capabilities.flags,
            halfBlocks: !capabilities.eighthBlocks,
            colors: this.#palette.colors
        });
        if (this.title) {
            this.#terminal.setTitle(this.title);
        }
        try {
            this.#assemble();
            this.invalidate();
            this.guard(() => this.onStart());
            return await ended;
        } finally {
            this.#running = false;
            this.#release();
            this.#terminal.stop();
        }
    }

    #assemble(): void {
        for (const view of [this.menu, this.status]) {
            if (view) {
                view.host = this;
            }
        }
        if (this.main && this.desktop.main !== this.main) {
            this.desktop.main = this.main;
        }
        this.#arrange();
        this.attached(this.desktop);
    }

    #release(): void {
        this.#stops.forEach(stop => stop());
        for (const timer of this.#timers) {
            clearInterval(timer);
        }
        this.#timers.clear();
        this.#sources.clear();
        if (this.#frame) {
            clearTimeout(this.#frame);
            this.#frame = null;
        }
        this.detached(this.desktop);
    }

    #stop(result: unknown): void {
        this.#running = false;
        this.#finish?.(result);
    }

    /** Ends the application. `run()` resolves with the result. */
    async quit(result?: unknown): Promise<void> {
        if (this.#leaving) {
            return;
        }
        this.#leaving = true;
        try {
            if (await this.onQuit()) {
                this.#stop(result);
            }
        } finally {
            this.#leaving = false;
        }
    }

    /** Runs a function and passes its errors to `onError`, also those of a promise it returns. */
    guard(action: () => unknown): void {
        try {
            const result = action();
            if (result instanceof Promise) {
                result.catch((error: unknown) => this.onError(error));
            }
        } catch (error) {
            this.onError(error);
        }
    }

    // ---- Timers ----

    /**
     * Runs a function now and then again and again, `interval` milliseconds after it has finished. The
     * command `cm.refresh` runs it at once. Returns a function that stops it.
     */
    every(interval: number, action: () => unknown): () => void {
        const source = new Source(interval, action, this.#timers);
        const start = (): void => this.guard(() => source.run());
        source.again = start;
        this.#sources.add(start);
        start();
        const stop = (): void => {
            source.stop();
            this.#sources.delete(start);
            this.#stops.delete(stop);
        };
        this.#stops.add(stop);
        return stop;
    }

    /** Runs a function once after a delay. Returns a function that cancels it. */
    after(delay: number, action: () => unknown): () => void {
        const timer = setTimeout(() => {
            this.#timers.delete(timer);
            this.guard(action);
        }, delay);
        this.#timers.add(timer);
        return () => {
            clearTimeout(timer);
            this.#timers.delete(timer);
        };
    }

    // ---- Screen ----

    get cols(): number {
        return this.#terminal.cols;
    }

    get rows(): number {
        return this.#terminal.rows;
    }

    get capabilities(): Terminal['capabilities'] {
        return this.#terminal.capabilities;
    }

    get theme(): Theme {
        return this.#palette;
    }

    set theme(theme: Theme | string) {
        const next = typeof theme === 'string' ? themes[theme] : theme;
        if (!next) {
            throw new Error(`Unknown theme: ${String(theme)}`);
        }
        this.#palette = next;
        this.#renderer?.setColors(next.colors);
        this.invalidate();
    }

    /** True when the terminal is smaller than the smallest size an application can be used in. */
    get tooSmall(): boolean {
        return this.cols < MIN_COLS || this.rows < MIN_ROWS;
    }

    #arrange(): void {
        const top = this.menu ? 1 : 0;
        const bottom = this.status ? 1 : 0;
        this.menu?.setBounds(0, 0, this.cols, 1);
        this.status?.setBounds(0, this.rows - 1, this.cols, 1);
        this.desktop.setBounds(0, top, this.cols, Math.max(0, this.rows - top - bottom));
    }

    /** Asks for a redraw. All changes until then end up in one frame. */
    invalidate(): void {
        if (!this.#running || this.#frame) {
            return;
        }
        const wait = Math.max(0, this.#lastFrame + FRAME_TIME - Date.now());
        this.#frame = setTimeout(() => {
            this.#frame = null;
            this.guard(() => this.#paint());
        }, wait);
    }

    /** Draws everything again, for example after another program has written to the terminal. */
    refreshScreen(): void {
        this.#renderer?.reset();
        this.invalidate();
    }

    #paint(): void {
        if (!this.#running || !this.#renderer) {
            return;
        }
        if (!this.#terminal.ready) {
            // A slow connection gets fewer frames, not a growing queue of old ones
            this.#terminal.whenReady(() => this.invalidate());
            return;
        }
        this.#lastFrame = Date.now();
        const buffer = new ScreenBuffer(this.cols, this.rows);
        this.drawTo(buffer);
        const output = this.#renderer.render(buffer, this.tooSmall ? null : this.#cursor());
        if (output) {
            this.#terminal.write(output);
        }
    }

    /** Draws the present state into a buffer. */
    drawTo(buffer: ScreenBuffer): void {
        const screen: Rect = { x: 0, y: 0, width: buffer.width, height: buffer.height };
        const canvas = new Canvas(buffer, screen, screen, this.#palette, 'blue');
        if (this.tooSmall) {
            this.#drawTooSmall(canvas);
            return;
        }
        this.desktop.draw(canvas.sub(this.desktop.bounds));
        for (const view of [this.menu, this.#statusLine]) {
            view?.draw(canvas.sub(view.bounds));
        }
        for (const popup of this.#popups) {
            canvas.shadow(popup.x, popup.y, popup.width, popup.height);
            popup.draw(canvas.sub(popup.bounds, 'gray'));
        }
    }

    #drawTooSmall(canvas: Canvas): void {
        canvas.clear();
        const needs = { cols: MIN_COLS, rows: MIN_ROWS, width: canvas.width, height: canvas.height };
        const middle = Math.max(0, (canvas.height >> 1) - 1);
        canvas.text(1, middle, this.strings.tooSmall, canvas.colors.strong, canvas.width - 2);
        canvas.text(1, middle + 1, format(this.strings.tooSmallNeeds, needs), canvas.colors.muted, canvas.width - 2);
    }

    /** The status line of the active window, or that of the application. */
    get #statusLine(): StatusLine | null {
        const { active } = this.desktop;
        const own = active instanceof Window ? active.status : null;
        if (!own || !this.status) {
            return this.status;
        }
        own.host = this;
        own.x = 0;
        own.y = this.rows - 1;
        own.width = this.cols;
        own.height = 1;
        return own;
    }

    #cursor(): CursorState | null {
        const top = this.topPopup;
        const view = top ?? this.focusedView;
        const local = view?.getCursor();
        if (!view || !local) {
            return null;
        }
        const point = top ? { x: top.x + local.x, y: top.y + local.y } : view.toScreen(local.x, local.y);
        return this.#isVisibleAt(view, point) ? { ...local, ...point } : null;
    }

    #isVisibleAt(view: View, point: { x: number; y: number }): boolean {
        for (let group = view.parent; group; group = group.parent) {
            const origin = group.toScreen(0, 0);
            if (!contains({ ...origin, width: group.width, height: group.height }, point.x, point.y)) {
                return false;
            }
        }
        return contains({ x: 0, y: 0, width: this.cols, height: this.rows }, point.x, point.y);
    }

    /** The text in the status line instead of its items: what a menu item or a field does. */
    get hint(): string {
        return this.#hintText || (this.#popups.length ? '' : (this.focusedView?.help ?? ''));
    }

    setHint(text: string): void {
        this.#hintText = text;
        this.invalidate();
    }

    // ---- Focus ----

    /** The view that gets the keys. */
    get focusedView(): View | null {
        return this.#focusChain.at(-1) ?? null;
    }

    get #focusChain(): View[] {
        const chain: View[] = [];
        for (let view = this.desktop.active; view; view = view instanceof Group ? view.current : null) {
            chain.push(view);
        }
        return chain;
    }

    isFocused(view: View): boolean {
        return this.#focusChain.includes(view);
    }

    /** @internal Groups call this before they change their current child. */
    focusWillChange(): void {
        if (this.#focusDepth === 0) {
            this.#focusBefore = this.#focusChain;
        }
        this.#focusDepth++;
    }

    /** @internal Groups call this after they have changed their current child. */
    focusChanged(): void {
        this.#focusDepth--;
        if (this.#focusDepth > 0) {
            return;
        }
        const after = this.#focusChain;
        const before = this.#focusBefore;
        for (const view of before.filter(item => !after.includes(item))) {
            view.onFocus(false);
        }
        for (const view of after.filter(item => !before.includes(item))) {
            view.onFocus(true);
        }
        this.invalidate();
    }

    /** @internal */
    attached(view: View): void {
        if (this.#running) {
            view.onAttach();
            if (view instanceof Group) {
                view.children.forEach(child => this.attached(child));
            }
        }
    }

    /** @internal */
    detached(view: View): void {
        if (this.#capture === view) {
            this.#capture = null;
        }
        view.onDetach();
        if (view instanceof Group) {
            view.children.forEach(child => this.detached(child));
        }
    }

    // ---- Popups ----

    get topPopup(): View | undefined {
        return this.#popups.at(-1);
    }

    /** Shows a view above everything else until it is closed. It gets all keys. */
    openPopup(view: View): void {
        this.#capture = null;
        this.#popups.push(view);
        this.invalidate();
    }

    closePopup(view: View): void {
        this.#popups = this.#popups.filter(item => item !== view);
        this.#hintText = '';
        if (!this.#popups.length) {
            this.menu?.closed();
        }
        this.invalidate();
    }

    closePopups(): void {
        for (const popup of [...this.#popups].reverse()) {
            this.closePopup(popup);
        }
    }

    /** Opens a menu at a point of the screen. */
    openMenu(menu: Menu, x: number, y: number): void {
        this.closePopups();
        new MenuPopup(this, menu).openAt(x, y);
    }

    // ---- Commands ----

    /** Switches commands on or off. Menu items, status items and buttons for a disabled command are dimmed. */
    setEnabled(command: Command | readonly Command[], enabled: boolean): void {
        for (const item of typeof command === 'string' ? [command] : command) {
            if (enabled) {
                this.#disabled.delete(item);
            } else {
                this.#disabled.add(item);
            }
        }
        this.invalidate();
    }

    isEnabled(command: Command): boolean {
        return !this.#disabled.has(command);
    }

    /** Runs a command: the source or the focused view and its parents get it first, then `commands`, then the framework. */
    execute(command: Command, data?: unknown, source: View | null = this.focusedView): void {
        if (!command || !this.isEnabled(command)) {
            return;
        }
        for (let view = source; view; view = view.parent) {
            if (view.onCommand(command, data)) {
                this.invalidate();
                return;
            }
        }
        const handler = this.commands[command];
        if (handler) {
            this.guard(() => handler.call(this, data));
        } else {
            this.#builtin(command);
        }
        this.invalidate();
    }

    #builtin(command: Command): void {
        switch (command) {
            case cm.quit:
                this.guard(() => this.quit());
                break;
            case cm.menu:
                this.menu?.open(0);
                break;
            case cm.help:
                this.showHelp();
                break;
            case cm.refresh:
                this.#sources.forEach(start => start());
                break;
            case cm.theme:
                this.showThemes();
                break;
            default:
        }
    }

    /** Shows the help topic of the focused view. The dialogs module fills it in, so that the core does not depend on dialogs. */
    showHelp(): void {}

    /** Shows the list of colour themes. Filled in by the dialogs module too. */
    showThemes(): void {}

    // ---- Clipboard ----

    #clipboard = '';

    /** Copies text to the clipboard of the user, also over SSH, and remembers it for `paste`. */
    copy(text: string): void {
        this.#clipboard = text;
        this.#terminal.copy(text);
    }

    /** Pastes the system clipboard where it can be read, and otherwise what was copied in this application. */
    async paste(): Promise<void> {
        const text = (await this.#terminal.paste()) ?? this.#clipboard;
        if (text) {
            this.dispatch({ type: 'paste', text });
        }
    }

    // ---- Events ----

    /** Handles one input event. */
    dispatch(event: InputEvent): void {
        if (!this.#running) {
            return;
        }
        if (event.type === 'resize') {
            this.closePopups();
            this.#arrange();
            this.invalidate();
        } else if (event.type === 'key') {
            this.#dispatchKey(event);
        } else if (this.tooSmall) {
            return;
        } else if (event.type === 'mouse') {
            this.#dispatchMouse(event);
        } else if (event.type === 'paste') {
            this.#bubble(view => view.onPaste(event.text));
        }
        this.invalidate();
    }

    #bubble(handle: (view: View) => boolean): boolean {
        const top = this.topPopup;
        if (top) {
            return handle(top);
        }
        const chain = this.#focusChain;
        return [...chain].reverse().some(handle);
    }

    #dispatchKey(event: KeyEvent): void {
        const wasEscaped = this.#escaped;
        if (this.#escaped) {
            this.#escaped = false;
            this.setHint('');
        }
        if (event.key === 'Ctrl+C' && this.tooSmall) {
            this.#interrupt();
            return;
        }
        if (this.tooSmall) {
            return;
        }
        const { active } = this.desktop;
        if (active instanceof Window && active.isMoving) {
            active.moveKey(event);
            return;
        }
        if (wasEscaped && this.#escapedKey(event)) {
            return;
        }
        if (this.#bubble(view => view.onKey(event)) || this.topPopup) {
            return;
        }
        if (this.#shortcut(event) || this.onKey(event)) {
            return;
        }
        if (event.key === 'Ctrl+C') {
            this.#interrupt();
        } else if (event.key === 'Esc' && !this.desktop.modal && this.menu) {
            this.#escaped = true;
            this.setHint(this.strings.escHint);
        }
    }

    /** Esc and then a letter works like Alt and the letter, for terminals and keyboards without Alt. */
    #escapedKey(event: KeyEvent): boolean {
        if (event.char === '' || event.ctrl || event.alt) {
            return false;
        }
        const key = normalizeKey(`Alt+${event.char}`);
        return this.#shortcut({ ...event, key, char: '', alt: true, shift: false });
    }

    #shortcut(event: KeyEvent): boolean {
        const { modal } = this.desktop;
        // The keys of a dialog work even in an application that shows no status line
        const { active } = this.desktop;
        const own = ((active instanceof Window && active.status) || this.status)?.findKey(event.key);
        if (own) {
            this.execute(own.command, own.data);
            return true;
        }
        if (modal) {
            return false;
        }
        const item = this.menu?.menu.findKey(event.key);
        if (item && (item.enabled?.() ?? true)) {
            this.execute(item.command, item.data);
            return true;
        }
        const letter = /^Alt\+(\p{L})$/u.exec(event.key)?.[1];
        if (letter && this.menu?.openByLetter(letter)) {
            return true;
        }
        return this.#defaultKey(event.key);
    }

    #defaultKey(key: string): boolean {
        const number = /^Alt\+([1-9])$/.exec(key)?.[1];
        if (number) {
            const window = this.desktop.windows.find(item => item.number === Number(number));
            if (window) {
                this.desktop.activate(window);
            }
            return window !== undefined;
        }
        const defaults: Record<string, Command> = {
            F1: cm.help,
            F5: cm.zoom,
            F6: cm.next,
            'Shift+F6': cm.previous,
            F10: cm.menu,
            'Alt+F3': cm.close,
            'Ctrl+F4': cm.close,
            'Ctrl+F5': cm.move,
            'Alt+X': cm.quit
        };
        const command = defaults[key];
        if (!command) {
            return false;
        }
        this.execute(command);
        return true;
    }

    #interrupt(): void {
        const now = Date.now();
        if (now - this.#interrupted < 2000) {
            this.#stop(undefined);
            return;
        }
        this.#interrupted = now;
        const text = this.strings.pressAgainToExit;
        this.setHint(text);
        this.after(2000, () => {
            if (this.#hintText === text) {
                this.setHint('');
            }
        });
    }

    #dispatchMouse(event: MouseEvent): void {
        if (this.#capture && (event.action === 'drag' || event.action === 'up')) {
            const view = this.#capture;
            this.#sendMouse(view, event);
            if (event.action === 'up') {
                this.#capture = null;
            }
            return;
        }
        if (this.#popups.length) {
            this.#popupMouse(event);
            return;
        }
        const target = this.viewAt(event.x, event.y);
        if (!target) {
            return;
        }
        if (event.action === 'down') {
            this.#focusAt(target);
            if (event.button === 'right' && this.#openContextMenu(target, event)) {
                return;
            }
        }
        for (let view: View | null = target; view; view = view.parent) {
            if (this.#sendMouse(view, event)) {
                // A menu opened by this press gets the rest of the movement itself
                if (event.action === 'down' && !this.#popups.length) {
                    this.#capture = view;
                }
                return;
            }
        }
    }

    #popupMouse(event: MouseEvent): void {
        const hit = [...this.#popups].reverse().find(popup => contains(popup.bounds, event.x, event.y));
        if (hit) {
            hit.onMouse({ ...event, x: event.x - hit.x, y: event.y - hit.y });
            return;
        }
        const { menu } = this;
        if (menu && contains(menu.bounds, event.x, event.y) && !this.desktop.modal) {
            menu.onMouse({ ...event, x: event.x - menu.x, y: event.y - menu.y });
        } else if (event.action === 'down') {
            this.closePopups();
        }
    }

    #sendMouse(view: View, event: MouseEvent): boolean {
        const origin = view.toScreen(0, 0);
        return view.onMouse({ ...event, x: event.x - origin.x, y: event.y - origin.y });
    }

    /** The innermost view at a point of the screen. Behind a modal window nothing is found. */
    viewAt(x: number, y: number): View | null {
        const { menu, desktop } = this;
        const statusLine = this.#statusLine;
        const { modal } = desktop;
        if (statusLine && y === statusLine.y) {
            return statusLine;
        }
        if (menu && y === menu.y && !modal) {
            return menu;
        }
        let view: View | null = desktop;
        while (view instanceof Group) {
            const origin: { x: number; y: number } = view.toScreen(0, 0);
            const [localX, localY] = [x - origin.x, y - origin.y];
            const isWindowBorder: boolean = view instanceof Window && (localX <= 0 || localY <= 0 || localX >= view.width - 1 || localY >= view.height - 1);
            const child: View | null = isWindowBorder ? null : view.childAt(localX, localY);
            if (view === desktop && modal && child !== modal) {
                return null;
            }
            if (!child) {
                return view;
            }
            view = child;
        }
        return view;
    }

    #focusAt(target: View): void {
        for (let view: View | null = target; view && view !== this.desktop; view = view.parent) {
            if (view.canFocus) {
                view.focus();
                return;
            }
        }
    }

    #openContextMenu(target: View, event: MouseEvent): boolean {
        for (let view: View | null = target; view; view = view.parent) {
            if (view.contextMenu) {
                const origin = view.toScreen(0, 0);
                const menu = view.contextMenuAt(event.x - origin.x, event.y - origin.y);
                // The view hears about the click first, so that a list moves to the row that the menu is for. It is a
                // single click however fast it came, because a double click would open the row
                this.#sendMouse(target, { ...event, clicks: 1 });
                if (menu) {
                    this.openMenu(menu, event.x, event.y);
                }
                return true;
            }
        }
        return false;
    }
}
