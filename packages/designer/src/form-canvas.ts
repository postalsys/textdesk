import {
    buildControl,
    clamp,
    Form,
    labelPlace,
    View,
    type Canvas,
    type FormControl,
    type FormControlType,
    type FormFile,
    type KeyEvent,
    type MouseEvent
} from 'textdesk';
import type { DesignDocument } from './document.js';

interface Box {
    x: number;
    y: number;
    width: number;
    height: number;
}

type Edge = -1 | 0 | 1;
type Drag =
    | { mode: 'move'; dx: number; dy: number; index: number }
    | { mode: 'resize'; edgeX: Edge; edgeY: Edge; box: Box; index: number }
    | { mode: 'form' }
    | { mode: 'draw'; x: number; y: number; type: FormControlType };

const HIGH: readonly FormControlType[] = ['memo', 'list', 'text', 'group'];
const LABELS: Partial<Record<FormControlType, string>> = { button: 'Button', label: 'Label', checkbox: 'Checkbox' };

/** Shows a form as it will look, and lets the user move, resize, draw and delete its controls. */
export class FormCanvas extends View {
    readonly document: DesignDocument;
    /** Index of the selected control, -1 for the form itself. */
    selected = -1;
    /** Type to draw next, or null for selecting. */
    tool: FormControlType | null = null;
    onSelect: () => void = () => {};
    private drag: Drag | null = null;
    private preview: Box | null = null;

    constructor(document: DesignDocument) {
        super();
        this.document = document;
        this.focusable = true;
        this.pane = 'gray';
    }

    get form(): FormFile {
        return this.document.data as FormFile;
    }

    get control(): FormControl | null {
        return this.form.controls[this.selected] ?? null;
    }

    /** Where the form starts on the canvas. A form larger than the canvas is moved so that the selection is visible. */
    private get origin(): { x: number; y: number } {
        const [width, height] = this.form.size;
        const place = (room: number, size: number, from: number, length: number): number => {
            if (size <= room) {
                return Math.floor((room - size) / 2);
            }
            return -clamp(from + length + 2 - room, 0, size - room);
        };
        const box = this.control ? this.boxOf(this.selected) : { x: 0, y: 0, width: 0, height: 0 };
        return { x: place(this.width, width, box.x, box.width), y: place(this.height, height, box.y, box.height) };
    }

    /** Position and size of a control inside the form. */
    boxOf(index: number): Box {
        const control = this.form.controls[index];
        const view = buildControl(control);
        // The shadow of a button does not belong to the box that is grabbed
        const isButton = control.type === 'button';
        return { x: control.at[0], y: control.at[1], width: view.width - (isButton ? 1 : 0), height: isButton ? 1 : view.height };
    }

    select(index: number): void {
        const next = clamp(index, -1, this.form.controls.length - 1);
        if (next !== this.selected) {
            this.selected = next;
            this.document.endGroup();
        }
        this.onSelect();
        this.invalidate();
    }

    /** Selects the next or previous control in tab order. */
    step(direction: 1 | -1): void {
        const count = this.form.controls.length + 1;
        this.select(((this.selected + 1 + direction + count) % count) - 1);
    }

    /** Changes the selected control. */
    change(change: (control: FormControl, form: FormFile) => void, group = ''): void {
        const index = this.selected;
        this.document.edit(draft => {
            const form = draft as FormFile;
            const control = form.controls[index];
            if (control) {
                change(control, form);
            }
        }, group);
    }

    private newName(type: FormControlType): string {
        const used = new Set(this.form.controls.map(control => control.name));
        for (let number = 1; ; number++) {
            if (!used.has(`${type}${number}`)) {
                return `${type}${number}`;
            }
        }
    }

