import { cm, type Command } from '../core/commands.js';
import { clamp } from '../core/geometry.js';
import type { Tone } from '../core/theme.js';
import { wrap } from '../term/width.js';
import type { Attr } from '../term/colors.js';
import type { Canvas } from '../view/canvas.js';
import { ListBase, type ListBaseOptions, type ListColors } from './list-base.js';

/** A paragraph with a look of its own. */
export interface TextLine {
    text: string;
    /** Colour with a meaning. */
    tone?: Tone;
    /** Looks like the heading of a table. */
    heading?: boolean;
    /** Cells in front of every line of the paragraph. */
    indent?: number;
}

export interface TextViewOptions extends ListBaseOptions {
    text?: string;
    /** Paragraphs with colours and headings, in place of `text`. */
    content?: readonly (string | TextLine)[];
    /** Wraps long lines. On by default. */
    wrap?: boolean;
}

/** Longer text to read. It wraps and scrolls. */
export class TextView extends ListBase {
    #content: readonly TextLine[] = [];
    #lines: TextLine[] = [];
    private readonly wraps: boolean;

    constructor(options: TextViewOptions = {}) {
        super(options);
        this.wraps = options.wrap ?? true;
        this.content = options.content ?? (options.text ? [options.text] : []);
    }

    /** The paragraphs. A text stands for one without a look of its own. */
    get content(): readonly TextLine[] {
        return this.#content;
    }

    set content(content: readonly (string | TextLine)[]) {
        this.#content = content.map(line => (typeof line === 'string' ? { text: line } : line));
        this.top = 0;
        this.row = 0;
        this.reflow();
    }

    /** All of it as plain text. */
    get text(): string {
        return this.#content.map(({ text }) => text).join('\n');
    }

    set text(text: string) {
        this.content = text ? [text] : [];
    }

    /** The same as `text` and `content`, so that a grid can fill every panel in one way. */
    set data(data: string | readonly (string | TextLine)[]) {
        this.content = typeof data === 'string' ? (data ? [data] : []) : data;
    }

    private reflow(): void {
        const width = Math.max(1, this.width - 3);
        const all = this.#content.flatMap(line => {
            const rows = this.wraps && this.width > 0 ? wrap(line.text, width - (line.indent ?? 0)) : line.text.split('\n');
            return rows.map(text => ({ ...line, text }));
        });
        const wanted = this.filter.toLowerCase();
        this.#lines = wanted ? all.filter(({ text }) => text.toLowerCase().includes(wanted)) : all;
        this.settle();
    }

    override layout(): void {
        this.reflow();
    }

    protected override filterChanged(): void {
        this.reflow();
    }

    protected get count(): number {
        return this.#lines.length;
    }

    protected itemAt(index: number): unknown {
        return this.#lines[index].text;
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
            this.app?.copy(this.text);
            return true;
        }
        return super.onCommand(command);
    }

    protected drawRow(canvas: Canvas, index: number, y: number, colors: ListColors, _attr: Attr | null): void {
        canvas.fill(0, y, canvas.width, 1, colors.text);
        const { text, tone, heading, indent = 0 } = this.#lines[index];
        const plain = heading ? colors.heading : colors.text;
        canvas.text(1 + indent, y, text, tone ? canvas.tone(tone, plain) : plain);
    }
}
