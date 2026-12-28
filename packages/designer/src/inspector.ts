import { Button, cm, Dialog, inputBox, Label, ListBase, Memo, Menu, type Attr, type Canvas, type Command, type ListColors, type MouseEvent } from 'textdesk';
import type { Property } from './properties.js';

const show = (property: Property): string => {
    const value = property.get();
    if (Array.isArray(value)) {
        return property.kind === 'lines' ? `${value.length} lines` : value.join(', ');
    }
    if (property.kind === 'boolean') {
        return value ? 'yes' : 'no';
    }
    return value === undefined ? '' : String(value);
};

/** The list of properties at the right side. Enter edits the current one in the way that fits its kind. */
export class Inspector extends ListBase {
    private list: Property[] = [];
    /** Runs a change of a property as one step of undo. */
    commit: (name: string, value: string | number | boolean | readonly string[] | undefined) => void = () => {};

    constructor() {
        super({ title: 'Inspector' });
    }

    protected override get canFilter(): boolean {
        return false;
    }

    get properties(): readonly Property[] {
        return this.list;
    }

    set properties(list: readonly Property[]) {
        const name = this.list[this.row]?.name;
        this.list = [...list];
        const index = this.list.findIndex(property => property.name === name);
        this.row = Math.max(0, index);
        this.settle();
        this.rowChanged();
    }

    protected get count(): number {
        return this.list.length;
    }

    protected itemAt(index: number): unknown {
        return this.list[index];
    }

    protected override searchText(index: number): string {
        return this.list[index]?.name ?? '';
    }

    protected override rowChanged(): void {
        this.help = this.list[this.row]?.help ?? '';
    }

    protected drawRow(canvas: Canvas, index: number, y: number, colors: ListColors, attr: Attr | null): void {
        const property = this.list[index];
        const middle = Math.min(12, canvas.width >> 1);
        canvas.text(1, y, property.name, attr ?? colors.muted, middle - 2);
        canvas.text(middle, y, show(property), attr ?? colors.text, canvas.width - middle - 1);
    }

    /** Moves to a property by its name and edits it. */
    editByName(name: string): void {
        const index = this.list.findIndex(property => property.name === name);
        if (index >= 0) {
            this.focus();
            this.moveTo(index);
            this.activate();
        }
    }

    protected override activate(): boolean {
        const property = this.list[this.row];
        const { app } = this;
        if (!property || !app) {
            return false;
        }
        const { kind, name } = property;
        if (kind === 'boolean') {
            this.commit(name, !property.get());
        } else if (kind === 'choice' || kind === 'flags') {
            this.openChoices(property);
        } else {
            app.guard(() => (kind === 'lines' ? this.editLines(property) : this.editText(property)));
        }
        return true;
    }

    private openChoices(property: Property): void {
        const menu = new Menu();
        const value = property.get();
        const chosen = Array.isArray(value) ? value : [value ?? ''];
        for (const choice of property.choices ?? []) {
            menu.item(choice || '(none)', 'choose', '', { data: choice, checked: () => chosen.includes(choice) });
        }
        const { x, y } = this.toScreen(Math.min(12, this.width >> 1) - 2, this.row - this.top + 1);
        this.app?.openMenu(menu, x, y);
    }

    override onCommand(command: Command, data?: unknown): boolean {
        const property = this.list[this.row];
        if (command === 'choose' && property && typeof data === 'string') {
            if (property.kind === 'flags') {
                const now = (property.get() as string[] | undefined) ?? [];
                const next = now.includes(data) ? now.filter(item => item !== data) : [...now, data];
                this.commit(
                    property.name,
                    (property.choices ?? []).filter(item => next.includes(item))
                );
            } else {
                this.commit(property.name, data);
            }
            return true;
        }
        return super.onCommand(command);
    }

    private async editText(property: Property): Promise<void> {
        const isNumber = property.kind === 'number';
        const value = property.get();
        const answer = await inputBox(this.app!, property.help, {
            title: property.name,
            value: value === undefined ? '' : String(value),
            label: property.name,
            ...(isNumber ? { kind: 'integer' as const, min: property.min ?? 0 } : {}),
            validate: text => property.check?.(text) ?? null
        });
        if (answer !== null) {
            this.commit(property.name, isNumber && answer !== '' ? Number(answer) : answer);
        }
    }

    private async editLines(property: Property): Promise<void> {
        const dialog = new Dialog({ title: property.name, width: 60, height: 18, resizable: true });
        const memo = new Memo({ value: ((property.get() as string[] | undefined) ?? []).join('\n') });
        const label = dialog.add(new Label(property.name, memo), 3, 2);
        label.text = property.help.slice(0, 54);
        dialog.add(memo, 3, 3, 54, 10).anchor = ['left', 'right', 'top', 'bottom'];
        for (const button of dialog.addButtons(14, [new Button('O~K~', cm.ok), new Button('Cancel', cm.cancel)])) {
            button.anchor = ['bottom'];
        }
        dialog.startAt(memo);
        if ((await this.app!.desktop.exec(dialog)) === cm.ok) {
            this.commit(property.name, memo.value.split('\n'));
        }
    }

    // One click chooses a property, and a click on the current one edits it
    override onMouse(event: MouseEvent): boolean {
        const before = this.row;
        const again = event.action === 'down' && event.button === 'left' && event.clicks === 1 && this.focused && this.top + event.y === before;
        const handled = super.onMouse(event);
        if (again && event.x < this.width - 1) {
            this.activate();
        }
        return handled;
    }
}
