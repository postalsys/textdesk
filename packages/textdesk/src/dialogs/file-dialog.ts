import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { Button } from '../controls/button.js';
import { Input } from '../controls/input.js';
import { Label, StaticText } from '../controls/label.js';
import { Table } from '../controls/table.js';
import { cm, type Command } from '../core/commands.js';
import { format, strings } from '../core/strings.js';
import { clamp } from '../core/geometry.js';
import type { Application } from '../view/application.js';
import { Dialog } from './dialog.js';
import { confirmBox, inputBox, messageBox } from './message-box.js';

export interface FileDialogOptions {
    title?: string;
    /** What the dialog is for: an existing file, a file to write, or a folder. */
    mode?: 'open' | 'save' | 'folder';
    /** Folder to start in. */
    folder?: string;
    /** Suggested name, for saving. */
    name?: string;
    /** Only files that match, for example `*.json` or `*.ts;*.js`. */
    pattern?: string;
    /** Shows files whose name starts with a dot. */
    hidden?: boolean;
}

interface Entry {
    name: string;
    folder: boolean;
    size: number;
    changed: Date;
}

const PATTERN = /[*?]/;
const WINDOWS = process.platform === 'win32';

/** Stands for the list of drives, which is above the top folder of each drive on Windows. */
const DRIVES = '';
/** How long to wait for drives. One on a server that does not answer can take much longer. */
const DRIVE_TIMEOUT = 2000;

/** Turns `*.ts;*.js` into a test for names. */
export function patternTest(pattern: string): (name: string) => boolean {
    const parts = pattern
        .split(';')
        .map(part => part.trim())
        .filter(Boolean)
        .map(
            part =>
                new RegExp(
                    `^${part
                        .replace(/[.+^${}()|[\]\\]/g, '\\$&')
                        .replace(/\*+/g, '.*')
                        .replace(/\?/g, '.')}$`,
                    'i'
                )
        );
    return name => !parts.length || parts.some(part => part.test(name));
}

export function fileSize(bytes: number): string {
    const units = ['B', 'KB', 'MB', 'GB', 'TB'];
    let [value, unit] = [bytes, 0];
    while (value >= 1000 && unit < units.length - 1) {
        value /= 1024;
        unit++;
    }
    return `${unit && value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`;
}

const two = (value: number): string => String(value).padStart(2, '0');
const dateText = (date: Date): string =>
    `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())} ${two(date.getHours())}:${two(date.getMinutes())}`;

async function readFolder(folder: string, hidden: boolean): Promise<Entry[]> {
    const names = await fs.readdir(folder, { withFileTypes: true });
    const entries = await Promise.all(
        names
            .filter(item => hidden || !item.name.startsWith('.'))
            .map(async item => {
                try {
                    const stat = await fs.stat(path.join(folder, item.name));
                    return { name: item.name, folder: stat.isDirectory(), size: stat.size, changed: stat.mtime };
                } catch {
                    // A dangling link, or a file that has just been deleted
                    return null;
                }
            })
    );
    return entries.filter(entry => entry !== null);
}

/** The folder above, or null at the top. */
function folderAbove(folder: string): string | null {
    if (folder === DRIVES) {
        return null;
    }
    const above = path.dirname(folder);
    return above !== folder ? above : WINDOWS ? DRIVES : null;
}

/** Windows has no list of drives that Node.js could read, so every letter is tried. */
async function readDrives(): Promise<Entry[]> {
    const found = new Map<string, Entry>();
    const tries = Array.from({ length: 26 }, async (_, i) => {
        const name = `${String.fromCharCode(65 + i)}:\\`;
        const stat = await fs.stat(name).catch(() => null);
        if (stat) {
            found.set(name, { name, folder: true, size: 0, changed: stat.mtime });
        }
    });
    let timer: NodeJS.Timeout | undefined;
    await Promise.race([Promise.all(tries), new Promise(resolve => (timer = setTimeout(resolve, DRIVE_TIMEOUT)))]);
    clearTimeout(timer);
    return [...found.values()];
}

class FileDialog extends Dialog {
    path: string | null = null;
    private readonly mode: 'open' | 'save' | 'folder';
    private readonly input: Input;
    private readonly table: Table<Entry>;
    private readonly location: StaticText;
    private folder: string;
    private pattern: string;
    private readonly hidden: boolean;
    private names = new Set<string>();

    constructor(options: FileDialogOptions, cols: number, rows: number) {
        const mode = options.mode ?? 'open';
        const titles = { open: strings.openFile, save: strings.saveFile, folder: strings.chooseFolder };
        // The dialog takes more room in a larger terminal
        const [width, height] = [clamp(cols - 24, 58, 96), clamp(rows - 8, 18, 34)];
        super({ title: options.title ?? titles[mode], width, height, resizable: true, zoomable: true });
        this.mode = mode;
        this.hidden = options.hidden ?? false;
        this.pattern = options.pattern ?? '';
        this.folder = path.resolve(options.folder ?? '.');
        this.input = new Input({ value: options.name ?? (mode === 'open' ? this.pattern : ''), label: strings.fileName });
        this.table = new Table<Entry>({
            columns: [
                {
                    title: strings.columnName,
                    key: 'name',
                    // The name of a drive has its slash already
                    format: (_, row) => (row.folder && this.folder !== DRIVES ? `${row.name}/` : row.name),
                    tone: (_, row) => (row.folder ? 'strong' : null)
                },
                { title: strings.columnSize, key: 'size', align: 'right', width: 8, format: (_, row) => (row.folder ? '' : fileSize(row.size)) },
                { title: strings.columnChanged, key: 'changed', width: 16, priority: -1, format: value => dateText(value as Date) }
            ],
            command: 'openEntry',
            onSelect: row => this.showRow(row)
        });
        this.location = new StaticText('');
        const side = width - 16;
        const labels = { open: strings.open, save: strings.save, folder: strings.choose };
        if (mode !== 'folder') {
            this.add(new Label(strings.fileName, this.input), 3, 2);
            this.add(this.input, 3, 3, side - 5, 1).anchor = ['left', 'right'];
        }
        const top = mode === 'folder' ? 2 : 5;
        this.add(new Label(strings.files, this.table), 3, top);
        this.add(this.table, 3, top + 1, side - 5, height - top - 5).anchor = ['left', 'right', 'top', 'bottom'];
        this.add(new Button(labels[mode], cm.ok, { default: true }), side, 3).anchor = ['right'];
        this.add(new Button(strings.cancel, cm.cancel), side, 6).anchor = ['right'];
        if (mode !== 'open') {
            this.add(new Button(strings.newFolder, 'newFolder'), side, 9).anchor = ['right'];
        }
        this.add(this.location, 3, height - 3, width - 6, 1).anchor = ['left', 'right', 'bottom'];
        this.startAt(mode === 'folder' ? this.table : this.input);
    }

