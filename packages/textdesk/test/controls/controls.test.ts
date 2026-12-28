import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    Application,
    Button,
    CheckBox,
    CheckGroup,
    cm,
    ComboBox,
    Dialog,
    Input,
    Label,
    List,
    LogView,
    Memo,
    Menu,
    RadioGroup,
    Table,
    TextView,
    Tree,
    Window,
    type View
} from '../../src/index.js';
import { TextEdit } from '../../src/controls/text-edit.js';
import { startApp, TestTerminal, type AppDriver } from '../../src/testing/index.js';

/** Opens a dialog with one control, which gets the focus. */
async function show(view: View, width = 40, height = 12): Promise<{ test: AppDriver; dialog: Dialog; result: Promise<string> }> {
    const test = await startApp(new Application({ terminal: new TestTerminal(80, 25) }));
    const dialog = new Dialog({ title: 'Test', width, height });
    dialog.add(view, 2, 2, view.width || width - 4, view.height || height - 6);
    dialog.add(new Button('O~K~', cm.ok, { default: true }), 5, height - 3);
    const result = test.app.desktop.exec(dialog);
    await test.settle();
    return { test, dialog, result };
}

describe('TextEdit', () => {
    it('edits by visible characters and words', () => {
        const edit = new TextEdit();
        edit.set('Tere 👩‍💻 maailm');
        edit.delete(-1, true);
        assert.equal(edit.text, 'Tere 👩‍💻 ');
        edit.move(-1);
        edit.delete(-1);
        assert.equal(edit.text, 'Tere  ');
        edit.moveTo(0);
        edit.move(1, true, true);
        assert.equal(edit.selected, 'Tere');
        edit.insert('Hei');
        assert.equal(edit.text, 'Hei  ');
    });

    it('undoes typing in one step and redoes it', () => {
        const edit = new TextEdit();
        [...'abc'].forEach(char => edit.insert(char));
        edit.insert(' ');
        [...'de'].forEach(char => edit.insert(char));
        assert.equal(edit.text, 'abc de');
        edit.undo();
        assert.equal(edit.text, 'abc ');
        edit.undo();
        edit.undo();
        assert.equal(edit.text, '');
        assert.equal(edit.undo(), false);
        edit.redo();
        assert.equal(edit.text, 'abc');
    });

    it('keeps to its length and to one line, without control characters', () => {
        const edit = new TextEdit(false, 5);
        edit.insert('a\nb\x1b[1mcdef');
        assert.equal(edit.text, 'a b[1');
        assert.equal(edit.insert('x'), false);
    });
});

