import type { Command } from '../core/commands.js';
import type { KeyEvent, MouseEvent } from '../core/events.js';
import { format, strings } from '../core/strings.js';
import { glyphs, textWidth } from '../term/width.js';
import type { CursorState } from '../screen/renderer.js';
import type { Canvas } from '../view/canvas.js';
import { Menu } from '../view/menu.js';
import { Control, editCommand, editKey, type ControlOptions } from './control.js';
import { TextEdit } from './text-edit.js';

export type InputKind = 'text' | 'email' | 'url' | 'number' | 'integer';

export interface InputOptions extends ControlOptions<string> {
    /** Checks the form of the value. */
    kind?: InputKind;
    /** Shows dots instead of the text. */
    password?: boolean;
    placeholder?: string;
    minLength?: number;
    maxLength?: number;
    /** Limits for the kinds `number` and `integer`. */
    min?: number;
    max?: number;
    /** Earlier values, offered by an arrow at the right side. Accepted values are added to it. */
    history?: string[];
}

const PATTERNS: Partial<Record<InputKind, { pattern: RegExp; message: 'invalidEmail' | 'invalidUrl' | 'invalidNumber' | 'invalidInteger' }>> = {
    email: { pattern: /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/, message: 'invalidEmail' },
    url: { pattern: /^https?:\/\/[^\s/]+/i, message: 'invalidUrl' },
    number: { pattern: /^[+-]?(\d+(\.\d*)?|\.\d+)$/, message: 'invalidNumber' },
    integer: { pattern: /^[+-]?\d+$/, message: 'invalidInteger' }
};

const HISTORY_SIZE = 20;

/** A field for one line of text. */
export class Input extends Control<string> {
    kind: InputKind;
    password: boolean;
    placeholder: string;
    minLength: number;
    min: number;
    max: number;
    readonly history: string[] | null;
    private edit: TextEdit;
    private scroll = 0;

    constructor(options: InputOptions = {}) {
        super(options);
        this.kind = options.kind ?? 'text';
        this.password = options.password ?? false;
        this.placeholder = options.placeholder ?? '';
        this.minLength = options.minLength ?? 0;
        this.min = options.min ?? -Infinity;
        this.max = options.max ?? Infinity;
        this.history = options.history ?? null;
        this.edit = new TextEdit(false, options.maxLength);
        this.edit.set(options.value ?? '');
        this.height = 1;
    }

    get value(): string {
        return this.edit.text;
    }

    set value(value: string) {
        this.edit.set(String(value ?? ''));
        this.scroll = 0;
        this.invalidate();
    }

    get maxLength(): number {
        return this.edit.maxLength;
    }

    selectAll(): void {
        this.edit.selectAll();
        this.invalidate();
    }

    override minSize(): { width: number; height: number } {
        return { width: 12, height: 1 };
    }

    // The arrow of the history takes three columns
    private get fieldWidth(): number {
        return this.width - (this.history ? 3 : 0);
    }

    override validate(): string | null {
        const problem = super.validate();
        const { value } = this;
        if (problem || value === '') {
            return problem;
        }
        const field = this.fieldName;
        const rule = PATTERNS[this.kind];
        if (rule && !rule.pattern.test(value.trim())) {
            return format(strings[rule.message], { field });
        }
        if (value.length < this.minLength) {
            return format(strings.tooShort, { field, count: this.minLength });
        }
        if (this.kind === 'number' || this.kind === 'integer') {
            if (Number(value) < this.min) {
                return format(strings.tooLow, { field, limit: this.min });
            }
            if (Number(value) > this.max) {
                return format(strings.tooHigh, { field, limit: this.max });
            }
        }
        return null;
    }

    /** Adds the present value to the history. Dialogs do it when they are accepted. */
    remember(): void {
        const { history, value } = this;
        if (history && value && !this.password) {
            const index = history.indexOf(value);
            if (index >= 0) {
                history.splice(index, 1);
            }
            history.unshift(value);
            history.splice(HISTORY_SIZE);
        }
    }

    override onFocus(focused: boolean): void {
        // Entering a field selects its text, so that typing replaces it
        if (focused) {
            this.edit.selectAll();
        } else {
            this.edit.moveTo(this.edit.cursor);
        }
    }

