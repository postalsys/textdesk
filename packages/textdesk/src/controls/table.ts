import type { KeyEvent, MouseEvent } from '../core/events.js';
import type { Tone } from '../core/theme.js';
import type { Attr } from '../term/colors.js';
import { textWidth } from '../term/width.js';
import type { Canvas } from '../view/canvas.js';
import { ListBase, type ListBaseOptions, type ListColors } from './list-base.js';

export type TableRow = Record<string, unknown>;

export interface TableColumn<R = TableRow> {
    title: string;
    /** Property of the row. The title in lower case when left out. */
    key?: string;
    /** Width in cells. Taken from the content when left out. */
    width?: number;
    align?: 'left' | 'right';
    /** Turns the value into text. */
    format?: (value: unknown, row: R) => string;
    /** Colour with a meaning, fixed or by value. */
    tone?: Tone | ((value: unknown, row: R) => Tone | null | undefined);
    /** When the table is too narrow, columns with the lowest priority are left out first. Equal ones from the right. */
    priority?: number;
    /** Values are compared as given: numbers by size, texts by the rules of the language. */
    sortable?: boolean;
}

interface FullColumn<R> extends TableColumn<R> {
    key: string;
    priority: number;
}

export interface TableOptions<R = TableRow> extends ListBaseOptions {
    columns: readonly (string | TableColumn<R>)[];
    rows?: readonly (NoInfer<R> | readonly unknown[])[];
    /** Key of the column to sort by at first. With a minus in front the order is reversed. */
    sort?: string;
    /** Property that identifies a row. The current row then stays the same one when the data is replaced. */
    id?: string;
    onSelect?: (row: R | null) => void;
}

const MEASURED_ROWS = 200;
const GAP = 2;

const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

function compare(a: unknown, b: unknown): number {
    if (typeof a === 'number' && typeof b === 'number') {
        return a - b;
    }
    if (a instanceof Date && b instanceof Date) {
        return a.getTime() - b.getTime();
    }
    return collator.compare(String(a ?? ''), String(b ?? ''));
}

/** Rows and columns. They can be sorted by a click on a heading, filtered with `/` and opened with Enter. */
export class Table<R extends object = TableRow> extends ListBase {
    readonly columns: FullColumn<R>[];
    onSelect: ((row: R | null) => void) | null;
    private readonly id: string;
    private all: R[] = [];
    private shown: R[] = [];
    private sortKey = '';
    private descending = false;
    private widths: { column: FullColumn<R>; x: number; width: number }[] = [];

    constructor(options: TableOptions<R>) {
        super(options);
        this.columns = options.columns.map(item => {
            const column = typeof item === 'string' ? { title: item } : item;
            return { ...column, key: column.key ?? column.title.toLowerCase(), priority: column.priority ?? 0 };
        });
        this.id = options.id ?? '';
        this.onSelect = options.onSelect ?? null;
        if (options.sort) {
            this.descending = options.sort.startsWith('-');
            this.sortKey = options.sort.replace(/^-/, '');
        }
        this.rows = options.rows ?? [];
    }

    get rows(): readonly R[] {
        return this.all;
    }

    /** Replaces the rows. They are objects, or lists of values in the order of the columns. */
    set rows(rows: readonly (R | readonly unknown[])[]) {
        const current = this.selected;
        this.all = rows.map(row => (Array.isArray(row) ? (Object.fromEntries(this.columns.map((column, i) => [column.key, row[i]])) as R) : (row as R)));
        this.arrange();
        this.restore(current);
        this.settle();
        this.measure();
    }

    /** The same as `rows`, so that a grid can fill every panel in one way. */
    set data(rows: readonly (R | readonly unknown[])[]) {
        this.rows = rows;
    }

    private restore(current: R | null): void {
        if (current && this.id) {
            const wanted = (current as TableRow)[this.id];
            const index = this.shown.findIndex(row => (row as TableRow)[this.id] === wanted);
            if (index >= 0) {
                this.row = index;
            }
        }
    }

    private arrange(): void {
        const wanted = this.filter.toLowerCase();
        const list = wanted ? this.all.filter(row => this.columns.some(column => this.textOf(row, column).toLowerCase().includes(wanted))) : [...this.all];
        if (this.sortKey) {
            const direction = this.descending ? -1 : 1;
            list.sort((a, b) => direction * compare((a as TableRow)[this.sortKey], (b as TableRow)[this.sortKey]));
        }
        this.shown = list;
    }

    protected override filterChanged(): void {
        this.arrange();
    }

    get sort(): string {
        return (this.descending ? '-' : '') + this.sortKey;
    }

    /** Sorts by a column. The same column again reverses the order. */
    sortBy(key: string, descending = this.sortKey === key && !this.descending): void {
        const current = this.selected;
        this.sortKey = key;
        this.descending = descending;
        this.arrange();
        this.restore(current);
        this.settle();
        this.measure();
    }

