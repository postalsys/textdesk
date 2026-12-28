import { Button } from '../controls/button.js';
import { Input } from '../controls/input.js';
import { Control } from '../controls/control.js';
import { cm, type Command } from '../core/commands.js';
import type { KeyEvent } from '../core/events.js';
import { strings } from '../core/strings.js';
import type { View } from '../view/view.js';
import { Window, type WindowOptions } from '../view/window.js';
import { StatusLine } from '../view/status-line.js';

/** A window that asks for something. OK and Cancel close it, Enter presses the default button and Esc cancels. */
export class Dialog extends Window {
    /** Shows a message about a wrong value. Set by the message box module. */
    static report: (dialog: Dialog, message: string) => Promise<void> = async () => {};
    private reporting = false;

    constructor(options: WindowOptions = {}) {
        super({ zoomable: false, resizable: false, ...options });
        this.pane = options.pane ?? 'gray';
        this.status = new StatusLine()
            .item(`~F1~ ${strings.help}`, cm.help)
            .item(`~Tab~ ${strings.nextField}`, 'nextField')
            .item(`~Esc~ ${strings.cancel}`, cm.cancel);
    }

    /** The controls of the dialog, also those in groups. */
    get controls(): Control<unknown>[] {
        return this.children.filter(child => child instanceof Control) as Control<unknown>[];
    }

    /** Values of all named controls. */
    getValues(): Record<string, unknown> {
        return Object.fromEntries(this.controls.filter(control => control.name).map(control => [control.name, control.value]));
    }

    setValues(values: Readonly<Record<string, unknown>>): void {
        for (const control of this.controls) {
            if (control.name in values) {
                control.value = values[control.name];
            }
        }
    }

    /** Checks the controls in order. The first one with a problem gets the focus, and its message is returned. */
    validate(): string | null {
        for (const control of this.controls) {
            const problem = control.visible && !control.disabled ? control.validate() : null;
            if (problem) {
                control.focus();
                return problem;
            }
        }
        return null;
    }

    /** Closes the dialog when its values are fine. */
    async accept(result: Command = cm.ok): Promise<void> {
        const problem = this.validate();
        if (problem) {
            if (!this.reporting) {
                this.reporting = true;
                await Dialog.report(this, problem);
                this.reporting = false;
            }
            return;
        }
        for (const control of this.controls) {
            if (control instanceof Input) {
                control.remember();
            }
        }
        this.close(result);
    }

    override onCommand(command: Command, data?: unknown): boolean {
        switch (command) {
            case cm.ok:
            case cm.yes:
                this.app?.guard(() => this.accept(command));
                return true;
            case cm.cancel:
            case cm.no:
                this.close(command);
                return true;
            case cm.close:
                this.close(cm.cancel);
                return true;
            case 'nextField':
                this.focusNext(1);
                return true;
            default:
                return super.onCommand(command) || this.onDialogCommand(command, data);
        }
    }

    /** For commands of buttons in a dialog of your own. Return true when the command was used. */
    onDialogCommand(_command: Command, _data?: unknown): boolean {
        return false;
    }

    private get defaultButton(): Button | null {
        return (this.children.find(child => child instanceof Button && child.isDefault) as Button | undefined) ?? null;
    }

    override onKey(event: KeyEvent): boolean {
        switch (event.key) {
            case 'Esc':
                this.send(cm.cancel);
                return true;
            case 'Enter':
                if (this.defaultButton) {
                    this.defaultButton.press();
                    return true;
                }
                return false;
            case 'Down':
            case 'Right':
                return this.focusNext(1);
            case 'Up':
            case 'Left':
                return this.focusNext(-1);
            default:
        }
        // Letters work as hotkeys with Alt everywhere, and alone where the focus is not on a text field
        const letter = /^Alt\+(.+)$/.test(event.key) || event.char !== '';
        if (letter && this.onHotkey(event.key, event.alt)) {
            return true;
        }
        return super.onKey(event);
    }

    /** Adds buttons in one row, centred, and returns them. */
    addButtons(y: number, buttons: readonly Button[]): Button[] {
        const gap = 2;
        const width = buttons.reduce((sum, button) => sum + button.width, 0) + gap * (buttons.length - 1);
        let x = Math.max(2, Math.floor((this.width - width) / 2));
        for (const button of buttons) {
            this.add(button, x, y, button.width, button.height);
            x += button.width + gap;
        }
        return [...buttons];
    }

    /** Makes the focus start at this view. */
    startAt(view: View): this {
        this.setCurrent(view);
        return this;
    }
}
