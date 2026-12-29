import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { Application, cm, fileDialog, fileSize, openHelp, themeDialog, type FileDialogOptions } from '../../src/index.js';
import { patternTest } from '../../src/dialogs/file-dialog.js';
import { startApp, TestTerminal, type AppDriver } from '../../src/testing/index.js';

/** Waits for something that needs the disk. The assertion after it says what is wrong when it does not happen. */
const until = async (condition: () => boolean): Promise<void> => {
    for (const end = Date.now() + 5000; !condition() && Date.now() < end;) {
        await new Promise(resolve => setTimeout(resolve, 5));
    }
};

describe('File dialog', () => {
    let folder = '';
    let test: AppDriver;

    before(async () => {
        folder = await fs.mkdtemp(path.join(os.tmpdir(), 'textdesk-'));
        await fs.mkdir(path.join(folder, 'forms'));
        for (const name of ['app.ts', 'notes.txt', '.hidden', 'forms/token.json']) {
            await fs.writeFile(path.join(folder, name), 'x'.repeat(2000));
        }
        test = await startApp(new Application({ terminal: new TestTerminal(100, 30) }));
    });

    after(async () => {
        await test.stop();
        await fs.rm(folder, { recursive: true });
    });

    const open = async (options: FileDialogOptions): Promise<{ answer: Promise<string | null> }> => {
        const answer = fileDialog(test.app, { folder, ...options });
        await test.settle();
        await until(() => test.shows('forms/'));
        return { answer };
    };

    it('lists folders first, filters by a pattern and opens a file', async () => {
        const { answer } = await open({ pattern: '*.ts' });
        assert.ok(test.shows('forms/') && test.shows('app.ts') && !test.shows('notes.txt') && !test.shows('.hidden'));
        assert.ok(test.locate('forms/').y < test.locate('app.ts').y);
        await test.clickText('app.ts', { clicks: 2 });
        assert.equal(await answer, path.join(folder, 'app.ts'));
    });

    it('takes a new pattern, enters folders and goes back up', async () => {
        const { answer } = await open({});
        await test.type('*.txt');
        await test.press('Enter');
        await until(() => test.shows('notes.txt') && !test.shows('app.ts'));
        assert.ok(test.shows('notes.txt') && !test.shows('app.ts'));
        await test.clickText('forms/', { clicks: 2 });
        await until(() => test.shows(path.join(path.basename(folder), 'forms')));
        assert.ok(test.shows(path.join(path.basename(folder), 'forms')));
        await test.press('Home', 'Enter');
        await until(() => test.shows('notes.txt'));
        assert.ok(test.shows('notes.txt'));
        await test.press('Esc');
        assert.equal(await answer, null);
    });

    it('tells when a file does not exist', async () => {
        const { answer } = await open({});
        await test.type('missing.ts');
        await test.press('Enter');
        await until(() => test.shows('missing.ts does not exist'));
        assert.ok(test.shows('missing.ts does not exist'));
        await test.press('Enter', 'Esc');
        assert.equal(await answer, null);
    });

    it('asks before it replaces a file, and accepts a new name', async () => {
        const first = await open({ mode: 'save', name: 'app.ts' });
        await test.press('Enter');
        await until(() => test.shows('app.ts already exists'));
        assert.ok(test.shows('app.ts already exists'));
        await test.press('n');
        await test.press('Ctrl+A');
        await test.type('new.ts');
        await test.press('Enter');
        assert.equal(await first.answer, path.join(folder, 'new.ts'));
    });

    it('chooses and makes folders', async () => {
        const { answer } = await open({ mode: 'folder' });
        assert.ok(!test.shows('app.ts'));
        await test.press('Alt+E');
        await test.type('made');
        await test.press('Enter');
        await until(() => test.shows(path.join(path.basename(folder), 'made')));
        assert.ok(test.shows(path.join(path.basename(folder), 'made')));
        await test.press('Alt+S');
        assert.equal(await answer, path.join(folder, 'made'));
    });

    it('lists the drives above the top folder on Windows', { skip: process.platform !== 'win32' }, async () => {
        const root = path.parse(folder).root;
        const answer = fileDialog(test.app, { folder: root, mode: 'folder' });
        await test.settle();
        await until(() => test.shows('../'));
        await test.press('Home', 'Enter');
        await until(() => test.shows('Drives'));
        assert.ok(test.shows('Drives') && test.shows(root) && !test.shows('../'));
        await test.press('Alt+S');
        assert.ok(test.shows('Drives'), 'the list itself can not be chosen');
        await test.clickText(root, { clicks: 2 });
        await until(() => test.shows('../'));
        assert.ok(!test.shows('Drives'));
        await test.press('Esc');
        assert.equal(await answer, null);
    });

    it('understands ~ and drive letters on Windows', { skip: process.platform !== 'win32' }, async () => {
        const { answer } = await open({});
        await test.type('~\\');
        await test.press('Enter');
        // The temporary folder is often inside the home folder, so its own name has to go as well
        const home = path.basename(os.homedir());
        const isHome = (): boolean => test.shows(home) && !test.shows(path.basename(folder));
        await until(isHome);
        assert.ok(isHome());
        await test.type(path.parse(folder).root.slice(0, 2));
        await test.press('Enter');
        await until(() => !test.shows(home));
        assert.ok(test.shows('../') && !test.shows(home));
        await test.press('Esc');
        assert.equal(await answer, null);
    });

    it('understands patterns and sizes', () => {
        const match = patternTest('*.ts; a?.js');
        assert.deepEqual(['x.ts', 'ab.js', 'abc.js', 'x.tsx', 'xXts'].map(match), [true, true, false, false, false]);
        assert.deepEqual([0, 999, 2048, 1.5e6, 3.2e9].map(fileSize), ['0 B', '999 B', '2.0 KB', '1.4 MB', '3.0 GB']);
    });
});

describe('Built-in dialogs', () => {
    it('try a theme, and Cancel returns to the old one', async () => {
        const test = await startApp(new Application({ terminal: new TestTerminal(80, 25) }));
        const first = themeDialog(test.app);
        await test.settle();
        await test.press('Down');
        assert.equal(test.app.theme.name, 'blackwhite');
        await test.press('Esc');
        assert.equal(await first, 'borland');
        test.app.execute(cm.theme);
        await test.settle();
        await test.press('End', 'Enter');
        assert.equal(test.app.theme.name, 'contrast');
        assert.throws(() => (test.app.theme = 'unknown'), /Unknown theme/);
        await test.stop();
    });

    it('show the help topic of the focused view, also over a dialog', async () => {
        const app = new Application({ terminal: new TestTerminal(90, 30) });
        app.helpTopics = { index: 'General help', special: 'Special help' };
        const test = await startApp(app);
        await test.press('F1');
        assert.ok(test.shows('General help') && test.shows('Keyboard'));
        await test.press('Esc');
        openHelp(app, 'special');
        assert.ok(test.shows('Special help'));
        await test.press('Esc');
        const answer = themeDialog(app);
        await test.settle();
        await test.press('F1');
        assert.ok(test.shows('General help'));
        await test.press('Esc', 'Esc');
        await answer;
        assert.equal(app.desktop.windows.length, 0);
        await test.stop();
    });
});
