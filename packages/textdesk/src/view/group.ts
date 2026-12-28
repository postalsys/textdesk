import type { MouseEvent } from '../core/events.js';
import { contains } from '../core/geometry.js';
import type { PaneName } from '../core/theme.js';
import type { Canvas } from './canvas.js';
import { View } from './view.js';

/** A view that holds other views and knows which of them has the focus. */
export class Group extends View {
    readonly children: View[] = [];
    /** The child that gets the keys, or null. */
    current: View | null = null;
    /** Rows and columns the content is moved up and left. */
    scrollX = 0;
    scrollY = 0;

    override get canFocus(): boolean {
        return this.visible && !this.disabled && (this.focusable || this.children.some(child => child.canFocus));
    }

    /** Adds a view, if given at a position, and returns it. */
    add<T extends View>(view: T, x?: number, y?: number, width?: number, height?: number): T {
        view.parent?.remove(view);
        view.parent = this;
        this.children.push(view);
        if (x !== undefined && y !== undefined) {
            view.setBounds(x, y, width ?? (view.width || view.minSize().width), height ?? (view.height || view.minSize().height));
        }
        if (!this.current && view.canFocus) {
            this.current = view;
        }
        this.app?.attached(view);
        this.invalidate();
        return view;
    }

    remove(view: View): void {
        const index = this.children.indexOf(view);
        if (index < 0) {
            return;
        }
        const { app } = this;
        this.children.splice(index, 1);
        if (this.current === view) {
            this.current = this.children.slice(index).find(child => child.canFocus) ?? this.children.find(child => child.canFocus) ?? null;
        }
        app?.detached(view);
        view.parent = null;
        this.invalidate();
    }

    clear(): void {
        for (const child of [...this.children]) {
            this.remove(child);
        }
    }

    /** Finds a view by name, also inside groups. */
    find<T extends View = View>(name: string): T | null {
        for (const child of this.children) {
            if (child.name === name) {
                return child as T;
            }
            const inner = child instanceof Group ? child.find<T>(name) : null;
            if (inner) {
                return inner;
            }
        }
        return null;
    }

    /** Called by a child that was hidden, disabled, shown or enabled. */
    childChanged(child: View): void {
        if (this.current === child && !child.canFocus) {
            this.current = this.children.find(item => item.canFocus) ?? null;
        } else if (!this.current && child.canFocus) {
            this.current = child;
        }
    }

    focusChild(child: View): void {
        if (!child.canFocus) {
            return;
        }
        this.setCurrent(child);
        this.focus();
    }

    /** Changes the current child without moving the focus of the application. */
    setCurrent(child: View | null): void {
        if (this.current !== child) {
            const { app } = this;
            app?.focusWillChange();
            this.current = child;
            app?.focusChanged();
        }
        if (child) {
            this.reveal(child);
        }
        this.invalidate();
    }

    /** Scrolls so that a child is visible. */
    protected reveal(_child: View): void {}

    /** Moves the focus to the next (1) or previous (-1) child in tab order. Returns false at the end when `wrap` is false. */
    focusNext(direction: 1 | -1, wrap = true): boolean {
        const candidates = this.children.filter(child => child.canFocus);
        if (!candidates.length) {
            return false;
        }
        const { current } = this;
        if (current instanceof Group && current.tabInside && current.focusNext(direction, false)) {
            return true;
        }
        const index = current ? candidates.indexOf(current) : -1;
        const next = index + direction;
        if (!wrap && (next < 0 || next >= candidates.length)) {
            return false;
        }
        const target = candidates[(next + candidates.length) % candidates.length];
        if (target instanceof Group && target.tabInside) {
            target.focusEdge(direction);
        }
        this.setCurrent(target);
        return true;
    }

    /** Tab moves between the children of this group before it leaves the group. */
    get tabInside(): boolean {
        return true;
    }

    protected focusEdge(direction: 1 | -1): void {
        const candidates = this.children.filter(child => child.canFocus);
        this.setCurrent((direction > 0 ? candidates[0] : candidates.at(-1)) ?? null);
    }

    childOrigin(child: View): { x: number; y: number } {
        const own = this.toScreen(0, 0);
        return { x: own.x + child.x - this.scrollX, y: own.y + child.y - this.scrollY };
    }

    /** The topmost child at a point of this group. */
    childAt(x: number, y: number): View | null {
        for (let i = this.children.length - 1; i >= 0; i--) {
            const child = this.children[i];
            if (child.visible && contains(child.bounds, x + this.scrollX, y + this.scrollY)) {
                return child;
            }
        }
        return null;
    }

    /** Asks every visible child whether a letter is its hotkey. */
    override onHotkey(key: string, withAlt: boolean): boolean {
        return this.children.some(child => child.visible && !child.disabled && child.onHotkey(key, withAlt));
    }

    draw(canvas: Canvas): void {
        this.drawChildren(canvas);
    }

    protected drawChildren(canvas: Canvas): void {
        for (const child of this.children) {
            if (child.visible) {
                this.drawChild(canvas, child);
            }
        }
    }

    protected drawChild(canvas: Canvas, child: View): void {
        const pane: PaneName = child.pane ?? canvas.pane;
        child.draw(canvas.sub({ x: child.x - this.scrollX, y: child.y - this.scrollY, width: child.width, height: child.height }, pane));
    }

    override onMouse(_event: MouseEvent): boolean {
        return false;
    }
}
