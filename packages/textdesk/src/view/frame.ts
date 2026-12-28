import { cm } from '../core/commands.js';
import type { MouseEvent } from '../core/events.js';
import { fit, textWidth, truncate } from '../term/width.js';
import type { Canvas } from './canvas.js';
import { Group } from './group.js';
import { drawScrollBar, scrollBarTarget } from './scroll.js';
import type { View, ViewOptions } from './view.js';

export interface FrameOptions extends ViewOptions {
    title?: string;
}

const MARKS_WIDTH = 5;

/** A group with a border, a title and a scroll bar for its content in the right edge. Windows and panels build on it. */
export abstract class Frame extends Group {
    /** Number shown in the frame, 0 for none. Alt and the number jump to the window. */
    number = 0;
    closable = false;
    zoomable = false;
    resizable = false;
    private draggingBar = false;

    constructor(options: FrameOptions = {}) {
        super(options);
        this.title = options.title ?? '';
    }

    /** The view whose scroll state the frame shows. */
    protected scrollSource(): View | null {
        return null;
    }

    protected get active(): boolean {
        return this.focused;
    }

    override draw(canvas: Canvas): void {
        const { colors } = canvas;
        const { active } = this;
        const attr = active ? colors.frameActive : colors.frame;
        canvas.clear();
        canvas.box(0, 0, this.width, this.height, attr, active);
        this.drawTitle(canvas, attr);
        if (active) {
            this.drawMarks(canvas, attr);
        }
        const source = this.scrollSource();
        const scroll = source?.getScroll();
        if (scroll && active) {
            drawScrollBar(canvas, this.width - 1, 1, this.height - 2, scroll);
        }
        this.drawChildren(canvas.clipped({ x: 1, y: 1, width: this.width - 2, height: this.height - 2 }));
    }

    private drawTitle(canvas: Canvas, attr: number): void {
        const left = this.closable ? MARKS_WIDTH + 1 : 2;
        const right = this.width - (this.zoomable ? MARKS_WIDTH + 1 : 2) - (this.number ? 2 : 0);
        const room = right - left - 2;
        if (this.title && room > 2) {
            const title = ` ${truncate(this.title, room)} `;
            const width = textWidth(title);
            // Centred, but never over the marks and the number
            const x = Math.max(left, Math.min(Math.floor((this.width - width) / 2), right - width));
            canvas.text(x, 0, title, attr);
        }
        if (this.number && this.width > 12) {
            canvas.text(this.width - (this.zoomable ? 7 : 4), 0, fit(String(this.number), 1), attr);
        }
    }

    private drawMarks(canvas: Canvas, attr: number): void {
        const { icon } = canvas.colors;
        if (this.closable) {
            canvas.label(2, 0, '[~■~]', attr, icon);
        }
        if (this.zoomable) {
            canvas.label(this.width - 5, 0, `[~${this.isZoomed ? '↕' : '↑'}~]`, attr, icon);
        }
        if (this.resizable && !this.isZoomed) {
            canvas.text(this.width - 2, this.height - 1, '─┘', icon);
        }
    }

    get isZoomed(): boolean {
        return false;
    }

    /** Handles clicks on the marks and the scroll bar in the border. */
    override onMouse(event: MouseEvent): boolean {
        if (this.scrollBarMouse(event)) {
            return true;
        }
        if (event.action !== 'down' || event.button !== 'left' || event.y !== 0) {
            return false;
        }
        if (this.closable && event.x >= 2 && event.x <= 4) {
            this.send(cm.close);
            return true;
        }
        if (this.zoomable && ((event.x >= this.width - 5 && event.x <= this.width - 3) || event.clicks === 2)) {
            this.send(cm.zoom);
            return true;
        }
        return false;
    }

    private scrollBarMouse(event: MouseEvent): boolean {
        if (event.action === 'up') {
            this.draggingBar = false;
            return false;
        }
        const source = this.scrollSource();
        const scroll = source?.getScroll();
        if (!source || !scroll) {
            return false;
        }
        const row = event.y - 1;
        const height = this.height - 2;
        if (event.action === 'drag' && this.draggingBar) {
            source.scrollTo(scrollBarTarget(row, height, scroll, true));
            return true;
        }
        if (event.action === 'down' && event.x === this.width - 1 && row >= 0 && row < height) {
            this.draggingBar = true;
            source.scrollTo(scrollBarTarget(row, height, scroll, false));
            return true;
        }
        return false;
    }
}
