import type { Tone } from '../core/theme.js';
import { textWidth } from '../term/width.js';
import { strings } from '../core/strings.js';
import type { Canvas } from '../view/canvas.js';
import type { ScrollState } from '../view/scroll.js';
import type { KeyEvent, MouseEvent } from '../core/events.js';
import { Chart, drawBar, drawColumn, type ChartOptions } from './chart.js';

export interface BarItem {
    label: string;
    value: number;
    tone?: Tone;
}

export type BarData = readonly BarItem[] | Readonly<Record<string, number>>;

export interface BarListOptions extends ChartOptions<BarData> {
    /** Value of a full bar. The largest value when left out. */
    max?: number;
}

/** One horizontal bar per item, with its label and value. */
export class BarList extends Chart<BarData> {
    max: number | null;
    private top = 0;

    constructor(options: BarListOptions = {}) {
        super(options, []);
        this.max = options.max ?? null;
    }

    private get items(): readonly BarItem[] {
        const { data } = this;
        return Array.isArray(data) ? (data as readonly BarItem[]) : Object.entries(data).map(([label, value]) => ({ label, value: value as number }));
    }

    // With enough room every bar gets an empty line below it
    private get spacing(): number {
        return this.items.length * 2 <= this.height ? 2 : 1;
    }

    override getScroll(): ScrollState | null {
        const total = this.items.length;
        return total > this.height ? { position: Math.min(this.top, total - this.height), visible: this.height, total } : null;
    }

    override scrollTo(position: number): void {
        this.top = Math.max(0, Math.min(position, this.items.length - this.height));
        this.invalidate();
    }

    override onKey(event: KeyEvent): boolean {
        const steps: Record<string, number> = { Up: -1, Down: 1, PageUp: -this.height, PageDown: this.height };
        const step = steps[event.key];
        if (step !== undefined && this.getScroll()) {
            this.scrollTo(this.top + step);
            return true;
        }
        return super.onKey(event);
    }

    override onMouse(event: MouseEvent): boolean {
        if (event.action === 'wheel' && this.getScroll()) {
            this.scrollTo(this.top + event.wheel * 3);
            return true;
        }
        return super.onMouse(event);
    }

    draw(canvas: Canvas): void {
        const { items, spacing } = this;
        const { colors } = canvas;
        if (!items.length) {
            canvas.text(1, 0, strings.noData, colors.muted, this.width - 2);
            return;
        }
        const values = items.map(item => this.format(item.value));
        const valueWidth = Math.max(...values.map(textWidth));
        const room = this.width - valueWidth - 4;
        const labelWidth = Math.min(Math.max(...items.map(item => textWidth(item.label))), Math.max(6, room - Math.min(12, room >> 1)));
        const barWidth = this.width - labelWidth - valueWidth - 4;
        const max = this.max ?? Math.max(...items.map(item => item.value), 0);
        const first = this.getScroll()?.position ?? 0;
        items.slice(first, first + this.height).forEach((item, i) => {
            const y = i * spacing;
            canvas.text(1, y, item.label, colors.muted, labelWidth);
            // Too narrow for a bar, the number alone still tells everything
            if (barWidth >= 3) {
                drawBar(canvas, labelWidth + 2, y, barWidth, max > 0 ? item.value / max : 0, canvas.tone(item.tone ?? this.tone));
            }
            canvas.textRight(this.width - 1, y, values[first + i], colors.strong);
        });
    }
}

export interface ColumnsOptions extends ChartOptions<readonly number[]> {
    /** Value of a full column. The largest value when left out. */
    max?: number;
    /** Text below a column, by its index. */
    label?: (index: number) => string;
    /** Every how many columns a label is shown. As many as fit when left out. */
    labelStep?: number;
    /** Shown at the top, for example a total. */
    summary?: string | ((data: readonly number[]) => string);
    /** Colour of single columns. */
    toneOf?: (value: number, index: number) => Tone | null | undefined;
}

const MAX_SLOT = 8;

/** Vertical columns for values over time. When there are more values than cells, the latest ones are shown. */
export class Columns extends Chart<readonly number[]> {
    max: number | null;
    label: ((index: number) => string) | null;
    labelStep: number;
    summary: string | ((data: readonly number[]) => string);
    toneOf: ((value: number, index: number) => Tone | null | undefined) | null;

    constructor(options: ColumnsOptions = {}) {
        super(options, []);
        this.max = options.max ?? null;
        this.label = options.label ?? null;
        this.labelStep = options.labelStep ?? 0;
        this.summary = options.summary ?? '';
        this.toneOf = options.toneOf ?? null;
    }

    draw(canvas: Canvas): void {
        const { colors } = canvas;
        const width = this.width - 2;
        const shown = this.data.slice(-Math.max(1, width));
        const skipped = this.data.length - shown.length;
        const summary = typeof this.summary === 'function' ? this.summary(this.data) : this.summary;
        const head = summary && this.height > 4 ? 2 : 0;
        const foot = this.label && this.height > 3 ? 1 : 0;
        const height = this.height - head - foot;
        if (!shown.length || height < 1) {
            canvas.text(1, 0, shown.length ? summary : strings.noData, colors.muted, width);
            return;
        }
        if (head) {
            canvas.text(1, 0, summary, colors.strong, width);
        }
        const max = this.max ?? Math.max(...shown, 0);
        // A few values get columns of a sensible width at the right side, not huge blocks
        const slot = Math.min(MAX_SLOT, width / shown.length);
        const start = width - Math.round(slot * shown.length);
        const barWidth = slot >= 2 ? Math.floor(slot) - 1 : 0;
        const at = (index: number): number => start + Math.round(index * slot);
        const bottom = head + height - 1;
        shown.forEach((value, i) => {
            const index = skipped + i;
            const tone = this.toneOf?.(value, index) ?? this.tone;
            drawColumn(canvas, 1 + at(i), bottom, barWidth || at(i + 1) - at(i), height, max > 0 ? value / max : 0, canvas.tone(tone));
        });
        if (foot) {
            this.drawLabels(canvas, shown.length, skipped, at, bottom + 1);
        }
    }

    private drawLabels(canvas: Canvas, count: number, skipped: number, at: (index: number) => number, y: number): void {
        let free = 0;
        for (let i = 0; i < count; i++) {
            const index = skipped + i;
            const x = at(i);
            if (x < free || (this.labelStep && index % this.labelStep)) {
                continue;
            }
            const text = this.label!(index);
            if (x + textWidth(text) <= this.width - 2) {
                canvas.text(1 + x, y, text, canvas.colors.muted);
                free = x + textWidth(text) + 2;
            }
        }
    }
}

/** A small column chart in one or two rows, without labels. */
export class Sparkline extends Chart<readonly number[]> {
    constructor(options: ChartOptions<readonly number[]> = {}) {
        super(options, []);
    }

    override minSize(): { width: number; height: number } {
        return { width: 12, height: 1 };
    }

    draw(canvas: Canvas): void {
        const last = this.data.at(-1);
        if (last === undefined) {
            canvas.text(1, 0, strings.noData, canvas.colors.muted, this.width - 2);
            return;
        }
        const text = this.format(last);
        const width = Math.max(1, this.width - textWidth(text) - 3);
        const shown = this.data.slice(-width);
        const max = Math.max(...shown, 0);
        shown.forEach((value, i) => {
            drawColumn(canvas, 1 + width - shown.length + i, this.height - 1, 1, this.height, max > 0 ? value / max : 0, canvas.tone(this.tone));
        });
        canvas.textRight(this.width - 1, this.height - 1, text, canvas.colors.strong);
    }
}
