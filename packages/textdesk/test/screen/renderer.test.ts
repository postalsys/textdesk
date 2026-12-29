import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import xterm from '@xterm/headless';
import graphemes from '@xterm/addon-unicode-graphemes';
import { ScreenBuffer } from '../../src/screen/buffer.js';
import { Renderer } from '../../src/screen/renderer.js';
import { nearest256, parseHex, styleTable, VGA } from '../../src/term/colors.js';

const WIDTH = 40;
const HEIGHT = 12;

function emulator(): InstanceType<typeof xterm.Terminal> {
    const terminal = new xterm.Terminal({ cols: WIDTH, rows: HEIGHT, allowProposedApi: true });
    terminal.loadAddon(new graphemes.UnicodeGraphemesAddon());
    return terminal;
}

const write = (terminal: InstanceType<typeof xterm.Terminal>, data: string): Promise<void> => new Promise(resolve => terminal.write(data, resolve));

/** Compares what a real emulator shows with the buffer, characters and colours. */
function assertSame(terminal: InstanceType<typeof xterm.Terminal>, buffer: ScreenBuffer): void {
    for (let y = 0; y < buffer.height; y++) {
        const line = terminal.buffer.active.getLine(y)!;
        for (let x = 0; x < buffer.width; x++) {
            const cell = line.getCell(x)!;
            const char = buffer.charAt(x, y);
            assert.equal(cell.getChars() || (cell.getWidth() === 0 ? '' : ' '), char, `character at ${x},${y}`);
            const [r, g, b] = parseHex(VGA[buffer.attrAt(x, y) >> 4]!);
            assert.equal(cell.getBgColor(), (r << 16) | (g << 8) | b, `background at ${x},${y}`);
        }
    }
}

// A small generator with a fixed seed, so that a failure can be repeated
function random(seed: number): (max: number) => number {
    let state = seed;
    return max => {
        state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff;
        return state % max;
    };
}

describe('Renderer', () => {
    for (const uncertainWidth of [false, true]) {
        it(`shows exactly the buffer after hundreds of random changes, uncertain width ${uncertainWidth}`, async () => {
            const next = random(7);
            const terminal = emulator();
            const renderer = new Renderer({ depth: 'truecolor', sync: true, uncertainWidth });
            let buffer = new ScreenBuffer(WIDTH, HEIGHT, 0x17);
            const samples = ['a', 'Z', ' ', '═', '█', '漢', '😀', '👩‍💻', 'õ', '▏', '🇪🇪', '❤️'];
            for (let round = 0; round < 300; round++) {
                const copy = new ScreenBuffer(WIDTH, HEIGHT);
                copy.chars.splice(0, copy.chars.length, ...buffer.chars);
                copy.attrs.set(buffer.attrs);
                for (let i = next(30); i >= 0; i--) {
                    copy.write(next(WIDTH), next(HEIGHT), samples[next(samples.length)]!.repeat(1 + next(4)), next(256));
                }
                buffer = copy;
                await write(terminal, renderer.render(buffer, null));
                assertSame(terminal, buffer);
            }
        });
    }

    it('writes nothing when nothing changed', () => {
        const renderer = new Renderer({ depth: 'truecolor', sync: true });
        assert.notEqual(renderer.render(new ScreenBuffer(80, 25), null), '');
        assert.equal(renderer.render(new ScreenBuffer(80, 25), null), '');
        assert.equal(renderer.lastSize, 0);
    });

    it('gives both cells of a composed emoji their background, whatever its width in the terminal', () => {
        const renderer = new Renderer({ depth: '16', sync: false });
        const buffer = new ScreenBuffer(4, 1);
        buffer.write(1, 0, '❤️', 0x1f);
        assert.ok(renderer.render(buffer, null).includes('  \x1b[1;2H❤️'));
    });

    it('draws halves where the terminal has no blocks of eighths', () => {
        const buffer = new ScreenBuffer(16, 1);
        buffer.write(0, 0, '▁▂▃▄▅▆▇█▏▎▍▌▋▊▉█', 0x1f);
        const draw = (halfBlocks: boolean): string => new Renderer({ depth: '16', sync: false, halfBlocks }).render(buffer, null);
        assert.ok(draw(true).includes('▄▄▄▄▄███▌▌▌▌▌███'));
        assert.ok(draw(false).includes('▁▂▃▄▅▆▇█▏▎▍▌▋▊▉█'));
    });

    it('sends only what changed', () => {
        const renderer = new Renderer({ depth: 'truecolor', sync: false });
        renderer.render(new ScreenBuffer(200, 50), null);
        const buffer = new ScreenBuffer(200, 50);
        buffer.write(100, 20, 'X', 0x1f);
        assert.ok(renderer.render(buffer, null).length < 80);
    });

    it('redraws everything after a change of size', () => {
        const renderer = new Renderer({ depth: '16', sync: false });
        renderer.render(new ScreenBuffer(10, 2), null);
        assert.match(renderer.render(new ScreenBuffer(12, 2), null), /\x1b\[2J/);
    });

    it('moves only the cursor when only the cursor moved', () => {
        const renderer = new Renderer({ depth: '16', sync: false });
        renderer.render(new ScreenBuffer(10, 2), { x: 1, y: 1 });
        assert.equal(renderer.render(new ScreenBuffer(10, 2), { x: 2, y: 1 }), '\x1b[2;3H\x1b[6 q\x1b[?25h');
        assert.equal(renderer.render(new ScreenBuffer(10, 2), null), '\x1b[?25l');
    });
});

describe('colours', () => {
    it('maps the VGA colours to the 256-colour table', () => {
        assert.deepEqual(VGA.map(nearest256), [16, 19, 34, 37, 124, 127, 130, 248, 240, 63, 83, 87, 203, 207, 227, 231]);
    });

    it('translates DOS colour numbers to ANSI ones', () => {
        assert.equal(styleTable('16')[0x1e], '\x1b[93;44m');
        assert.equal(styleTable('16')[0x71], '\x1b[34;47m');
        assert.equal(styleTable('mono')[0x70], '\x1b[0;7m');
        assert.equal(styleTable('256')[0x1f], '\x1b[38;5;231;48;5;19m');
    });
});
