import { cm, type Command } from '../core/commands.js';
import type { KeyEvent, MouseEvent } from '../core/events.js';
import { clamp, type Rect } from '../core/geometry.js';
import type { Desktop } from './desktop.js';
import { Frame, type FrameOptions } from './frame.js';
import type { ScrollState } from './scroll.js';
import type { StatusLine } from './status-line.js';
import type { View } from './view.js';

export interface WindowOptions extends FrameOptions {
    width?: number;
    height?: number;
    /** Position on the desktop. Centred when left out. */
    x?: number;
    y?: number;
    closable?: boolean;
    zoomable?: boolean;
    resizable?: boolean;
    movable?: boolean;
}

/** A floating window. Positions inside it count from its top left corner, frame included. */
export class Window extends Frame {
    /** Shown in the status line while this window is active. */
    status: StatusLine | null = null;
    movable: boolean;
    /** What the window was closed with. */
    result: Command = cm.close;
    /** Set by the desktop while the window blocks everything behind it. */
    modal = false;
    /** The place the user or the program chose. The real one may be smaller when the terminal is. */
    wanted: Rect;
    private centered: boolean;
    private zoomed = false;
    private drag: { mode: 'move' | 'resize'; x: number; y: number } | null = null;
    private moving = false;
    private design = new Map<View, Rect>();
    private designWidth: number;
    private designHeight: number;
    private filler: View | null = null;

    constructor(options: WindowOptions = {}) {
        super(options);
        this.pane = options.pane ?? 'blue';
        this.closable = options.closable ?? true;
        this.zoomable = options.zoomable ?? true;
        this.resizable = options.resizable ?? true;
        this.movable = options.movable ?? true;
        this.centered = options.x === undefined || options.y === undefined;
        this.wanted = { x: options.x ?? 0, y: options.y ?? 0, width: options.width ?? 60, height: options.height ?? 18 };
        this.designWidth = this.wanted.width;
        this.designHeight = this.wanted.height;
        this.width = this.wanted.width;
        this.height = this.wanted.height;
    }

    /** Fills the inside of the window with one view, which then scrolls in the frame. */
    setContent<T extends View>(view: T): T {
        this.filler = this.add(view);
        view.framed = true;
        view.setBounds(1, 1, this.width - 2, this.height - 2);
        return view;
    }

    override add<T extends View>(view: T, x?: number, y?: number, width?: number, height?: number): T {
        const added = super.add(view, x, y, width, height);
        this.design.set(added, added.bounds);
        return added;
    }

    /** Changes the size the window was designed for, before it is opened. */
    setDesignSize(width: number, height: number): void {
        this.designWidth = width;
        this.designHeight = height;
        this.wanted = { ...this.wanted, width, height };
        this.width = width;
        this.height = height;
    }

    /** Fits the window into the area of the desktop. */
    place(areaWidth: number, areaHeight: number): void {
        if (this.zoomed) {
            this.setBounds(0, 0, areaWidth, areaHeight);
            return;
        }
        const width = Math.min(this.wanted.width, areaWidth);
        const height = Math.min(this.wanted.height, areaHeight);
        const x = this.centered ? Math.floor((areaWidth - width) / 2) : this.wanted.x;
        const y = this.centered ? Math.floor((areaHeight - height) / 2) : this.wanted.y;
        this.setBounds(clamp(x, 0, areaWidth - width), clamp(y, 0, areaHeight - height), width, height);
    }

    override layout(): void {
        if (this.filler) {
            this.filler.setBounds(1, 1, this.width - 2, this.height - 2);
            return;
        }
        const { width, height } = this.contentSize;
        const [dx, dy] = [width - this.designWidth, height - this.designHeight];
        for (const [view, rect] of this.design) {
            const has = (edge: string): boolean => (view.anchor as readonly string[]).includes(edge);
            const right = has('right');
            const bottom = has('bottom');
            view.setBounds(
                right && !has('left') ? rect.x + dx : rect.x,
                bottom && !has('top') ? rect.y + dy : rect.y,
                right && has('left') ? rect.width + dx : rect.width,
                bottom && has('top') ? rect.height + dy : rect.height
            );
        }
        this.scrollX = clamp(this.scrollX, 0, width - this.width);
        this.scrollY = clamp(this.scrollY, 0, height - this.height);
        if (this.current) {
            this.reveal(this.current);
        }
    }

    /** The content never gets smaller than it was designed. When the window is, it scrolls. */
    private get contentSize(): { width: number; height: number } {
        return { width: Math.max(this.width, this.designWidth), height: Math.max(this.height, this.designHeight) };
    }

    override minSize(): { width: number; height: number } {
        return this.filler ? { width: 16, height: 5 } : { width: this.designWidth, height: this.designHeight };
    }