    override onKey(event: KeyEvent): boolean {
        if (event.key === 'Home' || event.key === 'Shift+Home') {
            this.edit.moveTo(0, event.shift);
        } else if (event.key === 'End' || event.key === 'Shift+End') {
            this.edit.moveTo(this.value.length, event.shift);
        } else if (this.history?.length && (event.key === 'Down' || event.key === 'Alt+Down')) {
            this.openHistory();
        } else if (!editKey(this.edit, event, { command: command => this.send(command), changed: () => this.changed() })) {
            return false;
        }
        this.invalidate();
        return true;
    }

    override onCommand(command: Command, data?: unknown): boolean {
        if (command === 'history' && typeof data === 'string') {
            this.value = data;
            this.changed();
            return true;
        }
        return editCommand(this, this.edit, command, this.password, () => this.changed());
    }

    override onPaste(text: string): boolean {
        if (this.edit.insert(text.replace(/\n+$/, ''))) {
            this.changed();
        }
        return true;
    }

    /** Shows the earlier values. */
    openHistory(): void {
        const menu = new Menu();
        this.history?.forEach(value => menu.item(value.replace(/~/g, '-'), 'history', '', { data: value }));
        const { x, y } = this.toScreen(0, 1);
        this.app?.openMenu(menu, x, y);
    }

    private get display(): string {
        return this.password ? '•'.repeat(glyphs(this.value).length) : this.value;
    }

    /** Column of a position in the text. */
    private columnOf(position: number): number {
        const before = this.value.slice(0, position);
        return this.password ? glyphs(before).length : textWidth(before);
    }

    private positionAt(column: number): number {
        let [used, position] = [0, 0];
        for (const glyph of glyphs(this.value)) {
            const width = this.password ? 1 : glyph.width;
            if (used + width / 2 > column) {
                break;
            }
            used += width;
            position += glyph.text.length;
        }
        return position;
    }

    override onMouse(event: MouseEvent): boolean {
        if (event.button !== 'left' || (event.action !== 'down' && event.action !== 'drag')) {
            return false;
        }
        if (event.action === 'down' && this.history && event.x >= this.fieldWidth) {
            this.openHistory();
            return true;
        }
        const position = this.positionAt(event.x - 1 + this.scroll);
        if (event.clicks === 2 && !this.password) {
            this.edit.selectWord(position);
        } else {
            this.edit.moveTo(position, event.action === 'drag' || event.shift);
        }
        this.invalidate();
        return true;
    }

    // Keeps the cursor inside the field
    private adjustScroll(): void {
        const column = this.columnOf(this.edit.cursor);
        const room = Math.max(1, this.fieldWidth - 2);
        if (column < this.scroll) {
            this.scroll = column;
        } else if (column > this.scroll + room) {
            this.scroll = column - room;
        }
        this.scroll = Math.max(0, Math.min(this.scroll, Math.max(0, textWidth(this.display) - room)));
    }

    override getCursor(): CursorState | null {
        this.adjustScroll();
        return { x: 1 + this.columnOf(this.edit.cursor) - this.scroll, y: 0 };
    }

    draw(canvas: Canvas): void {
        const { input } = canvas.theme;
        const width = this.fieldWidth;
        const text = this.disabled ? input.disabled : input.text;
        this.adjustScroll();
        canvas.fill(0, 0, width, 1, text);
        const field = canvas.clipped({ x: 1, y: 0, width: Math.max(0, width - 1), height: 1 });
        if (!this.value && this.placeholder && !this.focused) {
            field.text(1, 0, this.placeholder, input.placeholder);
        } else {
            field.text(1 - this.scroll, 0, this.display, text);
        }
        const { from, to } = this.edit.selection;
        if (this.focused && from !== to) {
            for (let column = this.columnOf(from); column < this.columnOf(to); column++) {
                field.recolor(1 + column - this.scroll, 0, input.selected);
            }
        }
        if (this.scroll > 0) {
            canvas.put(0, 0, '◄', input.placeholder);
        }
        if (textWidth(this.display) - this.scroll > width - 1) {
            canvas.put(width - 1, 0, '►', input.placeholder);
        }
        if (this.history) {
            canvas.put(width, 0, '▐', input.arrowSide);
            canvas.put(width + 1, 0, '↓', input.arrow);
            canvas.put(width + 2, 0, '▌', input.arrowSide);
        }
    }
}
