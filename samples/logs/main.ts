// Log viewer: follows a file while it grows, with colours by level and a filter.
// Run: node samples/logs/main.ts [file]
import fs from 'node:fs';
import path from 'node:path';
import { Application, BarList, cm, fileDialog, Grid, key, LogView, MenuBar, messageBox, StatusLine, type LogLine, type Tone } from 'textdesk';

const LEVELS: readonly (readonly [name: string, pattern: RegExp, tone: Tone])[] = [
    ['error', /\b(error|fatal|panic|fail(ed|ure)?)\b/i, 'problem'],
    ['warning', /\bwarn(ing)?\b/i, 'warning'],
    ['debug', /\b(debug|trace)\b/i, 'neutral'],
    ['info', /./, 'strong']
];
const FIRST_READ = 256 * 1024;

/** Reads a file from its end and calls back for every new line. Returns a function that stops it. */
function tail(file: string, onLines: (lines: string[]) => void): () => void {
    let position = Math.max(0, fs.statSync(file).size - FIRST_READ);
    let rest = '';
    const read = (): void => {
        const { size } = fs.statSync(file, { throwIfNoEntry: false }) ?? { size: 0 };
        // A shorter file was emptied or replaced, so it starts over
        position = size < position ? 0 : position;
        if (size === position) {
            return;
        }
        const buffer = Buffer.alloc(size - position);
        const handle = fs.openSync(file, 'r');
        position += fs.readSync(handle, buffer, 0, buffer.length, position);
        fs.closeSync(handle);
        const lines = (rest + buffer.toString('utf8')).split('\n');
        rest = lines.pop() ?? '';
        onLines(lines);
    };
    read();
    const timer = setInterval(read, 500);
    return () => clearInterval(timer);
}

class LogViewer extends Application {
    log = new LogView({ title: 'No file', emptyText: 'Press F3 to open a file', limit: 20000 });
    levels = new BarList({ title: 'Levels' });
    counts: Record<string, number> = {};
    stopTail: (() => void) | null = null;

    override main = new Grid({
        panels: { log: this.log, levels: this.levels },
        layouts: [{ minWidth: 100, columns: ['1fr', 30], rows: ['log levels'] }, { rows: ['log'] }]
    });

    override menu = new MenuBar()
        .sub('~F~ile', menu => menu.item('~O~pen...', 'open', key.F3).line().item('E~x~it', cm.quit, key.AltX))
        .sub('~V~iew', menu =>
            menu
                .item('~F~ilter', cm.filter, key.F7)
                .item('Follow ~n~ew lines', 'follow', '', { checked: () => this.log.follow })
                .item('~C~lear', 'clear')
                .line()
                .item('Colour ~t~heme...', cm.theme)
        )
        .sub('~H~elp', menu => menu.item('~K~eys', cm.help, key.F1));

    override status = new StatusLine().item('~F1~ Help', cm.help).item('~F3~ Open', 'open').item('~F7~ Filter', cm.filter).item('~F10~ Menu', cm.menu);

    override helpTopics = {
        index: 'New lines appear as they are written.\nScroll up to stop following, and press End to follow again.\nLeft and Right show the rest of long lines.'
    };

    override commands = {
        open: async () => {
            const file = await fileDialog(this, { pattern: '*.log;*.txt' });
            if (file) {
                await this.openFile(file);
            }
        },
        follow: () => {
            this.log.follow = !this.log.follow;
        },
        clear: () => {
            this.log.clear();
            this.count([]);
        }
    };

    count(lines: readonly string[] | null): void {
        if (!lines?.length) {
            this.counts = Object.fromEntries(LEVELS.map(([name]) => [name, 0]));
        }
        for (const line of lines ?? []) {
            this.counts[levelOf(line)[0]]!++;
        }
        this.levels.data = LEVELS.map(([label, , tone]) => ({ label, tone, value: this.counts[label]! }));
    }

    async openFile(file: string): Promise<void> {
        this.stopTail?.();
        this.log.clear();
        this.count(null);
        this.log.title = path.basename(file);
        try {
            this.stopTail = tail(file, lines => {
                this.log.append(...lines.map((text): LogLine => ({ text, tone: levelOf(text)[2] })));
                this.count(lines);
            });
        } catch (error) {
            await messageBox(this, (error as Error).message, { title: 'Error' });
        }
    }

    override async onStart(): Promise<void> {
        this.count(null);
        if (process.argv[2]) {
            await this.openFile(process.argv[2]);
        }
    }

    override onQuit(): boolean {
        this.stopTail?.();
        return true;
    }
}

function levelOf(line: string): (typeof LEVELS)[number] {
    return LEVELS.find(([, pattern]) => pattern.test(line)) ?? LEVELS.at(-1)!;
}

// No top-level await, so that the sample can also be built into a single binary
new LogViewer({ title: 'Log viewer' }).run().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
});