describe('Input', () => {
    it('takes text, scrolls and shows the cursor', async () => {
        const input = new Input({ value: 'old' });
        input.width = 10;
        const { test } = await show(input);
        await test.type('a long value');
        assert.equal(input.value, 'a long value');
        assert.ok(test.shows('◄') && test.shows('value'));
        await test.press('Home', 'Delete', 'X');
        assert.equal(input.value, 'X long value');
        await test.stop();
    });

    it('copies, cuts, pastes and undoes', async () => {
        const input = new Input({ value: 'secret' });
        const { test } = await show(input);
        await test.press('Ctrl+A', 'Ctrl+C');
        assert.deepEqual(test.terminal.copied, ['secret']);
        await test.press('Ctrl+X');
        assert.equal(input.value, '');
        await test.press('Ctrl+V', 'Ctrl+V');
        assert.equal(input.value, 'secretsecret');
        await test.press('Ctrl+Z');
        assert.equal(input.value, 'secret');
        await test.paste('one\ntwo\n');
        assert.equal(input.value, 'secretone two');
        await test.stop();
    });

    it('hides a password on the screen and from the clipboard', async () => {
        const input = new Input({ value: 'hunter2', password: true });
        const { test } = await show(input);
        await test.press('Ctrl+A', 'Ctrl+C', 'Ctrl+X');
        assert.deepEqual(test.terminal.copied, []);
        assert.equal(input.value, 'hunter2');
        assert.ok(!test.terminal.output.includes('hunter2') && test.shows('•••••••'));
        await test.stop();
    });

    it('checks its value', () => {
        const problem = (options: object, value: string): string | null => new Input({ label: '~F~ield', value, ...options }).validate();
        assert.equal(problem({ required: true }, ''), 'Field is required');
        assert.equal(problem({ kind: 'email' }, 'a@b'), 'Field is not a valid email address');
        assert.equal(problem({ kind: 'email' }, 'a@b.ee'), null);
        assert.equal(problem({ kind: 'integer' }, '1.5'), 'Field has to be a whole number');
        assert.equal(problem({ kind: 'number', min: 2 }, '1.5'), 'Field has to be 2 or more');
        assert.equal(problem({ kind: 'number', max: 2 }, '2.5'), 'Field has to be 2 or less');
        assert.equal(problem({ kind: 'url' }, 'ftp://x'), 'Field has to be a web address');
        assert.equal(problem({ minLength: 3 }, 'ab'), 'Field needs at least 3 characters');
        assert.equal(problem({ kind: 'email' }, ''), null);
    });

    it('offers earlier values', async () => {
        const history = ['first', 'second'];
        const input = new Input({ history });
        const { test, result } = await show(input);
        await test.press('Down', 'Down', 'Enter');
        assert.equal(input.value, 'second');
        await test.press('Enter');
        assert.equal(await result, 'ok');
        assert.deepEqual(history, ['second', 'first']);
        await test.stop();
    });
});

describe('Memo', () => {
    it('wraps, moves between lines and selects', async () => {
        const memo = new Memo({ value: '' });
        memo.width = 14;
        memo.height = 4;
        const { test } = await show(memo);
        await test.type('one two three four');
        await test.press('Enter');
        await test.type('five');
        assert.equal(memo.value, 'one two three four\nfive');
        assert.ok(test.shows('one two ') && test.shows('three four'));
        await test.press('Up', 'Home', 'Shift+End', 'Ctrl+C');
        assert.deepEqual(test.terminal.copied, ['three four']);
        await test.press('Ctrl+End', 'Ctrl+Backspace');
        assert.equal(memo.value, 'one two three four\n');
        await test.stop();
    });

    it('finds every position again that it shows', async () => {
        const memo = new Memo({ value: 'aa 漢字 bb ccccccccccccccccccc\n\nd 😀 e' });
        memo.width = 9;
        memo.height = 5;
        const { test } = await show(memo);
        const seen = new Set<string>();
        await test.press('Ctrl+Home');
        for (let i = 0; i < 60; i++) {
            const cursor = memo.getCursor();
            assert.ok(cursor && cursor.x >= 1 && cursor.x <= 8, JSON.stringify(cursor));
            seen.add(`${memo.getScroll()?.position},${cursor.x},${cursor.y}`);
            await test.press('Right');
        }
        assert.ok(seen.size > 25);
        await test.stop();
    });
});

describe('Choices', () => {
    it('switch with Space, letters and the mouse', async () => {
        const checks = new CheckGroup({ options: ['~A~ccounts', '~T~okens', { label: '~L~icence', disabled: true }], value: ['Accounts'] });
        const { test } = await show(checks);
        await test.press('Down', 'Space');
        assert.deepEqual(checks.value, ['Accounts', 'Tokens']);
        await test.press('a');
        assert.deepEqual(checks.value, ['Tokens']);
        await test.clickText('Tokens');
        await test.clickText('Licence');
        assert.deepEqual(checks.value, []);
        await test.stop();
    });

    it('have exactly one radio button on', async () => {
        const radio = new RadioGroup({ options: [{ label: 'A~l~l', value: '*' }, 'API', 'SMTP'], value: 'API' });
        const { test } = await show(radio);
        await test.press('Down');
        assert.equal(radio.value, 'SMTP');
        await test.press('l');
        assert.equal(radio.value, '*');
        assert.equal(test.screen().match(/\(•\)/g)?.length, 1);
        await test.stop();
    });

    it('have a list behind a combo box', async () => {
        const combo = new ComboBox({ options: ['Red', 'Green', 'Blue'], value: 'Red' });
        const { test } = await show(combo);
        await test.press('Space', 'Down', 'Down', 'Enter');
        assert.ok(['Green', 'Blue'].includes(combo.value));
        await test.press('r');
        assert.equal(combo.value, 'Red');
        await test.stop();
    });

    it('need a required switch to be on', () => {
        assert.equal(new CheckBox({ label: 'I ~a~gree', required: true }).validate(), 'I agree is required');
        assert.equal(new CheckBox({ required: true, value: true }).validate(), null);
    });
});

