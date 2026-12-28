import type { Command } from '../core/commands.js';
import type { KeyEvent, MouseEvent } from '../core/events.js';
import { isHotkey, labelWidth } from '../core/hot.js';
import type { Canvas } from '../view/canvas.js';
import { View, type ViewOptions } from '../view/view.js';

export interface ButtonOptions extends ViewOptions {
    /** Enter presses this button from anywhere in the dialog. */
    default?: boolean;
    data?: unknown;
    /** Called instead of sending the command. */
    onPress?: () => unknown;
}

/** A green button with a shadow. Pressing it sends a command. */
export class Button extends View {
    label: string;
    command: Command;
    isDefault: boolean;
    data: unknown;
    onPress: (() => unknown) | null;
    private pressed = false;

    constructor(label: string, command: Command = '', options: ButtonOptions = {}) {
        super(options);
        this.label = label;
        this.command = command;
        this.isDefault = options.default ?? false;
        this.data = options.data;
        this.onPress = options.onPress ?? null;
        this.focusable = true;
        const { width, height } = this.minSize();
        this.width = width;
        this.height = height;
    }

    private get available(): boolean {
        return !this.disabled && (!this.command || (this.app?.isEnabled(this.command) ?? true));
    }

    override get canFocus(): boolean {
        return super.canFocus && this.available;
    }

    /** One column and one row more than the button itself, for the shadow. */
    override minSize(): { width: number; height: number } {
        return { width: Math.max(10, labelWidth(this.label) + 4) + 1, height: 2 };
    }

    /** Presses the button as the user would. */
    press(): void {
        if (!this.available) {
            return;
        }
        if (this.onPress) {
            this.app?.guard(this.onPress);
        } else {
            this.send(this.command, this.data);
        }
    }

    private flash(): void {
        this.pressed = true;
        this.invalidate();
        this.app?.after(80, () => {
            this.pressed = false;
            this.invalidate();
        });
        this.press();
    }

    override onKey(event: KeyEvent): boolean {
        if (event.key === 'Enter' || event.key === 'Space') {
            this.flash();
            return true;
        }
        return false;
    }

    override onHotkey(key: string, withAlt: boolean): boolean {
        if (this.available && isHotkey(key, this.label, withAlt)) {
            this.focus();
            this.flash();
            return true;
        }
        return false;
    }

    override onMouse(event: MouseEvent): boolean {
        if (event.button !== 'left' || !this.available) {
            return false;
        }
        const inside = event.x >= 0 && event.y === 0 && event.x < this.width - 1;
        if (event.action === 'down' || event.action === 'drag') {
            this.pressed = inside;
            this.invalidate();
            return inside || event.action === 'drag';
        }
        if (event.action === 'up' && this.pressed) {
            this.pressed = false;
            this.invalidate();
            this.press();
            return true;
        }
        return false;
    }

    draw(canvas: Canvas): void {
        const { button } = canvas.theme;
        const { available, focused } = this;
        const text = !available ? button.disabled : focused ? button.focused : this.isDefault ? button.default : button.text;
        const width = this.width - 1;
        const shift = this.pressed ? 1 : 0;
        canvas.fill(shift, 0, width, 1, text);
        canvas.label(shift + Math.max(0, (width - labelWidth(this.label)) >> 1), 0, this.label, text, available ? button.hot : button.disabled);
        if (!this.pressed) {
            canvas.put(width, 0, '▄', button.shadow);
            canvas.fill(1, 1, width, 1, button.shadow, '▀');
        }
    }
}
