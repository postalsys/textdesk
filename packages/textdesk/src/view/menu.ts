import type { Command } from '../core/commands.js';
import type { KeyEvent, MouseEvent } from '../core/events.js';
import { clamp } from '../core/geometry.js';
import { hotkeyOf, isHotkey, labelWidth } from '../core/hot.js';
import { normalizeKey } from '../core/keys.js';
import type { Tone } from '../core/theme.js';
import type { Attr } from '../term/colors.js';
import { textWidth } from '../term/width.js';
import type { Application } from './application.js';
import type { Canvas } from './canvas.js';
import { View } from './view.js';

export interface MenuItemOptions {
    /** Explains the item in the status line while it is highlighted. */
    help?: string;
    /** Data that comes with the command. */
    data?: unknown;
    /** Decides whether the item can be chosen, on top of the state of its command. */
    enabled?: () => boolean;
    /** Shows a mark in front of the item. */
    checked?: () => boolean;
    /** Text at the right edge. The shortcut when left out. */
    hint?: string;
}

export interface MenuItem extends MenuItemOptions {
    kind: 'item' | 'line' | 'sub';
    label: string;
    command: Command;
    key: string;
    menu: Menu | null;
}

/** A list of commands, lines and submenus. */
export class Menu {
    readonly items: MenuItem[] = [];

    /** Adds a command. The letter between tildes in the label chooses it: `~O~pen...`. */
    item(label: string, command: Command, key = '', options: MenuItemOptions = {}): this {
        this.items.push({ ...options, kind: 'item', label, command, key: key && normalizeKey(key), menu: null });
        return this;
    }

    /** Adds a submenu, filled by the callback. */
    sub(label: string, fill: ((menu: Menu) => unknown) | Menu, options: MenuItemOptions = {}): this {
        const menu = fill instanceof Menu ? fill : new Menu();
        if (typeof fill === 'function') {
            fill(menu);
        }
        this.items.push({ ...options, kind: 'sub', label, command: '', key: '', menu });
        return this;
    }

    /** Adds a line between groups of commands. */
    line(): this {
        this.items.push({ kind: 'line', label: '', command: '', key: '', menu: null });
        return this;
    }

    /** Finds the item with a shortcut, also in submenus. */
    findKey(key: string): MenuItem | null {
        for (const item of this.items) {
            if (item.key && item.key === key) {
                return item;
            }
            const inner = item.menu?.findKey(key);
            if (inner) {
                return inner;
            }
        }
        return null;
    }
}

export function itemEnabled(app: Application, item: MenuItem): boolean {
    if (item.kind === 'line') {
        return false;
    }
    if (item.enabled && !item.enabled()) {
        return false;
    }
    return item.kind === 'sub' || app.isEnabled(item.command);
}

/** An open menu. The application shows it above everything else and sends it all keys. */
export class MenuPopup extends View {
    readonly menu: Menu;
    index = -1;
    private top = 0;
    private child: MenuPopup | null = null;
    private owner: MenuPopup | null;
    private bar: MenuBar | null;
    override host: Application;

    constructor(host: Application, menu: Menu, owner: MenuPopup | null = null, bar: MenuBar | null = null) {
        super();
        this.host = host;
        this.menu = menu;
        this.owner = owner;
        this.bar = bar;
        this.move(1);
    }

    private hintOf(item: MenuItem): string {
        return item.kind === 'sub' ? '►' : (item.hint ?? item.key);
    }

    private get hasChecks(): boolean {
        return this.menu.items.some(item => item.checked);
    }

    override minSize(): { width: number; height: number } {
        const { items } = this.menu;
        const label = Math.max(...items.map(item => labelWidth(item.label)), 4);
        const hint = Math.max(...items.map(item => textWidth(this.hintOf(item))), 0);
        return { width: label + (hint ? hint + 2 : 0) + 6 + (this.hasChecks ? 2 : 0), height: items.length + 2 };
    }

    /** Opens at a point of the screen, moved so that it fits. */
    openAt(x: number, y: number): this {
        const { cols, rows } = this.host;
        const size = this.minSize();
        const width = Math.min(size.width, cols);
        const height = Math.min(size.height, Math.max(3, rows - 1));
        this.setBounds(clamp(x, 0, cols - width), clamp(y, 0, Math.max(0, rows - height)), width, height);
        this.host.openPopup(this);
        this.showHelp();
        return this;
    }

    private showHelp(): void {
        this.host.setHint(this.menu.items[this.index]?.help ?? '');
    }

    /** Moves the highlight and skips lines. */
    move(step: number): void {
        const { items } = this.menu;
        if (!items.some(item => item.kind !== 'line')) {
            return;
        }
        let next = this.index;
        do {
            next = (next + step + items.length) % items.length;
        } while (items[next].kind === 'line');
        this.highlight(next);
    }