    /** Adds a control and selects it. */
    addControl(type: FormControlType, box: Box): void {
        const name = this.newName(type);
        const control: FormControl = { type, at: [box.x, box.y] };
        if (type === 'button') {
            Object.assign(control, { label: LABELS.button, command: 'ok' });
        } else if (type === 'text') {
            control.text = 'Text';
        } else if (type === 'group') {
            control.text = 'Group';
        } else if (type === 'label') {
            control.label = LABELS.label!;
        } else if (type !== 'progress') {
            Object.assign(control, { name, label: LABELS[type] ?? name });
        }
        if (['checks', 'radio', 'combo', 'list'].includes(type)) {
            control.options = ['One', 'Two'];
        }
        if (type === 'button') {
            control.width = Math.max(11, box.width);
        } else if (type !== 'label' && type !== 'checkbox') {
            control.width = Math.max(type === 'group' ? 8 : 6, box.width);
        }
        if (HIGH.includes(type)) {
            control.height = Math.max(type === 'text' ? 1 : 3, box.height);
        }
        this.document.edit(draft => {
            (draft as FormFile).controls.push(control);
        });
        this.tool = null;
        this.select(this.form.controls.length - 1);
    }

    /** Adds a control at a free place, for work without a mouse. */
    addAtFreePlace(type: FormControlType): void {
        const { controls, size } = this.form;
        const width = Math.min(20, size[0] - 16);
        for (let y = 2; y < size[1] - 2; y++) {
            const free = controls.every((control, i) => {
                const box = this.boxOf(i);
                return y < control.at[1] - 1 || y > box.y + box.height;
            });
            if (free) {
                this.addControl(type, { x: 14, y, width, height: 3 });
                return;
            }
        }
        this.addControl(type, { x: 14, y: 2, width, height: 3 });
    }

    remove(): void {
        const index = this.selected;
        if (index >= 0) {
            this.document.edit(draft => {
                (draft as FormFile).controls.splice(index, 1);
            });
            this.select(Math.min(index, this.form.controls.length - 1));
        }
    }

    duplicate(): void {
        const { control } = this;
        if (control) {
            const copy = structuredClone(control);
            copy.at = [control.at[0] + 1, control.at[1] + 2];
            if (copy.name) {
                copy.name = this.newName(copy.type);
            }
            delete copy.default;
            this.document.edit(draft => {
                (draft as FormFile).controls.push(copy);
            });
            this.select(this.form.controls.length - 1);
        }
    }

    /** Moves the selected control in tab order. */
    reorder(direction: 1 | -1): void {
        const from = this.selected;
        const to = from + direction;
        if (from < 0 || to < 0 || to >= this.form.controls.length) {
            return;
        }
        this.document.edit(draft => {
            const { controls } = draft as FormFile;
            controls.splice(to, 0, ...controls.splice(from, 1));
        });
        this.select(to);
    }

    /** Puts the selected control at an edge or in the middle of the form. */
    align(where: 'left' | 'center' | 'right'): void {
        const box = this.selected >= 0 ? this.boxOf(this.selected) : null;
        if (box) {
            const [width] = this.form.size;
            const x = where === 'left' ? 2 : where === 'right' ? width - box.width - 3 : Math.floor((width - box.width) / 2);
            this.change(control => {
                control.at = [Math.max(1, x), control.at[1]];
            });
        }
    }

    private moveBy(dx: number, dy: number): void {
        const [width, height] = this.form.size;
        if (this.selected < 0) {
            return;
        }
        this.change(control => {
            control.at = [clamp(control.at[0] + dx, 1, width - 2), clamp(control.at[1] + dy, 1, height - 2)];
        }, 'move');
    }

    private resizeBy(dx: number, dy: number): void {
        if (this.selected < 0) {
            this.document.edit(draft => {
                const form = draft as FormFile;
                form.size = [Math.max(12, form.size[0] + dx), Math.max(5, form.size[1] + dy)];
            }, 'resize');
            return;
        }
        const view = buildControl(this.control!);
        this.change(control => {
            control.width = Math.max(1, view.width + dx);
            if (HIGH.includes(control.type)) {
                control.height = Math.max(1, view.height + dy);
            }
        }, 'resize');
    }

