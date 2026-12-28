import {
    FORM_CONTROLS,
    isValidName,
    stripHot,
    type BoardFile,
    type BoardPanel,
    type FormControl,
    type FormFile,
    type FormChoice,
    type GridItem,
    type GridLayout
} from 'textdesk';

/** One line of the inspector: how a value is shown, edited and written back. */
export interface Property {
    name: string;
    help: string;
    kind: 'text' | 'number' | 'boolean' | 'choice' | 'flags' | 'lines';
    /** Values to choose from, for `choice` and `flags`. */
    choices?: readonly string[];
    min?: number;
    get(): string | number | boolean | readonly string[] | undefined;
    set(value: string | number | boolean | readonly string[] | undefined): void;
    /** Says what is wrong with a new value, or returns null. */
    check?: (value: string) => string | null;
}

type Bag = Record<string, unknown>;

const TONES = ['good', 'warning', 'problem', 'info', 'accent', 'neutral', 'strong'];
const nameCheck = (value: string): string | null => (isValidName(value) ? null : 'Use letters, digits and _, starting with a letter');

/** Makes a property for a plain field. An empty value removes the field, so the file holds only what was set. */
function field(target: Bag, name: string, kind: Property['kind'], help: string, extra: Partial<Property> = {}): Property {
    return {
        name,
        help,
        kind,
        get: () => target[name] as string,
        set: value => {
            const empty = value === '' || value === undefined || value === false || (Array.isArray(value) && !value.length);
            if (empty) {
                delete target[name];
            } else {
                target[name] = value;
            }
        },
        ...extra
    };
}

/** A property for one number of a pair such as `at` or `size`. */
function part(target: Bag, name: string, key: string, index: 0 | 1, help: string, min: number): Property {
    return {
        name,
        help,
        kind: 'number',
        min,
        get: () => (target[key] as number[])[index],
        set: value => {
            const pair = [...(target[key] as number[])];
            pair[index] = Math.max(min, Number(value) || 0);
            target[key] = pair;
        }
    };
}

function labelPlace(control: FormControl): Property {
    return {
        name: 'labelAt',
        help: 'Column and row of the label, for example 40,2. Left of the control when empty',
        kind: 'text',
        get: () => control.labelAt?.join(','),
        set: value => {
            const numbers = String(value ?? '')
                .split(',')
                .map(item => parseInt(item, 10));
            if (numbers.length === 2 && numbers.every(Number.isInteger)) {
                control.labelAt = numbers as [number, number];
            } else {
                delete control.labelAt;
            }
        },
        check: value => (value === '' || /^\s*\d+\s*,\s*\d+\s*$/.test(value) ? null : 'Two numbers with a comma, for example 40,2')
    };
}

const optionText = (item: string | FormChoice): string =>
    typeof item === 'string' ? item : item.value === undefined ? item.label : `${item.label} = ${item.value}`;

/** Reads `~A~ll = *` as a label with a value of its own. */
export function parseOption(line: string): string | FormChoice {
    const match = /^(.*?)\s+=\s+(.*)$/.exec(line);
    return match ? { label: match[1], value: match[2] } : line;
}

const optionsOf = (control: FormControl): Property => ({
    name: 'options',
    help: 'One choice per line. "Label = value" gives a choice a value of its own',
    kind: 'lines',
    get: () => (control.options ?? []).map(optionText),
    set: value => {
        control.options = (value as string[]).filter(line => line.trim()).map(line => parseOption(line.trim()));
    }
});

const optionValues = (control: FormControl): string[] =>
    (control.options ?? []).map(item => (typeof item === 'string' ? stripHot(item) : (item.value ?? stripHot(item.label))));

