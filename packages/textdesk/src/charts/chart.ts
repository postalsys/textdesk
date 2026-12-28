import type { Command } from '../core/commands.js';
import type { KeyEvent, MouseEvent } from '../core/events.js';
import type { Tone } from '../core/theme.js';
import type { Attr } from '../term/colors.js';
import type { Canvas } from '../view/canvas.js';
import { View, type ViewOptions } from '../view/view.js';

export interface ChartOptions<D> extends ViewOptions {
    title?: string;
    data?: D;
    tone?: Tone;
    /** Command that Enter or a double click sends. Without one, they zoom the panel. */
    command?: Command;
    /** Turns a value into text. */
    format?: (value: number) => string;
}

/** Shortens large numbers: 1234567 becomes `1.2M`. Whole numbers below 10000 stay as they are, with separators. */
export function shortNumber(value: number): string {
    const size = Math.abs(value);
    if (size >= 10000) {
        const [divisor, unit] = size >= 1e9 ? [1e9, 'G'] : size >= 1e6 ? [1e6, 'M'] : [1e3, 'k'];
        const scaled = value / divisor;
        return `${Math.abs(scaled) >= 100 ? Math.round(scaled) : Math.round(scaled * 10) / 10}${unit}`;
    }
    return Number.isInteger(value) ? value.toLocaleString('en-US') : String(Math.round(value * 100) / 100);
}

/** Common part of all charts: data, a colour with a meaning, and Enter. */
export abstract class Chart<D> extends View {
    tone: Tone;
    command: Command;
    format: (value: number) => string;
    private values: D;

    constructor(options: ChartOptions<D>, empty: D) {
        super(options);
        this.title = options.title ?? '';
        this.values = options.data ?? empty;
        this.tone = options.tone ?? 'info';
        this.command = options.command ?? '';
        this.format = options.format ?? shortNumber;
        this.focusable = true;
    }

    get data(): D {
        return this.values;
    }

    /** New data is drawn with the next frame. */
    set data(data: D) {
        this.values = data;
        this.invalidate();
    }

    override minSize(): { width: number; height: number } {
        return { width: 12, height: 3 };
    }

    protected activate(): void {
        this.send(this.command || 'zoom', this.data);
    }

    override onKey(event: KeyEvent): boolean {
        if (event.key === 'Enter') {
            this.activate();
            return true;
        }
        return false;
    }

    override onMouse(event: MouseEvent): boolean {
        if (event.action === 'down' && event.clicks === 2) {
            this.activate();
            return true;
        }
        return false;
    }
}

/** A horizontal bar with eight steps per cell. `share` is between 0 and 1. A share above 0 always shows something. */
export function drawBar(canvas: Canvas, x: number, y: number, width: number, share: number, attr: Attr): void {
    const safe = Number.isFinite(share) ? Math.max(0, Math.min(1, share)) : 0;
    const eighths = Math.max(safe > 0 ? 1 : 0, Math.round(safe * width * 8));
    const full = eighths >> 3;
    canvas.fill(x, y, full, 1, attr, '█');
    if (eighths & 7) {
        canvas.put(x + full, y, String.fromCharCode(0x2590 - (eighths & 7)), attr);
    }
}

/** A column that grows from the bottom row `y` up, with eight steps per cell. */
export function drawColumn(canvas: Canvas, x: number, y: number, width: number, height: number, share: number, attr: Attr): void {
    const safe = Number.isFinite(share) ? Math.max(0, Math.min(1, share)) : 0;
    const eighths = Math.max(safe > 0 ? 1 : 0, Math.round(safe * height * 8));
    for (let row = 0; row * 8 < eighths; row++) {
        const part = Math.min(8, eighths - row * 8);
        canvas.fill(x, y - row, width, 1, attr, part === 8 ? '█' : String.fromCharCode(0x2580 + part));
    }
}
