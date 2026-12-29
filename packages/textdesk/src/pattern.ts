import { cm } from './core/commands.js';
import type { KeyEvent, MouseEvent } from './core/events.js';
import type { Tone } from './core/theme.js';
import { borlandTheme } from './core/theme.js';
import { attr } from './term/colors.js';
import { Application } from './view/application.js';
import type { Canvas } from './view/canvas.js';
import { Grid } from './view/grid.js';
import { StatusLine } from './view/status-line.js';
import { View } from './view/view.js';
import { version } from './package-info.js';

const SAMPLES: readonly (readonly [text: string, width: number, name: string])[] = [
    ['═║╔╗╚╝', 6, 'double frame'],
    ['─│┌┐└┘', 6, 'single frame'],
    ['█▓▒░▀▄', 6, 'shades and blocks'],
    ['▏▎▍▌▋▊▉█', 8, 'eighths across'],
    ['▁▂▃▄▅▆▇█', 8, 'eighths up'],
    ['■▲▼►◄•', 6, 'marks'],
    ['õäöüšž', 6, 'accents'],
    ['e\u0301a\u0308', 2, 'combining'],
    ['漢字한국', 8, 'wide'],
    ['😀❤️👩‍💻🇪🇪', 8, 'emoji']
];

/** Every line has to end at the bar. A character with another width than expected moves it. */
class Widths extends View {
    override title = 'Widths: the bars line up';

    draw(canvas: Canvas): void {
        const { colors } = canvas;
        SAMPLES.slice(0, this.height).forEach(([text, width, name], y) => {
            canvas.text(1, y, text, colors.text);
            // Padded by the expected width and drawn in one run, as text in real use is
            canvas.text(1 + width, y, ' '.repeat(Math.max(0, 9 - width)) + '│', colors.strong);
            canvas.text(12, y, name, colors.muted, this.width - 13);
        });
    }
}

/** Frames without gaps, a shadow and smooth bars. */
class Shapes extends View {
    override title = 'Shapes: no gaps';

    draw(canvas: Canvas): void {
        const { colors } = canvas;
        canvas.fill(0, 0, this.width, this.height, colors.muted, '░');
        canvas.fill(2, 1, 16, 5, canvas.theme.panes.gray.text);
        canvas.box(2, 1, 16, 5, canvas.theme.panes.gray.frameActive, true);
        canvas.text(5, 3, 'one block', canvas.theme.panes.gray.text);
        canvas.shadow(2, 1, 16, 5);
        const tones: Tone[] = ['good', 'warning', 'problem', 'info'];
        for (let i = 0; i < Math.min(12, this.width - 23); i++) {
            const tone = canvas.tone(tones[i % 4]);
            canvas.fill(22 + i, 6 - (i % 5), 1, 1 + (i % 5), tone, '█');
            canvas.put(22 + i, 5 - (i % 5), String.fromCharCode(0x2581 + (i % 7)), tone);
        }
    }
}

class Colors extends View {
    override title = 'Colours';

    draw(canvas: Canvas): void {
        for (let color = 0; color < 16; color++) {
            const x = 1 + (color % 8) * 4;
            const y = color < 8 ? 0 : 2;
            canvas.fill(x, y, 4, 2, attr(color, color), '█');
            canvas.text(x, y, String(color).padStart(2), attr(color === 0 || color === 1 || color === 4 || color === 8 ? 15 : 0, color));
        }
    }
}

/** What the terminal can do, and the last keys and mouse events as they arrived. */
class Facts extends View {
    override title = 'Terminal';
    events: string[] = [];

    constructor() {
        super();
        this.focusable = true;
    }

    note(text: string): void {
        this.events = [text, ...this.events].slice(0, 40);
        this.invalidate();
    }

    override onKey(event: KeyEvent): boolean {
        this.note(`key ${event.key}`);
        return !['Alt+X', 'F10', 'Ctrl+C'].includes(event.key);
    }

    override onMouse(event: MouseEvent): boolean {
        this.note(
            `mouse ${event.action} ${event.button} ${event.x},${event.y}${event.wheel ? ` wheel ${event.wheel}` : ''}${event.clicks > 1 ? ' double' : ''}`
        );
        return true;
    }

    override onPaste(text: string): boolean {
        this.note(`paste of ${text.length} characters`);
        return true;
    }

    draw(canvas: Canvas): void {
        const { app } = this;
        if (!app) {
            return;
        }
        const { colors } = canvas;
        const { capabilities } = app;
        const yes = (value: boolean): string => (value ? 'yes' : 'no');
        const facts = [
            ['Name', capabilities.name || process.env.TERM_PROGRAM || process.env.TERM || 'unknown'],
            ['Size', `${app.cols} x ${app.rows}`],
            ['Colours', capabilities.colors],
            ['Synchronized', yes(capabilities.sync)],
            ['Kitty keys', yes(capabilities.kittyKeyboard)],
            ['Size reports', yes(capabilities.resizeReports)],
            ['Narrow frames', yes(capabilities.narrowFrames)],
            ['Eighth blocks', yes(capabilities.eighthBlocks)],
            ['Joined emoji', yes(capabilities.joinedEmoji)],
            ['Wide symbols', yes(capabilities.wideSymbols)],
            ['Flags', yes(capabilities.flags)]
        ] as const;
        facts.forEach(([label, value], y) => {
            canvas.text(1, y, label, colors.muted);
            canvas.text(16, y, value, colors.strong, this.width - 17);
        });
        canvas.text(1, facts.length + 1, 'Press keys, click and drag here:', colors.heading, this.width - 2);
        this.events.forEach((text, i) => canvas.text(1, facts.length + 2 + i, text, colors.text, this.width - 2));
    }
}

/** Shows what a terminal makes of the framework's characters, colours, keys and mouse reports. */
export class Pattern extends Application {
    facts = new Facts();
    override main = new Grid({
        panels: { facts: this.facts, widths: new Widths(), shapes: new Shapes(), colors: new Colors() },
        layouts: [
            { minWidth: 76, columns: ['1fr', '1fr'], rows: ['widths facts', 'shapes facts', 'colors facts'], heights: [12, '1fr', 6] },
            { rows: ['widths', 'facts', 'shapes', 'colors'], heights: [12, 14, 10, 6] }
        ]
    });
    override status = new StatusLine().item('~Alt+X~ Exit', cm.quit).item('Click here', 'clicked');
    override commands = { clicked: () => this.facts.note('the status line was clicked') };
}

export const runPattern = (): Promise<void> => new Pattern({ title: `textdesk ${version}`, theme: borlandTheme }).run();