const FIELDS: Record<FormControl['type'], (control: FormControl, bag: Bag) => Property[]> = {
    label: () => [],
    text: (_, bag) => [
        field(bag, 'text', 'text', 'The text. It wraps inside the width'),
        field(bag, 'tone', 'choice', 'Colour by meaning', { choices: ['', ...TONES] })
    ],
    input: (_, bag) => [
        field(bag, 'value', 'text', 'What the field holds at first'),
        field(bag, 'placeholder', 'text', 'Shown while the field is empty'),
        field(bag, 'kind', 'choice', 'What the text is checked for', { choices: ['', 'email', 'url', 'number', 'integer'] }),
        field(bag, 'minLength', 'number', 'Shortest text'),
        field(bag, 'maxLength', 'number', 'Longest text'),
        field(bag, 'min', 'number', 'Smallest number', { min: -Infinity }),
        field(bag, 'max', 'number', 'Largest number', { min: -Infinity })
    ],
    password: (_, bag) => [field(bag, 'minLength', 'number', 'Shortest text'), field(bag, 'maxLength', 'number', 'Longest text')],
    memo: (_, bag) => [field(bag, 'value', 'text', 'What the field holds at first'), field(bag, 'maxLength', 'number', 'Longest text')],
    checkbox: (_, bag) => [field(bag, 'value', 'boolean', 'On at first')],
    checks: (control, bag) => [optionsOf(control), field(bag, 'value', 'flags', 'Choices that are on at first', { choices: optionValues(control) })],
    radio: (control, bag) => [optionsOf(control), field(bag, 'value', 'choice', 'The choice at first', { choices: ['', ...optionValues(control)] })],
    combo: (control, bag) => [optionsOf(control), field(bag, 'value', 'choice', 'The choice at first', { choices: ['', ...optionValues(control)] })],
    list: (control, bag) => [optionsOf(control), field(bag, 'value', 'choice', 'The choice at first', { choices: ['', ...optionValues(control)] })],
    button: (_, bag) => [
        field(bag, 'command', 'text', 'Sent when the button is pressed. "ok" and "cancel" close the form'),
        field(bag, 'default', 'boolean', 'Enter presses this button')
    ],
    progress: () => [],
    group: (_, bag) => [field(bag, 'text', 'text', 'Title in the frame')]
};

const VALUES: readonly FormControl['type'][] = ['input', 'password', 'memo', 'checkbox', 'checks', 'radio', 'combo', 'list'];
const LABELED: readonly FormControl['type'][] = [...VALUES, 'label', 'button'];

export function controlProperties(form: FormFile, control: FormControl): Property[] {
    const bag = control as unknown as Bag;
    const holdsValue = VALUES.includes(control.type);
    const taken = form.controls.filter(item => item !== control).map(item => item.name);
    return [
        {
            name: 'type',
            help: 'Kind of the control',
            kind: 'choice',
            choices: FORM_CONTROLS,
            get: () => control.type,
            set: value => {
                control.type = value as FormControl['type'];
                if (['checks', 'radio', 'combo', 'list'].includes(control.type)) {
                    control.options ??= ['One', 'Two'];
                }
                delete control.value;
            }
        },
        ...(holdsValue
            ? [
                  field(bag, 'name', 'text', 'Name of the value in the program', {
                      check: value => (taken.includes(value) ? 'Another control has this name' : nameCheck(value))
                  })
              ]
            : []),
        ...(LABELED.includes(control.type) ? [field(bag, 'label', 'text', 'Label. Put ~ around the letter that jumps here')] : []),
        part(bag, 'left', 'at', 0, 'Column, counted with the frame', 1),
        part(bag, 'top', 'at', 1, 'Row, counted with the frame', 1),
        field(bag, 'width', 'number', 'Width in cells', { min: 1 }),
        ...(['memo', 'list', 'text', 'group', 'checks', 'radio'].includes(control.type) ? [field(bag, 'height', 'number', 'Height in rows', { min: 1 })] : []),
        ...FIELDS[control.type](control, bag),
        ...(holdsValue ? [field(bag, 'required', 'boolean', 'Must not be empty')] : []),
        field(bag, 'anchor', 'flags', 'Edges it stays close to when the form grows', { choices: ['left', 'right', 'top', 'bottom'] }),
        ...(holdsValue && control.type !== 'checkbox' ? [labelPlace(control)] : []),
        field(bag, 'help', 'text', 'Explained in the status line while the control has the focus')
    ];
}

export function formProperties(form: FormFile): Property[] {
    const bag = form as unknown as Bag;
    return [
        field(bag, 'form', 'text', 'Name of the form in the program', { check: nameCheck }),
        field(bag, 'title', 'text', 'Title in the frame'),
        part(bag, 'width', 'size', 0, 'Width with the frame', 12),
        part(bag, 'height', 'size', 1, 'Height with the frame', 5),
        field(bag, 'resizable', 'boolean', 'The user can make it larger. Anchors decide what stretches')
    ];
}

