import type { Command } from '../core/commands.js';
import type { MouseEvent } from '../core/events.js';
import { labelWidth } from '../core/hot.js';
import { normalizeKey } from '../core/keys.js';
import type { Canvas } from './canvas.js';
import { View } from './view.js';

export interface StatusItem {
    label: string;
    command: Command;
    key: string;
    data?: unknown;
}

/** The bottom line: the most useful keys, which can also be clicked, or a hint about what is highlighted. */
export class StatusLine extends View {
    readonly items: StatusItem[] = [];

    /** Adds an item. The part between tildes is taken as its key when no key is given: `~F2~ Save`. */
    item(label: string, command: Command, key?: string, data?: unknown): this {
        const marked = /~([^~]+)~/.exec(label)?.[1] ?? '';
        this.items.push({ label, command, key: normalizeKey(key ?? marked), data });
        return this;
    }

    findKey(key: string): StatusItem | null {
        return this.items.find(item => item.key === key) ?? null;
    }

    /** The items that fit, with their positions. Those at the right are left out first. */
    private get shown(): { item: StatusItem; x: number; width: number }[] {
        const list: { item: StatusItem; x: number; width: number }[] = [];
        let x = 1;
        for (const item of this.items) {
            const width = labelWidth(item.label) + 2;
            if (x + width > this.width) {
                break;
            }
            list.push({ item, x, width });
            x += width;
        }
        return list;
    }

    override onMouse(event: MouseEvent): boolean {
        if (event.action !== 'down') {
            return false;
        }
        const hit = this.shown.find(({ x, width }) => event.x >= x && event.x < x + width);
        if (hit && this.app?.isEnabled(hit.item.command)) {
            this.app.execute(hit.item.command, hit.item.data);
        }
        return true;
    }

    draw(canvas: Canvas): void {
        const colors = canvas.theme.menu;
        canvas.clear(colors.text);
        const hint = this.app?.hint;
        if (hint) {
            canvas.text(2, 0, hint, colors.text, this.width - 3);
            return;
        }
        for (const { item, x } of this.shown) {
            const enabled = this.app?.isEnabled(item.command) ?? true;
            canvas.label(x + 1, 0, item.label, enabled ? colors.text : colors.disabled, enabled ? colors.hot : colors.disabled);
        }
    }
}