    override onKey(event: KeyEvent): boolean {
        const arrows: Record<string, [number, number]> = { Left: [-1, 0], Right: [1, 0], Up: [0, -1], Down: [0, 1] };
        const arrow = arrows[event.key.replace('Shift+', '')];
        if (arrow) {
            if (event.shift) {
                this.resizeBy(...arrow);
            } else {
                this.moveBy(...arrow);
            }
            return true;
        }
        switch (event.key) {
            case 'Tab':
            case 'Shift+Tab':
                this.step(event.shift ? -1 : 1);
                return true;
            case 'Esc':
                if (this.tool) {
                    this.tool = null;
                } else if (this.selected >= 0) {
                    this.select(-1);
                } else {
                    return false;
                }
                this.invalidate();
                return true;
            case 'Delete':
            case 'Backspace':
                this.remove();
                return true;
            case 'Enter':
                this.send('editProperties');
                return true;
            default:
                return false;
        }
    }

    /** Edges of a box that a point is on, for the handles around the selection. */
    private handleAt(box: Box, x: number, y: number): { edgeX: Edge; edgeY: Edge } | null {
        const [left, right, top, bottom] = [box.x - 1, box.x + box.width, box.y - 1, box.y + box.height];
        const edgeX: Edge = x === left ? -1 : x === right ? 1 : 0;
        const edgeY: Edge = y === top ? -1 : y === bottom ? 1 : 0;
        const inside = x >= left && x <= right && y >= top && y <= bottom;
        const middle = left + ((right - left) >> 1);
        const isHandle = inside && (edgeX !== 0 || (edgeY !== 0 && x === middle));
        return isHandle ? { edgeX, edgeY } : null;
    }

    private hit(x: number, y: number): number {
        const inside = (index: number): boolean => {
            const box = this.boxOf(index);
            return x >= box.x && x < box.x + box.width && y >= box.y && y < box.y + box.height;
        };
        const order = this.form.controls.map((_, i) => i).reverse();
        // A group lies behind the controls inside it
        return order.find(i => inside(i) && this.form.controls[i].type !== 'group') ?? order.find(inside) ?? -1;
    }

    override onMouse(event: MouseEvent): boolean {
        const { origin } = this;
        const x = event.x - origin.x;
        const y = event.y - origin.y;
        if (event.action === 'down' && event.button === 'left') {
            this.press(x, y, event.clicks);
            return true;
        }
        if (event.action === 'drag' && this.drag) {
            this.dragTo(x, y);
            return true;
        }
        if (event.action === 'up') {
            this.release();
            return true;
        }
        return false;
    }

    private press(x: number, y: number, clicks: number): void {
        const [width, height] = this.form.size;
        if (this.tool) {
            this.drag = { mode: 'draw', x, y, type: this.tool };
            this.preview = { x, y, width: 1, height: 1 };
            return;
        }
        if (this.selected >= 0) {
            const box = this.boxOf(this.selected);
            const handle = this.handleAt(box, x, y);
            if (handle) {
                this.drag = { mode: 'resize', ...handle, box, index: this.selected };
                return;
            }
        }
        if (x >= width - 2 && y === height - 1) {
            this.select(-1);
            this.drag = { mode: 'form' };
            return;
        }
        const index = this.hit(x, y);
        this.select(index);
        if (index >= 0) {
            const { at } = this.form.controls[index];
            this.drag = { mode: 'move', dx: x - at[0], dy: y - at[1], index };
        }
        if (clicks === 2) {
            this.send('editProperties');
        }
    }

    private dragTo(x: number, y: number): void {
        const { drag } = this;
        const [width, height] = this.form.size;
        if (drag?.mode === 'move') {
            this.change(control => {
                control.at = [clamp(x - drag.dx, 1, width - 2), clamp(y - drag.dy, 1, height - 2)];
            }, 'drag');
        } else if (drag?.mode === 'resize') {
            this.dragEdge(drag, x, y);
        } else if (drag?.mode === 'form') {
            this.document.edit(draft => {
                (draft as FormFile).size = [Math.max(12, x + 1), Math.max(5, y + 1)];
            }, 'drag');
        } else if (drag?.mode === 'draw') {
            const [left, top] = [Math.min(drag.x, x), Math.min(drag.y, y)];
            this.preview = { x: left, y: top, width: Math.abs(x - drag.x) + 1, height: Math.abs(y - drag.y) + 1 };
            this.invalidate();
        }
    }

