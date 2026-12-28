import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    Application,
    checkBoard,
    checkForm,
    confirmBox,
    generateTypes,
    inputBox,
    loadBoard,
    loadForm,
    messageBox,
    progressBox,
    setStrings,
    strings,
    typedConfirm,
    type FormFile
} from '../../src/index.js';
import { startApp, TestTerminal, type AppDriver } from '../../src/testing/index.js';

const fixture = (name: string): URL => new URL(`../fixtures/${name}`, import.meta.url);
const start = (cols = 80, rows = 25): Promise<AppDriver> => startApp(new Application({ terminal: new TestTerminal(cols, rows) }));

interface TokenForm {
    description: string;
    account: string;
    scope: '*' | 'api' | 'metrics';
    log: boolean;
}

describe('Forms', () => {
    it('load from a file, check their values and return them', async () => {
        const test = await start();
        const form = await loadForm<TokenForm>(fixture('token.form.json'));
        const result = test.app.desktop.exec(form);
        await test.settle();
        assert.ok(test.shows('New Access Token') && test.shows('Description'));
        await test.press('Enter');
        assert.ok(test.shows('Description is required'));
        await test.press('Enter');
        await test.type('backup');
        await test.press('Tab');
        assert.equal(test.app.hint, 'Leave empty for all accounts');
        await test.press('Alt+P', 'Alt+G', 'Enter');
        assert.equal(await result, 'ok');
        assert.deepEqual(form.values, { description: 'backup', account: '', scope: 'api', log: false });
        await test.stop();
    });

    it('return cancel after Esc and for the close mark', async () => {
        const test = await start();
        for (const close of [() => test.press('Esc'), () => test.clickText('[■]'), () => test.clickText('Cancel')]) {
            const form = await loadForm(fixture('token.form.json'));
            const result = test.app.desktop.exec(form);
            await test.settle();
            await close();
            assert.equal(await result, 'cancel');
        }
        await test.stop();
    });

    it('move and stretch anchored controls with the size of the form', async () => {
        const test = await start(120, 40);
        const form = await loadForm<TokenForm>(fixture('token.form.json'));
        test.app.desktop.open(form);
        form.resizeTo(66, 25);
        assert.equal(form.field('description').width, 47);
        assert.equal(form.field('scope').y, 7);
        const button = form.children.at(-1)!;
        assert.equal(button.y, 21);
        form.resizeTo(10, 5);
        assert.deepEqual([form.width, form.height, button.y], [46, 19, 15]);
        await test.stop();
    });

    it('scroll when the terminal is smaller than they are, with every control in reach', async () => {
        const test = await start(40, 15);
        const form = await loadForm<TokenForm>(fixture('token.form.json'));
        const result = test.app.desktop.exec(form);
        await test.settle();
        assert.equal(form.height, 15);
        assert.ok(!test.shows('Create'));
        await test.type('x');
        for (let i = 0; i < 4; i++) {
            await test.press('Tab');
        }
        assert.ok(test.shows('Create'), test.screen());
        await test.press('Enter');
        assert.equal(await result, 'ok');
        await test.stop();
    });

    it('refuse files with mistakes and name every one of them', async () => {
        const broken = {
            form: 'a b',
            size: [1],
            controls: [
                { type: 'magic', at: [1, 1] },
                { type: 'input', at: 5, name: '__proto__' }
            ]
        };
        await assert.rejects(loadForm(broken as unknown as FormFile), error => {
            for (const part of ['"form"', '"size"', 'magic', 'controls[1] needs "at"', 'controls[1] needs a name']) {
                assert.ok((error as Error).message.includes(part), part);
            }
            return true;
        });
        assert.deepEqual(checkForm(null), ['The file does not hold an object']);
        assert.ok(checkBoard({ board: 'X', panels: { a: { type: 'bars' } }, layouts: [{ rows: ['a b'] }] })[0]?.includes('Unknown panel: b'));
        const overlap = { items: ['a', 'b'].map(panel => ({ panel, column: 1, row: 1, width: 2, height: 1 })) };
        assert.ok(checkBoard({ board: 'X', panels: { a: { type: 'bars' }, b: { type: 'log' } }, layouts: [overlap] })[0]?.includes('overlaps'));
    });

    it('have generated types', async () => {
        const form = await import('../fixtures/token.form.json', { with: { type: 'json' } });
        const source = generateTypes(form.default as unknown as FormFile);
        assert.match(
            source,
            /export interface TokenForm \{\n {4}description: string;\n {4}account: string;\n {4}scope: '\*' \| 'api' \| 'metrics';\n {4}log: boolean;\n\}/
        );
    });
});

