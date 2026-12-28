import type { Tone } from '../core/theme.js';
import type { GridLayout } from '../view/grid.js';
import { checkLayout } from '../view/grid.js';
import type { Anchor } from '../view/view.js';

/** Control types of a form file. */
export const FORM_CONTROLS = [
    'label',
    'text',
    'input',
    'password',
    'memo',
    'checkbox',
    'checks',
    'radio',
    'combo',
    'list',
    'button',
    'progress',
    'group'
] as const;
export type FormControlType = (typeof FORM_CONTROLS)[number];

export interface FormChoice {
    label: string;
    value?: string;
}

export interface FormControl {
    type: FormControlType;
    name?: string;
    /** Column and row inside the form, counted from its top left corner with the frame. */
    at: [number, number];
    width?: number;
    height?: number;
    /** Label with the highlighted letter between tildes. */
    label?: string;
    /** Place of the label. Left of the control at column 2 when left out. */
    labelAt?: [number, number];
    anchor?: Anchor[];
    help?: string;
    value?: string | boolean | string[];
    required?: boolean;
    placeholder?: string;
    kind?: 'text' | 'email' | 'url' | 'number' | 'integer';
    minLength?: number;
    maxLength?: number;
    min?: number;
    max?: number;
    options?: (string | FormChoice)[];
    /** Text of a `text`, or title of a `group`. */
    text?: string;
    tone?: Tone;
    /** Command of a `button`. */
    command?: string;
    default?: boolean;
    disabled?: boolean;
}

/** A dialog as the designer saves it. */
export interface FormFile {
    form: string;
    title?: string;
    size: [number, number];
    resizable?: boolean;
    controls: FormControl[];
}

/** Panel types of a dashboard file. */
export const BOARD_PANELS = ['bars', 'columns', 'sparkline', 'gauge', 'number', 'table', 'list', 'tree', 'log', 'text'] as const;
export type BoardPanelType = (typeof BOARD_PANELS)[number];

export interface BoardPanel {
    type: BoardPanelType;
    title?: string;
    /** Name of the data source. The name of the panel when left out. */
    data?: string;
    tone?: Tone;
    pane?: 'blue' | 'cyan';
    command?: string;
    help?: string;
    /** Value of a full bar, column or gauge. */
    max?: number;
    /** Columns of a `table`. */
    columns?: (string | { title: string; key?: string; width?: number; align?: 'left' | 'right'; priority?: number; tone?: Tone })[];
    sort?: string;
    id?: string;
    text?: string;
}

/** A dashboard as the designer saves it. */
export interface BoardFile {
    board: string;
    title?: string;
    /** Seconds between two updates. 2 when left out. */
    refresh?: number;
    panels: Record<string, BoardPanel>;
    layouts: GridLayout[];
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isPair = (value: unknown): boolean => Array.isArray(value) && value.length === 2 && value.every(item => Number.isInteger(item));
const NAME = /^[A-Za-z_][A-Za-z0-9_]*$/;
// Names become properties of plain objects, where these have a meaning of their own
const RESERVED = ['__proto__', 'constructor', 'prototype'];

export const isValidName = (name: string): boolean => NAME.test(name) && !RESERVED.includes(name);

const CHOICES: readonly FormControlType[] = ['checks', 'radio', 'combo', 'list'];
const NAMED: readonly FormControlType[] = ['input', 'password', 'memo', 'checkbox', ...CHOICES];

function controlProblems(control: unknown, index: number, seen: Set<string>): string[] {
    const where = `controls[${index}]`;
    if (!isObject(control)) {
        return [`${where} is not an object`];
    }
    const problems: string[] = [];
    const type = control.type as FormControlType;
    if (!FORM_CONTROLS.includes(type)) {
        problems.push(`${where} has the unknown type ${JSON.stringify(control.type)}`);
    }
    if (!isPair(control.at)) {
        problems.push(`${where} needs "at" with a column and a row`);
    }
    if (NAMED.includes(type)) {
        const name = String(control.name ?? '');
        if (!isValidName(name)) {
            problems.push(`${where} needs a name made of letters, digits and _`);
        } else if (seen.has(name)) {
            problems.push(`${where} uses the name ${name} again`);
        }
        seen.add(name);
    }
    if (CHOICES.includes(type) && !(Array.isArray(control.options) && control.options.length)) {
        problems.push(`${where} needs "options"`);
    }
    return problems;
}

/** Lists what is wrong with a form file. An empty list means that it can be loaded. */
export function checkForm(data: unknown): string[] {
    if (!isObject(data)) {
        return ['The file does not hold an object'];
    }
    const problems: string[] = [];
    if (typeof data.form !== 'string' || !isValidName(data.form)) {
        problems.push('"form" has to be a name made of letters, digits and _');
    }
    if (!isPair(data.size)) {
        problems.push('"size" has to hold the width and the height');
    }
    if (!Array.isArray(data.controls)) {
        return [...problems, '"controls" has to be a list'];
    }
    const seen = new Set<string>();
    return [...problems, ...data.controls.flatMap((control, i) => controlProblems(control, i, seen))];
}

/** Lists what is wrong with a dashboard file. */
export function checkBoard(data: unknown): string[] {
    if (!isObject(data)) {
        return ['The file does not hold an object'];
    }
    const problems: string[] = [];
    if (typeof data.board !== 'string' || !isValidName(data.board)) {
        problems.push('"board" has to be a name made of letters, digits and _');
    }
    if (!isObject(data.panels) || !Object.keys(data.panels).length) {
        return [...problems, '"panels" has to hold at least one panel'];
    }
    for (const [name, panel] of Object.entries(data.panels)) {
        if (!isValidName(name)) {
            problems.push(`The panel name ${JSON.stringify(name)} is not valid`);
        }
        if (!isObject(panel) || !BOARD_PANELS.includes(panel.type as BoardPanelType)) {
            problems.push(`The panel ${name} has an unknown type`);
        } else if (panel.type === 'table' && !Array.isArray(panel.columns)) {
            problems.push(`The table ${name} needs "columns"`);
        }
    }
    if (!Array.isArray(data.layouts) || !data.layouts.length) {
        return [...problems, '"layouts" has to hold at least one layout'];
    }
    const names = Object.keys(data.panels);
    data.layouts.forEach((layout: unknown, i) => {
        if (!isObject(layout) || !(Array.isArray(layout.items) || Array.isArray(layout.rows))) {
            problems.push(`layouts[${i}] needs "items" or "rows"`);
        } else {
            problems.push(...checkLayout(layout, names).map(problem => `layouts[${i}]: ${problem}`));
        }
    });
    return problems;
}
