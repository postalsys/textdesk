import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Application, BarList, borlandTheme, cm, Columns, Grid, key, List, Menu, MenuBar, StatusLine, Table, themes, Window } from '../../src/index.js';
import { startApp, TestTerminal, type AppDriver } from '../../src/testing/index.js';

class Demo extends Application {
    calls: string[] = [];
    accounts = new BarList({ title: 'Accounts', data: { connected: 412, failing: 14 } });
    messages = new Columns({ title: 'Messages', data: [1, 5, 3, 8] });
    queues = new Table({
        title: 'Queues',
        columns: ['Queue', { title: 'Waiting', align: 'right' }],
        rows: [
            ['notify', 1204],
            ['submit', 3]
        ],
        command: 'open'
    });

    override main = new Grid({
        panels: { accounts: this.accounts, messages: this.messages, queues: this.queues },
        layouts: [{ minWidth: 100, rows: ['accounts messages', 'accounts queues'] }, { rows: ['accounts', 'queues'] }]
    });

    override menu = new MenuBar()
        .sub('~F~ile', menu =>
            menu
                .item('~N~ew', 'new', key.F4, { help: 'Makes a new one' })
                .item('~D~elete', 'delete')
                .line()
                .sub('~R~ecent', recent => recent.item('~1~ first', 'recent', '', { data: 1 }).item('~2~ second', 'recent', '', { data: 2 }))
                .item('E~x~it', cm.quit, key.AltX)
        )
        .sub('~T~ools', menu => menu.item('~S~can', 'scan', key.CtrlF5));

    override status = new StatusLine().item('~F1~ Help', cm.help).item('~F4~ New', 'new').item('~F10~ Menu', cm.menu);

    override commands = {
        new: () => this.calls.push('new'),
        delete: () => this.calls.push('delete'),
        scan: () => this.calls.push('scan'),
        open: (row: unknown) => this.calls.push(`open ${JSON.stringify(row)}`),
        recent: (index: number) => this.calls.push(`recent ${index}`)
    };
}

const start = (cols = 120, rows = 30): Promise<AppDriver<Demo>> => startApp(new Demo({ terminal: new TestTerminal(cols, rows) }));