describe('Lists', () => {
    it('start at the first item when there are more than fit', async () => {
        const items = ['one', 'two', 'three', 'four', 'five'];
        for (const [value, first, last] of [
            [null, 'one', 'three'],
            ['four', 'two', 'four']
        ] as const) {
            const list = new List<string>({ items });
            list.value = value;
            list.setBounds(0, 0, 20, 3);
            const { test } = await show(list);
            const shown = items.filter(item => test.shows(item));
            assert.deepEqual([shown[0], shown.at(-1), shown.length], [first, last, 3]);
            await test.stop();
        }
    });

    const items = Array.from({ length: 50 }, (_, i) => `item ${i}`);

    it('move, scroll, jump by letter and filter', async () => {
        const list = new List({ items: [...items, 'zebra'] });
        const { test } = await show(list);
        await test.press('End');
        assert.equal(list.value, 'zebra');
        await test.press('Home', 'PageDown');
        assert.equal(list.value, 'item 5');
        await test.press('z');
        assert.equal(list.value, 'zebra');
        await test.press('/', '4', '9');
        assert.equal(list.value, 'item 49');
        assert.ok(test.shows('Filter: 49'));
        await test.press('Enter', 'Esc');
        assert.ok(test.shows('item 0'));
        await test.mouse('wheel', 40, 12, { wheel: 1 });
        assert.ok(!test.shows('item 0 '));
        await test.stop();
    });

    it('sort a table by numbers and texts, and keep the current row', async () => {
        const table = new Table<{ id: string; size: number }>({
            columns: [
                { title: 'Name', key: 'id' },
                { title: 'Size', align: 'right' }
            ],
            rows: [
                { id: 'b10', size: 5 },
                { id: 'b9', size: 40 },
                { id: 'a', size: 300 }
            ],
            sort: 'id',
            id: 'id'
        });
        const { test } = await show(table);
        const order = (): string[] => ['b10', 'b9', 'a '].sort((a, b) => test.locate(a).y - test.locate(b).y);
        assert.deepEqual(order(), ['a ', 'b9', 'b10']);
        await test.press('Down');
        assert.equal(table.selected?.id, 'b9');
        await test.clickText('Size');
        assert.deepEqual(order(), ['b10', 'b9', 'a ']);
        await test.clickText('Size▲');
        assert.deepEqual(order(), ['a ', 'b9', 'b10']);
        assert.equal(table.selected?.id, 'b9');
        table.rows = [{ id: 'new', size: 1000 }, ...table.rows];
        assert.equal(table.selected?.id, 'b9');
        await test.stop();
    });

    it('leave out the least important columns of a narrow table', async () => {
        const table = new Table({
            columns: [{ title: 'Account' }, { title: 'Email', priority: 1 }, { title: 'State', priority: 2 }],
            rows: [['billing-department', 'billing@example.com', 'authenticationError']]
        });
        const window = new Window({ width: 70, height: 8 });
        const test = await startApp(new Application({ terminal: new TestTerminal(80, 25) }));
        test.app.desktop.open(window).setContent(table);
        window.resizeTo(70, 8);
        assert.ok(test.shows('Account') && test.shows('Email') && test.shows('State'));
        window.resizeTo(42, 8);
        assert.ok(!test.shows('Account') && test.shows('Email') && test.shows('State'));
        await test.stop();
    });

    it('open and close the branches of a tree', async () => {
        let loads = 0;
        const load = async (): Promise<{ text: string }[]> => {
            loads++;
            return [{ text: 'loaded' }];
        };
        const tree = new Tree({ nodes: [{ text: 'root', expanded: true, children: [{ text: 'leaf' }, { text: 'lazy', load }] }] });
        const { test } = await show(tree);
        assert.match(test.screen(), /▼ root[\s\S]*├─leaf[\s\S]*└─► lazy/);
        await test.press('End', 'Right');
        assert.ok(test.shows('└─loaded'));
        await test.press('Left', 'Right', 'Left');
        assert.equal(loads, 1);
        await test.press('Left', 'Left');
        assert.ok(!test.shows('leaf'));
        await test.stop();
    });

    it('follow a log until the user scrolls away', async () => {
        const log = new LogView({ lines: items, limit: 60 });
        const { test } = await show(log);
        assert.ok(test.shows('item 49'));
        await test.press('PageUp', 'PageUp');
        const top = test.screen();
        log.append('one more');
        assert.equal(test.screen(), top);
        assert.ok(test.shows('Paused'));
        await test.press('End');
        log.append({ text: 'last\x1b[31m', tone: 'problem' });
        assert.ok(test.shows('last [31m'));
        for (let i = 0; i < 100; i++) {
            log.append(`line ${i}`);
        }
        assert.equal(log.lines.length, 60);
        await test.stop();
    });

    describe('with headings', () => {
        const grouped = [
            { text: 'Sign-in', heading: true },
            { text: 'Reset', value: 'reset', note: 'set' },
            { text: 'Turn off', value: 'off', disabled: true },
            { text: '', heading: true },
            { text: 'Database', heading: true },
            { text: 'Browse', value: 'browse' },
            { text: 'Repair', value: 'repair' }
        ];

        it('pass over the headings with every key, a click and a typed letter', async () => {
            const chosen: unknown[] = [];
            const list = new List({ items: grouped, command: 'open', onSelect: item => chosen.push(item?.value) });
            const { test } = await show(list);
            assert.equal(list.value, 'reset', 'the first item, not the first heading');
            const after = async (...keys: string[]): Promise<unknown> => {
                await test.press(...keys);
                return list.value;
            };
            assert.equal(await after('Down', 'Down'), 'browse');
            assert.equal(await after('Up'), 'off');
            assert.equal(await after('End'), 'repair');
            assert.equal(await after('Home'), 'reset');
            assert.equal(await after('PageDown'), 'repair');
            assert.equal(await after('PageUp'), 'reset');
            assert.equal(await after('s'), 'reset', 'a letter does not find a heading');
            assert.equal(await after('b'), 'browse');
            await test.clickText('Database');
            assert.equal(list.value, 'browse');
            await test.clickText('Sign-in', { button: 'right' });
            assert.equal(list.value, 'browse');
            assert.ok(!chosen.includes(undefined), 'a heading is never the chosen item');
            await test.stop();
        });

        it('open no context menu on a heading, and find indented items by their first letter', async () => {
            const deleted: unknown[] = [];
            const list = new List({
                items: [
                    { text: 'Group', heading: true },
                    { text: '  First', value: 1 },
                    { text: 'Other', heading: true },
                    { text: '  Second', value: 2, note: '3', noteTone: 'warning' }
                ],
                contextMenu: new Menu().item('~D~elete', 'delete')
            });
            const { test } = await show(list);
            test.app.commands = { delete: () => deleted.push(list.value) };
            await test.clickText('Other', { button: 'right' });
            assert.ok(!test.shows('Delete'));
            await test.clickText('Second', { button: 'right' });
            await test.press('d');
            assert.deepEqual(deleted, [2]);
            await test.press('f');
            assert.equal(list.value, 1);
            const { x, y } = test.locate('3');
            const colors = [x - 1, x, x + 1].map(at => test.buffer().attrAt(at, y));
            assert.equal(new Set(colors).size, 1, 'a badge has a cell on each side');
            await test.stop();
        });

        it('keep the heading of the first item in view, and leave the headings out of a search', async () => {
            const list = new List({ items: grouped });
            list.value = 'repair';
            const { test } = await show(list, 40, 9);
            assert.ok(test.shows('Repair') && !test.shows('Sign-in'));
            await test.press('Home');
            assert.ok(test.shows('Sign-in'));
            // Also the letters of the heading Sign-in
            list.filter = 's';
            await test.settle();
            assert.ok(test.shows('Reset') && test.shows('Browse') && !test.shows('Sign-in') && !test.shows('Database'));
            await test.stop();
        });

        it('let a disabled item be read but not used', async () => {
            const list = new List({ items: grouped, command: 'open' });
            const { test } = await show(list);
            const opened: unknown[] = [];
            test.app.commands = { open: (value: unknown) => opened.push(value) };
            list.value = 'off';
            await test.press('Enter');
            assert.deepEqual(opened, []);
            await test.press('Up', 'Enter');
            assert.deepEqual(opened, ['reset']);
            await test.stop();
        });

        it('have no current item when there are only headings', () => {
            const list = new List({ items: [{ text: 'Empty', heading: true }] });
            assert.equal(list.selected, null);
            assert.equal(list.value, null);
        });
    });

    it('show paragraphs with headings, colours and indents', async () => {
        const view = new TextView({
            content: [{ text: 'Effect', heading: true }, { text: 'Ends every open session now', indent: 2 }, '', { text: 'Stop it first', tone: 'problem' }]
        });
        view.setBounds(0, 0, 24, 6);
        const { test } = await show(view);
        const { x, y } = test.locate('Effect');
        assert.deepEqual(test.locate('Ends every open'), { x: x + 2, y: y + 1 });
        assert.deepEqual(test.locate('session now'), { x: x + 2, y: y + 2 }, 'the indent is kept when a line wraps');
        const colorAt = (text: string): number => test.buffer().attrAt(test.locate(text).x, test.locate(text).y);
        assert.equal(new Set([colorAt('Effect'), colorAt('Ends'), colorAt('Stop')]).size, 3);
        assert.equal(view.text, 'Effect\nEnds every open session now\n\nStop it first');
        view.text = 'plain';
        await test.settle();
        assert.ok(test.shows('plain') && !test.shows('Effect'));
        assert.deepEqual(view.content, [{ text: 'plain' }]);
        await test.stop();
    });

    it('scroll and filter longer text', async () => {
        const view = new TextView({ text: `${items.join('\n')}\nthe end` });
        const { test } = await show(view);
        await test.press('Down');
        assert.ok(!test.shows('item 0 ') && test.shows('item 1'));
        await test.press('End');
        assert.ok(test.shows('the end'));
        await test.press('/', 'e', 'n', 'd');
        assert.ok(!test.shows('item 49'));
        await test.stop();
    });
});

describe('Labels and buttons', () => {
    it('move the focus by letter, with and without Alt', async () => {
        const [name, other] = [new Input(), new CheckBox({ label: '~X~' })];
        const { test, dialog } = await show(other);
        dialog.add(name, 2, 4, 20, 1);
        dialog.add(new Label('~N~ame', name), 2, 3);
        name.label = '~N~ame';
        await test.press('n');
        assert.ok(name.focused);
        await test.press('n');
        assert.equal(name.value, 'n');
        await test.press('Alt+X');
        assert.equal(other.value, true);
        await test.stop();
    });

    it('press a button only when the mouse is released on it', async () => {
        let count = 0;
        const button = new Button('~G~o', '', { onPress: () => count++ });
        const { test } = await show(button);
        const { x, y } = test.locate('Go');
        await test.mouse('down', x, y);
        assert.ok(!test.buffer().row(y).includes('▄'));
        await test.mouse('drag', x, y + 5);
        await test.mouse('up', x, y + 5);
        assert.equal(count, 0);
        await test.click(x, y);
        await test.press('g', 'Space');
        assert.equal(count, 3);
        await test.stop();
    });
});