    private highlight(index: number): void {
        this.index = index;
        const visible = this.height - 2;
        if (visible > 0) {
            this.top = clamp(this.top, index - visible + 1, index);
        }
        this.showHelp();
        this.host.invalidate();
    }

    /** Runs or opens the item with this number. */
    choose(index: number): void {
        const item = this.menu.items[index];
        if (!item || !itemEnabled(this.host, item)) {
            return;
        }
        this.index = index;
        if (item.menu) {
            this.closeChild();
            const child = new MenuPopup(this.host, item.menu, this, this.bar);
            const { width } = child.minSize();
            const right = this.x + this.width - 1;
            const x = right + width <= this.host.cols ? right : Math.max(0, this.x + this.width - width - 2);
            this.child = child.openAt(x, this.y + 1 + index - this.top);
            return;
        }
        this.host.closePopups();
        this.host.execute(item.command, item.data);
    }

    closeChild(): void {
        if (this.child) {
            this.child.closeChild();
            this.host.closePopup(this.child);
            this.child = null;
        }
    }

    private closeSelf(): void {
        if (this.owner) {
            this.owner.closeChild();
            this.owner.showHelp();
        } else {
            this.host.closePopups();
        }
    }

    override onKey(event: KeyEvent): boolean {
        const { items } = this.menu;
        switch (event.key) {
            case 'Down':
                this.move(1);
                break;
            case 'Up':
                this.move(-1);
                break;
            case 'Home':
            case 'PageUp':
                this.index = -1;
                this.move(1);
                break;
            case 'End':
            case 'PageDown':
                this.index = 0;
                this.move(-1);
                break;
            case 'Enter':
            case 'Space':
                this.choose(this.index);
                break;
            case 'Esc':
                this.closeSelf();
                break;
            case 'Right':
                if (items[this.index]?.kind === 'sub') {
                    this.choose(this.index);
                } else {
                    this.bar?.step(1);
                }
                break;
            case 'Left':
                if (this.owner) {
                    this.closeSelf();
                } else {
                    this.bar?.step(-1);
                }
                break;
            default:
                this.chooseByKey(event.key);
        }
        // An open menu takes every key, so nothing behind it reacts by accident
        return true;
    }

    private chooseByKey(key: string): void {
        const { items } = this.menu;
        const index = items.findIndex(item => isHotkey(key, item.label, false) || isHotkey(key, item.label, true) || (item.key !== '' && item.key === key));
        if (index >= 0) {
            this.choose(index);
        }
    }

    override onMouse(event: MouseEvent): boolean {
        if (event.action === 'wheel') {
            this.move(event.wheel);
            return true;
        }
        const index = event.y - 1 + this.top;
        const item = this.menu.items[index];
        const inside = event.x > 0 && event.x < this.width - 1 && event.y > 0 && event.y < this.height - 1;
        if (!inside || !item || item.kind === 'line') {
            return true;
        }
        if (event.action === 'down' || event.action === 'drag') {
            this.closeChild();
            this.highlight(index);
            if (item.kind === 'sub') {
                this.choose(index);
            }
        } else if (event.action === 'up' && item.kind === 'item') {
            this.choose(index);
        }
        return true;
    }

    draw(canvas: Canvas): void {
        const colors = canvas.theme.menu;
        canvas.clear(colors.text);
        canvas.box(1, 0, this.width - 2, this.height, colors.text);
        const visible = this.height - 2;
        this.menu.items.slice(this.top, this.top + visible).forEach((item, i) => this.drawItem(canvas, item, i + 1, i + this.top === this.index));
        if (this.top > 0) {
            canvas.put(this.width - 3, 0, '▲', colors.text);
        }
        if (this.top + visible < this.menu.items.length) {
            canvas.put(this.width - 3, this.height - 1, '▼', colors.text);
        }
    }

    private drawItem(canvas: Canvas, item: MenuItem, row: number, current: boolean): void {
        const colors = canvas.theme.menu;
        if (item.kind === 'line') {
            canvas.horizontal(1, row, this.width - 2, colors.text);
            canvas.put(1, row, '├', colors.text);
            canvas.put(this.width - 2, row, '┤', colors.text);
            return;
        }
        const enabled = itemEnabled(this.host, item);
        const text = enabled ? (current ? colors.current : colors.text) : current ? colors.currentDisabled : colors.disabled;
        const hot = enabled ? (current ? colors.currentHot : colors.hot) : text;
        canvas.fill(2, row, this.width - 4, 1, text);
        const indent = this.hasChecks ? 2 : 0;
        if (item.checked?.()) {
            canvas.text(3, row, '•', text);
        }
        canvas.label(3 + indent, row, item.label, text, hot);
        canvas.textRight(this.width - 3, row, this.hintOf(item), text);
    }
}

