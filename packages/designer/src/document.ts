import { buildControl, checkBoard, checkForm, hotkeyOf, type BoardFile, type FormControl, type FormFile, type GridItem } from 'textdesk';

export type Design = FormFile | BoardFile;

export const isBoard = (design: Design): design is BoardFile => 'board' in design;

const MAX_UNDO = 200;

/** A design file while it is edited, with undo. Every change replaces the data, so an old state is never touched. */
export class DesignDocument {
    path: string | null;
    private current: Design;
    private saved: string;
    private past: { data: Design; group: string }[] = [];
    private future: Design[] = [];
    /** Called after every change. */
    onChange: () => void = () => {};

    constructor(data: Design, path: string | null = null) {
        this.current = structuredClone(data);
        this.path = path;
        this.saved = path ? this.serialize() : '';
    }

    get data(): Readonly<Design> {
        return this.current;
    }

    get changed(): boolean {
        return this.serialize() !== this.saved;
    }

    markSaved(): void {
        this.saved = this.serialize();
        this.onChange();
    }

    /** Changes a copy of the data and makes it the present state. Steps with the same group are undone together, such as one drag. */
    edit(change: (draft: Design) => void, group = ''): void {
        const draft = structuredClone(this.current);
        change(draft);
        if (JSON.stringify(draft) === JSON.stringify(this.current)) {
            return;
        }
        if (!group || this.past.at(-1)?.group !== group) {
            this.past.push({ data: this.current, group });
            this.past.splice(0, this.past.length - MAX_UNDO);
        }
        this.future = [];
        this.current = draft;
        this.onChange();
    }

    /** Ends a group, so that the next step with the same name is undone on its own. */
    endGroup(): void {
        const last = this.past.at(-1);
        if (last) {
            last.group = '';
        }
    }

    undo(): boolean {
        const previous = this.past.pop();
        if (!previous) {
            return false;
        }
        this.future.push(this.current);
        this.current = previous.data;
        this.onChange();
        return true;
    }

    redo(): boolean {
        const next = this.future.pop();
        if (!next) {
            return false;
        }
        this.past.push({ data: this.current, group: '' });
        this.current = next;
        this.onChange();
        return true;
    }

    /** The content of the file: one line per control or item, which keeps changes readable in version control. */
    serialize(): string {
        return `${formatBlock(this.current, '')}\n`;
    }

    /** What is wrong or doubtful, in words for the user. */
    get problems(): string[] {
        const { current } = this;
        return isBoard(current) ? [...checkBoard(current), ...boardWarnings(current)] : formProblems(current);
    }
}

const compact = (value: unknown): string => {
    if (Array.isArray(value)) {
        return `[${value.map(compact).join(', ')}]`;
    }
    if (typeof value === 'object' && value !== null) {
        const fields = Object.entries(value).filter(([, item]) => item !== undefined);
        return fields.length ? `{ ${fields.map(([key, item]) => `${JSON.stringify(key)}: ${compact(item)}`).join(', ')} }` : '{}';
    }
    return JSON.stringify(value);
};

const LISTS = ['controls', 'items', 'layouts'];

function formatField(key: string, value: unknown, indent: string): string {
    const head = `${indent}${JSON.stringify(key)}: `;
    const inner = `${indent}    `;
    if (LISTS.includes(key)) {
        const items = (value as object[]).map(item => (key === 'layouts' ? inner + formatBlock(item, inner) : inner + compact(item)));
        return items.length ? `${head}[\n${items.join(',\n')}\n${indent}]` : `${head}[]`;
    }
    if (key === 'panels') {
        const items = Object.entries(value as object).map(([name, item]) => `${inner}${JSON.stringify(name)}: ${compact(item)}`);
        return `${head}{\n${items.join(',\n')}\n${indent}}`;
    }
    return head + compact(value);
}

function formatBlock(value: object, indent: string): string {
    const fields = Object.entries(value).filter(([, item]) => item !== undefined);
    return `{\n${fields.map(([key, item]) => formatField(key, item, `${indent}    `)).join(',\n')}\n${indent}}`;
}

/** Writes the outer levels of a design on lines of their own and everything inside in one line. */
export const formatDesign = (design: Design): string => formatBlock(design, '');