const PANEL_FIELDS: Partial<Record<BoardPanel['type'], (panel: BoardPanel, bag: Bag) => Property[]>> = {
    bars: (_, bag) => [field(bag, 'max', 'number', 'Value of a full bar. The largest one when empty')],
    columns: (_, bag) => [field(bag, 'max', 'number', 'Value of a full column. The largest one when empty')],
    table: (panel, bag) => [
        {
            name: 'columns',
            help: 'One heading per line. A > at the end moves the column to the right side of its cells',
            kind: 'lines',
            get: () => (panel.columns ?? []).map(item => (typeof item === 'string' ? item : item.align === 'right' ? `${item.title} >` : item.title)),
            set: value => {
                const old = new Map((panel.columns ?? []).filter(item => typeof item !== 'string').map(item => [item.title, item]));
                panel.columns = (value as string[])
                    .map(line => line.trim())
                    .filter(Boolean)
                    .map(line => {
                        const title = line.replace(/\s*>$/, '');
                        const { align: _align, ...rest } = old.get(title) ?? { title };
                        const column = { ...rest, ...(line.endsWith('>') ? { align: 'right' as const } : {}) };
                        return Object.keys(column).length > 1 ? column : title;
                    });
            }
        },
        field(bag, 'sort', 'text', 'Column to sort by at first. With - in front from the largest'),
        field(bag, 'id', 'text', 'Property that tells rows apart when the data changes')
    ],
    text: (_, bag) => [field(bag, 'text', 'text', 'The text')]
};

export function panelProperties(board: BoardFile, name: string, item: GridItem | null, types: readonly string[], rename: (to: string) => void): Property[] {
    const panel = board.panels[name];
    const bag = panel as unknown as Bag;
    const place = item as unknown as Bag;
    const spot = (key: string, help: string): Property => field(place, key, 'number', help, { min: 1 });
    return [
        {
            name: 'name',
            help: 'Name of the panel in the program',
            kind: 'text',
            get: () => name,
            set: value => rename(String(value)),
            check: value => (value !== name && value in board.panels ? 'Another panel has this name' : nameCheck(value))
        },
        field(bag, 'type', 'choice', 'What the panel shows', { choices: types }),
        field(bag, 'title', 'text', 'Title in the frame'),
        field(bag, 'data', 'text', 'Name of the data source. The name of the panel when empty'),
        ...(panel.type === 'bars' || panel.type === 'columns' || panel.type === 'sparkline' || panel.type === 'number'
            ? [field(bag, 'tone', 'choice', 'Colour by meaning', { choices: ['', ...TONES] })]
            : []),
        ...(PANEL_FIELDS[panel.type]?.(panel, bag) ?? []),
        field(bag, 'pane', 'choice', 'Background of the panel', { choices: ['', 'blue', 'cyan'] }),
        field(bag, 'command', 'text', 'Sent by Enter or a double click'),
        field(bag, 'help', 'text', 'Explained in the status line while the panel has the focus'),
        ...(item
            ? [spot('column', 'First column, from 1 to 12'), spot('width', 'Columns it covers'), spot('row', 'First row'), spot('height', 'Rows it covers')]
            : [])
    ];
}

/** Heights as text: numbers are rows of the terminal, shares end in fr. */
const heightsOf = (layout: GridLayout): Property => ({
    name: 'heights',
    help: 'Heights of the grid rows, one per line: a number of rows, or a share such as 2fr',
    kind: 'lines',
    get: () => (layout.heights ?? []).map(String),
    set: value => {
        const list = (value as string[]).map(line => line.trim()).filter(line => /^\d+(\.\d+)?(fr)?$/.test(line));
        if (list.length) {
            layout.heights = list.map(line => (line.endsWith('fr') ? (line as `${number}fr`) : Math.round(Number(line))));
        } else {
            delete (layout as { heights?: unknown }).heights;
        }
    }
});

export function boardProperties(board: BoardFile, layout: GridLayout): Property[] {
    const bag = board as unknown as Bag;
    const own = layout as unknown as Bag;
    return [
        field(bag, 'board', 'text', 'Name of the dashboard in the program', { check: nameCheck }),
        field(bag, 'title', 'text', 'Title of the dashboard'),
        field(bag, 'refresh', 'number', 'Seconds between two updates', { min: 1 }),
        { ...field(own, 'name', 'text', 'Name of this layout'), name: 'layout' },
        field(own, 'minWidth', 'number', 'The layout is used from this width of the terminal on'),
        field(own, 'minHeight', 'number', 'And from this height on'),
        heightsOf(layout)
    ];
}
