import type { Command } from '../core/commands.js';
import type { KeyEvent, MouseEvent } from '../core/events.js';
import { isHotkey, labelWidth, stripHot } from '../core/hot.js';
import type { Canvas } from '../view/canvas.js';
import { Menu } from '../view/menu.js';
import { Control, type ControlOptions } from './control.js';

/** One choice: a label, and the value it stands for. The value is the plain label when it is left out. */
export interface Choice<V = string> {
    label: string;
    value?: V;
    /** Text at the right edge. */
    note?: string;
    disabled?: boolean;
}

export type ChoiceInput<V = string> = string | Choice<V>;

interface FullChoice<V> extends Choice<V> {
    value: V;
}

function fullChoices<V>(choices: readonly ChoiceInput<V>[]): FullChoice<V>[] {
    return choices.map(item => {
        const choice = typeof item === 'string' ? { label: item } : item;
        return { ...choice, value: choice.value ?? (stripHot(choice.label) as V) };
    });
}

export interface ChoicesOptions<T, V> extends ControlOptions<T> {
    options: readonly ChoiceInput<V>[];
}

/** Common part of checkboxes and radio buttons: a list of marks and labels. */
abstract class Marks<T, V> extends Control<T> {
    readonly choices: FullChoice<V>[];
    protected index = 0;

    constructor(options: ChoicesOptions<T, V>) {
        super(options);
        this.choices = fullChoices(options.options);
        this.height = this.choices.length;
        this.width = this.minSize().width;
    }

    protected abstract mark(index: number): string;
    protected abstract choose(index: number): void;

    override minSize(): { width: number; height: number } {
        const width = Math.max(...this.choices.map(choice => labelWidth(choice.label) + (choice.note ? choice.note.length + 2 : 0)), 0);
        return { width: width + 6, height: this.choices.length };
    }

    private select(index: number): void {
        if (this.choices[index] && !this.choices[index].disabled) {
            this.index = index;
            this.choose(index);
        }
    }

    protected step(direction: number): boolean {
        let next = this.index + direction;
        while (this.choices[next]?.disabled) {
            next += direction;
        }
        if (!this.choices[next]) {
            return false;
        }
        this.index = next;
        this.invalidate();
        return true;
    }

    override onKey(event: KeyEvent): boolean {
        if (event.key === 'Up' || event.key === 'Down') {
            return this.step(event.key === 'Up' ? -1 : 1);
        }
        if (event.key === 'Space') {
            this.select(this.index);
            return true;
        }
        return false;
    }

    override onHotkey(key: string, withAlt: boolean): boolean {
        if (!this.canFocus) {
            return false;
        }
        const index = this.choices.findIndex(choice => isHotkey(key, choice.label, withAlt));
        if (index >= 0) {
            this.focus();
            this.select(index);
            return true;
        }
        return super.onHotkey(key, withAlt);
    }

    override onMouse(event: MouseEvent): boolean {
        if (event.action === 'down' && event.button === 'left') {
            this.select(event.y);
            return true;
        }
        return false;
    }

    draw(canvas: Canvas): void {
        const { list } = canvas.theme;
        canvas.clear(list.text);
        this.choices.forEach((choice, y) => {
            const off = this.disabled || choice.disabled;
            const current = this.focused && y === this.index;
            const text = off ? list.disabled : current ? list.focused : list.text;
            canvas.text(1, y, this.mark(y), text);
            canvas.label(5, y, choice.label, text, off ? list.disabled : list.hot);
            if (choice.note) {
                canvas.textRight(this.width - 1, y, choice.note, off ? list.disabled : list.value);
            }
        });
    }
}

/** Choices that can be switched on and off one by one. The value lists those that are on. */
export class CheckGroup<V = string> extends Marks<V[], V> {
    private chosen: Set<V>;

    constructor(options: ChoicesOptions<V[], V>) {
        super(options);
        this.chosen = new Set(options.value ?? []);
    }

    get value(): V[] {
        return this.choices.filter(choice => this.chosen.has(choice.value)).map(choice => choice.value);
    }

    set value(value: V[]) {
        this.chosen = new Set(value);
        this.invalidate();
    }

    protected override get isEmpty(): boolean {
        return this.chosen.size === 0;
    }

    protected mark(index: number): string {
        return this.chosen.has(this.choices[index].value) ? '[X]' : '[ ]';
    }

    protected choose(index: number): void {
        const { value } = this.choices[index];
        if (!this.chosen.delete(value)) {
            this.chosen.add(value);
        }
        this.changed();
    }
}

/** One switch. */
export class CheckBox extends Control<boolean> {
    private on: boolean;

    constructor(options: ControlOptions<boolean> = {}) {
        super(options);
        this.on = options.value ?? false;
        this.height = 1;
        this.width = this.minSize().width;
    }

    get value(): boolean {
        return this.on;
    }

    set value(value: boolean) {
        this.on = Boolean(value);
        this.invalidate();
    }

    // A required switch has to be on, as in "I accept the terms"
    protected override get isEmpty(): boolean {
        return !this.on;
    }

