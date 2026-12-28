import type { Command } from '../core/commands.js';
import type { KeyEvent, MouseEvent } from '../core/events.js';
import { clamp } from '../core/geometry.js';
import type { CursorState } from '../screen/renderer.js';
import { glyphs } from '../term/width.js';
import type { Canvas } from '../view/canvas.js';
import { drawScrollBar, scrollBarTarget, type ScrollState } from '../view/scroll.js';
import { Control, editCommand, editKey, type ControlOptions } from './control.js';
import { TextEdit } from './text-edit.js';

export interface MemoOptions extends ControlOptions<string> {
    maxLength?: number;
    readOnly?: boolean;
}

/** One line on the screen: a part of the text. */
interface VisualLine {
    from: number;
    to: number;
}

/** A field for text with several lines. Long lines wrap. */
export class Memo extends Control<string> {
    readOnly: boolean;
    private edit: TextEdit;
    private top = 0;
    private wish: number | null = null;
    private cache: { text: string; width: number; lines: VisualLine[] } | null = null;

    constructor(options: MemoOptions = {}) {
        super(options);
        this.readOnly = options.readOnly ?? false;
        this.edit = new TextEdit(true, options.maxLength);
        this.edit.set(options.value ?? '');
    }

    get value(): string {
        return this.edit.text;
    }

    set value(value: string) {
        this.edit.set(String(value ?? ''));
        this.top = 0;
        this.invalidate();
    }

    override minSize(): { width: number; height: number } {
        return { width: 20, height: 3 };
    }

    private get textWidth(): number {
        return Math.max(2, this.width - 2);
    }

    /** Breaks the text into the lines of the screen, after spaces where possible. */
    private get lines(): VisualLine[] {
        const { value: text, textWidth: width } = this;
        if (this.cache?.text === text && this.cache.width === width) {
            return this.cache.lines;
        }
        const lines: VisualLine[] = [];
        let offset = 0;
        for (const paragraph of text.split('\n')) {
            let from = offset;
            let position = offset;
            let used = 0;
            let breakAt = -1;
            let usedAtBreak = 0;
            for (const glyph of glyphs(paragraph)) {
                if (used + glyph.width > width) {
                    const end = breakAt > from ? breakAt : position;
                    lines.push({ from, to: end });
                    used -= breakAt > from ? usedAtBreak : used;
                    from = end;
                    breakAt = -1;
                }
                position += glyph.text.length;
                used += glyph.width;
                if (glyph.text === ' ') {
                    breakAt = position;
                    usedAtBreak = used;
                }
            }
            lines.push({ from, to: offset + paragraph.length });
            offset += paragraph.length + 1;
        }
        this.cache = { text, width, lines };
        return lines;
    }

    private lineOf(position: number): number {
        const { lines } = this;
        const index = lines.findLastIndex(line => line.from <= position);
        return Math.max(0, index);
    }

    private columnOf(position: number): number {
        const line = this.lines[this.lineOf(position)];
        return glyphs(this.value.slice(line.from, position)).reduce((sum, glyph) => sum + glyph.width, 0);
    }

    private positionAt(row: number, column: number): number {
        const { lines } = this;
        const index = clamp(row, 0, lines.length - 1);
        const line = lines[index];
        let [used, position] = [0, line.from];
        for (const glyph of glyphs(this.value.slice(line.from, line.to))) {
            if (used + glyph.width / 2 > column) {
                break;
            }
            used += glyph.width;
            position += glyph.text.length;
        }
        // The end of a wrapped line is the start of the next one, so the cursor stays one character before it
        const wrapped = position === line.to && lines[index + 1]?.from === line.to;
        return wrapped && position > line.from ? position - 1 : position;
    }

    private moveRows(rows: number, select: boolean): void {
        this.wish ??= this.columnOf(this.edit.cursor);
        const wish = this.wish;
        this.edit.moveTo(this.positionAt(this.lineOf(this.edit.cursor) + rows, wish), select);
        this.wish = wish;
    }

