import { StringDecoder } from 'node:string_decoder';
import { keyEvent, type InputEvent, type KeyEvent, type MouseEvent } from '../core/events.js';

const TILDE_KEYS: Record<number, string> = {
    1: 'Home',
    2: 'Insert',
    3: 'Delete',
    4: 'End',
    5: 'PageUp',
    6: 'PageDown',
    7: 'Home',
    8: 'End',
    11: 'F1',
    12: 'F2',
    13: 'F3',
    14: 'F4',
    15: 'F5',
    17: 'F6',
    18: 'F7',
    19: 'F8',
    20: 'F9',
    21: 'F10',
    23: 'F11',
    24: 'F12'
};

// What rxvt and the Windows console of older Node.js versions send for F3 to F10 with Shift
const SHIFTED_FUNCTIONS: Record<number, string> = {
    25: 'F3',
    26: 'F4',
    28: 'F5',
    29: 'F6',
    31: 'F7',
    32: 'F8',
    33: 'F9',
    34: 'F10'
};

// They tell the modifiers of a numbered key by the last character
const RXVT_ENDINGS: Record<string, Modifiers> = {
    $: { ctrl: false, alt: false, shift: true },
    '^': { ctrl: true, alt: false, shift: false },
    '@': { ctrl: true, alt: false, shift: true }
};

const LETTER_KEYS: Record<string, string> = {
    A: 'Up',
    B: 'Down',
    C: 'Right',
    D: 'Left',
    E: 'Center',
    F: 'End',
    H: 'Home',
    P: 'F1',
    Q: 'F2',
    R: 'F3',
    S: 'F4'
};

// The Linux console sends its own codes for the first five function keys
const LINUX_KEYS: Record<string, string> = { A: 'F1', B: 'F2', C: 'F3', D: 'F4', E: 'F5' };

const CONTROL_KEYS: Record<number, string> = { 9: 'Tab', 13: 'Enter', 27: 'Esc', 32: 'Space', 127: 'Backspace' };

// Keypad keys in the Kitty keyboard protocol
const KEYPAD: Record<number, string> = {
    57414: 'Enter',
    57417: 'Left',
    57418: 'Right',
    57419: 'Up',
    57420: 'Down',
    57421: 'PageUp',
    57422: 'PageDown',
    57423: 'Home',
    57424: 'End',
    57425: 'Insert',
    57426: 'Delete'
};
const KEYPAD_TEXT = '0123456789./*-+';

/** Longest block of text accepted from one paste, in characters. */
const MAX_PASTE = 4 * 1024 * 1024;
const PASTE_START = '\x1b[200~';
const PASTE_END = '\x1b[201~';

interface Modifiers {
    ctrl: boolean;
    alt: boolean;
    shift: boolean;
}

function modifiersOf(parameter: number): Modifiers {
    const bits = Math.max(0, parameter - 1);
    return { shift: (bits & 1) !== 0, alt: (bits & 2) !== 0, ctrl: (bits & 4) !== 0 };
}

function textKey(char: string, modifiers: Modifiers): KeyEvent {
    const { ctrl, alt, shift } = modifiers;
    if (char === ' ') {
        return keyEvent('Space', ctrl || alt ? '' : ' ', modifiers);
    }
    if (!ctrl && !alt) {
        return { type: 'key', key: char, char, ctrl, alt, shift };
    }
    const upper = char.toUpperCase();
    // Shift is part of a combination only for letters. For `Alt+?` it is already in the character
    const shifted = char !== upper || upper !== char.toLowerCase() ? shift || (alt && !ctrl && char === upper) : false;
    return keyEvent(upper, '', { ctrl, alt, shift: shifted });
}

function controlKey(code: number): KeyEvent {
    if (code === 0) {
        return keyEvent('Space', '', { ctrl: true });
    }
    if (code === 8 || code === 127) {
        return keyEvent('Backspace');
    }
    // Enter arrives as a line feed from some multiplexers and scripts
    if (code === 10 || code === 13) {
        return keyEvent('Enter');
    }
    if (code === 9) {
        return keyEvent('Tab');
    }
    return keyEvent(String.fromCharCode(code + 64), '', { ctrl: true });
}