/** A short text at the right end of the menu bar, such as the state of a server. */
export interface MenuBadge {
    text: string;
    /** Colour with a meaning for the background. Without one the text looks like the bar. */
    tone?: Tone;
}

/** The line at the top with pull-down menus. It folds into one item when the terminal is too narrow. */
export class MenuBar extends View {
    readonly menu = new Menu();
    private openIndex = -1;
    #badges: readonly MenuBadge[] = [];

    /** Adds a pull-down menu. */
    sub(label: string, fill: ((menu: Menu) => unknown) | Menu, options: MenuItemOptions = {}): this {
        this.menu.sub(label, fill, options);
        return this;
    }

    /** Adds a command that sits in the bar itself. */
    item(label: string, command: Command, key = '', options: MenuItemOptions = {}): this {
        this.menu.item(label, command, key, options);
        return this;
    }

    /** Texts at the right end. When there is no room for all of them, the first ones are left out. */
    get badges(): readonly MenuBadge[] {
        return this.#badges;
    }

    set badges(badges: readonly MenuBadge[]) {
        this.#badges = badges;
        this.invalidate();
    }

    /** True when the menus do not fit side by side. */
    get folded(): boolean {
        return this.menu.items.reduce((sum, item) => sum + labelWidth(item.label) + 2, 2) > this.width;
    }

    private get entries(): MenuItem[] {
        if (!this.folded) {
            return this.menu.items;
        }
        return [{ kind: 'sub', label: `~≡~ ${this.app?.strings.menu ?? 'Menu'}`, command: '', key: '', menu: this.menu }];
    }

    private position(index: number): number {
        return this.entries.slice(0, index).reduce((x, item) => x + labelWidth(item.label) + 2, 2);
    }

    /** Opens the menu with this number. */
    open(index = 0): void {
        const { app, entries } = this;
        const item = entries[index];
        if (!app || !item) {
            return;
        }
        app.closePopups();
        if (item.kind === 'item') {
            app.execute(item.command, item.data);
            return;
        }
        this.openIndex = index;
        new MenuPopup(app, item.menu!, null, this).openAt(this.position(index), this.y + 1);
    }

    /** Called when all menus are closed. */
    closed(): void {
        this.openIndex = -1;
    }

    /** Opens the neighbour of the open menu. */
    step(direction: number): void {
        const { entries } = this;
        this.open((this.openIndex + direction + entries.length) % entries.length);
    }

    /** Opens the menu whose highlighted letter this is. Works for a folded menu too. */
    openByLetter(letter: string): boolean {
        const index = this.menu.items.findIndex(item => hotkeyOf(item.label) === letter.toUpperCase());
        if (index < 0) {
            return false;
        }
        if (this.folded) {
            this.open(0);
            (this.app?.topPopup as MenuPopup | undefined)?.choose(index);
        } else {
            this.open(index);
        }
        return true;
    }

    override onMouse(event: MouseEvent): boolean {
        if (event.action !== 'down' && event.action !== 'drag') {
            return false;
        }
        const { entries } = this;
        const index = entries.findIndex((item, i) => event.x >= this.position(i) && event.x < this.position(i) + labelWidth(item.label) + 2);
        if (event.action === 'down' && index === this.openIndex) {
            this.app?.closePopups();
        } else if (index >= 0 && index !== this.openIndex) {
            this.open(index);
        }
        return true;
    }

    draw(canvas: Canvas): void {
        const colors = canvas.theme.menu;
        canvas.clear(colors.text);
        this.entries.forEach((item, i) => {
            const open = i === this.openIndex;
            const text = open ? colors.current : colors.text;
            const x = this.position(i);
            canvas.fill(x, 0, labelWidth(item.label) + 2, 1, text);
            canvas.label(x + 1, 0, item.label, text, open ? colors.currentHot : colors.hot);
        });
        this.drawBadges(canvas, colors.text);
    }

    private drawBadges(canvas: Canvas, plain: Attr): void {
        const start = this.position(this.entries.length);
        let end = this.width - 1;
        for (const { text, tone } of [...this.#badges].reverse()) {
            const width = textWidth(text) + 2;
            if (end - width < start) {
                return;
            }
            const attr = tone ? canvas.badge(tone) : plain;
            canvas.fill(end - width, 0, width, 1, attr);
            canvas.text(end - width + 1, 0, text, attr);
            end -= width;
        }
    }
}