describe('Dashboards from a file', () => {
    it('poll their sources and arrange by size', async () => {
        const test = await start(120, 30);
        const board = await loadBoard<{ accounts: Record<string, number>; messages: number[]; queues: unknown[] }>(fixture('overview.board.json'));
        let calls = 0;
        board.connect({ accounts: () => ({ connected: ++calls }), queues: async () => [['notify', 12]] });
        test.app.desktop.main = board;
        await test.settle();
        assert.ok(test.shows('connected') && test.shows('notify') && test.shows('New messages'));
        await test.resize(60, 25);
        assert.ok(!test.shows('New messages') && test.shows('Queues'));
        assert.equal(calls, 1);
        await test.stop();
    });
});

describe('Message boxes', () => {
    it('answer questions', async () => {
        const test = await start();
        const ask = async (keys: string[], question: () => Promise<unknown>): Promise<unknown> => {
            const answer = question();
            await test.settle();
            await test.press(...keys);
            return answer;
        };
        assert.equal(await ask(['Enter'], () => messageBox(test.app, 'Saved')), 'ok');
        assert.equal(await ask(['Enter'], () => confirmBox(test.app, 'Delete it?')), false);
        assert.equal(await ask(['y'], () => confirmBox(test.app, 'Delete it?')), true);
        assert.equal(await ask(['Esc'], () => confirmBox(test.app, 'Delete it?')), false);
        assert.equal(await ask(['a', 'b', 'Enter'], () => inputBox(test.app, 'Name')), 'ab');
        assert.equal(await ask(['a', 'Esc'], () => inputBox(test.app, 'Name')), null);
        await test.stop();
    });

    it('need a typed word before a dangerous action', async () => {
        const test = await start();
        const text = 'All stored credentials will be written again.';
        const ask = (): Promise<boolean> => typedConfirm(test.app, text, { word: 'CHANGE', button: '~C~hange' });
        const first = ask();
        await test.settle();
        await test.type('CHANG');
        await test.clickText('Change ');
        assert.ok(test.shows(text), 'the button does nothing yet');
        await test.press('Enter');
        assert.equal(await first, false, 'Enter cancels');
        const second = ask();
        await test.settle();
        await test.type('CHANGE');
        await test.press('Tab', 'Enter');
        assert.equal(await second, true);
        await test.stop();
    });

    it('show progress, pass on the result and can be cancelled', async () => {
        const test = await start();
        let report: (state: { value: number | null; text?: string }) => void = () => {};
        const task = progressBox(
            test.app,
            (send, signal) =>
                new Promise<string>((resolve, reject) => {
                    report = send;
                    signal.addEventListener('abort', () => reject(new Error('aborted')));
                }),
            { title: 'Exporting' }
        );
        await test.settle();
        report({ value: 0.5, text: '225 of 450 accounts' });
        assert.ok(test.shows('50%') && test.shows('225 of 450 accounts'));
        const failed = assert.rejects(task, /aborted/);
        await test.press('Esc');
        await failed;
        await test.settle();
        assert.equal(test.app.desktop.windows.length, 0);
        assert.equal(await progressBox(test.app, async () => 7), 7);
        await test.stop();
    });

    it('can be translated', async () => {
        const test = await start();
        const before = { ...strings };
        setStrings({ yes: '~J~ah', no: '~E~i' });
        const answer = confirmBox(test.app, 'Kustutada?');
        await test.settle();
        assert.ok(test.shows('Jah') && test.shows('Ei'));
        await test.press('j');
        assert.equal(await answer, true);
        setStrings(before);
        await test.stop();
    });
});
