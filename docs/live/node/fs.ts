// The parts of node:fs that the programs use, on files in memory. They are gone when the page is closed.
import path from 'path-browserify';
import accounts from '../files/accounts.json' with { type: 'text' };
import controls from '../../../samples/gallery/controls.form.json' with { type: 'text' };
import overview from '../../examples/overview.board.json' with { type: 'text' };
import token from '../../examples/token.form.json' with { type: 'text' };

export const HOME = '/home/demo';

const changed = new Date('2026-11-20T09:30:00Z');
const files = new Map<string, { text: string; changed: Date }>();
const folders = new Set(['/', '/home', HOME, `${HOME}/archive`]);

// The bundler hands over the text of the JSON files, while the compiler believes that they are objects
const put = (name: string, text: unknown): unknown => files.set(path.join(HOME, name), { text: text as string, changed });
put('token.form.json', token);
put('overview.board.json', overview);
put('controls.form.json', controls);
put('accounts.json', accounts);
put('notes.txt', 'These files live in the memory of this page.\n');
put('archive/2025.json', '{}\n');

type Target = string | URL;
// A program that loads a file next to itself asks for a URL. All of them are in the home folder
const pathOf = (target: Target): string => (target instanceof URL ? path.join(HOME, path.basename(target.pathname)) : path.resolve(HOME, target));

const missing = (target: string): Error => Object.assign(new Error(`ENOENT: no such file or directory, open '${target}'`), { code: 'ENOENT' });

const describe = (target: string) => {
    const file = files.get(target);
    if (!file && !folders.has(target)) {
        throw missing(target);
    }
    return { isDirectory: () => !file, size: file ? new TextEncoder().encode(file.text).length : 0, mtime: file?.changed ?? changed };
};

export default {
    async readFile(target: Target): Promise<string> {
        const file = files.get(pathOf(target));
        if (!file) {
            throw missing(pathOf(target));
        }
        return file.text;
    },
    async writeFile(target: Target, text: string): Promise<void> {
        files.set(pathOf(target), { text, changed: new Date() });
    },
    async stat(target: Target) {
        return describe(pathOf(target));
    },
    async mkdir(target: Target): Promise<void> {
        folders.add(pathOf(target));
    },
    async readdir(target: Target) {
        const folder = pathOf(target);
        if (!folders.has(folder)) {
            throw missing(folder);
        }
        return [...folders, ...files.keys()]
            .filter(name => name !== '/' && path.dirname(name) === folder)
            .map(name => ({ name: path.basename(name), isDirectory: () => folders.has(name) }));
    }
};
