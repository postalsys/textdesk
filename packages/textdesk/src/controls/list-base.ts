import { cm, type Command } from '../core/commands.js';
import type { KeyEvent, MouseEvent } from '../core/events.js';
import { clamp } from '../core/geometry.js';
import { format, strings } from '../core/strings.js';
import type { CursorState } from '../screen/renderer.js';
import type { Attr } from '../term/colors.js';
import { textWidth } from '../term/width.js';
import type { Canvas } from '../view/canvas.js';
import type { Menu } from '../view/menu.js';
import { drawScrollBar, scrollBarTarget, type ScrollState } from '../view/scroll.js';
import { View, type ViewOptions } from '../view/view.js';

export interface ListBaseOptions extends ViewOptions {
    title?: string;
    /** Command that Enter or a double click sends. Its data is the chosen item. */
    command?: Command;
    /** Shown while there is nothing in the list. */
    emptyText?: string;
}

/** Colours of a list, which looks different inside a dialog. */
export interface ListColors {
    text: Attr;
    strong: Attr;
    muted: Attr;
    heading: Attr;
    disabled: Attr;
    current: Attr;
    marked: Attr;
    divider: Attr;
}

/** Common part of lists, tables, trees and logs: rows, one of them current, that scroll and can be filtered. */
export abstract class ListBase extends View {
    command: Command;
    emptyText: string;
    /** Index of the current row, -1 when the list is empty. */
    protected row = 0;
    protected top = 0;
    #filterValue = '';
    #editingFilter = false;
    #barDrag = false;

    constructor(options: ListBaseOptions = {}) {
        super(options);
        this.title = options.title ?? '';
        this.command = options.command ?? '';
        this.emptyText = options.emptyText ?? '';
        this.focusable = true;
    }

    /** Number of rows after filtering. */
    protected abstract get count(): number;
    protected abstract drawRow(canvas: Canvas, index: number, y: number, colors: ListColors, attr: Attr | null): void;
    /** What the command of the list gets as data. */
    protected abstract itemAt(index: number): unknown;
    /** Text that typing a letter jumps to. */
    protected searchText(_index: number): string {
        return '';
    }

    /** Whether a row can be the current one. The others, such as headings, are passed over. */
    protected canSelect(_index: number): boolean {
        return true;
    }

