import { cm, type Command } from '../core/commands.js';
import type { Canvas } from './canvas.js';
import { Group } from './group.js';
import type { View } from './view.js';
import { Window } from './window.js';

/** The area between the menu and the status line: the main view, and windows floating above it. */
export class Desktop extends Group {
    /** The view behind the windows, usually a `Grid`. */
    private background: View | null = null;
    private waiting = new Map<Window, (result: Command) => void>();

    get main(): View | null {
        return this.background;
    }

    set main(view: View | null) {
        if (this.background) {
            this.remove(this.background);
        }
        this.background = view;
        if (view) {
            this.add(view);
            // Windows stay in front
            this.children.splice(this.children.indexOf(view), 1);
            this.children.unshift(view);
            view.setBounds(0, 0, this.width, this.height);
            this.current ??= view;
        }
    }

    /** The windows from back to front. */
    get windows(): Window[] {
        return this.children.filter(child => child instanceof Window);
    }

    /** The modal window that blocks the others, or null. */
    get modal(): Window | null {
        return this.windows.findLast(window => window.modal) ?? null;
    }

    /** The window or main view that gets the keys. */
    get active(): View | null {
        return this.modal ?? this.current;
    }

    override layout(): void {
        this.background?.setBounds(0, 0, this.width, this.height);
        this.arrange();
    }

    /** Puts every window in its place after something has changed. */
    arrange(): void {
        for (const window of this.windows) {
            window.place(this.width, this.height);
        }
        this.invalidate();
    }

    /** Opens a window in front of the others. */
    open<T extends Window>(window: T): T {
        // Adding the first window already makes it current, and its fields still have to hear about the focus
        this.app?.focusWillChange();
        if (!this.children.includes(window)) {
            this.add(window);
            window.number = window.modal ? 0 : this.freeNumber(window);
        }
        window.place(this.width, this.height);
        this.activate(window);
        this.app?.focusChanged();
        return window;
    }

    private freeNumber(window: Window): number {
        const used = new Set(this.windows.filter(item => item !== window).map(item => item.number));
        return [1, 2, 3, 4, 5, 6, 7, 8, 9].find(number => !used.has(number)) ?? 0;
    }

    /**
     * Opens a window that has to be answered before anything else, and waits until it is closed. The
     * application keeps running meanwhile: timers fire and panels behind the window update.
     */
    exec(window: Window): Promise<Command> {
        window.modal = true;
        window.result = cm.cancel;
        return new Promise(resolve => {
            this.waiting.set(window, resolve);
            this.open(window);
        });
    }

    /** Closes a window. Use `window.close(result)` to give it a result. */
    close(window: Window): void {
        if (!this.children.includes(window)) {
            return;
        }
        this.app?.focusWillChange();
        this.remove(window);
        this.current = this.modal ?? this.windows.at(-1) ?? this.background;
        this.app?.focusChanged();
        const resolve = this.waiting.get(window);
        this.waiting.delete(window);
        window.modal = false;
        resolve?.(window.result);
    }

    /** Brings a window to the front and gives it the focus. */
    activate(view: View): void {
        const { modal } = this;
        if (modal && modal !== view) {
            return;
        }
        this.app?.focusWillChange();
        if (view instanceof Window) {
            this.children.splice(this.children.indexOf(view), 1);
            this.children.push(view);
        }
        this.current = view;
        this.app?.focusChanged();
        this.invalidate();
    }

    override focusChild(child: View): void {
        if (this.current !== child || (child instanceof Window && this.children.at(-1) !== child)) {
            this.activate(child);
        }
    }

    override onCommand(command: Command): boolean {
        if (command === cm.next || command === cm.previous) {
            return this.cycle(command === cm.next);
        }
        if (command === cm.tile || command === cm.cascade) {
            this.spread(command === cm.tile);
            return true;
        }
        return false;
    }

    private cycle(forward: boolean): boolean {
        if (this.modal) {
            return false;
        }
        // The main view comes first, then the windows by their number
        const windows = this.windows.sort((a, b) => a.number - b.number);
        const round: View[] = [this.background, ...windows].filter(view => view !== null && view.canFocus) as View[];
        if (round.length < 2) {
            return false;
        }
        const index = this.current ? round.indexOf(this.current) : -1;
        this.activate(round[(index + (forward ? 1 : round.length - 1)) % round.length]);
        return true;
    }

    /** Puts all windows side by side, or one over the other with their titles visible. */
    private spread(tile: boolean): void {
        const { windows } = this;
        const columns = Math.ceil(Math.sqrt(windows.length));
        const rows = Math.ceil(windows.length / Math.max(1, columns));
        windows.forEach((window, i) => {
            if (tile) {
                const [column, row] = [i % columns, Math.floor(i / columns)];
                const [x, y] = [Math.floor((column * this.width) / columns), Math.floor((row * this.height) / rows)];
                window.moveTo(x, y);
                window.resizeTo(Math.floor(((column + 1) * this.width) / columns) - x, Math.floor(((row + 1) * this.height) / rows) - y);
            } else {
                window.moveTo(i * 2, i);
            }
        });
    }

    override draw(canvas: Canvas): void {
        if (!this.background) {
            canvas.clear(canvas.theme.desktop, '░');
        }
        for (const child of this.children) {
            if (!child.visible) {
                continue;
            }
            if (child instanceof Window && !child.isZoomed) {
                canvas.shadow(child.x, child.y, child.width, child.height);
            }
            this.drawChild(canvas, child);
        }
    }
}
