import { intersect, type Rect } from '../core/geometry.js';
import type { PaneColors, PaneName, Theme, Tone } from '../core/theme.js';
import type { ScreenBuffer } from '../screen/buffer.js';
import { attr, background, Color, parseHex, withForeground, type Attr } from '../term/colors.js';
import { glyphs, truncate } from '../term/width.js';

const DOUBLE = '╔═╗║╚╝';
const SINGLE = '┌─┐│└┘';

/** Draws into a part of the screen. Coordinates are relative to the view, and nothing outside its area is touched. */
export class Canvas {
    readonly width: number;
    readonly height: number;
    readonly theme: Theme;
    readonly pane: PaneName;
    private buffer: ScreenBuffer;
    private left: number;
    private top: number;
    private clip: Rect;

    constructor(buffer: ScreenBuffer, area: Rect, clip: Rect, theme: Theme, pane: PaneName) {
        this.buffer = buffer;
        this.left = area.x;
        this.top = area.y;
        this.width = area.width;
        this.height = area.height;
        this.clip = intersect(clip, { x: 0, y: 0, width: buffer.width, height: buffer.height });
        this.theme = theme;
        this.pane = pane;
    }

    /** Colours of the pane this view stands on. */
    get colors(): PaneColors {
        return this.theme.panes[this.pane];
    }

    /** A colour with a meaning, on the background of the pane or of `over`. */
    tone(name: Tone, over: Attr = this.colors.text): Attr {
        const [dark, light] = this.theme.tones[name];
        return withForeground(over, background(over) === 7 || background(over) > 8 ? light : dark);
    }

    /** The colours of a badge, a short text on a background with a meaning. */
    badge(name: Tone): Attr {
        const { tones, colors } = this.theme;
        const back = tones[name][1];
        const [red, green, blue] = parseHex(colors[back] ?? '#000000');
        // Black where white would be hard to read
        return attr(red * 0.3 + green * 0.6 + blue * 0.1 > 85 ? Color.black : Color.white, back);
    }

    /** A canvas for a part of this one. `scrollX` and `scrollY` move its content under the visible area. */
    sub(area: Rect, pane: PaneName = this.pane, scrollX = 0, scrollY = 0): Canvas {
        const absolute = { x: this.left + area.x, y: this.top + area.y, width: area.width, height: area.height };
        const visible = intersect(this.clip, absolute);
        return new Canvas(this.buffer, { ...absolute, x: absolute.x - scrollX, y: absolute.y - scrollY }, visible, this.theme, pane);
    }

    /** The same canvas, with nothing drawn outside `area`. */
    clipped(area: Rect): Canvas {
        const absolute = { ...area, x: this.left + area.x, y: this.top + area.y };
        const own = { x: this.left, y: this.top, width: this.width, height: this.height };
        return new Canvas(this.buffer, own, intersect(this.clip, absolute), this.theme, this.pane);
    }

    private inside(x: number, y: number): boolean {
        const { clip } = this;
        return x >= clip.x && y >= clip.y && x < clip.x + clip.width && y < clip.y + clip.height;
    }

    /** Draws plain text and returns the column after it. Tildes have no meaning here, so it is safe for data. */
    text(x: number, y: number, text: string, attr: Attr = this.colors.text, maxWidth = Infinity): number {
        const shown = maxWidth === Infinity ? text : truncate(text, maxWidth);
        let column = x;
        for (const glyph of glyphs(shown)) {
            this.put(column, y, glyph.text, attr, glyph.width);
            column += glyph.width;
        }
        return column;
    }

    /** Draws text that ends at a column (the column itself stays free). */
    textRight(end: number, y: number, text: string, attr: Attr = this.colors.text): void {
        const width = glyphs(text).reduce((sum, glyph) => sum + glyph.width, 0);
        this.text(end - width, y, text, attr);
    }

    /** Draws a label whose highlighted part is marked with tildes. */
    label(x: number, y: number, label: string, attr: Attr = this.colors.text, hot: Attr = this.colors.hot): number {
        let column = x;
        label.split('~').forEach((part, i) => {
            column = this.text(column, y, part, i % 2 ? hot : attr);
        });
        return column;
    }

    /** Draws one character. */
    put(x: number, y: number, char: string, attr: Attr, width = 1): void {
        const [column, row] = [this.left + x, this.top + y];
        if (!this.inside(column, row)) {
            return;
        }
        if (width === 2 && !this.inside(column + 1, row)) {
            this.buffer.set(column, row, ' ', attr);
            return;
        }
        // One code point for a letter with its accent, because not every terminal puts the two together
        this.buffer.set(column, row, char.length > 1 ? char.normalize('NFC') : char, attr, width);
    }

    /** Changes the colours of one cell and keeps its character. */
    recolor(x: number, y: number, attr: Attr): void {
        if (this.inside(this.left + x, this.top + y)) {
            this.buffer.setAttr(this.left + x, this.top + y, attr);
        }
    }

    fill(x: number, y: number, width: number, height: number, attr: Attr = this.colors.text, char = ' '): void {
        for (let row = 0; row < height; row++) {
            for (let column = 0; column < width; column++) {
                this.put(x + column, y + row, char, attr);
            }
        }
    }

    /** Fills the whole canvas. */
    clear(attr: Attr = this.colors.text, char = ' '): void {
        this.fill(0, 0, this.width, this.height, attr, char);
    }

    horizontal(x: number, y: number, width: number, attr: Attr = this.colors.frame, char = '─'): void {
        this.fill(x, y, width, 1, attr, char);
    }

    /** Draws a frame and leaves its inside alone. */
    box(x: number, y: number, width: number, height: number, attr: Attr, double = false): void {
        const [topLeft, horizontal, topRight, vertical, bottomLeft, bottomRight] = [...(double ? DOUBLE : SINGLE)] as [
            string,
            string,
            string,
            string,
            string,
            string
        ];
        const [right, bottom] = [x + width - 1, y + height - 1];
        this.fill(x + 1, y, width - 2, 1, attr, horizontal);
        this.fill(x + 1, bottom, width - 2, 1, attr, horizontal);
        this.fill(x, y + 1, 1, height - 2, attr, vertical);
        this.fill(right, y + 1, 1, height - 2, attr, vertical);
        this.put(x, y, topLeft, attr);
        this.put(right, y, topRight, attr);
        this.put(x, bottom, bottomLeft, attr);
        this.put(right, bottom, bottomRight, attr);
    }

    /** The shadow of a window: two cells wide, one high, with the text beneath still readable. */
    shadow(x: number, y: number, width: number, height: number): void {
        for (let column = 2; column < width + 2; column++) {
            this.recolor(x + column, y + height, this.theme.shadow);
        }
        for (let row = 1; row < height; row++) {
            this.recolor(x + width, y + row, this.theme.shadow);
            this.recolor(x + width + 1, y + row, this.theme.shadow);
        }
    }
}