/** Parses what a terminal sends into events. Sequences may be cut anywhere between two chunks. */
export class InputParser {
    private buffer = '';
    private paste: string[] | null = null;
    private pasteSize = 0;
    private decoder = new StringDecoder('utf8');
    private lastClick = { time: 0, x: -1, y: -1, button: '', count: 0 };
    private now: () => number;

    /** While the framework asks the terminal questions, a cursor report is an answer and not a modified F3. */
    expectReplies = false;

    /** Codes 25 to 34 are F3 to F10 with Shift. The Linux console uses the same numbers for other keys. */
    shiftedFunctions = true;

    constructor(now: () => number = Date.now) {
        this.now = now;
    }

    /** True when the buffer holds a beginning that may be a lone Esc key or an unfinished sequence. */
    get pending(): boolean {
        return this.buffer !== '' && !this.paste;
    }

    feed(data: Buffer | string): InputEvent[] {
        this.buffer += typeof data === 'string' ? data : this.decoder.write(data);
        return this.drain(false);
    }

    /** Called when nothing followed for a while: what is left in the buffer is taken as it is. */
    flush(): InputEvent[] {
        return this.drain(true);
    }

    private drain(final: boolean): InputEvent[] {
        const events: InputEvent[] = [];
        while (this.buffer !== '') {
            if (this.paste) {
                if (!this.readPaste(events)) {
                    break;
                }
                continue;
            }
            const used = this.next(events, final);
            if (used === 0) {
                break;
            }
            this.buffer = this.buffer.slice(used);
        }
        return events;
    }

    private readPaste(events: InputEvent[]): boolean {
        const end = this.buffer.indexOf(PASTE_END);
        // The end marker may be cut in two, so its possible beginning stays in the buffer
        const ready = end >= 0 ? end : Math.max(0, this.buffer.length - PASTE_END.length);
        const part = this.buffer.slice(0, Math.min(ready, MAX_PASTE - this.pasteSize));
        this.paste!.push(part);
        this.pasteSize += part.length;
        if (end < 0) {
            this.buffer = this.buffer.slice(ready);
            return false;
        }
        this.buffer = this.buffer.slice(end + PASTE_END.length);
        events.push({ type: 'paste', text: this.paste!.join('').replace(/\r\n?/g, '\n') });
        this.paste = null;
        this.pasteSize = 0;
        return true;
    }

    /** Reads one event from the start of the buffer. Returns the characters used, 0 when more input is needed. */
    private next(events: InputEvent[], final: boolean): number {
        const code = this.buffer.codePointAt(0)!;
        if (code === 27) {
            return this.escape(events, final);
        }
        const char = String.fromCodePoint(code);
        if (code < 32 || code === 127) {
            events.push(controlKey(code));
        } else if (code < 128 || code > 159) {
            events.push(textKey(char, { ctrl: false, alt: false, shift: false }));
        }
        return char.length;
    }

    private escape(events: InputEvent[], final: boolean): number {
        const buffer = this.buffer;
        if (buffer.length === 1) {
            if (final) {
                events.push(keyEvent('Esc'));
                return 1;
            }
            return 0;
        }
        const second = buffer[1];
        if (second === '[') {
            return this.csi(events, final);
        }
        if (second === 'O') {
            return this.ss3(events, final);
        }
        if (second === 'P' || second === ']' || second === '_' || second === '^') {
            return this.stringSequence(events, final);
        }
        if (second === '\x1b') {
            return this.doubleEscape(events, final);
        }
        const code = buffer.codePointAt(1)!;
        const char = String.fromCodePoint(code);
        if (code < 32 || code === 127) {
            const base = controlKey(code);
            events.push({ ...base, key: base.ctrl ? base.key.replace('Ctrl+', 'Ctrl+Alt+') : `Alt+${base.key}`, alt: true });
        } else {
            events.push(textKey(char, { ctrl: false, alt: true, shift: false }));
        }
        return 1 + char.length;
    }

