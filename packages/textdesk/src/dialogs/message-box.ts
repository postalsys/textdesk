import { Button } from '../controls/button.js';
import { Input, type InputOptions } from '../controls/input.js';
import { Label, StaticText } from '../controls/label.js';
import { ProgressBar } from '../controls/progress.js';
import { cm, type Command } from '../core/commands.js';
import { clamp } from '../core/geometry.js';
import { format, strings } from '../core/strings.js';
import type { Tone } from '../core/theme.js';
import { textWidth, wrap } from '../term/width.js';
import type { Application } from '../view/application.js';
import { Dialog } from './dialog.js';

export interface MessageOptions {
    title?: string;
    /** Buttons as label and command, with the first one as the default. */
    buttons?: readonly (readonly [label: string, command: Command])[];
    /** Command of the button that Enter presses. The first button when left out. */
    default?: Command;
    /** Colour with a meaning for the text. */
    tone?: Tone;
}

function textDialog(app: Application, title: string, text: string, extraRows: number, minWidth: number): { dialog: Dialog; lines: string[]; width: number } {
    const longest = Math.max(...text.split('\n').map(textWidth), textWidth(title) + 8);
    const width = clamp(longest + 6, minWidth, Math.max(minWidth, Math.min(70, app.cols - 4)));
    const lines = wrap(text, width - 6);
    const dialog = new Dialog({ title, width, height: lines.length + extraRows });
    return { dialog, lines, width };
}

/** Shows a text and waits for a button. Resolves with the command of the button, or `cancel` after Esc. */
export function messageBox(app: Application, text: string, options: MessageOptions = {}): Promise<Command> {
    const pairs = options.buttons ?? [[strings.ok, cm.ok]];
    const wanted = options.default ?? pairs[0]?.[1];
    const buttons = pairs.map(([label, command]) => new Button(label, command, { default: command === wanted }));
    const buttonsWidth = buttons.reduce((sum, button) => sum + button.width + 2, 4);
    const { dialog, lines, width } = textDialog(app, options.title ?? strings.message, text, 7, Math.max(30, buttonsWidth));
    // Every button is an answer, so it closes the box whatever its command is
    for (const button of buttons) {
        const { command } = button;
        button.onPress = () => dialog.close(command);
    }
    dialog.add(new StaticText(lines.join('\n'), options.tone ? { tone: options.tone } : {}), 3, 2, width - 6, lines.length);
    dialog.addButtons(lines.length + 3, buttons);
    dialog.startAt(buttons.find(button => button.command === wanted) ?? buttons[0]);
    return app.desktop.exec(dialog);
}

/** Asks a question with Yes and No. Resolves with true for Yes. */
export async function confirmBox(app: Application, text: string, options: { title?: string; default?: 'yes' | 'no' } = {}): Promise<boolean> {
    const result = await messageBox(app, text, {
        title: options.title ?? strings.confirm,
        buttons: [
            [strings.yes, cm.yes],
            [strings.no, cm.no]
        ],
        default: options.default === 'yes' ? cm.yes : cm.no
    });
    return result === cm.yes;
}

export interface TypedConfirmOptions {
    title?: string;
    /** The word to type, exactly as given. */
    word: string;
    /** Label of the button that goes ahead. */
    button: string;
    tone?: Tone;
}

/** For actions that can not be undone: the button works only after a word has been typed. Cancel is the default. */
export async function typedConfirm(app: Application, text: string, options: TypedConfirmOptions): Promise<boolean> {
    const { dialog, lines, width } = textDialog(app, options.title ?? strings.confirm, text, 9, 46);
    const label = format(strings.typeToConfirm, { word: options.word });
    dialog.add(new StaticText(lines.join('\n'), options.tone ? { tone: options.tone } : {}), 3, 2, width - 6, lines.length);
    const go = new Button(options.button, cm.ok, { disabled: true });
    const input = new Input({ onChange: value => (go.disabled = value.trim() !== options.word) });
    const row = lines.length + 3;
    const caption = dialog.add(new Label(label, input), 3, row);
    dialog.add(input, 4 + caption.width, row, Math.max(8, Math.min(width - caption.width - 7, textWidth(options.word) + 8)), 1);
    dialog.addButtons(row + 2, [go, new Button(strings.cancel, cm.cancel, { default: true })]);
    dialog.startAt(input);
    return (await app.desktop.exec(dialog)) === cm.ok;
}

/** Asks for one line of text. Resolves with null when the user cancels. */
export async function inputBox(app: Application, label: string, options: InputOptions & { title?: string } = {}): Promise<string | null> {
    const width = clamp(Math.max(textWidth(label), textWidth(options.value ?? '')) + 12, 44, Math.max(44, Math.min(70, app.cols - 4)));
    const dialog = new Dialog({ title: options.title ?? '', width, height: 9 });
    const input = new Input({ label, ...options });
    dialog.add(new Label(label, input), 3, 2);
    dialog.add(input, 3, 3, width - 6, 1);
    dialog.addButtons(5, [new Button(strings.ok, cm.ok, { default: true }), new Button(strings.cancel, cm.cancel)]);
    dialog.startAt(input);
    return (await app.desktop.exec(dialog)) === cm.ok ? input.value : null;
}

export interface ProgressState {
    /** Share that is done, from 0 to 1, or null while it is not known. */
    value: number | null;
    /** What is being done right now. */
    text?: string;
}

export interface ProgressOptions {
    title?: string;
    text?: string;
    /** Shows a Cancel button that aborts the signal. On by default. */
    cancel?: boolean;
}

/**
 * Shows a progress bar while a task runs, and closes it when the task ends. The task reports through the
 * first argument and stops when the signal is aborted. Its result or error is passed on.
 */
export async function progressBox<T>(
    app: Application,
    task: (report: (state: ProgressState) => void, signal: AbortSignal) => Promise<T>,
    options: ProgressOptions = {}
): Promise<T> {
    const abort = new AbortController();
    const canCancel = options.cancel !== false;
    const width = clamp(app.cols - 8, 36, 60);
    const dialog = new Dialog({ title: options.title ?? '', width, height: canCancel ? 9 : 6, closable: false });
    const text = dialog.add(new StaticText(options.text ?? strings.working), 3, 2, width - 6, 1);
    const bar = dialog.add(new ProgressBar(), 3, 3, width - 6, 1);
    let ended = false;
    dialog.status = null;
    // Neither Esc nor the button closes the box. They ask the task to stop, and its end closes the box
    dialog.onCommand = command => {
        if ((command === cm.cancel || command === cm.close) && canCancel && !abort.signal.aborted) {
            text.text = strings.stopping;
            abort.abort();
        }
        return command === cm.cancel || command === cm.close;
    };
    if (canCancel) {
        dialog.addButtons(5, [new Button(strings.cancel, cm.cancel)]);
    }
    const closed = app.desktop.exec(dialog);
    const report = (state: ProgressState): void => {
        if (!ended && !abort.signal.aborted) {
            bar.value = state.value;
            text.text = state.text ?? text.text;
        }
    };
    try {
        return await task(report, abort.signal);
    } finally {
        ended = true;
        dialog.close(cm.ok);
        await closed;
    }
}

Dialog.report = async (dialog, message) => {
    if (dialog.app) {
        await messageBox(dialog.app, message, { title: strings.error });
    }
};