    get selected(): R | null {
        return this.shown[this.row] ?? null;
    }

    private textOf(row: R, column: FullColumn<R>): string {
        const value = (row as TableRow)[column.key];
        if (column.format) {
            return column.format(value, row);
        }
        return value === null || value === undefined ? '' : String(value);
    }

    override layout(): void {
        super.layout();
        this.measure();
    }

    /** Works out which columns fit and how wide they are. */
    private measure(): void {
        const sample = this.shown.slice(0, MEASURED_ROWS);
        // A mark behind the title shows the order, so the title needs room for it
        const natural = (column: FullColumn<R>): number =>
            column.width ??
            Math.max(textWidth(column.title) + (column.key === this.sortKey ? 1 : 0), ...sample.map(row => textWidth(this.textOf(row, column))));
        let list = this.columns.map(column => ({ column, width: natural(column) }));
        const room = this.width - 2;
        const total = (): number => list.reduce((sum, item) => sum + item.width, 0) + GAP * (list.length - 1);
        while (list.length > 1 && total() > room) {
            // Long texts give way first, down to a width where they can still be told apart
            const widest = list.reduce((a, b) => (b.width > a.width ? b : a));
            const spare = Math.max(0, widest.width - Math.max(16, textWidth(widest.column.title)));
            if (spare > 0 && widest.column.width === undefined) {
                widest.width -= Math.min(spare, total() - room);
                continue;
            }
            const lowest = list.reduce((a, b) => (b.column.priority <= a.column.priority ? b : a));
            list = list.filter(item => item !== lowest);
        }
        // What is left over goes to the first text column, so that numbers end up at the right edge
        const extra = room - total();
        const wide = list.find(item => item.column.align !== 'right' && item.column.width === undefined && item !== list[0]) ?? list[0];
        if (extra > 0 && wide && list.length > 1) {
            wide.width += extra;
        }
        let x = 1;
        this.widths = list.map(({ column, width }) => {
            const place = { column, x, width: Math.min(width, Math.max(0, this.width - 1 - x)) };
            x += width + GAP;
            return place;
        });
    }

    protected override get headerRows(): number {
        return 1;
    }

    protected get count(): number {
        return this.shown.length;
    }

    protected itemAt(index: number): unknown {
        return this.shown[index];
    }

    protected override searchText(index: number): string {
        const [first] = this.columns;
        return first ? this.textOf(this.shown[index], first) : '';
    }

    protected override get marksRow(): boolean {
        return this.onSelect !== null;
    }

    protected override rowChanged(): void {
        this.onSelect?.(this.selected);
    }

    override onKey(event: KeyEvent): boolean {
        if (event.key === 'Ctrl+Left' || event.key === 'Ctrl+Right') {
            const keys = this.columns.filter(column => column.sortable !== false).map(column => column.key);
            const step = event.key === 'Ctrl+Right' ? 1 : -1;
            const next = keys[(keys.indexOf(this.sortKey) + step + keys.length) % keys.length];
            if (next) {
                this.sortBy(next, false);
            }
            return true;
        }
        if ((event.key === 'Ctrl+Up' || event.key === 'Ctrl+Down') && this.sortKey) {
            this.sortBy(this.sortKey, event.key === 'Ctrl+Down');
            return true;
        }
        return super.onKey(event);
    }

    override onMouse(event: MouseEvent): boolean {
        if (event.action === 'down' && event.button === 'left' && event.y === 0) {
            const hit = this.widths.find(({ x, width }) => event.x >= x && event.x < x + width + GAP);
            if (hit && hit.column.sortable !== false) {
                this.sortBy(hit.column.key);
            }
            return true;
        }
        return super.onMouse(event);
    }

    protected override drawHeader(canvas: Canvas, colors: ListColors): void {
        for (const { column, x, width } of this.widths) {
            const mark = column.key === this.sortKey ? (this.descending ? '▼' : '▲') : '';
            const text = column.title + mark;
            if (column.align === 'right') {
                canvas.textRight(x + width, 0, text, colors.heading);
            } else {
                canvas.text(x, 0, text, colors.heading, width);
            }
        }
    }

    protected drawRow(canvas: Canvas, index: number, y: number, colors: ListColors, attr: Attr | null): void {
        const row = this.shown[index];
        this.widths.forEach(({ column, x, width }, i) => {
            const text = this.textOf(row, column);
            const tone = typeof column.tone === 'function' ? column.tone((row as TableRow)[column.key], row) : column.tone;
            const plain = i === 0 ? colors.text : column.align === 'right' ? colors.strong : colors.muted;
            const color = attr ?? (tone ? canvas.tone(tone, colors.text) : plain);
            if (column.align === 'right' && textWidth(text) <= width) {
                canvas.textRight(x + width, y, text, color);
            } else {
                canvas.text(x, y, text, color, width);
            }
        });
    }
}
