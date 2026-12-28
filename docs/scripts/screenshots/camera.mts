// Runs a program in a pseudo-terminal, with xterm.js in a headless browser as its terminal. The program can not tell the
// difference: the emulator answers its questions, and keys and clicks go through the browser.
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { crc32 } from 'node:zlib';
import type { Browser, Page } from 'playwright-core';

const require = createRequire(import.meta.url);
const file = (name: string): string => fileURLToPath(new URL(name, import.meta.url));

export const ROOT = file('../../../');
export const IMAGES = file('../../static/img/screenshots/');

/** Pixels per CSS pixel. The images carry a matching mark, which scripts/images-plugin.js reads. */
const SCALE = 2;
/** How long to wait for something before the scene fails, in milliseconds. */
const PATIENCE = 5000;
/** The program has nothing more to draw when it was silent for this long. */
const QUIET = 150;

/** Nothing of the machine and the terminal that the script runs on gets into a picture. */
const CLEAN = { PATH: process.env.PATH ?? '', HOME: '/tmp', LANG: 'C.UTF-8', TZ: 'UTC', TERM: 'xterm-256color', COLORTERM: 'truecolor' };

const FONT = 'IBM Plex Mono';
const FONT_FILES = ['latin', 'latin-ext'].map(part => `@fontsource/ibm-plex-mono/files/ibm-plex-mono-${part}-400-normal.woff2`);

export interface Program {
    /** The program and its arguments, from the root of the repository. */
    program: readonly string[];
    cols: number;
    rows: number;
    /** How many updates of the program are over when the picture is taken, see still.mjs. */
    ticks?: number;
    cwd?: string;
    env?: Record<string, string>;
}

/** Cells of the screen. */
interface Area {
    x: number;
    y: number;
    width: number;
    height: number;
}

export interface Framing {
    /** Shows only the panel or window with this title. */
    frame?: string;
    /** Shows only this many rows from the top, without `frame`. */
    rows?: number;
    /** Cells to show around it. A window has its shadow there. */
    margin?: number;
}

async function terminalPage(browser: Browser, cols: number, rows: number): Promise<Page> {
    const context = await browser.newContext({ viewport: { width: cols * 12 + 40, height: rows * 24 + 40 }, deviceScaleFactor: SCALE });
    const page = await context.newPage();
    page.on('pageerror', error => console.error(error.message));
    const fonts = await Promise.all(FONT_FILES.map(async name => (await fs.readFile(require.resolve(name))).toString('base64')));
    const faces = fonts.map(
        (data, i) =>
            `@font-face { font-family: '${FONT}'; src: url(data:font/woff2;base64,${data}); unicode-range: ${i ? 'U+0100-02FF' : 'U+0000-00FF, U+2000-206F, U+2190-25FF'}; }`
    );
    await page.setContent(
        `<!doctype html><style>${faces.join('')} body { margin: 0; background: #000 } .xterm { width: fit-content }</style><div id="screen"></div>`
    );
    // The headless browser leaves the scale out of this measure, and xterm.js would shrink its canvas to it
    await page.evaluate(() => delete (ResizeObserverEntry.prototype as any).devicePixelContentBoxSize);
    await page.addStyleTag({ path: require.resolve('@xterm/xterm/css/xterm.css') });
    for (const name of ['@xterm/xterm', '@xterm/addon-webgl', '@xterm/addon-unicode-graphemes']) {
        await page.addScriptTag({ path: require.resolve(name) });
    }
    return page;
}

/**
 * Paints the shades of the screen as the plain colour that they look like. They are patterns of single pixels, which turn
 * into stripes and dots when the image is scaled down to the width of a page. Runs in the page.
 */
function smoothShades(): void {
    const { term } = window as any;
    const screen = document.querySelector('.xterm-screen')!;
    screen.querySelector('.shades')?.remove();
    const layer = document.createElement('canvas');
    const { width, height } = screen.getBoundingClientRect();
    [layer.width, layer.height] = [width * devicePixelRatio, height * devicePixelRatio];
    layer.className = 'shades';
    layer.style.cssText = `position: absolute; inset: 0; width: ${width}px; height: ${height}px; z-index: 10; pointer-events: none`;
    const pen = layer.getContext('2d')!;
    const [cellWidth, cellHeight] = [layer.width / term.cols, layer.height / term.rows];
    for (let y = 0; y < term.rows; y++) {
        for (let x = 0; x < term.cols; x++) {
            const cell = term.buffer.active.getLine(y).getCell(x);
            const share = ' ░▒▓'.indexOf(cell.getChars() || ' ') / 4;
            if (share > 0) {
                const [front, back] = [cell.getFgColor(), cell.getBgColor()];
                const part = (shift: number): number => Math.round(((front >> shift) & 255) * share + ((back >> shift) & 255) * (1 - share));
                pen.fillStyle = `rgb(${part(16)}, ${part(8)}, ${part(0)})`;
                pen.fillRect(x * cellWidth, y * cellHeight, cellWidth, cellHeight);
            }
        }
    }
    screen.append(layer);
}

