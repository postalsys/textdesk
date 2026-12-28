import { textWidth } from '../term/width.js';

/** Labels mark their highlighted letter with tildes: `~F~ile`. */

export const stripHot = (label: string): string => label.replace(/~/g, '');

/** The highlighted letter of a label in upper case, or an empty string. */
export function hotkeyOf(label: string): string {
    const letter = /~([^~])[^~]*~/.exec(label)?.[1] ?? '';
    return letter.toUpperCase();
}

export const labelWidth = (label: string): number => textWidth(stripHot(label));

/** True when a key is the hotkey of a label, alone or with Alt. */
export function isHotkey(key: string, label: string, withAlt: boolean): boolean {
    const hot = hotkeyOf(label);
    return hot !== '' && (withAlt ? key === `Alt+${hot}` : key.toUpperCase() === hot);
}