    private dragEdge(drag: Extract<Drag, { mode: 'resize' }>, x: number, y: number): void {
        const { box, edgeX, edgeY } = drag;
        this.change(control => {
            const right = box.x + box.width;
            const left = edgeX < 0 ? clamp(x + 1, 1, right - 1) : box.x;
            const end = edgeX > 0 ? Math.max(left + 1, x) : right;
            control.at = [left, control.at[1]];
            if (edgeX) {
                // The width of a button in the file includes its shadow
                control.width = end - left + (control.type === 'button' ? 1 : 0);
            }
            if (edgeY && HIGH.includes(control.type)) {
                const bottom = box.y + box.height;
                const top = edgeY < 0 ? clamp(y + 1, 1, bottom - 1) : box.y;
                control.at = [left, top];
                control.height = (edgeY > 0 ? Math.max(top + 1, y) : bottom) - top;
            }
        }, 'drag');
    }

    private release(): void {
        const { drag, preview } = this;
        this.drag = null;
        this.preview = null;
        this.document.endGroup();
        if (drag?.mode === 'draw' && preview) {
            const [width, height] = this.form.size;
            const inside = drag.x > 0 && drag.y > 0 && drag.x < width - 1 && drag.y < height - 1;
            if (inside) {
                // A click without a movement asks for the usual size
                this.addControl(drag.type, preview.width > 1 ? preview : { ...preview, width: Math.min(20, width - preview.x - 2), height: 3 });
            }
        }
        this.invalidate();
    }

    draw(canvas: Canvas): void {
        canvas.clear(canvas.theme.desktop, '░');
        const { origin, form } = this;
        const [width, height] = form.size;
        const preview = new Form(form);
        canvas.shadow(origin.x, origin.y, width, height);
        const area = canvas.sub({ x: origin.x, y: origin.y, width, height }, 'gray');
        preview.draw(area);
        const { colors } = canvas.theme.panes.gray ? { colors: canvas.theme.panes.gray } : canvas;
        area.box(0, 0, width, height, colors.frameActive, true);
        if (form.title) {
            const title = ` ${form.title} `;
            area.text(Math.max(1, (width - title.length) >> 1), 0, title, colors.frameActive, width - 2);
        }
        area.text(width - 2, height - 1, '─┘', colors.icon);
        this.drawDots(area, width, height);
        const { selected } = this;
        if (selected >= 0 && this.control) {
            this.drawHandles(area, this.boxOf(selected), colors.icon);
        }
        if (this.preview) {
            const box = this.preview;
            area.fill(box.x, box.y, box.width, box.height, canvas.theme.panes.gray.current, '░');
        }
    }

    // Dots every four columns and two rows help the eye to line things up
    private drawDots(area: Canvas, width: number, height: number): void {
        const { controls } = this.form;
        const taken = controls.flatMap((control, i) => {
            const box = this.boxOf(i);
            const label = labelPlace(control);
            const labelBox = label ? [{ x: label[0], y: label[1], width: (control.label ?? '').length, height: 1 }] : [];
            return control.type === 'group' ? labelBox : [{ ...box, width: box.width + 1, height: box.height + 1 }, ...labelBox];
        });
        const free = (x: number, y: number): boolean => taken.every(box => x < box.x || y < box.y || x >= box.x + box.width || y >= box.y + box.height);
        for (let y = 2; y < height - 1; y += 2) {
            for (let x = 4; x < width - 1; x += 4) {
                if (free(x, y)) {
                    area.put(x, y, '·', area.theme.panes.gray.disabled);
                }
            }
        }
    }

    private drawHandles(area: Canvas, box: Box, attr: number): void {
        const [left, right, top, bottom] = [box.x - 1, box.x + box.width, box.y - 1, box.y + box.height];
        const middle = left + ((right - left) >> 1);
        for (const [x, y] of [
            [left, top],
            [middle, top],
            [right, top],
            [left, bottom],
            [middle, bottom],
            [right, bottom]
        ] as const) {
            area.put(x, y, '■', attr);
        }
        for (let y = box.y; y < bottom; y++) {
            if (y === box.y + ((box.height - 1) >> 1)) {
                area.put(left, y, '■', attr);
                area.put(right, y, '■', attr);
            }
        }
    }
}