    /** Esc twice, or an older terminal that puts Esc before a sequence to mean Alt. */
    private doubleEscape(events: InputEvent[], final: boolean): number {
        const rest = this.buffer.slice(1);
        if (rest.length === 1 && !final) {
            return 0;
        }
        if (rest[1] === '[' || rest[1] === 'O') {
            const inner = new InputParser(this.now);
            inner.shiftedFunctions = this.shiftedFunctions;
            const parsed = inner.feed(rest);
            const first = parsed[0];
            if (first?.type === 'key' && !first.alt) {
                const { ctrl, shift } = first;
                const name = first.key.replace(/^(Ctrl\+)?(Shift\+)?/, '');
                events.push(keyEvent(name, '', { ctrl, shift, alt: true }), ...parsed.slice(1));
                return this.buffer.length - inner.buffer.length;
            }
            if (!first && !final) {
                return 0;
            }
        }
        events.push(keyEvent('Esc'));
        return 1;
    }

    private ss3(events: InputEvent[], final: boolean): number {
        if (this.buffer.length < 3) {
            if (final) {
                events.push(keyEvent('O', '', { alt: true, shift: true }));
                return 2;
            }
            return 0;
        }
        const letter = this.buffer[2];
        const name = letter === 'M' ? 'Enter' : LETTER_KEYS[letter];
        if (name) {
            events.push(keyEvent(name));
        }
        return 3;
    }

    private stringSequence(events: InputEvent[], final: boolean): number {
        const end = /\x1b\\|\x07/.exec(this.buffer.slice(2));
        if (end) {
            const length = 2 + end.index + end[0].length;
            events.push({ type: 'reply', data: this.buffer.slice(0, length) });
            return length;
        }
        if (final) {
            // Alt with one of these characters, typed by hand
            events.push(textKey(this.buffer[1], { ctrl: false, alt: true, shift: false }));
            return 2;
        }
        return 0;
    }

