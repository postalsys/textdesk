type Letter =
    'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J' | 'K' | 'L' | 'M' | 'N' | 'O' | 'P' | 'Q' | 'R' | 'S' | 'T' | 'U' | 'V' | 'W' | 'X' | 'Y' | 'Z';
type FunctionKey = `F${1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12}`;
type Named = 'Enter' | 'Esc' | 'Tab' | 'Space' | 'Backspace' | 'Insert' | 'Delete' | 'Home' | 'End' | 'PageUp' | 'PageDown' | 'Up' | 'Down' | 'Left' | 'Right';
type Modifier = 'Ctrl' | 'Alt' | 'Shift';

type KeyTable = { [K in Named | FunctionKey]: K } & { [K in FunctionKey | Named as `${Modifier}${K}`]: string } & {
    [K in Letter as `Ctrl${K}` | `Alt${K}`]: string;
};

const LETTERS = Array.from({ length: 26 }, (_, i) => String.fromCharCode(65 + i));
const FUNCTIONS = Array.from({ length: 12 }, (_, i) => `F${i + 1}`);
const NAMED = ['Enter', 'Esc', 'Tab', 'Space', 'Backspace', 'Insert', 'Delete', 'Home', 'End', 'PageUp', 'PageDown', 'Up', 'Down', 'Left', 'Right'];

function buildKeys(): KeyTable {
    const table: Record<string, string> = {};
    for (const name of [...NAMED, ...FUNCTIONS]) {
        table[name] = name;
        for (const modifier of ['Ctrl', 'Alt', 'Shift']) {
            table[modifier + name] = `${modifier}+${name}`;
        }
    }
    for (const letter of LETTERS) {
        table[`Ctrl${letter}`] = `Ctrl+${letter}`;
        table[`Alt${letter}`] = `Alt+${letter}`;
    }
    return table as KeyTable;
}

/** Key names for shortcuts, for example `key.F4`, `key.AltX` or `key.CtrlS`. Any key name is a plain string, so `'Ctrl+Shift+F5'` works as well. */
export const key: KeyTable = buildKeys();

const MODIFIERS = ['Ctrl', 'Alt', 'Shift'];

/** Puts a key name into the form that key events use: `alt+x` becomes `Alt+X`. */
export function normalizeKey(name: string): string {
    // A trailing plus is the plus key itself, as in `Ctrl++`
    const parts = name.endsWith('+') ? [...name.slice(0, -1).split('+').filter(Boolean), '+'] : name.split('+');
    const base = parts.pop() ?? '';
    const given = parts.map(part => part.trim().toLowerCase());
    const modifiers = MODIFIERS.filter(modifier => given.includes(modifier.toLowerCase()));
    const known = [...NAMED, ...FUNCTIONS].find(item => item.toLowerCase() === base.trim().toLowerCase());
    const plain = modifiers.length && base.length === 1 ? base.toUpperCase() : base;
    return [...modifiers, known ?? plain].join('+');
}