const letterList = (control: FormControl): string[] => {
    const own = control.label ? [hotkeyOf(control.label)] : [];
    const options =
        control.type === 'checks' || control.type === 'radio'
            ? (control.options ?? []).map(item => hotkeyOf(typeof item === 'string' ? item : item.label))
            : [];
    return [...own, ...options].filter(Boolean);
};

const nameOf = (control: FormControl): string => control.name || (control.label ?? control.text ?? control.type).replace(/~/g, '');

// Only a form without mistakes can be measured
function formProblems(form: FormFile): string[] {
    const mistakes = checkForm(form);
    return mistakes.length ? mistakes : formWarnings(form);
}

function formWarnings(form: FormFile): string[] {
    const warnings: string[] = [];
    const owners = new Map<string, string>();
    for (const control of form.controls) {
        for (const letter of letterList(control)) {
            const owner = owners.get(letter);
            if (owner) {
                warnings.push(`The letter ${letter} is used by ${owner} and ${nameOf(control)}`);
            }
            owners.set(letter, nameOf(control));
        }
        const [x, y] = control.at;
        const { width, height } = buildControl(control);
        if (x < 1 || y < 1 || x + width > form.size[0] - 1 || y + height > form.size[1] - 1) {
            warnings.push(`${nameOf(control)} reaches out of the form`);
        }
    }
    const buttons = form.controls.filter(control => control.type === 'button');
    if (buttons.filter(button => button.default).length > 1) {
        warnings.push('More than one button is the default');
    }
    if (!buttons.length) {
        warnings.push('The form has no button');
    }
    return warnings;
}

function boardWarnings(board: BoardFile): string[] {
    const placed = new Set(board.layouts.flatMap(layout => (layout.items ?? []).map(item => item.panel)));
    const missing = Object.keys(board.panels).filter(
        name => !placed.has(name) && !board.layouts.some(layout => layout.rows?.some(row => row.split(/\s+/).includes(name)))
    );
    const widths = board.layouts.map(layout => layout.minWidth ?? 0);
    return [
        ...missing.map(name => `${name} is in no layout`),
        ...(widths.length && Math.min(...widths) > 40 ? [`No layout for terminals under ${Math.min(...widths)} columns`] : [])
    ];
}

export const GRID_COLUMNS = 12;

/** Turns layouts written by hand as rows of names into items of a grid with 12 columns, which the designer edits. */
export function normalizeBoard(board: BoardFile): BoardFile {
    const result = structuredClone(board);
    for (const layout of result.layouts) {
        if (!layout.rows) {
            continue;
        }
        const rows = layout.rows.map(row => row.trim().split(/\s+/));
        const columns = Math.max(...rows.map(row => row.length));
        const edge = (index: number): number => Math.round((index * GRID_COLUMNS) / columns);
        const items = new Map<string, GridItem>();
        rows.forEach((names, row) =>
            names.forEach((panel, column) => {
                if (panel === '.') {
                    return;
                }
                const item = items.get(panel) ?? { panel, column: edge(column) + 1, row: row + 1, width: 0, height: 0 };
                item.width = Math.max(item.width, edge(column + 1) + 1 - item.column);
                item.height = row + 2 - item.row;
                items.set(panel, item);
            })
        );
        layout.items = [...items.values()];
        delete layout.rows;
        // Widths by name of the old columns do not fit the new ones
        delete layout.columns;
    }
    return result;
}

export function newForm(): FormFile {
    return {
        form: 'New',
        title: 'New form',
        size: [46, 12],
        controls: [
            { type: 'button', label: 'O~K~', at: [11, 8], width: 11, command: 'ok', default: true, anchor: ['bottom'] },
            { type: 'button', label: 'Cancel', at: [24, 8], width: 11, command: 'cancel', anchor: ['bottom'] }
        ]
    };
}

export function newBoard(): BoardFile {
    return {
        board: 'New',
        title: 'New dashboard',
        refresh: 2,
        panels: { values: { type: 'bars', title: 'Values' }, history: { type: 'columns', title: 'History' } },
        layouts: [
            {
                name: 'Wide',
                minWidth: 100,
                items: [
                    { panel: 'values', column: 1, row: 1, width: 6, height: 6 },
                    { panel: 'history', column: 7, row: 1, width: 6, height: 6 }
                ]
            },
            {
                name: 'Narrow',
                items: [
                    { panel: 'values', column: 1, row: 1, width: 12, height: 3 },
                    { panel: 'history', column: 1, row: 4, width: 12, height: 3 }
                ]
            }
        ]
    };
}
