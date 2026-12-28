import { Button } from '../controls/button.js';
import { CheckBox, CheckGroup, ComboBox, RadioGroup } from '../controls/choices.js';
import { Control } from '../controls/control.js';
import { Input } from '../controls/input.js';
import { GroupBox, Label, StaticText } from '../controls/label.js';
import { List } from '../controls/list.js';
import { Memo } from '../controls/memo.js';
import { ProgressBar } from '../controls/progress.js';
import { labelWidth, stripHot } from '../core/hot.js';
import { Dialog } from '../dialogs/dialog.js';
import type { View, ViewOptions } from '../view/view.js';
import { checkForm, type FormControl, type FormFile } from './schema.js';
import { readJson, type JsonSource } from './source.js';

type Values = object;

/** Leaves out what is not given, because the options of the controls tell missing from undefined. */
function pick<K extends keyof FormControl>(control: FormControl, ...keys: K[]): Partial<Pick<FormControl, K>> {
    return Object.fromEntries(keys.filter(key => control[key] !== undefined).map(key => [key, control[key]])) as Partial<Pick<FormControl, K>>;
}

/** A list as a control of a form: its value is the chosen option. */
class ListControl extends List<string> {
    required = false;
}

type Builder = (control: FormControl, base: ViewOptions & { label?: string; required?: boolean }) => View;

const text = (value: unknown): string => (value === undefined || value === null ? '' : String(value));
const list = (value: unknown): string[] => (Array.isArray(value) ? value.map(String) : []);

const inputOptions = (control: FormControl): object => ({
    ...pick(control, 'placeholder', 'kind', 'minLength', 'maxLength', 'min', 'max'),
    value: text(control.value)
});

const BUILDERS: Record<FormControl['type'], Builder> = {
    label: (control, base) => new Label(control.label ?? '', null, base),
    text: (control, base) => new StaticText(control.text ?? '', { ...base, ...pick(control, 'tone') }),
    input: (control, base) => new Input({ ...base, ...inputOptions(control) }),
    password: (control, base) => new Input({ ...base, ...inputOptions(control), password: true }),
    memo: (control, base) => new Memo({ ...base, ...pick(control, 'maxLength'), value: text(control.value) }),
    checkbox: (control, base) => new CheckBox({ ...base, value: control.value === true }),
    checks: (control, base) => new CheckGroup({ ...base, options: control.options ?? [], value: list(control.value) }),
    radio: (control, base) =>
        new RadioGroup({ ...base, options: control.options ?? [], ...(control.value === undefined ? {} : { value: text(control.value) }) }),
    combo: (control, base) => new ComboBox({ ...base, options: control.options ?? [], ...(control.value === undefined ? {} : { value: text(control.value) }) }),
    list: (control, base) => {
        const items = (control.options ?? []).map(item => (typeof item === 'string' ? { label: item } : item));
        const view = new ListControl({ ...base, items: items.map(item => ({ text: stripHot(item.label), value: item.value ?? stripHot(item.label) })) });
        view.value = control.value === undefined ? null : text(control.value);
        return view;
    },
    button: (control, base) => new Button(control.label ?? '', control.command ?? '', { ...base, ...pick(control, 'default') }),
    progress: (_control, base) => new ProgressBar(base),
    group: (control, base) => new GroupBox(control.text ?? stripHot(control.label ?? ''), base)
};

/** Types that show their label themselves. */
const OWN_LABEL: readonly FormControl['type'][] = ['label', 'text', 'checkbox', 'button', 'progress', 'group'];

/** Creates the view of one control of a form file. */
export function buildControl(control: FormControl): View {
    const view = BUILDERS[control.type](control, pick(control, 'name', 'label', 'help', 'anchor', 'required', 'disabled'));
    const smallest = view.minSize();
    view.width = control.width ?? smallest.width;
    view.height = control.height ?? smallest.height;
    return view;
}

/** Place of the label of a control, or null when the control has none or shows it itself. */
export function labelPlace(control: FormControl): [number, number] | null {
    if (!control.label || OWN_LABEL.includes(control.type)) {
        return null;
    }
    if (control.labelAt) {
        return control.labelAt;
    }
    const [x, y] = control.at;
    return x >= labelWidth(control.label) + 3 ? [2, y] : [x, y - 1];
}

/** A dialog made from a form file. `values` has one property for every named control. */
export class Form<T extends Values = Record<string, unknown>> extends Dialog {
    /** The views by their name. */
    readonly fields: Record<string, View> = {};

    constructor(file: FormFile) {
        super({ title: file.title ?? '', width: file.size[0], height: file.size[1], resizable: file.resizable ?? false, zoomable: false });
        for (const control of file.controls) {
            const view = buildControl(control);
            const place = labelPlace(control);
            // Groups are a background, so controls inside them come later and stay on top
            if (place) {
                const label = new Label(control.label!, view);
                const right = control.anchor?.includes('right') && !control.anchor.includes('left');
                label.anchor = [
                    ...(right ? (['right'] as const) : []),
                    ...(control.anchor?.includes('bottom') && !control.anchor.includes('top') ? (['bottom'] as const) : [])
                ];
                this.add(label, place[0], place[1]);
            }
            this.add(view, control.at[0], control.at[1], view.width, view.height);
            if (control.name) {
                this.fields[control.name] = view;
            }
        }
        const first = this.children.find(child => child.canFocus && !(child instanceof Button));
        if (first) {
            this.startAt(first);
        }
    }

    get values(): T {
        const lists = this.children.filter(child => child instanceof ListControl);
        return { ...this.getValues(), ...Object.fromEntries(lists.map(item => [item.name, item.value])) } as T;
    }

    set values(values: Partial<T>) {
        this.setValues(values);
        for (const child of this.children) {
            if (child instanceof ListControl && child.name in values) {
                child.value = (values as Record<string, string>)[child.name] ?? null;
            }
        }
    }

    /** A control by its name. Throws when the form has none, which is a mistake in the program. */
    field<V extends View = Control<unknown>>(name: keyof T & string): V {
        const view = this.fields[name];
        if (!view) {
            throw new Error(`The form has no field ${name}`);
        }
        return view as V;
    }
}

/**
 * Loads a form made with the designer. The source is a path, a URL such as
 * `new URL('./token.form.json', import.meta.url)`, or the content of the file.
 */
export async function loadForm<T extends Values = Record<string, unknown>>(source: JsonSource<FormFile>): Promise<Form<T>> {
    return new Form<T>(await readJson(source, checkForm));
}
