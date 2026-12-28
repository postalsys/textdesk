import { cm, type Command } from '../core/commands.js';
import type { KeyEvent } from '../core/events.js';
import { isHotkey, stripHot } from '../core/hot.js';
import { format, strings } from '../core/strings.js';
import { View, type ViewOptions } from '../view/view.js';
import type { TextEdit } from './text-edit.js';

export interface ControlOptions<T> extends ViewOptions {
    /** Label with the highlighted letter between tildes. Shown by a `Label` that points here, and used in messages. */
    label?: string;
    value?: T;
    required?: boolean;
    /** Returns a message when the value is not acceptable, or null. */
    validate?: (value: T) => string | null;
    /** Called after the user has changed the value. */
    onChange?: (value: T) => void;
}

/** A view that holds a value the user can change. */
export abstract class Control<T> extends View {
    label: string;
    required: boolean;
    onChange: ((value: T) => void) | null;
    private check: ((value: T) => string | null) | null;

    constructor(options: ControlOptions<T> = {}) {
        super(options);
        this.focusable = true;
        this.label = options.label ?? '';
        this.required = options.required ?? false;
        this.check = options.validate ?? null;
        this.onChange = options.onChange ?? null;
    }

    abstract get value(): T;
    abstract set value(value: T);

    /** Name of the field in messages. */
    protected get fieldName(): string {
        return stripHot(this.label) || this.name;
    }

    protected get isEmpty(): boolean {
        const { value } = this;
        return value === '' || value === null || value === undefined;
    }

    /** Returns what is wrong with the value, or null. Dialogs ask before they close with OK. */
    validate(): string | null {
        if (this.required && this.isEmpty) {
            return format(strings.required, { field: this.fieldName });
        }
        return this.check?.(this.value) ?? null;
    }

    protected changed(): void {
        this.onChange?.(this.value);
        this.invalidate();
    }

    /** Jumps to the control. */
    override onHotkey(key: string, withAlt: boolean): boolean {
        if (this.canFocus && this.label && isHotkey(key, this.label, withAlt)) {
            this.focus();
            return true;
        }
        return false;
    }
}

/** What the usual editing keys do to a text. Returns false for other keys. */
export function editKey(edit: TextEdit, event: KeyEvent, actions: { command: (command: Command) => void; changed: () => void }): boolean {
    const { shift, ctrl, alt } = event;
    const name = event.key.replace(/^(Ctrl\+)?(Alt\+)?(Shift\+)?/, '');
    // Alt and an arrow moves by words on a Mac, Ctrl and an arrow elsewhere
    const word = ctrl || alt;
    if (name === 'Left' || name === 'Right') {
        edit.move(name === 'Left' ? -1 : 1, word, shift);
        return true;
    }
    if (name === 'Backspace' || name === 'Delete') {
        if (edit.delete(name === 'Backspace' ? -1 : 1, word)) {
            actions.changed();
        }
        return true;
    }
    const commands: Record<string, Command> = {
        'Ctrl+C': cm.copy,
        'Ctrl+Insert': cm.copy,
        'Ctrl+X': cm.cut,
        'Shift+Delete': cm.cut,
        'Ctrl+V': cm.paste,
        'Shift+Insert': cm.paste,
        'Ctrl+Z': cm.undo,
        'Ctrl+Y': cm.redo,
        'Ctrl+Shift+Z': cm.redo,
        'Ctrl+A': cm.selectAll
    };
    const command = commands[event.key];
    if (command === cm.copy && !edit.selected) {
        // Without a selection there is nothing to copy, and Ctrl+C keeps its meaning in the application
        return false;
    }
    if (command) {
        actions.command(command);
        return true;
    }
    if (event.char) {
        if (edit.insert(event.char)) {
            actions.changed();
        }
        return true;
    }
    return false;
}

/** Runs an editing command. Returns true when it was one, and tells through `changed` that the text is different. */
export function editCommand(view: View, edit: TextEdit, command: Command, secret: boolean, changed: () => void): boolean {
    switch (command) {
        case cm.copy:
        case cm.cut:
            // A hidden password must not leave the field by accident
            if (edit.selected && !secret) {
                view.app?.copy(edit.selected);
                if (command === cm.cut) {
                    edit.delete(-1);
                    changed();
                }
            }
            return true;
        case cm.paste:
            void view.app?.paste();
            return true;
        case cm.undo:
        case cm.redo:
            if (command === cm.undo ? edit.undo() : edit.redo()) {
                changed();
            }
            return true;
        case cm.selectAll:
            edit.selectAll();
            view.invalidate();
            return true;
        default:
            return false;
    }
}
