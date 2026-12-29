import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Application, Grid, List, LogView, TextView, Window, cm } from '../../src/index.js';
import { scrollBarTarget } from '../../src/view/scroll.js';
import { startApp, TestTerminal } from '../../src/testing/index.js';
import { clipboardTools, copyWithTool, pasteWithTool } from '../../src/term/clipboard.js';

const items = Array.from({ length: 100 }, (_, i) => `item ${i}`);

describe('Scroll bars', () => {
    it('jump to where they are clicked', () => {
        const state = { position: 50, visible: 10, total: 100 };
        assert.equal(scrollBarTarget(0, 12, state, false), 49);
        assert.equal(scrollBarTarget(11, 12, state, false), 51);
        assert.equal(scrollBarTarget(1, 12, state, false), 41);
        assert.equal(scrollBarTarget(10, 12, state, false), 59);
        assert.equal(scrollBarTarget(1, 12, state, true), 0);
        assert.equal(scrollBarTarget(10, 12, state, true), 90);
    });

    it('work in the frame of a panel and beside a list in a window', async () => {
        const list = new List({ title: 'List', items });
        class App extends Application {
            override main = new Grid({ panels: { list } });
        }
        const test = await startApp(new App({ terminal: new TestTerminal(60, 20) }));
        assert.ok(test.shows('▲') && test.shows('▼'));
        await test.drag([59, 1 + 1], [59, 18]);
        assert.ok(test.shows('item 99'));
        await test.click(59, 1);
        assert.ok(!test.shows('item 99'));
        const window = test.app.desktop.open(new Window({ width: 30, height: 12 }));
        const inner = window.add(new List({ items }), 2, 2, 20, 8);
        inner.focus();
        await test.drag([15 + 2 + 19, 4 + 2 + 1], [15 + 2 + 19, 4 + 2 + 7]);
        assert.ok((inner.getScroll()?.position ?? 0) > 50);
        await test.stop();
    });

    it('stop and resume following a log with the mouse and Space', async () => {
        const log = new LogView({ lines: items });
        const text = new TextView({ text: items.join('\n') });
        const test = await startApp(new Application({ terminal: new TestTerminal(60, 20) }));
        test.app.desktop.open(new Window({ width: 40, height: 10 })).setContent(log);
        await test.mouse('wheel', 30, 10, { wheel: -1 });
        assert.equal(log.follow, false);
        await test.press('Space');
        assert.equal(log.follow, true);
        await test.press('Right');
        assert.ok(!test.shows('item 99'));
        test.app.desktop.open(new Window({ width: 40, height: 10 })).setContent(text);
        await test.mouse('wheel', 30, 10, { wheel: 1 });
        assert.equal(text.getScroll()?.position, 3);
        test.app.execute(cm.tile);
        await test.settle();
        assert.deepEqual(
            test.app.desktop.windows.map(window => window.width),
            [30, 30]
        );
        test.app.execute(cm.cascade);
        assert.deepEqual(
            test.app.desktop.windows.map(window => window.x),
            [0, 2]
        );
        await test.stop();
    });
});

describe('Clipboard programs', () => {
    it('are used only in local sessions', () => {
        const names = (env: NodeJS.ProcessEnv, platform: NodeJS.Platform): string[] => clipboardTools(env, platform).map(tool => tool.copy[0]!);
        assert.deepEqual(names({}, 'darwin'), ['pbcopy']);
        assert.deepEqual(names({ SSH_TTY: '/dev/pts/1' }, 'darwin'), []);
        assert.deepEqual(names({ WAYLAND_DISPLAY: 'wayland-0', DISPLAY: ':0' }, 'linux'), ['wl-copy', 'xclip', 'xsel']);
        assert.deepEqual(names({}, 'linux'), []);
        assert.deepEqual(names({ SSH_CONNECTION: '10.0.0.1' }, 'win32'), []);
    });

    it('are started by their full path on Windows, which looks in the current folder first', () => {
        const [tool] = clipboardTools({ SystemRoot: 'D:\\Win' }, 'win32');
        assert.equal(tool!.copy[0], 'D:\\Win\\System32\\WindowsPowerShell\\v1.0\\powershell.exe');
        assert.equal(tool!.paste[0], tool!.copy[0]);
    });

    it('keep any text on Windows', { skip: process.platform !== 'win32' }, async () => {
        const tools = clipboardTools(process.env, 'win32');
        const text = 'õäöü €\r\n"quoted" $env:PATH 漢字 😀';
        assert.equal(await copyWithTool(text, tools), true);
        assert.equal(await pasteWithTool(tools), text);
    });
});
