import type { Tone } from '../core/theme.js';
import { textWidth } from '../term/width.js';
import { strings } from '../core/strings.js';
import type { Canvas } from '../view/canvas.js';
import { Chart, type ChartOptions } from './chart.js';

export interface GaugeItem {
    label?: string;
    value: number;
    /** Value of a full gauge, 100 when left out. */
    max?: number;
    /** Text behind the gauge. The share in percent when left out. */
    text?: string;
    tone?: Tone;
}

/** A plain line of a label and a value between gauges. */
export interface GaugeNote {
    label: string;
    text: string;
    tone?: Tone;
}

export type GaugeData = GaugeItem | readonly (GaugeItem | GaugeNote)[];

export interface GaugeOptions extends ChartOptions<GaugeData> {
    /** From this share on the gauge has the colour of a warning. 0.75 when left out. */
    warning?: number;
    /** From this share on the gauge has the colour of a problem. 0.9 when left out. */
    problem?: number;
}

/** How full something is, for one or several values. Notes between them show plain facts. */
export class Gauge extends Chart<GaugeData> {
    warning: number;
    problem: number;

    constructor(options: GaugeOptions = {}) {
        super(options, []);
        this.warning = options.warning ?? 0.75;
        this.problem = options.problem ?? 0.9;
    }

    override minSize(): { width: number; height: number } {
        return { width: 16, height: 1 };
    }

    private toneOf(share: number): Tone {
        return share >= this.problem ? 'problem' : share >= this.warning ? 'warning' : 'good';
    }

    draw(canvas: Canvas): void {
        const { colors } = canvas;
        const items = (Array.isArray(this.data) ? this.data : [this.data]) as readonly (GaugeItem | GaugeNote)[];
        if (!items.length) {
            canvas.text(1, 0, strings.noData, colors.muted, this.width - 2);
            return;
        }
        const gauges = items.filter(item => 'value' in item);
        const textOf = (item: GaugeItem): string => item.text ?? `${Math.round((item.value / (item.max ?? 100)) * 100)}%`;
        const labels = Math.max(...gauges.map(item => textWidth(item.label ?? '')), 0);
        const texts = Math.max(...gauges.map(item => textWidth(textOf(item))), 0);
        const start = labels ? labels + 2 : 1;
        const width = this.width - start - texts - 2;
        items.slice(0, this.height).forEach((item, y) => {
            if (!('value' in item)) {
                canvas.text(1, y, item.label, colors.muted, this.width - textWidth(item.text) - 3);
                canvas.textRight(this.width - 1, y, item.text, item.tone ? canvas.tone(item.tone) : colors.strong);
                return;
            }
            canvas.text(1, y, item.label ?? '', colors.muted, this.width - 2);
            const share = Math.max(0, Math.min(1, item.value / (item.max ?? 100) || 0));
            if (width >= 3) {
                const tone = canvas.tone(item.tone ?? this.toneOf(share));
                const filled = share > 0 ? Math.max(1, Math.round(share * width)) : 0;
                canvas.fill(start, y, width, 1, tone, '░');
                canvas.fill(start, y, filled, 1, tone, '█');
            }
            canvas.textRight(this.width - 1, y, textOf(item), colors.strong);
        });
    }
}

export interface BigNumberData {
    value: number | string;
    /** What the number counts. */
    label?: string;
    /** A second line, such as the change since yesterday. */
    note?: string;
    tone?: Tone;
}

// Digits of 3 by 3 cells made of half blocks, which gives them 3 by 6 square pixels
const DIGITS: Record<string, readonly [string, string, string]> = {
    0: ['█▀█', '█ █', '▀▀▀'],
    1: ['▀█ ', ' █ ', '▀▀▀'],
    2: ['▀▀█', '█▀▀', '▀▀▀'],
    3: ['▀▀█', ' ▀█', '▀▀▀'],
    4: ['█ █', '▀▀█', '  ▀'],
    5: ['█▀▀', '▀▀█', '▀▀▀'],
    6: ['█▀▀', '█▀█', '▀▀▀'],
    7: ['▀▀█', '  █', '  ▀'],
    8: ['█▀█', '█▀█', '▀▀▀'],
    9: ['█▀█', '▀▀█', '▀▀▀'],
    ',': [' ', ' ', '█'],
    '.': [' ', ' ', '▀'],
    '-': ['  ', '▀▀', '  '],
    ':': ['▄', ' ', '▀'],
    '%': ['▀ █', ' █ ', '█ ▄'],
    ' ': [' ', ' ', ' ']
};

/** One number in large digits, readable from a distance. In a small panel it is plain text. */
export class BigNumber extends Chart<BigNumberData | number | string> {
    constructor(options: ChartOptions<BigNumberData | number | string> = {}) {
        super({ tone: 'strong', ...options }, '');
    }

    override minSize(): { width: number; height: number } {
        return { width: 12, height: 2 };
    }

    draw(canvas: Canvas): void {
        const { data } = this;
        const item: BigNumberData = typeof data === 'object' ? data : { value: data };
        const text = typeof item.value === 'number' ? this.format(item.value) : item.value;
        const attr = canvas.tone(item.tone ?? this.tone);
        const lines = [item.label, item.note].filter(line => line);
        const large = [...text].every(char => char in DIGITS);
        const width = [...text].reduce((sum, char) => sum + (DIGITS[char]?.[0].length ?? 0) + 1, -1);
        const useLarge = large && width <= this.width - 2 && this.height >= 3 + lines.length;
        const height = (useLarge ? 3 : 1) + lines.length;
        let y = Math.max(0, (this.height - height) >> 1);
        if (useLarge) {
            let x = Math.max(1, (this.width - width) >> 1);
            for (const char of text) {
                DIGITS[char].forEach((row, i) => canvas.text(x, y + i, row, attr));
                x += DIGITS[char][0].length + 1;
            }
            y += 3;
        } else {
            canvas.text(Math.max(1, (this.width - textWidth(text)) >> 1), y++, text, attr, this.width - 2);
        }
        for (const line of lines) {
            canvas.text(Math.max(1, (this.width - textWidth(line!)) >> 1), y++, line!, canvas.colors.muted, this.width - 2);
        }
    }
}
