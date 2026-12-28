import type { Command } from '../core/commands.js';
import type { KeyEvent, MouseEvent } from '../core/events.js';
import type { Rect } from '../core/geometry.js';
import type { PaneName } from '../core/theme.js';
import type { CursorState } from '../screen/renderer.js';
import type { Application } from './application.js';
import type { Canvas } from './canvas.js';
import type { Group } from './group.js';
import type { Menu } from './menu.js';
import type { ScrollState } from './scroll.js';

/** An edge that a control keeps its distance to when its form changes size. */
export type Anchor = 'left' | 'right' | 'top' | 'bottom';

export interface ViewOptions {
    /** Name inside a form or a grid. */
    name?: string;
    /** Short explanation, shown in the status line while the view has the focus. */
    help?: string;
    /** Name of the help topic that F1 opens. */
    topic?: string;
    disabled?: boolean;
    visible?: boolean;
    anchor?: readonly Anchor[];
    contextMenu?: Menu;
    pane?: PaneName;
}

/** The base of everything on the screen: a rectangle that draws itself and reacts to events. */
export abstract class View {
    x = 0;
    y = 0;
    width = 0;
    height = 0;
    name: string;
    title = '';
    help: string;
    topic: string;
    anchor: readonly Anchor[];
    contextMenu: Menu | null;
    parent: Group | null = null;
    /** The view can receive the keyboard focus. */
    focusable = false;
    /** The background of the view, or null to use that of its parent. */
    pane: PaneName | null;
    /** The frame around the view shows its scroll bar. */
    framed = false;
    /** @internal Set on views without a parent that belong to an application. */
    host: Application | null = null;
    #isShown: boolean;
    #isOff: boolean;

    constructor(options: ViewOptions = {}) {
        this.name = options.name ?? '';
        this.help = options.help ?? '';
        this.topic = options.topic ?? '';
        this.anchor = options.anchor ?? [];
        this.contextMenu = options.contextMenu ?? null;
        this.pane = options.pane ?? null;
        this.#isShown = options.visible ?? true;
        this.#isOff = options.disabled ?? false;
    }

    /** The application the view belongs to, or null while it is not on the screen. */
    get app(): Application | null {
        return this.host ?? this.parent?.app ?? null;
    }

    get bounds(): Rect {
        return { x: this.x, y: this.y, width: this.width, height: this.height };
    }

    get visible(): boolean {
        return this.#isShown;
    }

    set visible(value: boolean) {
        if (this.#isShown !== value) {
            this.#isShown = value;
            this.parent?.childChanged(this);
            this.invalidate();
        }
    }

    get disabled(): boolean {
        return this.#isOff;
    }

    set disabled(value: boolean) {
        if (this.#isOff !== value) {
            this.#isOff = value;
            this.parent?.childChanged(this);
            this.invalidate();
        }
    }

    /** True when the view can take the focus right now. */
    get canFocus(): boolean {
        return this.focusable && this.#isShown && !this.#isOff;
    }

    /** True when key presses go to this view or to a view inside it. */
    get focused(): boolean {
        return this.app?.isFocused(this) ?? false;
    }

    /** Moves and resizes the view. */
    setBounds(x: number, y: number, width: number, height: number): void {
        const resized = width !== this.width || height !== this.height;
        this.x = x;
        this.y = y;
        this.width = Math.max(0, width);
        this.height = Math.max(0, height);
        if (resized) {
            this.layout();
        }
        this.invalidate();
    }

    /** Asks for a redraw. Several requests lead to one redraw. */
    invalidate(): void {
        this.app?.invalidate();
    }

    /** Moves the keyboard focus here. */
    focus(): void {
        this.parent?.focusChild(this);
    }

    /** Sends a command up through the parents to the application. */
    send(command: Command, data?: unknown): void {
        this.app?.execute(command, data, this);
    }

    /** The menu for the right button at a point of the view, or null when there is none for that place. */
    contextMenuAt(_x: number, _y: number): Menu | null {
        return this.contextMenu;
    }

    /** Position of a point of this view on the screen. */
    toScreen(x: number, y: number): { x: number; y: number } {
        const origin = this.parent?.childOrigin(this) ?? { x: this.x, y: this.y };
        return { x: origin.x + x, y: origin.y + y };
    }

    /** Draws the view. The canvas covers exactly its area. */
    abstract draw(canvas: Canvas): void;

    /** Called after the size has changed. */
    layout(): void {}

    /** Smallest useful size. */
    minSize(): { width: number; height: number } {
        return { width: 1, height: 1 };
    }

    /** Handles a key and returns true, or returns false to pass it on to the parent. */
    onKey(_event: KeyEvent): boolean {
        return false;
    }

    /** Handles a mouse event and returns true, or returns false to pass it on to the parent. */
    onMouse(_event: MouseEvent): boolean {
        return false;
    }

    onPaste(_text: string): boolean {
        return false;
    }

    /** Handles a command and returns true, or returns false to pass it on to the parent. */
    onCommand(_command: Command, _data?: unknown): boolean {
        return false;
    }

    /** Called when the view gets or loses the focus. */
    onFocus(_focused: boolean): void {}

    /** Called when the view is put on the screen of a running application. */
    onAttach(): void {}

    /** Called when the view is taken off the screen, or when the application ends. */
    onDetach(): void {}

    /** Called for a letter that is the hotkey of this view, alone or with Alt. Returns true when it is. */
    onHotkey(_key: string, _withAlt: boolean): boolean {
        return false;
    }

    /** Where the text cursor belongs, or null for none. */
    getCursor(): CursorState | null {
        return null;
    }

    /** Scroll state for a scroll bar in the frame around the view, or null when everything fits. */
    getScroll(): ScrollState | null {
        return null;
    }

    scrollTo(_position: number): void {}
}