describe('Application', () => {
    it('draws the menu, the panels of the fitting layout and the status line', async () => {
        const test = await start();
        const screen = test.screen();
        const lines = screen.split('\n');
        assert.match(lines[0]!, /^ {3}File {2}Tools$/);
        assert.match(lines[1]!, /╔═+ Accounts ═+╗┌─+ Messages ─+┐/);
        assert.match(screen, /connected +█+ +412/);
        assert.match(screen, /notify +1204/);
        assert.match(lines.at(-1)!, /F1 Help {2}F4 New {2}F10 Menu/);
        await test.stop();
    });

    it('changes the layout with the size, folds the menu and drops status items', async () => {
        const test = await start();
        await test.resize(80, 25);
        assert.ok(!test.shows('Messages'));
        assert.ok(test.shows('Accounts') && test.shows('Queues'));
        await test.resize(120, 30);
        assert.ok(test.shows('Messages'));
        await test.resize(39, 20);
        assert.ok(test.shows('too small'));
        await test.press('F4');
        assert.deepEqual(test.app.calls, []);
        await test.resize(120, 30);
        await test.press('F4');
        assert.deepEqual(test.app.calls, ['new']);
        await test.stop();
    });

    it('works at every size without an error', async () => {
        const test = await start();
        for (let cols = 1; cols <= 300; cols += 13) {
            for (let rows = 1; rows <= 80; rows += 7) {
                await test.resize(cols, rows);
                await test.press('F10');
                const lines = test.buffer();
                assert.equal(lines.width, cols);
                await test.press('Esc');
            }
        }
        await test.stop();
    });

    it('runs commands from menus with the keyboard', async () => {
        const test = await start();
        await test.press('F10');
        assert.ok(test.shows('E'));
        assert.ok(test.shows('Makes a new one'), 'help of the item in the status line');
        await test.press('Down', 'Enter');
        await test.press('Alt+T', 's');
        await test.press('Alt+F', 'r', '2');
        await test.press('F10', 'Right', 'Enter');
        await test.press('Ctrl+F5');
        assert.deepEqual(test.app.calls, ['delete', 'scan', 'recent 2', 'scan', 'scan']);
        await test.stop();
    });

    it('takes Esc and a letter for Alt and the letter', async () => {
        const test = await start();
        await test.press('Esc', 't');
        assert.ok(test.shows('Scan'));
        await test.press('Esc');
        assert.ok(!test.shows('Scan'));
        await test.stop();
    });

    it('runs commands from menus and the status line with the mouse', async () => {
        const test = await start();
        await test.clickText('Tools');
        await test.clickText('Scan');
        await test.clickText('F4 New');
        // Press on the menu, drag to the item and release there
        const file = test.locate('File');
        await test.mouse('down', file.x, file.y);
        const item = test.locate('Delete');
        await test.mouse('drag', item.x, item.y);
        await test.mouse('up', item.x, item.y);
        assert.deepEqual(test.app.calls, ['scan', 'new', 'delete']);
        await test.stop();
    });

    it('closes a menu with a click elsewhere, and that click does nothing else', async () => {
        const test = await start();
        await test.press('F10');
        await test.click(100, 25);
        assert.equal(test.app.topPopup, undefined);
        assert.ok(test.app.accounts.focused);
        await test.stop();
    });

    it('opens the folded menu on a narrow terminal, also by letter', async () => {
        const narrow = new Demo({ terminal: new TestTerminal(40, 20) });
        narrow.menu.sub('~M~aintenance of everything', menu => menu.item('~C~heck', 'scan'));
        const test = await startApp(narrow);
        assert.ok(test.shows('≡ Menu'));
        await test.press('F10');
        assert.ok(test.shows('Maintenance'));
        await test.press('Esc', 'Alt+M', 'c');
        assert.deepEqual(test.app.calls, ['scan']);
        await test.stop();
    });

    it('dims disabled commands everywhere and does not run them', async () => {
        const test = await start();
        test.app.setEnabled('new', false);
        await test.press('F4');
        await test.press('F10', 'Enter');
        await test.press('Esc');
        await test.clickText('F4 New');
        assert.deepEqual(test.app.calls, []);
        const { x, y } = test.locate('F4 New');
        assert.equal(test.buffer().attrAt(x, y), test.app.theme.menu.disabled);
        await test.stop();
    });

    it('moves the focus through the panels, and zooms them', async () => {
        const test = await start();
        assert.ok(test.app.accounts.focused);
        await test.press('F6');
        assert.ok(test.app.messages.focused);
        await test.press('Tab');
        assert.ok(test.app.queues.focused);
        await test.press('Shift+F6');
        assert.ok(test.app.messages.focused);
        await test.press('F5');
        assert.ok(!test.shows('Accounts'));
        assert.equal(test.app.messages.width, 118);
        await test.press('Esc');
        assert.ok(test.shows('Accounts'));
        await test.clickText('notify');
        assert.ok(test.app.queues.focused);
        await test.stop();
    });

    it('sends the chosen row with the command of a table', async () => {
        const test = await start();
        test.app.queues.focus();
        await test.press('Down', 'Enter');
        await test.clickText('notify', { clicks: 2 });
        assert.deepEqual(test.app.calls, ['open {"queue":"submit","waiting":3}', 'open {"queue":"notify","waiting":1204}']);
        await test.stop();
    });

    it('scrolls panels that do not fit into view when they get the focus', async () => {
        const panels = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`p${i}`, new List({ title: `Panel ${i}`, items: ['x'] })]));
        class Tall extends Application {
            override main = new Grid({ panels });
        }
        const test = await startApp(new Tall({ terminal: new TestTerminal(60, 20) }));
        assert.ok(test.shows('Panel 0') && !test.shows('Panel 8'));
        await test.press('Shift+F6');
        assert.ok(test.shows('Panel 8') && !test.shows('Panel 0'));
        await test.mouse('wheel', 10, 5, { wheel: -1 });
        await test.press('F6');
        assert.ok(test.shows('Panel 0'));
        await test.stop();
    });

    it('gives a panel the background of its content, and marks a row only where something depends on it', async () => {
        const plain = new List({ title: 'Plain', pane: 'cyan', items: ['one', 'two'] });
        const master = new List({ title: 'Master', items: ['three'], onSelect: () => {} });
        const other = new List({ title: 'Other', items: ['four'] });
        class App extends Application {
            override main = new Grid({ panels: { other, plain, master }, layouts: [{ rows: ['other plain master'] }] });
        }
        const test = await startApp(new App({ terminal: new TestTerminal(90, 20) }));
        const buffer = test.buffer();
        const { cyan, blue } = test.app.theme.panes;
        const at = (text: string): number => {
            const { x, y } = test.locate(text);
            return buffer.attrAt(x, y);
        };
        assert.equal(at('Plain'), cyan.frame);
        assert.equal(at('one'), cyan.text);
        assert.equal(at('three'), blue.marked);
        await test.stop();
    });

    it('opens a context menu with the right button, for the row under it', async () => {
        const test = await start();
        test.app.queues.contextMenu = new Menu().item('~P~urge', 'delete');
        await test.clickText('submit', { button: 'right', clicks: 2 });
        assert.equal(test.app.queues.selected?.queue, 'submit');
        assert.deepEqual(test.app.calls, [], 'two clicks with this button do not open the row');
        await test.clickText('Purge');
        assert.deepEqual(test.app.calls, ['delete']);
        await test.stop();
    });
});