    override minSize(): { width: number; height: number } {
        return { width: labelWidth(this.label) + 6, height: 1 };
    }

    private toggle(): void {
        this.on = !this.on;
        this.changed();
    }

    override onKey(event: KeyEvent): boolean {
        if (event.key === 'Space') {
            this.toggle();
            return true;
        }
        return false;
    }

    override onHotkey(key: string, withAlt: boolean): boolean {
        if (super.onHotkey(key, withAlt)) {
            this.toggle();
            return true;
        }
        return false;
    }

    override onMouse(event: MouseEvent): boolean {
        if (event.action === 'down' && event.button === 'left') {
            this.toggle();
            return true;
        }
        return false;
    }

    draw(canvas: Canvas): void {
        const { list } = canvas.theme;
        const text = this.disabled ? list.disabled : this.focused ? list.focused : list.text;
        canvas.clear(text);
        canvas.text(1, 0, this.on ? '[X]' : '[ ]', text);
        canvas.label(5, 0, this.label, text, this.disabled ? list.disabled : list.hot);
    }
}

/** Choices of which exactly one is on. */
export class RadioGroup<V = string> extends Marks<V, V> {
    private chosen: number;

    constructor(options: ChoicesOptions<V, V>) {
        super(options);
        this.chosen = 0;
        if (options.value !== undefined) {
            this.value = options.value;
        }
    }

    get value(): V {
        return this.choices[this.chosen]?.value;
    }

    set value(value: V) {
        const index = this.choices.findIndex(choice => choice.value === value);
        this.chosen = Math.max(0, index);
        this.index = this.chosen;
        this.invalidate();
    }

    protected mark(index: number): string {
        return index === this.chosen ? '(•)' : '( )';
    }

    protected choose(index: number): void {
        if (this.chosen !== index) {
            this.chosen = index;
            this.changed();
        }
        this.invalidate();
    }

    // The arrows move the choice along, as in every dialog since the first ones
    protected override step(direction: number): boolean {
        if (!super.step(direction)) {
            return false;
        }
        this.choose(this.index);
        return true;
    }
}

/** A field that shows one choice and opens a list of all of them. */
export class ComboBox<V = string> extends Control<V> {
    choices: FullChoice<V>[];
    private chosen = -1;

    constructor(options: ChoicesOptions<V, V>) {
        super(options);
        this.choices = fullChoices(options.options);
        this.height = 1;
        this.value = options.value ?? this.choices[0]?.value ?? (undefined as V);
    }

    get value(): V {
        return this.choices[this.chosen]?.value;
    }

    set value(value: V) {
        this.chosen = this.choices.findIndex(choice => choice.value === value);
        this.invalidate();
    }

    setOptions(options: readonly ChoiceInput<V>[]): void {
        const { value } = this;
        this.choices = fullChoices(options);
        this.value = value;
    }

    override minSize(): { width: number; height: number } {
        return { width: Math.max(...this.choices.map(choice => labelWidth(choice.label)), 4) + 5, height: 1 };
    }

    private pick(index: number): void {
        if (this.choices[index] && !this.choices[index].disabled && index !== this.chosen) {
            this.chosen = index;
            this.changed();
        }
    }

    /** Opens the list. */
    open(): void {
        const menu = new Menu();
        this.choices.forEach((choice, i) =>
            menu.item(choice.label, 'pick', '', { data: i, enabled: () => !choice.disabled, checked: () => i === this.chosen })
        );
        const { x, y } = this.toScreen(0, 1);
        this.app?.openMenu(menu, x, y);
    }

    override onCommand(command: Command, data?: unknown): boolean {
        if (command === 'pick' && typeof data === 'number') {
            this.pick(data);
            return true;
        }
        return false;
    }

    override onKey(event: KeyEvent): boolean {
        if (event.key === 'Space' || event.key === 'Alt+Down' || event.key === 'Down') {
            this.open();
            return true;
        }
        if (event.char) {
            const letter = event.char.toLowerCase();
            const starts = (i: number): boolean =>
                stripHot(this.choices[i]?.label ?? '')
                    .toLowerCase()
                    .startsWith(letter);
            const order = this.choices.map((_, i) => (this.chosen + 1 + i) % this.choices.length);
            const index = order.find(starts);
            if (index !== undefined) {
                this.pick(index);
                return true;
            }
        }
        return false;
    }

    override onMouse(event: MouseEvent): boolean {
        if (event.action === 'down' && event.button === 'left') {
            this.open();
            return true;
        }
        return false;
    }

    draw(canvas: Canvas): void {
        const { input } = canvas.theme;
        const text = this.disabled ? input.disabled : this.focused ? input.selected : input.text;
        const width = this.width - 3;
        canvas.fill(0, 0, width, 1, this.disabled ? input.disabled : input.text);
        const label = stripHot(this.choices[this.chosen]?.label ?? '');
        canvas.text(1, 0, label, text, width - 2);
        canvas.put(width, 0, '▐', input.arrowSide);
        canvas.put(width + 1, 0, '↓', input.arrow);
        canvas.put(width + 2, 0, '▌', input.arrowSide);
    }
}