export class Camera {
    readonly saved: string[] = [];
    readonly #page: Page;
    readonly #child: ChildProcess;
    readonly #cols: number;
    #lastOutput = Date.now();
    #errors = '';

    private constructor(page: Page, child: ChildProcess, cols: number) {
        this.#page = page;
        this.#child = child;
        this.#cols = cols;
    }

    static async open(browser: Browser, { program, cols, rows, ticks = 0, cwd = ROOT, env = {} }: Program): Promise<Camera> {
        const page = await terminalPage(browser, cols, rows);
        const [main = '', ...args] = program;
        const command = [process.execPath, '--import', file('./still.mjs'), path.resolve(ROOT, main), ...args];
        const child = spawn('python3', [path.join(ROOT, 'packages/textdesk/test/pty/host.py'), String(cols), String(rows), ...command], {
            cwd,
            env: { ...CLEAN, SHOT_TICKS: String(ticks), ...env },
            stdio: ['pipe', 'pipe', 'pipe']
        });
        const camera = new Camera(page, child, cols);
        await page.exposeFunction('send', (input: string) => {
            child.stdin?.write(`${JSON.stringify({ input })}\n`);
        });
        await page.evaluate(
            async ({ cols, rows, font }) => {
                await Promise.all([document.fonts.load(`16px '${font}'`, 'a'), document.fonts.load(`16px '${font}'`, 'š')]);
                const scope = window as any;
                const term = new scope.Terminal({
                    cols,
                    rows,
                    fontFamily: `'${font}', 'DejaVu Sans Mono', monospace`,
                    fontSize: 16,
                    allowProposedApi: true,
                    customGlyphs: true,
                    cursorBlink: false,
                    scrollback: 0
                });
                scope.term = term;
                term.open(document.getElementById('screen'));
                term.loadAddon(new scope.WebglAddon.WebglAddon(true));
                term.loadAddon(new scope.UnicodeGraphemesAddon.UnicodeGraphemesAddon());
                term.onData((data: string) => scope.send(data));
                term.onBinary((data: string) => scope.send(data));
                term.focus();
            },
            { cols, rows, font: FONT }
        );
        // One after another, because an evaluation does not promise to start in the order of the calls
        let queue: Promise<unknown> = Promise.resolve();
        child.stdout!.on('data', (data: Buffer) => {
            camera.#lastOutput = Date.now();
            const bytes = data.toString('base64');
            queue = queue
                .then(() => page.evaluate(text => (window as any).term.write(Uint8Array.from(atob(text), char => char.charCodeAt(0))), bytes))
                .catch(() => {});
        });
        child.stderr!.on('data', data => (camera.#errors += data));
        return camera;
    }

    async #lines(): Promise<string[]> {
        return this.#page.evaluate(() => {
            const { term } = window as any;
            // A character of two cells is followed by an empty one, so that every string has one entry per cell
            return Array.from({ length: term.rows }, (_, y) =>
                Array.from({ length: term.cols }, (_, x) => term.buffer.active.getLine(y)?.getCell(x)?.getChars().charAt(0) || ' ').join('')
            );
        });
    }

    async waitFor(text: string): Promise<this> {
        const end = Date.now() + PATIENCE;
        while (!(await this.#lines()).some(line => line.includes(text))) {
            if (Date.now() > end) {
                throw new Error(`"${text}" was not shown:\n${(await this.#lines()).join('\n')}\n${this.#errors}`);
            }
            await new Promise(resolve => setTimeout(resolve, 30));
        }
        return this.settle();
    }

    /** Waits until the program draws nothing more. */
    async settle(): Promise<this> {
        const end = Date.now() + PATIENCE;
        this.#lastOutput = Date.now();
        while (Date.now() - this.#lastOutput < QUIET && Date.now() < end) {
            await new Promise(resolve => setTimeout(resolve, 20));
        }
        return this;
    }

    /** Presses keys by the names of Playwright, for example `F10`, `Alt+x` or `ArrowDown`. */
    async press(...keys: string[]): Promise<this> {
        for (const key of keys) {
            await this.#page.keyboard.press(key);
            await this.settle();
        }
        return this;
    }

    async type(text: string): Promise<this> {
        await this.#page.keyboard.type(text);
        return this.settle();
    }

    async #point(text: string): Promise<{ x: number; y: number }> {
        const lines = await this.#lines();
        const y = lines.findIndex(line => line.includes(text));
        if (y < 0) {
            throw new Error(`There is no "${text}" to click:\n${lines.join('\n')}`);
        }
        const cell = await this.#cell();
        return { x: (lines[y]!.indexOf(text) + 0.5) * cell.width, y: (y + 0.5) * cell.height };
    }

    async click(text: string, options: { button?: 'left' | 'right' } = {}): Promise<this> {
        const { x, y } = await this.#point(text);
        await this.#page.mouse.click(x, y, options);
        return this.settle();
    }

    async #cell(): Promise<{ width: number; height: number }> {
        const box = await this.#page.locator('.xterm-screen').boundingBox();
        const rows = await this.#page.evaluate(() => (window as any).term.rows as number);
        return { width: box!.width / this.#cols, height: box!.height / rows };
    }

    /** The frame around a title, found by its corners. */
    async #frame(title: string): Promise<Area> {
        const lines = await this.#lines();
        const y = lines.findIndex(line => line.includes(` ${title} `) && /[═─]/.test(line));
        const line = lines[y] ?? '';
        const at = line.indexOf(` ${title} `);
        const left = Math.max(line.lastIndexOf('╔', at), line.lastIndexOf('┌', at));
        const right = [...line].findIndex((char, i) => i > at && '╗┐'.includes(char));
        const bottom = lines.findIndex((other, i) => i > y && '╚└'.includes(other[left] ?? ' '));
        if (y < 0 || left < 0 || right < 0 || bottom < 0) {
            throw new Error(`There is no frame with the title "${title}":\n${lines.join('\n')}`);
        }
        return { x: left, y, width: right - left + 1, height: bottom - y + 1 };
    }

    /** Takes the picture. */
    async save(name: string, { frame, rows, margin = 0 }: Framing = {}): Promise<this> {
        await this.settle();
        await this.#page.evaluate(smoothShades);
        // The cursor is only drawn where the program wants one, and the screen has been painted
        await this.#page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const box = (await this.#page.locator('.xterm-screen').boundingBox())!;
        let clip = box;
        if (frame) {
            const cell = await this.#cell();
            const area = await this.#frame(frame);
            const left = Math.max(0, area.x - margin * 2) * cell.width;
            const top = Math.max(0, area.y - margin) * cell.height;
            clip = {
                x: left,
                y: top,
                width: Math.min(box.width, (area.x + area.width + margin * 2) * cell.width) - left,
                height: Math.min(box.height, (area.y + area.height + margin) * cell.height) - top
            };
        }
        if (rows) {
            clip = { ...box, height: rows * (await this.#cell()).height };
        }
        await fs.mkdir(IMAGES, { recursive: true });
        await fs.writeFile(path.join(IMAGES, `${name}.png`), markScale(await this.#page.screenshot({ clip })));
        this.saved.push(name);
        return this;
    }

    async close(): Promise<void> {
        const ended = new Promise(resolve => this.#child.once('close', resolve));
        // The host ends the program when its own input ends. Killing the host would leave the program behind
        this.#child.stdin?.end();
        await Promise.all([ended, this.#page.context().close()]);
    }
}

/** Notes in a PNG that it has more than one pixel per CSS pixel (96 dpi). */
export function markScale(png: Buffer): Buffer {
    const perMeter = Math.round((96 * SCALE) / 0.0254);
    const chunk = Buffer.alloc(21);
    chunk.writeUInt32BE(9, 0);
    chunk.write('pHYs', 4, 'latin1');
    chunk.writeUInt32BE(perMeter, 8);
    chunk.writeUInt32BE(perMeter, 12);
    chunk[16] = 1;
    chunk.writeUInt32BE(crc32(chunk.subarray(4, 17)), 17);
    // After the signature and the header chunk, which always has the same length
    return Buffer.concat([png.subarray(0, 33), chunk, png.subarray(33)]);
}