describe('Windows', () => {
    it('are moved, resized, zoomed and closed with the mouse', async () => {
        const test = await start();
        const window = test.app.desktop.open(new Window({ title: 'Details', x: 10, y: 3, width: 40, height: 10 }));
        window.setContent(new List({ items: ['one', 'two'] }));
        await test.settle();
        assert.match(test.screen(), /╔═\[■\]═+ Details ═+1═\[↑\]═╗/);
        await test.drag([30, 4], [35, 6]);
        assert.deepEqual([window.x, window.y], [15, 5]);
        await test.drag([54, 15], [64, 18]);
        assert.deepEqual([window.width, window.height], [50, 13]);
        await test.clickText('[↑]');
        assert.deepEqual([window.width, window.height], [120, 28]);
        await test.clickText('[↕]');
        assert.deepEqual([window.x, window.width], [15, 50]);
        await test.clickText('[■]');
        assert.equal(test.app.desktop.windows.length, 0);
        assert.ok(test.app.accounts.focused);
        await test.stop();
    });

    it('are moved with the arrow keys', async () => {
        const test = await start();
        test.app.menu.menu.items.splice(1);
        const window = test.app.desktop.open(new Window({ title: 'Details', x: 10, y: 3, width: 40, height: 10 }));
        window.setContent(new List({ items: ['one'] }));
        test.app.execute(cm.move);
        await test.press('Right', 'Down', 'Shift+Right', 'Enter', 'Down');
        assert.deepEqual([window.x, window.y, window.width], [11, 4, 41]);
        await test.stop();
    });

    it('come back to their place when the terminal grows again', async () => {
        const test = await start();
        const window = test.app.desktop.open(new Window({ title: 'Details', x: 70, y: 12, width: 40, height: 10 }));
        await test.resize(60, 18);
        assert.deepEqual([window.x, window.y], [20, 6]);
        await test.resize(120, 30);
        assert.deepEqual([window.x, window.y], [70, 12]);
        await test.stop();
    });

    it('take part in the round of F6 and are reached by their number', async () => {
        const test = await start();
        const first = test.app.desktop.open(new Window({ title: 'First' }));
        const second = test.app.desktop.open(new Window({ title: 'Second' }));
        [first, second].forEach(window => window.setContent(new List({ items: ['x'] })));
        await test.press('Alt+1');
        assert.ok(first.focused);
        await test.press('F6');
        assert.ok(second.focused);
        await test.press('F6');
        assert.ok(test.app.accounts.focused);
        await test.press('F6', 'F6', 'F6');
        assert.ok(first.focused);
        await test.stop();
    });

    it('cast a shadow that keeps the text beneath readable', async () => {
        const test = await start();
        test.app.desktop.open(new Window({ title: 'W', x: 5, y: 2, width: 30, height: 6 }));
        const buffer = test.buffer();
        assert.equal(buffer.attrAt(35, 5), test.app.theme.shadow);
        assert.equal(buffer.attrAt(7, 9), test.app.theme.shadow);
        await test.stop();
    });
});