    /** The nearest row that can be the current one: in the direction of `step` first, then in the other. -1 when there is none. */
    #nearest(index: number, step: 1 | -1): number {
        for (const direction of [step, -step]) {
            for (let i = index; i >= 0 && i < this.count; i += direction) {
                if (this.canSelect(i)) {
                    return i;
                }
            }
        }
        return -1;
    }

    /** Called when the filter has changed. */
    protected filterChanged(): void {}

    /** Rows at the top that do not scroll. */
    protected get headerRows(): number {
        return 0;
    }

    protected drawHeader(_canvas: Canvas, _colors: ListColors): void {}

    /** True for lists whose rows can be filtered. */
    protected get canFilter(): boolean {
        return true;
    }

    get filter(): string {
        return this.#filterValue;
    }

    /** Shows only rows that contain the text. */
    set filter(text: string) {
        if (text !== this.#filterValue) {
            this.#filterValue = text;
            this.filterChanged();
            this.row = 0;
            this.top = 0;
            this.settle();
        }
    }

    override minSize(): { width: number; height: number } {
        return { width: 20, height: 3 + this.headerRows };
    }

    protected get visibleRows(): number {
        const filterRow = this.#editingFilter || this.#filterValue ? 1 : 0;
        return Math.max(0, this.height - this.headerRows - filterRow);
    }

    /** Keeps the current row and the scroll position valid after a change. */
    protected settle(): void {
        this.row = this.count ? this.#nearest(clamp(this.row, 0, this.count - 1), 1) : -1;
        const visible = this.visibleRows;
        // Without a height nothing is visible yet, and there is no position that would show the row
        if (this.row >= 0 && visible > 0) {
            // The heading above the row comes along, as far as there is room for it
            let first = this.row;
            while (first > 0 && !this.canSelect(first - 1) && this.row - first + 1 < visible) {
                first--;
            }
            this.top = clamp(this.top, this.row - visible + 1, first);
        }
        this.top = clamp(this.top, 0, Math.max(0, this.count - visible));
        this.invalidate();
    }

    override layout(): void {
        this.settle();
    }

    protected moveTo(index: number): void {
        const next = this.count ? this.#nearest(clamp(index, 0, this.count - 1), index < this.row ? -1 : 1) : -1;
        if (next !== this.row) {
            this.row = next;
            this.settle();
            this.rowChanged();
        }
    }

    /** Called after the user or the program has moved to another row. */
    protected rowChanged(): void {}

    /** Enter or a double click on the current row. Returns false when there is nothing to do. */
    protected activate(): boolean {
        if (this.row < 0 || !this.command) {
            return false;
        }
        this.send(this.command, this.itemAt(this.row));
        return true;
    }

    override onKey(event: KeyEvent): boolean {
        if (this.#editingFilter) {
            return this.#filterKey(event);
        }
        const page = Math.max(1, this.visibleRows - 1);
        const targets: Record<string, number> = {
            Up: this.row - 1,
            Down: this.row + 1,
            PageUp: this.row - page,
            PageDown: this.row + page,
            Home: 0,
            End: this.count - 1
        };
        const target = targets[event.key];
        if (target !== undefined) {
            const before = this.row;
            this.moveTo(target);
            // At the ends of the list, Up and Down are free to leave it
            return this.row !== before || !(event.key === 'Up' || event.key === 'Down') || this.framed;
        }
        if (event.key === 'Enter') {
            return this.activate();
        }
        if (this.canFilter && (event.key === '/' || event.key === 'F7')) {
            return this.onCommand(cm.filter);
        }
        if (event.key === 'Esc' && this.#filterValue) {
            this.filter = '';
            return true;
        }
        return event.char !== '' && event.char !== ' ' && this.#jumpTo(event.char);
    }

    #jumpTo(letter: string): boolean {
        const wanted = letter.toLowerCase();
        for (let i = 1; i <= this.count; i++) {
            const index = (this.row + i) % this.count;
            if (this.canSelect(index) && this.searchText(index).toLowerCase().startsWith(wanted)) {
                this.moveTo(index);
                return true;
            }
        }
        return false;
    }

    #filterKey(event: KeyEvent): boolean {
        if (event.key === 'Enter' || event.key === 'Down' || event.key === 'Tab') {
            this.#editingFilter = false;
            this.settle();
        } else if (event.key === 'Esc') {
            this.#editingFilter = false;
            this.filter = '';
            this.settle();
        } else if (event.key === 'Backspace') {
            this.filter = [...this.#filterValue].slice(0, -1).join('');
        } else if (event.char) {
            this.filter += event.char;
        } else {
            return false;
        }
        return true;
    }

    override onPaste(text: string): boolean {
        if (this.#editingFilter) {
            this.filter += text.split('\n')[0] ?? '';
            return true;
        }
        return false;
    }

    override onCommand(command: Command): boolean {
        if (this.canFilter && (command === cm.filter || command === cm.find)) {
            this.#editingFilter = true;
            this.settle();
            return true;
        }
        return false;
    }

    override getCursor(): CursorState | null {
        return this.#editingFilter ? { x: textWidth(strings.filter) + 3 + textWidth(this.#filterValue), y: this.height - 1 } : null;
    }

    override getScroll(): ScrollState | null {
        const visible = this.visibleRows;
        return this.count > visible && visible > 0 ? { position: this.top, visible, total: this.count } : null;
    }

    override scrollTo(position: number): void {
        const visible = this.visibleRows;
        this.top = clamp(position, 0, Math.max(0, this.count - visible));
        // The current row stays on the screen
        const row = this.#nearest(clamp(this.row, this.top, this.top + visible - 1), this.row < this.top ? 1 : -1);
        if (row !== this.row) {
            this.row = row;
            this.rowChanged();
        }
        this.invalidate();
    }

    override onMouse(event: MouseEvent): boolean {
        if (event.action === 'wheel') {
            this.scrollTo(this.top + event.wheel * 3);
            return true;
        }
        if (event.action === 'up') {
            this.#barDrag = false;
            return false;
        }
        if (event.button !== 'left' && !(event.button === 'right' && event.action === 'down')) {
            return false;
        }
        const row = event.y - this.headerRows;
        const scroll = this.getScroll();
        if (scroll && !this.framed && (this.#barDrag || (event.action === 'down' && event.x === this.width - 1 && row >= 0))) {
            this.#barDrag = true;
            this.scrollTo(scrollBarTarget(row, this.visibleRows, scroll, event.action === 'drag'));
            return true;
        }
        if (row >= 0 && row < this.visibleRows && this.top + row < this.count && this.canSelect(this.top + row)) {
            this.moveTo(this.top + row);
            if (event.clicks === 2) {
                this.activate();
            }
        }
        return true;
    }

    /** The menu is for a row, so there is none on a heading: it would act on the row that was current before. */
    override contextMenuAt(_x: number, y: number): Menu | null {
        const row = y - this.headerRows;
        const index = this.top + row;
        return row >= 0 && row < this.visibleRows && index < this.count && !this.canSelect(index) ? null : this.contextMenu;
    }

    /** Shows which row is the current one while the focus is elsewhere. Only useful when something else depends on that row. */
    protected get marksRow(): boolean {
        return false;
    }

    protected colorsFor(canvas: Canvas): ListColors {
        const { colors, theme, pane } = canvas;
        if (pane === 'gray') {
            const { list } = theme;
            return {
                text: list.text,
                strong: list.value,
                muted: list.text,
                heading: list.value,
                disabled: list.disabled,
                current: list.current,
                marked: list.marked,
                divider: list.divider
            };
        }
        return { ...colors, divider: colors.frame };
    }

    draw(canvas: Canvas): void {
        const colors = this.colorsFor(canvas);
        canvas.clear(colors.text);
        this.drawHeader(canvas, colors);
        const scroll = this.getScroll();
        const ownBar = scroll && !this.framed;
        const width = this.width - (ownBar ? 1 : 0);
        const rows = canvas.sub({ x: 0, y: this.headerRows, width, height: this.visibleRows });
        if (!this.count) {
            const text = this.#filterValue ? strings.noMatches : this.emptyText || strings.noData;
            rows.text(1, 0, text, colors.muted, width - 2);
        }
        const focused = this.focused && !this.#editingFilter;
        const marked = this.marksRow || canvas.pane === 'gray';
        for (let y = 0; y < this.visibleRows && this.top + y < this.count; y++) {
            const index = this.top + y;
            const attr = index !== this.row ? null : focused ? colors.current : marked ? colors.marked : null;
            if (attr !== null && focused) {
                rows.fill(0, y, width, 1, attr);
            }
            this.drawRow(rows, index, y, colors, attr);
        }
        if (ownBar) {
            drawScrollBar(canvas, this.width - 1, this.headerRows, this.visibleRows, scroll);
        }
        if (this.#editingFilter || this.#filterValue) {
            this.#drawFilter(canvas);
        }
    }

    #drawFilter(canvas: Canvas): void {
        const y = this.height - 1;
        const { input } = canvas.theme;
        canvas.fill(0, y, this.width, 1, input.text);
        const x = canvas.text(1, y, `${strings.filter}: `, input.placeholder);
        canvas.text(x, y, this.#filterValue, input.text);
        canvas.textRight(this.width - 1, y, format('{count}', { count: this.count }), input.placeholder);
    }
}
