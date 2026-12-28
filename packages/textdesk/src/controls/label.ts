import type { MouseEvent } from '../core/events.js';
import { isHotkey, labelWidth } from '../core/hot.js';
import type { Tone } from '../core/theme.js';
import { wrap } from '../term/width.js';
import type { Canvas } from '../view/canvas.js';
import { View, type ViewOptions } from '../view/view.js';

/** The label of a control. A click on it moves the focus there, and it lights up while the control has the focus. */
export class Label extends View {
    text: string;
    target: View | null;

    constructor(text: string, target: View | null = null, options: ViewOptions = {}) {
        super(options);
        this.text = text;
        this.target = target;
        this.width = labelWidth(text);
        this.height = 1;
    }

    override minSize(): { width: number; height: number } {
        return { width: labelWidth(this.text), height: 1 };
    }

    override onHotkey(key: string, withAlt: boolean): boolean {
        if (this.target?.canFocus && isHotkey(key, this.text, withAlt)) {
            this.target.focus();
            return true;
        }
        return false;
    }

    override onMouse(event: MouseEvent): boolean {
        if (event.action === 'down' && this.target?.canFocus) {
            this.target.focus();
            return true;
        }
        return false;
    }

    draw(canvas: Canvas): void {
        const { colors } = canvas;
        if (this.target?.disabled) {
            canvas.label(0, 0, this.text, colors.disabled, colors.disabled);
            return;
        }
        canvas.label(0, 0, this.text, this.target?.focused ? colors.strong : colors.text, colors.hot);
    }
}

export interface TextOptions extends ViewOptions {
    tone?: Tone;
    align?: 'left' | 'center' | 'right';
}

/** Text that wraps inside its area. */
export class StaticText extends View {
    private content: string;
    tone: Tone | null;
    align: 'left' | 'center' | 'right';

    constructor(text: string, options: TextOptions = {}) {
        super(options);
        this.content = text;
        this.tone = options.tone ?? null;
        this.align = options.align ?? 'left';
    }

    get text(): string {
        return this.content;
    }

    set text(text: string) {
        this.content = text;
        this.invalidate();
    }

    override minSize(): { width: number; height: number } {
        const lines = this.content.split('\n');
        return { width: Math.max(...lines.map(labelWidth)), height: lines.length };
    }

    draw(canvas: Canvas): void {
        const attr = this.tone ? canvas.tone(this.tone) : canvas.colors.text;
        wrap(this.content, this.width)
            .slice(0, this.height)
            .forEach((line, y) => {
                const space = this.width - labelWidth(line);
                const x = this.align === 'left' ? 0 : this.align === 'right' ? space : space >> 1;
                canvas.text(x, y, line, attr);
            });
    }
}

/** A frame with a title around other controls. It has no function of its own. */
export class GroupBox extends View {
    constructor(title: string, options: ViewOptions = {}) {
        super(options);
        this.title = title;
    }

    override minSize(): { width: number; height: number } {
        return { width: labelWidth(this.title) + 6, height: 3 };
    }

    draw(canvas: Canvas): void {
        canvas.box(0, 0, this.width, this.height, canvas.colors.frame);
        if (this.title) {
            canvas.text(2, 0, ` ${this.title} `, canvas.colors.heading, this.width - 4);
        }
    }
}