describe('Lifecycle', () => {
    it('ends with the result given to quit', async () => {
        const test = await start();
        await test.app.quit(42);
        assert.equal(await test.done, 42);
        assert.equal(test.terminal.started, false);
    });

    it('asks onQuit first', async () => {
        const test = await start();
        test.app.onQuit = async () => false;
        await test.press('Alt+X');
        assert.equal(test.terminal.started, true);
        test.app.onQuit = () => true;
        await test.press('Alt+X');
        await test.done;
    });

    it('ends after Ctrl+C twice', async () => {
        const test = await start();
        await test.press('Ctrl+C');
        assert.ok(test.shows('Press Ctrl+C again'));
        await test.press('Ctrl+C');
        await test.done;
    });

    for (const [title, fail] of [
        ['a command', (app: Demo) => app.execute('fail')],
        ['a timer', (app: Demo) => app.after(1, () => Promise.reject(new Error('broken')))]
    ] as const) {
        it(`ends with the error of ${title} and restores the terminal`, async () => {
            const test = await start();
            (test.app.commands as Record<string, unknown>).fail = async () => {
                throw new Error('broken');
            };
            fail(test.app);
            await assert.rejects(test.done, /broken/);
            assert.equal(test.terminal.started, false);
        });
    }

    it('repeats a source, never twice at once, and stops with the application', async () => {
        const test = await start();
        let [running, most, count] = [0, 0, 0];
        const stop = test.app.every(5, async () => {
            running++;
            count++;
            most = Math.max(most, running);
            await new Promise(resolve => setTimeout(resolve, 5));
            running--;
        });
        test.app.execute(cm.refresh);
        await new Promise(resolve => setTimeout(resolve, 60));
        assert.ok(count >= 3);
        assert.equal(most, 1);
        stop();
        const before = count;
        await new Promise(resolve => setTimeout(resolve, 30));
        assert.ok(count <= before + 1);
        test.app.every(5, () => count++);
        await test.stop();
        const after = count;
        await new Promise(resolve => setTimeout(resolve, 30));
        assert.equal(count, after);
    });

    it('sends little when little changes, also on a large screen', async () => {
        const test = await start(217, 48);
        const window = test.app.desktop.open(new Window({ x: 20, y: 5, width: 60, height: 20 }));
        window.setContent(new List({ items: ['one'] }));
        const measure = async (change: () => void): Promise<number> => {
            await new Promise(resolve => setTimeout(resolve, 40));
            test.terminal.output = '';
            change();
            await new Promise(resolve => setTimeout(resolve, 40));
            return Buffer.byteLength(test.terminal.output);
        };
        const value = await measure(() => (test.app.accounts.data = { connected: 413, failing: 14 }));
        const drag = await measure(() => window.moveTo(21, 5));
        assert.ok(value > 0 && value < 200, `one value took ${value} bytes`);
        assert.ok(drag > 0 && drag < 8000, `one step of a drag took ${drag} bytes`);
        await test.stop();
    });

    it('sends fewer frames to a slow terminal instead of a queue of old ones', async () => {
        const test = await start();
        await new Promise(resolve => setTimeout(resolve, 40));
        test.terminal.setReady(false);
        test.terminal.writes = 0;
        for (let i = 0; i < 20; i++) {
            test.app.accounts.data = { connected: i };
            await new Promise(resolve => setTimeout(resolve, 3));
        }
        assert.equal(test.terminal.writes, 0);
        test.terminal.setReady(true);
        await new Promise(resolve => setTimeout(resolve, 40));
        assert.equal(test.terminal.writes, 1);
        assert.ok(test.shows('19'));
        await test.stop();
    });
});

describe('Badges of the menu bar', () => {
    const open = async (width: number, theme = borlandTheme): Promise<AppDriver> => {
        const app = new Application({ terminal: new TestTerminal(width, 15), theme });
        app.menu = new MenuBar().sub('~F~ile', menu => menu.item('E~x~it', cm.quit));
        app.menu.badges = [{ text: 'redis.prod.acme.example:6379' }, { text: 'running', tone: 'good' }];
        return startApp(app);
    };

    it('stand at the right end, and the first ones give way', async () => {
        const test = await open(60);
        const bar = (): string => test.screen().split('\n')[0] ?? '';
        assert.match(bar(), /File +redis\.prod\.acme\.example:6379 {2}running ?$/);
        await test.resize(44, 15);
        assert.match(bar(), /^ *File +running ?$/);
        (test.app.menu as MenuBar).badges = [{ text: 'a badge that is longer than the whole menu bar' }];
        await test.settle();
        assert.match(bar(), /^ *File *$/);
        await test.stop();
    });

    it('can be read in every theme', async () => {
        for (const theme of Object.values(themes)) {
            const test = await open(40, theme);
            const { x, y } = test.locate('running');
            const attr = test.buffer().attrAt(x, y);
            assert.notEqual(attr & 15, attr >> 4, theme.name);
            await test.stop();
        }
    });

    it('change while the application runs', async () => {
        const test = await open(40);
        (test.app.menu as MenuBar).badges = [{ text: 'stopped', tone: 'warning' }];
        await test.settle();
        assert.ok(test.shows('stopped') && !test.shows('running'));
        await test.stop();
    });
});
