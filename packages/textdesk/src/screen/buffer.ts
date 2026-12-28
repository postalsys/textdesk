import type { Attr } from '../term/colors.js';
import { glyphs } from '../term/width.js';

/**
 * A grid of character cells. A character that takes two cells sits in the first one, and the second
 * holds an empty string.
 */
export class ScreenBuffer {
    readonly width: number;
    readonly height: number;
    readonly chars: string[];
    readonly attrs: Uint8Array;

    constructor(width: number, height: number, fill: Attr = 0x07) {
        this.width = Math.max(0, width);
        this.height = Math.max(0, height);
        this.chars = new Array<string>(this.width * this.height).fill(' ');
        this.attrs = new Uint8Array(this.width * this.height).fill(fill);
    }

    /** Writes one character. Overwriting half of a two-cell character blanks its other half. */
    set(x: number, y: number, char: string, attr: Attr, width = 1): void {
        if (x < 0 || y < 0 || x >= this.width || y >= this.height) {
            return;
        }
        const index = y * this.width + x;
        if (width === 2 && x + 1 >= this.width) {
            this.set(x, y, ' ', attr);
            return;
        }
        if (this.chars[index] === '' && x > 0) {
            this.chars[index - 1] = ' ';
        }
        const after = index + width;
        if (x + width < this.width && this.chars[after] === '') {
            this.chars[after] = ' ';
        }
        this.chars[index] = char;
        this.attrs[index] = attr;
        if (width === 2) {
            this.chars[index + 1] = '';
            this.attrs[index + 1] = attr;
        }
    }

    /** Changes the colours of one cell and keeps its character. */
    setAttr(x: number, y: number, attr: Attr): void {
        if (x >= 0 && y >= 0 && x < this.width && y < this.height) {
            this.attrs[y * this.width + x] = attr;
        }
    }

    charAt(x: number, y: number): string {
        return this.chars[y * this.width + x] ?? '';
    }

    attrAt(x: number, y: number): Attr {
        return this.attrs[y * this.width + x] ?? 0;
    }

    /** Writes a string without clipping rules other than the edges of the buffer. */
    write(x: number, y: number, text: string, attr: Attr): void {
        let column = x;
        for (const glyph of glyphs(text)) {
            this.set(column, y, glyph.text, attr, glyph.width);
            column += glyph.width;
        }
    }

    /** One row as text. */
    row(y: number): string {
        return this.chars.slice(y * this.width, (y + 1) * this.width).join('');
    }

    /** The whole grid as text, one line per row. */
    toString(): string {
        return Array.from({ length: this.height }, (_, y) => this.row(y).trimEnd()).join('\n');
    }
}