    protected override scrollSource(): View | null {
        return this.filler ?? (this.contentSize.height > this.height ? this : null);
    }

    override getScroll(): ScrollState | null {
        const total = this.contentSize.height - 2;
        return total > this.height - 2 ? { position: this.scrollY, visible: this.height - 2, total } : null;
    }

    override scrollTo(position: number): void {
        this.scrollY = clamp(position, 0, this.contentSize.height - this.height);
        this.invalidate();
    }

    protected override reveal(child: View): void {
        if (child === this.filler) {
            return;
        }
        const { width, height } = this.contentSize;
        // One more row above, because that is where the label of a field often is
        const top = Math.max(0, child.y - 2);
        const bottom = child.y + Math.min(child.height, this.height - 3) - (this.height - 1);
        this.scrollY = clamp(clamp(this.scrollY, bottom, Math.max(bottom, top)), 0, height - this.height);
        const right = child.x + Math.min(child.width, this.width - 3) - (this.width - 1);
        this.scrollX = clamp(clamp(this.scrollX, right, Math.max(right, child.x - 1)), 0, width - this.width);
    }

    override get isZoomed(): boolean {
        return this.zoomed;
    }

    toggleZoom(): void {
        this.zoomed = !this.zoomed;
        this.desktop?.arrange();
    }

    get desktop(): Desktop | null {
        return this.parent as Desktop | null;
    }

    /** Closes the window. `desktop.exec` returns the result to its caller. */
    close(result: Command = cm.close): void {
        this.result = result;
        this.desktop?.close(this);
    }

    /** Moves the window, as the user does by dragging its title. */
    moveTo(x: number, y: number): void {
        this.centered = false;
        this.zoomed = false;
        this.wanted = { ...this.wanted, x: Math.max(0, x), y: Math.max(0, y), width: this.width, height: this.height };
        this.desktop?.arrange();
    }

    /** Resizes the window, as the user does by dragging its corner. */
    resizeTo(width: number, height: number): void {
        const smallest = this.minSize();
        this.centered = false;
        this.wanted = { x: this.x, y: this.y, width: Math.max(smallest.width, width), height: Math.max(smallest.height, height) };
        this.desktop?.arrange();
    }

    override onCommand(command: Command): boolean {
        if (command === cm.close) {
            this.close();
            return true;
        }
        if (command === cm.zoom && this.zoomable) {
            this.toggleZoom();
            return true;
        }
        if (command === cm.move && (this.movable || this.resizable)) {
            this.moving = true;
            this.app?.setHint(this.app.strings.move);
            return true;
        }
        return false;
    }

    /** True while the arrow keys move the window. */
    get isMoving(): boolean {
        return this.moving;
    }

    /** Handles keys before the content gets them while the window is moved with the keyboard. */
    moveKey(event: KeyEvent): void {
        const steps: Record<string, [number, number]> = { Left: [-1, 0], Right: [1, 0], Up: [0, -1], Down: [0, 1] };
        const step = steps[event.key.replace('Shift+', '')];
        if (step && event.shift && this.resizable) {
            this.resizeTo(this.width + step[0], this.height + step[1]);
        } else if (step && !event.shift && this.movable) {
            this.moveTo(this.x + step[0], this.y + step[1]);
        } else if (event.key === 'Enter' || event.key === 'Esc') {
            this.moving = false;
            this.app?.setHint('');
        }
    }

    override onKey(event: KeyEvent): boolean {
        if (event.key === 'Tab' || event.key === 'Shift+Tab') {
            return this.focusNext(event.key === 'Tab' ? 1 : -1);
        }
        return false;
    }

    override onMouse(event: MouseEvent): boolean {
        if (super.onMouse(event)) {
            return true;
        }
        if (event.action === 'wheel' && !this.filler && this.getScroll()) {
            this.scrollTo(this.scrollY + event.wheel * 3);
            return true;
        }
        if (event.action === 'down' && event.button === 'left') {
            const corner = event.y === this.height - 1 && event.x >= this.width - 2;
            if (corner && this.resizable && !this.zoomed) {
                this.drag = { mode: 'resize', x: this.width - event.x, y: this.height - event.y };
            } else if (event.y === 0 && this.movable) {
                this.drag = { mode: 'move', x: event.x, y: event.y };
            }
            return this.drag !== null;
        }
        if (event.action === 'drag' && this.drag) {
            const { mode, x, y } = this.drag;
            if (mode === 'move') {
                this.moveTo(this.x + event.x - x, this.y + event.y - y);
            } else {
                this.resizeTo(event.x + x, event.y + y);
            }
            return true;
        }
        if (event.action === 'up') {
            this.drag = null;
        }
        return false;
    }
}
