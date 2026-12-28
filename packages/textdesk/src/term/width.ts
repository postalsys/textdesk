import { WIDE_RANGES } from './width-table.js';

/** One visible character: a grapheme cluster and the number of terminal cells it takes (1 or 2). */
export interface Glyph {
    text: string;
    width: number;
}

const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const PLAIN = /^[\x20-\x7e]*$/;
// Control characters could move the cursor or start an escape sequence, and bidirectional controls could
// reorder a line. Neither may ever reach the terminal from application data.

const UNSAFE = /[\x00-\x1f\x7f-\x9f\u2028\u2029]/g;
const INVISIBLE = /[\u061c\u200b\u200e\u200f\u202a-\u202e\u2060-\u2064\u2066-\u206f\ufeff\u00ad]/g;
const ZERO_WIDTH = /^[\p{Mn}\p{Me}\p{Cf}]$/u;
const EMOJI = /^\p{Emoji}/u;
const REGIONAL = /^[\u{1f1e6}-\u{1f1ff}]{2}/u;

function isWide(codePoint: number): boolean {
    if (codePoint < 0x1100) {
        return false;
    }
    let low = 0;
    let high = WIDE_RANGES.length - 1;
    while (low <= high) {
        const middle = (low + high) >> 1;
        const [from, to] = WIDE_RANGES[middle];
        if (codePoint < from) {
            high = middle - 1;
        } else if (codePoint > to) {
            low = middle + 1;
        } else {
            return true;
        }
    }
    return false;
}

const widthCache = new Map<string, number>();

function measure(cluster: string): number {
    if (REGIONAL.test(cluster) || (cluster.includes('\ufe0f') && EMOJI.test(cluster))) {
        return 2;
    }
    for (const char of cluster) {
        if (!ZERO_WIDTH.test(char)) {
            return isWide(char.codePointAt(0)!) ? 2 : 1;
        }
    }
    return 0;
}

/** Number of cells one grapheme cluster takes. */
export function glyphWidth(cluster: string): number {
    if (cluster.length === 1 && cluster >= ' ' && cluster <= '~') {
        return 1;
    }
    let width = widthCache.get(cluster);
    if (width === undefined) {
        width = measure(cluster);
        if (widthCache.size > 4096) {
            widthCache.clear();
        }
        widthCache.set(cluster, width);
    }
    return width;
}

/**
 * Makes a string safe to draw: control characters become spaces (a tab too), and invisible formatting
 * characters are dropped. Emoji joiners and variation selectors stay, because they belong to a character.
 */
export function sanitize(text: string): string {
    if (PLAIN.test(text)) {
        return text;
    }
    return text.replace(UNSAFE, ' ').replace(INVISIBLE, '');
}

/** Splits a string into visible characters. The string is sanitized first. */
export function glyphs(text: string): Glyph[] {
    if (PLAIN.test(text)) {
        return Array.from(text, char => ({ text: char, width: 1 }));
    }
    const list: Glyph[] = [];
    for (const { segment } of segmenter.segment(sanitize(text))) {
        const width = glyphWidth(segment);
        if (width > 0) {
            list.push({ text: segment, width });
        }
    }
    return list;
}

/** Number of cells a string takes. */
export function textWidth(text: string): number {
    if (PLAIN.test(text)) {
        return text.length;
    }
    let width = 0;
    for (const glyph of glyphs(text)) {
        width += glyph.width;
    }
    return width;
}

/** Shortens a string to at most `width` cells. A cut string ends with `ellipsis`. */
export function truncate(text: string, width: number, ellipsis = '…'): string {
    if (width <= 0) {
        return '';
    }
    if (textWidth(text) <= width) {
        return sanitize(text);
    }
    const room = width - textWidth(ellipsis);
    if (room <= 0) {
        return textWidth(ellipsis) <= width ? ellipsis : '';
    }
    let used = 0;
    let result = '';
    for (const glyph of glyphs(text)) {
        if (used + glyph.width > room) {
            break;
        }
        result += glyph.text;
        used += glyph.width;
    }
    return result + ellipsis;
}

/** Pads or shortens a string to exactly `width` cells. */
export function fit(text: string, width: number, align: 'left' | 'right' | 'center' = 'left'): string {
    const cut = truncate(text, width);
    const space = Math.max(0, width - textWidth(cut));
    if (align === 'right') {
        return ' '.repeat(space) + cut;
    }
    if (align === 'center') {
        const before = space >> 1;
        return ' '.repeat(before) + cut + ' '.repeat(space - before);
    }
    return cut + ' '.repeat(space);
}

function breakWord(word: string, width: number): string[] {
    const parts: string[] = [];
    let part = '';
    let used = 0;
    for (const glyph of glyphs(word)) {
        if (used + glyph.width > width && part) {
            parts.push(part);
            part = '';
            used = 0;
        }
        part += glyph.text;
        used += glyph.width;
    }
    if (part) {
        parts.push(part);
    }
    return parts;
}

function wrapParagraph(paragraph: string, width: number): string[] {
    const lines: string[] = [];
    let line = '';
    for (const word of paragraph.split(' ')) {
        const joined = line ? `${line} ${word}` : word;
        if (textWidth(joined) <= width) {
            line = joined;
            continue;
        }
        if (line) {
            lines.push(line);
        }
        const parts = breakWord(word, width);
        line = parts.pop() ?? '';
        lines.push(...parts);
    }
    lines.push(line);
    return lines;
}

/** Wraps text to lines of at most `width` cells. Breaks at spaces, and inside a word only when it must. */
export function wrap(text: string, width: number): string[] {
    const limit = Math.max(1, width);
    return text.split(/\r?\n/).flatMap(paragraph => wrapParagraph(paragraph, limit));
}
