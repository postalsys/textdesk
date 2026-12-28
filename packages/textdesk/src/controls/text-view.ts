import { cm, type Command } from '../core/commands.js';
import { clamp } from '../core/geometry.js';
import { wrap } from '../term/width.js';
import type { Attr } from '../term/colors.js';
import type { Canvas } from '../view/canvas.js';
import { ListBase, type ListBaseOptions, type ListColors } from './list-base.js';

export interface TextViewOptions extends ListBaseOptions {
    text?: string;
    /** Wraps long lines. On by default. */
    wrap?: boolean;
}

/** Longer text to read. It wraps and scrolls. */
export class TextView extends ListBase {
    private content = '';
    private lines: string[] = [];
    private readonly wraps: boolean;

    constructor(options: TextViewOptions = {}) {
        super(options);
        this.wraps = options.wrap ?? true;
        this.text = options.text ?? '';
    }

    get text(): string {
        return this.content;
    }

    set text(text: string) {
        this.content = text;
        this.top = 0;
        this.row = 0;
        this.reflow();
    }

    /** The same as `text`, so that a grid can fill every panel in one way. */
    set data(text: string) {
        this.text = text;
    }

    private reflow(): void {
        const width = Math.max(1, this.width - 3);
        const all = this.wraps && this.width > 0 ? wrap(this.content, width) : this.content.split('\n');
        const wanted = this.filter.toLowerCase();
        this.lines = wanted ? all.filter(line => line.toLowerCase().includes(wanted)) : all;
        this.settle();
    }

    override layout(): void {
        this.reflow();
    }

    protected override filterChanged(): void {
        this.reflow();
    }

    protected get count(): number {
        return this.content ? this.lines.length : 0;
    }

    protected itemAt(index: number): unknown {
        return this.lines[index];
    }

    // The keys scroll the text at once, since no line is more important than another
    protected override moveTo(index: number): void {
        this.scrollTo(index);
    }

    protected override settle(): void {
        this.top = clamp(this.top, 0, Math.max(0, this.count - this.visibleRows));
        this.row = this.top;
        this.invalidate();
    }

    override scrollTo(position: number): void {
        this.top = position;
        this.settle();
    }

    override onCommand(command: Command): boolean {
        if (command === cm.copy) {
            this.app?.copy(this.content);
            return true;
        }
        return super.onCommand(command);
    }

    protected drawRow(canvas: Canvas, index: number, y: number, colors: ListColors, _attr: Attr | null): void {
        canvas.fill(0, y, canvas.width, 1, colors.text);
        canvas.text(1, y, this.lines[index], colors.text);
    }
}
