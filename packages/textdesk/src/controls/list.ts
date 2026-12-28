import type { Attr } from '../term/colors.js';
import { textWidth } from '../term/width.js';
import type { Canvas } from '../view/canvas.js';
import type { Tone } from '../core/theme.js';
import { ListBase, type ListBaseOptions, type ListColors } from './list-base.js';

export interface ListItem<V = unknown> {
    text: string;
    value?: V;
    /** Text at the right edge. */
    note?: string;
    tone?: Tone;
    /** Shows the note as a badge in this tone. */
    noteTone?: Tone;
    /** A line above a group of items. It can not be chosen. An empty text makes a gap. */
    heading?: boolean;
    /** Can be read but not used: Enter does nothing. */
    disabled?: boolean;
}

export interface ListOptions<V = unknown> extends ListBaseOptions {
    items?: readonly (string | ListItem<V>)[];
    /** Called when another row becomes the current one. */
    onSelect?: (item: ListItem<V> | null) => void;
    label?: string;
}

/** A list of texts. In a dialog it holds the chosen value. */
export class List<V = unknown> extends ListBase {
    label: string;
    onSelect: ((item: ListItem<V> | null) => void) | null;
    private all: ListItem<V>[] = [];
    private shown: ListItem<V>[] = [];

    constructor(options: ListOptions<V> = {}) {
        super(options);
        this.label = options.label ?? '';
        this.onSelect = options.onSelect ?? null;
        this.items = options.items ?? [];
    }

    get items(): readonly ListItem<V>[] {
        return this.all;
    }

    set items(items: readonly (string | ListItem<V>)[]) {
        this.all = items.map(item => (typeof item === 'string' ? { text: item, value: item as V } : item));
        this.filterChanged();
        this.settle();
    }

    /** The same as `items`, so that a grid can fill every panel in one way. */
    set data(items: readonly (string | ListItem<V>)[]) {
        this.items = items;
    }

    protected override filterChanged(): void {
        const wanted = this.filter.toLowerCase();
        this.shown = wanted ? this.all.filter(item => !item.heading && `${item.text} ${item.note ?? ''}`.toLowerCase().includes(wanted)) : this.all;
    }

    /** The current item, or null when the list is empty. */
    get selected(): ListItem<V> | null {
        return this.shown[this.row] ?? null;
    }

    get value(): V | null {
        const item = this.selected;
        return item ? (item.value ?? (item.text as V)) : null;
    }

    set value(value: V | null) {
        const index = this.shown.findIndex(item => (item.value ?? item.text) === value);
        if (index >= 0) {
            this.moveTo(index);
        }
    }

    protected get count(): number {
        return this.shown.length;
    }

    protected itemAt(index: number): unknown {
        const item = this.shown[index];
        return item?.value ?? item?.text;
    }

    protected override searchText(index: number): string {
        // Items below a heading are often indented
        return this.shown[index]?.text.trimStart() ?? '';
    }

    protected override canSelect(index: number): boolean {
        return !this.shown[index]?.heading;
    }

    protected override activate(): boolean {
        return this.selected?.disabled ? true : super.activate();
    }

    protected override get marksRow(): boolean {
        return this.onSelect !== null;
    }

    protected override rowChanged(): void {
        this.onSelect?.(this.selected);
    }

    protected drawRow(canvas: Canvas, index: number, y: number, colors: ListColors, attr: Attr | null): void {
        const item = this.shown[index];
        const { width } = canvas;
        // A badge has a cell of its colour on each side
        const note = item.note && item.noteTone ? ` ${item.note} ` : (item.note ?? '');
        const plain = item.disabled ? colors.disabled : item.heading ? colors.muted : colors.text;
        const text = attr ?? (item.tone ? canvas.tone(item.tone, plain) : plain);
        canvas.text(1, y, item.text, text, width - 2 - (note ? textWidth(note) + 1 : 0));
        if (note) {
            const badge = item.noteTone && !item.disabled ? canvas.badge(item.noteTone) : null;
            canvas.textRight(width - 1, y, note, attr ?? badge ?? (item.disabled ? colors.disabled : colors.muted));
        }
    }
}
