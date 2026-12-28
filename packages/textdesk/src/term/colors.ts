import { CSI } from './ansi.js';

/** How many colours a terminal can show. */
export type ColorDepth = 'truecolor' | '256' | '16' | 'mono';

/** The 16 colours of a VGA text screen, in the order of the DOS colour numbers. */
export const VGA: readonly string[] = [
    '#000000',
    '#0000AA',
    '#00AA00',
    '#00AAAA',
    '#AA0000',
    '#AA00AA',
    '#AA5500',
    '#AAAAAA',
    '#555555',
    '#5555FF',
    '#55FF55',
    '#55FFFF',
    '#FF5555',
    '#FF55FF',
    '#FFFF55',
    '#FFFFFF'
];

/** DOS colour numbers by name. The first eight also work as backgrounds. */
export const Color = {
    black: 0,
    blue: 1,
    green: 2,
    cyan: 3,
    red: 4,
    magenta: 5,
    brown: 6,
    lightGray: 7,
    darkGray: 8,
    lightBlue: 9,
    lightGreen: 10,
    lightCyan: 11,
    lightRed: 12,
    lightMagenta: 13,
    yellow: 14,
    white: 15
} as const;

/** A foreground and a background colour in one byte, as a VGA text screen stores them. */
export type Attr = number;

export const attr = (foreground: number, background: number): Attr => ((background & 15) << 4) | (foreground & 15);
export const foreground = (value: Attr): number => value & 15;
export const background = (value: Attr): number => value >> 4;
export const withForeground = (value: Attr, color: number): Attr => (value & 0xf0) | (color & 15);

export function parseHex(hex: string): [number, number, number] {
    const match = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
    if (!match) {
        throw new Error(`Not a colour: ${hex}`);
    }
    return [parseInt(match[1], 16), parseInt(match[2], 16), parseInt(match[3], 16)];
}

const CUBE = [0, 95, 135, 175, 215, 255];

function distance(a: readonly number[], b: readonly number[]): number {
    return a.reduce((sum, value, i) => sum + (value - b[i]) ** 2, 0);
}

/** The entry of the 256-colour table nearest to a colour. The first 16 entries depend on the user's theme and are never used. */
export function nearest256(hex: string): number {
    const target = parseHex(hex);
    let best = 16;
    let bestDistance = Infinity;
    for (let index = 16; index < 256; index++) {
        const n = index - 16;
        const gray = 8 + (index - 232) * 10;
        const candidate = index < 232 ? [CUBE[Math.floor(n / 36)], CUBE[Math.floor(n / 6) % 6], CUBE[n % 6]] : [gray, gray, gray];
        const d = distance(target, candidate);
        if (d < bestDistance) {
            best = index;
            bestDistance = d;
        }
    }
    return best;
}

// DOS numbers its colours blue, green, red. ANSI numbers them red, green, blue.
const ANSI_ORDER = [0, 4, 2, 6, 1, 5, 3, 7];

function ansi16(color: number, base: number): string {
    return String(base + (color & 8 ? 60 : 0) + ANSI_ORDER[color & 7]);
}

// Without colours only four looks remain. Light backgrounds and selections turn into reverse video.
function monoStyle(value: Attr): string {
    const parts = ['0'];
    const [fg, bg] = [foreground(value), background(value)];
    if (bg === Color.lightGray || bg === Color.green || bg >= 8) {
        parts.push('7');
    }
    if (fg === Color.darkGray) {
        parts.push('2');
    } else if (fg > 8) {
        parts.push('1');
    }
    return parts.join(';');
}

/** Builds the 256 style sequences of a colour table, one for every colour pair. */
export function styleTable(depth: ColorDepth, colors: readonly string[] = VGA): string[] {
    const rgb = colors.map(color => parseHex(color).join(';'));
    const indexed = depth === '256' ? colors.map(nearest256) : [];
    const styles: string[] = [];
    for (let value = 0; value < 256; value++) {
        const [fg, bg] = [foreground(value), background(value)];
        if (depth === 'truecolor') {
            styles.push(`${CSI}38;2;${rgb[fg]};48;2;${rgb[bg]}m`);
        } else if (depth === '256') {
            styles.push(`${CSI}38;5;${indexed[fg]};48;5;${indexed[bg]}m`);
        } else if (depth === '16') {
            styles.push(`${CSI}${ansi16(fg, 30)};${ansi16(bg, 40)}m`);
        } else {
            styles.push(`${CSI}${monoStyle(value)}m`);
        }
    }
    return styles;
}
