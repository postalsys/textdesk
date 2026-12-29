import { beginSync, clearScreen, cursorBar, cursorUnderline, endSync, hideCursor, moveTo, resetStyle, showCursor } from '../term/ansi.js';
import { styleTable, type ColorDepth } from '../term/colors.js';
import type { ScreenBuffer } from './buffer.js';

export interface CursorState {
    x: number;
    y: number;
    shape?: 'bar' | 'underline';
}

export interface RendererOptions {
    depth: ColorDepth;
    /** The terminal shows a frame only when it is complete. */
    sync: boolean;
    /** Frame and block characters do not take exactly one cell, so the cursor is placed again after each. */
    uncertainWidth?: boolean;
    colors?: readonly string[];
    /** The terminal can not join emoji, so only the first one of a joined group is drawn. */
    splitEmoji?: boolean;
    /** The terminal gives symbols with an emoji mark one cell, so they are drawn without the mark. */
    narrowSymbols?: boolean;
    /** The terminal has no flags of two cells, so their letters are drawn. */
    flagLetters?: boolean;
    /** The terminal has no blocks of eighths, so half and full ones are drawn. */
    halfBlocks?: boolean;
}

// Unchanged cells shorter than this are cheaper to write again than to jump over
const MAX_GAP = 4;

/** Blocks of one to seven eighths, up and across, as halves. Even the smallest stays visible, as it is in charts. */
const HALVES = new Map([...'▁▄▂▄▃▄▅▄▆█▇█▏▌▎▌▍▌▋▌▊█▉█'.matchAll(/(.)(.)/g)].map(([, eighths, half]) => [eighths, half]));

const FLAG = /^\p{Regional_Indicator}{2}$/u;

/** True for characters made of several code points, such as a heart with an emoji mark or a flag. */
const isComposed = (char: string): boolean => char.length > ((char.codePointAt(0) ?? 0) > 0xffff ? 2 : 1);

/** Turns a screen buffer into the shortest reasonable update of what the terminal already shows. */
export class Renderer {
    private front: ScreenBuffer | null = null;
    private styles: string[];
    private cursor: CursorState | null = null;
    private options: RendererOptions;
    /** Size of the last update in characters. */
    lastSize = 0;

    constructor(options: RendererOptions) {
        this.options = options;
        this.styles = styleTable(options.depth, options.colors);
    }

    /** Forgets what is on the screen, so that the next update draws everything. */
    reset(): void {
        this.front = null;
    }

    setColors(colors: readonly string[]): void {
        this.options = { ...this.options, colors };
        this.styles = styleTable(this.options.depth, colors);
        this.reset();
    }

    /** Returns the sequence that turns the previous frame into this one, or an empty string when nothing changed. */
    render(next: ScreenBuffer, cursor: CursorState | null): string {
        const previous = this.front && this.front.width === next.width && this.front.height === next.height ? this.front : null;
        const body = this.renderCells(previous, next);
        const cursorPart = this.renderCursor(cursor, body !== '' || !previous);
        this.front = next;
        this.cursor = cursor;
        if (body === '' && cursorPart === '' && previous) {
            this.lastSize = 0;
            return '';
        }
        const drawing = body === '' ? '' : hideCursor + body + resetStyle;
        const frame = (previous ? '' : clearScreen) + drawing + cursorPart;
        const output = this.options.sync ? beginSync + frame + endSync : frame;
        this.lastSize = output.length;
        return output;
    }

    private renderCursor(cursor: CursorState | null, moved: boolean): string {
        const before = this.cursor;
        const same = before && cursor ? before.x === cursor.x && before.y === cursor.y && before.shape === cursor.shape : before === cursor;
        if (same && !moved) {
            return '';
        }
        if (!cursor) {
            return hideCursor;
        }
        return moveTo(cursor.x, cursor.y) + (cursor.shape === 'underline' ? cursorUnderline : cursorBar) + showCursor;
    }

    private renderCells(previous: ScreenBuffer | null, next: ScreenBuffer): string {
        const { width, height, chars, attrs } = next;
        const parts: string[] = [];
        let style = -1;
        for (let y = 0; y < height; y++) {
            const start = y * width;
            // Column the terminal's cursor is at in this row, -1 when unknown
            let at = -1;
            for (let x = 0; x < width; x++) {
                const index = start + x;
                if (previous && !this.changed(previous, next, index, x, width)) {
                    continue;
                }
                if (chars[index] === '') {
                    // Second half of a wide character, written together with the first
                    continue;
                }
                if (at !== x) {
                    if (at >= 0 && x - at <= MAX_GAP && this.sameStyle(next, start + at, index, style)) {
                        parts.push(...chars.slice(start + at, index));
                    } else {
                        parts.push(moveTo(x, y));
                    }
                }
                if (attrs[index] !== style) {
                    style = attrs[index]!;
                    parts.push(this.styles[style]);
                }
                const char = chars[index];
                const wide = x + 1 < width && chars[index + 1] === '';
                if (wide && isComposed(char)) {
                    // Terminals disagree about the width of composed emoji. Where one takes a single cell, the
                    // second one would keep its old content, so both get their background first
                    parts.push('  ', moveTo(x, y));
                }
                parts.push(wide ? this.simplify(char) : (this.options.halfBlocks && HALVES.get(char)) || char);
                at = this.columnAfter(char, x, width, wide);
            }
        }
        return parts.join('');
    }

    /** The form of a composed character that the terminal draws in the cells it has been given. */
    private simplify(char: string): string {
        if (this.options.flagLetters && FLAG.test(char)) {
            return Array.from(char, letter => String.fromCharCode((letter.codePointAt(0) ?? 0) - 0x1f1e6 + 65)).join('');
        }
        const joiner = this.options.splitEmoji ? char.indexOf('\u200d') : -1;
        const group = joiner > 0 ? char.slice(0, joiner) : char;
        // A skin tone is an emoji of its own that has to be joined as well
        const first = this.options.splitEmoji ? group.replace(/\p{Emoji_Modifier}/gu, '') : group;
        return this.options.narrowSymbols ? first.replace('\ufe0f', '') : first;
    }

    private columnAfter(char: string, x: number, width: number, wide: boolean): number {
        const next = x + (wide ? 2 : 1);
        const plain = char.length === 1 && char <= '~';
        if (next >= width || wide || (!plain && (char.length > 1 || this.options.uncertainWidth))) {
            return -1;
        }
        return next;
    }

    private changed(previous: ScreenBuffer, next: ScreenBuffer, index: number, x: number, width: number): boolean {
        if (previous.chars[index] !== next.chars[index] || previous.attrs[index] !== next.attrs[index]) {
            return true;
        }
        // The first half of a wide character is written again when only its second half differs
        const after = index + 1;
        return x + 1 < width && next.chars[after] === '' && previous.chars[after] !== '';
    }

    private sameStyle(buffer: ScreenBuffer, from: number, to: number, style: number): boolean {
        for (let i = from; i < to; i++) {
            const char = buffer.chars[i];
            if (buffer.attrs[i] !== style || char.length !== 1 || char > '~') {
                return false;
            }
        }
        return true;
    }
}