    override onAttach(): void {
        this.app?.guard(() => this.go(this.folder));
    }

    private showRow(row: Entry | null): void {
        if (row && !row.folder && this.mode !== 'folder') {
            this.input.value = row.name;
        }
    }

    private async go(folder: string): Promise<void> {
        let entries: Entry[];
        try {
            entries = folder === DRIVES ? await readDrives() : await readFolder(folder, this.hidden);
        } catch {
            if (this.app) {
                await messageBox(this.app, format(strings.cannotRead, { name: folder }), { title: strings.error });
            }
            return;
        }
        const matches = patternTest(this.pattern);
        const shown = entries.filter(entry => entry.folder || (this.mode !== 'folder' && matches(entry.name)));
        const byName = (a: Entry, b: Entry): number => Number(b.folder) - Number(a.folder) || a.name.localeCompare(b.name);
        const up = folderAbove(folder) === null ? [] : [{ name: '..', folder: true, size: 0, changed: new Date() }];
        this.folder = folder;
        this.names = new Set(entries.map(entry => entry.name));
        this.table.filter = '';
        this.table.rows = [...up, ...shown.sort(byName)];
        this.location.text = folder === DRIVES ? strings.drives : this.pattern && this.mode !== 'folder' ? path.join(folder, this.pattern) : folder;
    }

    private resolve(text: string): string {
        const name = text.trim();
        if (WINDOWS && /^[a-z]:$/i.test(name)) {
            // Without the slash, it would be the current folder of that drive
            return `${name}\\`;
        }
        const home = name === '~' || name.startsWith('~/') || (WINDOWS && name.startsWith('~\\'));
        return path.resolve(this.folder, home ? path.join(os.homedir(), name.slice(1)) : name);
    }

    /** The full path of a row in the table. */
    private pathOf(entry: Entry): string {
        return entry.name === '..' ? (folderAbove(this.folder) ?? this.folder) : path.join(this.folder, entry.name);
    }

    override async accept(): Promise<void> {
        if (this.mode === 'folder') {
            const row = this.table.selected;
            const target = row && row.name !== '..' && this.table.focused ? this.pathOf(row) : this.folder;
            if (target === DRIVES) {
                // The list of drives is not a folder itself
                return;
            }
            this.path = target;
            this.close(cm.ok);
            return;
        }
        const name = this.input.value.trim();
        if (PATTERN.test(name)) {
            this.pattern = name;
            await this.go(this.folder);
            return;
        }
        if (name && this.folder === DRIVES && !/^([a-z]:|[~\\/])/i.test(name)) {
            // A name alone says nothing about the drive
            await messageBox(this.app!, format(strings.fileNotFound, { name }), { title: strings.error });
        } else if (name) {
            await this.choose(this.resolve(name));
        }
    }

    private async choose(target: string): Promise<void> {
        const app = this.app!;
        const stat = await fs.stat(target).catch(() => null);
        if (stat?.isDirectory()) {
            this.input.value = this.mode === 'open' ? this.pattern : '';
            await this.go(target);
            return;
        }
        const name = path.basename(target);
        if (this.mode === 'open' && !stat) {
            await messageBox(app, format(strings.fileNotFound, { name }), { title: strings.error });
            return;
        }
        if (this.mode === 'save' && stat && !(await confirmBox(app, format(strings.replaceFile, { name })))) {
            return;
        }
        this.path = target;
        this.close(cm.ok);
    }

    override onDialogCommand(command: Command, data?: unknown): boolean {
        if (command === 'openEntry') {
            const entry = data as Entry;
            this.app?.guard(() => (entry.folder ? this.go(this.pathOf(entry)) : this.choose(this.pathOf(entry))));
            return true;
        }
        if (command === 'newFolder') {
            this.app?.guard(() => this.makeFolder());
            return true;
        }
        return false;
    }

    private async makeFolder(): Promise<void> {
        if (this.folder === DRIVES) {
            return;
        }
        const app = this.app!;
        const validate = (value: string): string | null => (this.names.has(value) ? format(strings.replaceFile, { name: value }) : null);
        const name = await inputBox(app, strings.newFolderName, { required: true, validate });
        if (name) {
            const target = this.resolve(name);
            await fs.mkdir(target, { recursive: true });
            await this.go(target);
        }
    }
}

/** Lets the user choose a file or folder. Resolves with its full path, or null when the user cancels. */
export async function fileDialog(app: Application, options: FileDialogOptions = {}): Promise<string | null> {
    const dialog = new FileDialog(options, app.cols, app.rows);
    return (await app.desktop.exec(dialog)) === cm.ok ? dialog.path : null;
}