    private csi(events: InputEvent[], final: boolean): number {
        if (this.buffer.startsWith('\x1b[[')) {
            return this.linuxKey(events, final);
        }
        // Elsewhere a dollar sign is never the last character, so this form comes before the general one
        const shifted = /^\x1b\[(\d{1,2})\$/.exec(this.buffer);
        if (shifted) {
            const event = this.numberedKey(Number(shifted[1]), RXVT_ENDINGS.$);
            if (event) {
                events.push(event);
            }
            return shifted[0].length;
        }

        const match = /^\x1b\[([0-?]*)([ -/]*)([@-~])/.exec(this.buffer);
        if (!match) {
            const broken = /^\x1b\[[0-?]*[ -/]*[^0-?@-~ -/]/.test(this.buffer);
            if (final || broken) {
                events.push(keyEvent('[', '', { alt: true }));
                return 2;
            }
            return 0;
        }
        const [sequence, parameters, intermediate, last] = match as unknown as [string, string, string, string];
        if (sequence === PASTE_START) {
            this.paste = [];
        } else {
            const event = this.csiEvent(sequence, parameters, intermediate, last);
            if (event) {
                events.push(event);
            }
        }
        return sequence.length;
    }

    private linuxKey(events: InputEvent[], final: boolean): number {
        if (this.buffer.length < 4) {
            return final ? this.buffer.length : 0;
        }
        const name = LINUX_KEYS[this.buffer[3]];
        if (name) {
            events.push(keyEvent(name));
        }
        return 4;
    }

    private csiEvent(sequence: string, parameters: string, intermediate: string, last: string): InputEvent | null {
        if (parameters.startsWith('<') && (last === 'M' || last === 'm')) {
            return this.mouse(parameters.slice(1), last === 'm');
        }
        if (/^[?>=]/.test(parameters) || intermediate || (last === 'R' && this.expectReplies)) {
            return { type: 'reply', data: sequence };
        }
        const groups = parameters.split(';').map(part => part.split(':').map(value => parseInt(value, 10)));
        const first = groups[0]?.[0] ?? NaN;
        const modifiers = modifiersOf(groups[1]?.[0] || 1);
        switch (last) {
            case 'I':
            case 'O':
                return { type: 'focus', focused: last === 'I' };
            case 'Z':
                return keyEvent('Tab', '', { shift: true });
            case 'u':
                return this.kittyKey(groups);
            case 't':
                return first === 48 ? { type: 'resize', rows: groups[1]?.[0] || 0, cols: groups[2]?.[0] || 0 } : { type: 'reply', data: sequence };
            case '^':
            case '@':
                return this.numberedKey(first, RXVT_ENDINGS[last]);
            case '~':
                return this.tildeKey(first, groups, modifiers);
            default:
                return this.letterKey(last, groups, modifiers);
        }
    }

    private letterKey(last: string, groups: number[][], modifiers: Modifiers): InputEvent | null {
        const name = LETTER_KEYS[last];
        // Event type 3 is a key release
        return name && groups[1]?.[1] !== 3 ? keyEvent(name, '', modifiers) : null;
    }

    private tildeKey(first: number, groups: number[][], modifiers: Modifiers): InputEvent | null {
        if (first === 27) {
            // xterm's modifyOtherKeys form: CSI 27 ; modifiers ; code ~
            return this.codeKey(groups[2]?.[0] || 0, modifiers);
        }
        return groups[1]?.[1] !== 3 ? this.numberedKey(first, modifiers) : null;
    }

    private numberedKey(number: number, modifiers: Modifiers): KeyEvent | null {
        const shifted = this.shiftedFunctions ? SHIFTED_FUNCTIONS[number] : undefined;
        if (shifted) {
            return keyEvent(shifted, '', { ...modifiers, shift: true });
        }
        const name = TILDE_KEYS[number];
        return name ? keyEvent(name, '', modifiers) : null;
    }

    private codeKey(code: number, modifiers: Modifiers): InputEvent | null {
        const name = CONTROL_KEYS[code] ?? KEYPAD[code];
        if (name && name !== 'Space') {
            return keyEvent(name, '', modifiers);
        }
        if (code >= 57399 && code < 57399 + KEYPAD_TEXT.length) {
            return textKey(KEYPAD_TEXT[code - 57399], modifiers);
        }
        // The rest of the private range are keys without a meaning here, such as media keys
        if (code < 32 || (code >= 0xe000 && code <= 0xf8ff) || code > 0x10ffff) {
            return null;
        }
        return textKey(String.fromCodePoint(code), modifiers);
    }

    /** Kitty keyboard protocol: CSI code:shifted:base ; modifiers:event u */
    private kittyKey(groups: number[][]): InputEvent | null {
        const [code = 0, shifted, base] = groups[0] ?? [];
        const modifiers = modifiersOf(groups[1]?.[0] || 1);
        if (groups[1]?.[1] === 3) {
            return null;
        }
        if (modifiers.ctrl || modifiers.alt) {
            // On a keyboard layout without Latin letters, the shortcut is the key in the same place of a Latin one
            return this.codeKey(code > 127 && code < 57344 && base ? base : code, modifiers);
        }
        return this.codeKey(modifiers.shift && shifted ? shifted : code, modifiers);
    }

    private mouse(parameters: string, released: boolean): MouseEvent | null {
        const [code = NaN, column = NaN, row = NaN] = parameters.split(';').map(value => parseInt(value, 10));
        if (Number.isNaN(code) || Number.isNaN(column) || Number.isNaN(row)) {
            return null;
        }
        const event: MouseEvent = {
            type: 'mouse',
            action: 'down',
            x: column - 1,
            y: row - 1,
            button: (['left', 'middle', 'right', 'none'] as const)[code & 3],
            clicks: 0,
            wheel: 0,
            horizontal: false,
            shift: (code & 4) !== 0,
            alt: (code & 8) !== 0,
            ctrl: (code & 16) !== 0
        };
        if (code & 64) {
            event.action = 'wheel';
            event.button = 'none';
            event.wheel = code & 1 ? 1 : -1;
            event.horizontal = (code & 2) !== 0;
        } else if (code & 32) {
            event.action = event.button === 'none' ? 'move' : 'drag';
        } else if (released) {
            event.action = 'up';
        } else {
            event.clicks = this.countClicks(event);
        }
        return event;
    }

    private countClicks(event: MouseEvent): number {
        const last = this.lastClick;
        const time = this.now();
        const repeated = time - last.time < 400 && last.x === event.x && last.y === event.y && last.button === event.button;
        const count = repeated && last.count < 2 ? last.count + 1 : 1;
        this.lastClick = { time, x: event.x, y: event.y, button: event.button, count };
        return count;
    }
}
