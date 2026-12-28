import type { Canvas } from '../view/canvas.js';
import { View, type ViewOptions } from '../view/view.js';

export interface ProgressOptions extends ViewOptions {
    /** Share that is done, from 0 to 1. Null when it is not known. */
    value?: number | null;
}

/** A bar for work in progress, with the share in percent. */
export class ProgressBar extends View {
    private share: number | null;
    private stop: (() => void) | null = null;
    private phase = 0;

    constructor(options: ProgressOptions = {}) {
        super(options);
        this.share = options.value ?? null;
        this.height = 1;
    }

    get value(): number | null {
        return this.share;
    }

    set value(value: number | null) {
        this.share = value === null ? null : Math.max(0, Math.min(1, value));
        this.invalidate();
    }

    override minSize(): { width: number; height: number } {
        return { width: 12, height: 1 };
    }

    override onAttach(): void {
        this.stop = this.tick();
    }

    // While the share is not known, a block wanders through the bar
    private tick(): (() => void) | null {
        return (
            this.app?.after(120, () => {
                if (this.share === null) {
                    this.phase++;
                    this.invalidate();
                }
                this.stop = this.tick();
            }) ?? null
        );
    }

    override onDetach(): void {
        this.stop?.();
        this.stop = null;
    }

    draw(canvas: Canvas): void {
        const { input } = canvas.theme;
        const width = Math.max(1, this.width - 5);
        canvas.fill(0, 0, width, 1, input.placeholder, '░');
        if (this.share === null) {
            const block = Math.min(6, width);
            const range = Math.max(1, width - block);
            const position = this.phase % (range * 2);
            canvas.fill(position > range ? range * 2 - position : position, 0, block, 1, input.text, '█');
            return;
        }
        canvas.fill(0, 0, Math.round(this.share * width), 1, input.text, '█');
        canvas.textRight(this.width, 0, `${Math.floor(this.share * 100)}%`, canvas.colors.text);
    }
}