    override onKey(event: KeyEvent): boolean {
        const { shift } = event;
        const name = event.key.replace('Shift+', '');
        const rows: Record<string, number> = { Up: -1, Down: 1, PageUp: 1 - this.height, PageDown: this.height - 1 };
        if (name in rows) {
            this.moveRows(rows[name], shift);
            this.reveal();
            return true;
        }
        this.wish = null;
        const line = this.lines[this.lineOf(this.edit.cursor)];
        const targets: Record<string, number> = { Home: line.from, End: line.to, 'Ctrl+Home': 0, 'Ctrl+End': this.value.length };
        const target = targets[name];
        if (target !== undefined) {
            this.edit.moveTo(target, shift);
        } else if (event.key === 'Enter' && !this.readOnly) {
            this.edit.insert('\n');
            this.changed();
        } else if (this.readOnly && (event.char || /Backspace|Delete|Ctrl\+[XVZY]/.test(event.key))) {
            return false;
        } else if (!editKey(this.edit, event, { command: command => this.send(command), changed: () => this.changed() })) {
            return false;
        }
        this.reveal();
        return true;
    }

    override onCommand(command: Command): boolean {
        const handled = editCommand(this, this.edit, command, false, () => this.changed());
        if (handled) {
            this.reveal();
        }
        return handled;
    }

    override onPaste(text: string): boolean {
        if (!this.readOnly && this.edit.insert(text)) {
            this.changed();
            this.reveal();
        }
        return true;
    }

    private reveal(): void {
        const line = this.lineOf(this.edit.cursor);
        this.top = clamp(this.top, line - this.height + 1, line);
        this.invalidate();
    }

    override layout(): void {
        this.reveal();
    }

    override getScroll(): ScrollState | null {
        const total = this.lines.length;
        return total > this.height ? { position: this.top, visible: this.height, total } : null;
    }

    override scrollTo(position: number): void {
        this.top = clamp(position, 0, Math.max(0, this.lines.length - this.height));
        this.invalidate();
    }

    override onMouse(event: MouseEvent): boolean {
        const scroll = this.getScroll();
        if (event.action === 'wheel') {
            this.scrollTo(this.top + event.wheel * 3);
            return true;
        }
        if (event.button !== 'left' || (event.action !== 'down' && event.action !== 'drag')) {
            return false;
        }
        if (scroll && !this.framed && event.x >= this.width - 1) {
            this.scrollTo(scrollBarTarget(event.y, this.height, scroll, event.action === 'drag'));
            return true;
        }
        const position = this.positionAt(event.y + this.top, event.x - 1);
        this.wish = null;
        if (event.clicks === 2) {
            this.edit.selectWord(position);
        } else {
            this.edit.moveTo(position, event.action === 'drag' || event.shift);
        }
        this.reveal();
        return true;
    }

    override getCursor(): CursorState | null {
        const { cursor } = this.edit;
        const row = this.lineOf(cursor) - this.top;
        return row >= 0 && row < this.height ? { x: 1 + this.columnOf(cursor), y: row } : null;
    }

    draw(canvas: Canvas): void {
        const { input } = canvas.theme;
        const text = this.disabled ? input.disabled : input.text;
        canvas.clear(text);
        const { from, to } = this.edit.selection;
        this.lines.slice(this.top, this.top + this.height).forEach((line, y) => {
            let [x, position] = [1, line.from];
            for (const glyph of glyphs(this.value.slice(line.from, line.to))) {
                const selected = this.focused && position >= from && position < to;
                canvas.put(x, y, glyph.text, selected ? input.selected : text, glyph.width);
                x += glyph.width;
                position += glyph.text.length;
            }
        });
        const scroll = this.getScroll();
        if (scroll && !this.framed) {
            drawScrollBar(canvas, this.width - 1, 0, this.height, scroll);
        }
    }
}
