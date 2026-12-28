import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { after, before, describe, it } from 'node:test';
import { checkBoard, checkForm, type BoardFile, type FormFile } from 'textdesk';
import { startApp, TestTerminal, type AppDriver } from 'textdesk/testing';
import { Designer } from '../src/app.js';
import { DesignDocument, formatDesign, newBoard, newForm, normalizeBoard } from '../src/document.js';
import { parseOption } from '../src/properties.js';

const FORM: FormFile = {
    form: 'Token',
    title: 'New Access Token',
    size: [46, 14],
    controls: [
        { type: 'input', name: 'description', label: '~D~escription', at: [15, 2], width: 20 },
        { type: 'radio', name: 'scope', label: '~S~cope', at: [15, 4], options: [{ label: 'A~l~l', value: '*' }, 'A~P~I'] },
        { type: 'button', label: 'O~K~', at: [15, 10], width: 11, command: 'ok', default: true }
    ]
};

/** Waits for something that needs the disk. The assertion after it says what is wrong when it does not happen. */
const until = async (condition: () => boolean): Promise<void> => {
    for (const end = Date.now() + 5000; !condition() && Date.now() < end;) {
        await new Promise(resolve => setTimeout(resolve, 5));
    }
};

describe('Designer', () => {
    let folder = '';
    before(async () => {
        folder = await fs.mkdtemp(path.join(os.tmpdir(), 'textdesk-designer-'));
    });
    after(() => fs.rm(folder, { recursive: true }));

    const open = async (name: string, data: object | null, cols = 120, rows = 34): Promise<{ test: AppDriver<Designer>; file: string }> => {
        const file = path.join(folder, name);
        if (data) {
            await fs.writeFile(file, JSON.stringify(data));
        }
        const test = await startApp(new Designer({ file, terminal: new TestTerminal(cols, rows) }));
        await until(() => test.shows(name));
        return { test, file };
    };
    const form = (test: AppDriver<Designer>): FormFile => test.app.document.data as FormFile;
    const board = (test: AppDriver<Designer>): BoardFile => test.app.document.data as BoardFile;
    const leave = async (test: AppDriver<Designer>): Promise<void> => {
        test.app.document.markSaved();
        await test.press('Alt+X');
        await test.done;
    };

    it('shows a form as it will look, with its properties', async () => {
        const { test } = await open('token.form.json', FORM);
        for (const text of ['New Access Token', 'Description', '(•) All', 'Inspector: form', 'No problems found', 'token.form.json']) {
            assert.ok(test.shows(text), text);
        }
        await test.press('Tab');
        assert.ok(test.shows('Inspector: description'));
        await leave(test);
    });

    it('moves, resizes and deletes a control with the keyboard, and undoes it', async () => {
        const { test } = await open('keys.form.json', FORM);
        await test.press('Tab', 'Right', 'Right', 'Down', 'Shift+Right');
        assert.deepEqual([form(test).controls[0]!.at, form(test).controls[0]!.width], [[17, 3], 21]);
        await test.press('Ctrl+Z');
        assert.equal(form(test).controls[0]!.width, 20);
        await test.press('Ctrl+Z');
        assert.deepEqual(form(test).controls[0]!.at, [15, 2]);
        await test.press('Ctrl+Y');
        assert.deepEqual(form(test).controls[0]!.at, [17, 3]);
        await test.press('Delete');
        assert.equal(form(test).controls.length, 2);
        await leave(test);
    });

    it('moves, resizes and draws with the mouse', async () => {
        const { test } = await open('mouse.form.json', FORM);
        const button = test.locate(' OK ');
        await test.drag([button.x + 1, button.y], [button.x + 4, button.y - 1]);
        assert.deepEqual(form(test).controls[2]!.at, [18, 9]);
        await test.press('Ctrl+Z');
        assert.deepEqual(form(test).controls[2]!.at, [15, 10], 'one drag is one step');
        // The handle at the right side of the selected input
        await test.clickText('Description');
        const canvas = test.app.form!;
        canvas.select(0);
        const box = canvas.boxOf(0);
        const start = test.locate('New Access Token');
        const left = start.x - 1 - Math.floor((46 - 18) / 2);
        await test.drag([left + box.x + box.width, start.y + box.y], [left + box.x + box.width + 5, start.y + box.y]);
        assert.equal(form(test).controls[0]!.width, 25);
        await test.clickText('Checkbox ');
        await test.drag([left + 5, start.y + 8], [left + 25, start.y + 8]);
        const added = form(test).controls.at(-1)!;
        assert.deepEqual([added.type, added.at, added.name], ['checkbox', [5, 8], 'checkbox1']);
        await leave(test);
    });

    it('edits properties in the inspector', async () => {
        const { test } = await open('edit.form.json', FORM);
        await test.press('Tab', 'F4');
        test.app.inspector.editByName('label');
        await test.settle();
        await test.press('Ctrl+A');
        await test.type('~N~ame');
        await test.press('Enter');
        assert.equal(form(test).controls[0]!.label, '~N~ame');
        test.app.inspector.editByName('required');
        assert.equal(form(test).controls[0]!.required, true);
        test.app.inspector.editByName('kind');
        await test.settle();
        await test.press('Down', 'Enter');
        assert.equal(form(test).controls[0]!.kind, 'email');
        test.app.inspector.editByName('anchor');
        await test.settle();
        await test.press('Enter');
        assert.deepEqual(form(test).controls[0]!.anchor, ['left']);
        test.app.inspector.editByName('name');
        await test.settle();
        await test.press('Ctrl+A');
        await test.type('scope');
        await test.press('Enter');
        assert.ok(test.shows('Another control has this name'));
        await test.press('Enter', 'Esc');
        assert.equal(form(test).controls[0]!.name, 'description');
        await leave(test);
    });

    it('warns about letters that are used twice and controls outside the form', async () => {
        const clash = structuredClone(FORM);
        clash.controls[0]!.label = '~K~ey';
        clash.controls[1]!.at = [15, 12];
        const { test } = await open('clash.form.json', clash);
        assert.deepEqual(test.app.problems.items.map(item => item.text).sort(), [
            'The letter K is used by description and OK',
            'scope reaches out of the form'
        ]);
        await leave(test);
    });

    it('saves the file and its types, and asks about unsaved changes', async () => {
        const { test, file } = await open('save.form.json', FORM);
        await test.press('Tab', 'Right');
        assert.ok(test.shows('*save.form.json'));
        await test.press('Alt+X');
        assert.ok(test.shows('has been changed'));
        await test.press('Esc');
        await test.press('F2');
        await until(() => !test.app.document.changed);
        assert.ok(!test.shows('*save.form.json'));
        const saved = JSON.parse(await fs.readFile(file, 'utf8')) as FormFile;
        assert.deepEqual(saved.controls[0]!.at, [16, 2]);
        assert.match(await fs.readFile(file.replace('.json', '.ts'), 'utf8'), /scope: '\*' \| 'API'/);
        await test.press('Alt+X');
        await test.done;
    });

    it('opens the form as an application does', async () => {
        const { test } = await open('try.form.json', FORM);
        await test.press('F9');
        await test.type('abc');
        await test.press('Enter');
        assert.ok(test.shows('Closed with "ok"') && test.shows('"description": "abc"'));
        await test.press('Enter');
        await leave(test);
    });

    it('arranges a dashboard: moves, resizes, adds, hides and shows panels, per layout', async () => {
        const { test } = await open('main.board.json', newBoard());
        assert.ok(test.shows('connected') && test.shows('Wide 100+'));
        await test.press('Tab', 'Shift+Left', 'Shift+Up');
        assert.deepEqual(board(test).layouts[0]!.items![0], { panel: 'values', column: 1, row: 1, width: 5, height: 5 });
        await test.press('Left');
        assert.equal(board(test).layouts[0]!.items![0]!.column, 1, 'stays inside the grid');
        test.app.execute('add', 'gauge');
        await test.settle();
        assert.equal(Object.keys(board(test).panels).length, 3);
        assert.deepEqual(checkBoard(board(test)), []);
        await test.press('Delete');
        assert.ok(test.app.problems.items.length > 0 || board(test).layouts[1]!.items!.length === 2);
        await test.press('Ctrl+PageDown');
        assert.ok(test.app.boardCanvas!.currentLayout.name === 'Narrow');
        test.app.boardCanvas!.showPanel('gauge1');
        assert.equal(board(test).layouts[1]!.items!.length, 3);
        assert.deepEqual(checkBoard(board(test)), []);
        test.app.boardCanvas!.rename('gauge1', 'memory');
        assert.ok('memory' in board(test).panels && board(test).layouts[1]!.items!.some(item => item.panel === 'memory'));
        await test.press('F9');
        assert.ok(test.shows('sample data'));
        await leave(test);
    });

    it('arranges a dashboard with the mouse', async () => {
        const { test } = await open('drag.board.json', newBoard(), 130, 40);
        const canvas = test.app.boardCanvas!;
        const origin = canvas.toScreen(0, 0);
        const column = canvas.width / 12;
        const item = (name: string): object | undefined => board(test).layouts[0]!.items!.find(other => other.panel === name);
        await test.press('Tab');
        // Drag the lower right corner of the first panel one column to the left
        const right = origin.x + Math.round(column * 6) - 1;
        const bottom = origin.y + canvas.height - 1 - Math.ceil(canvas.height / 7);
        await test.click(right - 20, origin.y + 5);
        const corner = test.buffer();
        let row = bottom - 3;
        while (corner.charAt(right, row) !== '┘') {
            assert.ok(++row < 40, test.screen());
        }
        await test.drag([right, row], [right - Math.ceil(column), row]);
        assert.deepEqual(item('values'), { panel: 'values', column: 1, row: 1, width: 5, height: 6 });
        // Draw a new panel into the free row at the bottom
        test.app.palette.focus();
        await test.clickText('Sparkline');
        await test.drag([origin.x + 2, origin.y + canvas.height - 1], [origin.x + Math.round(column * 4) - 2, origin.y + canvas.height - 1]);
        assert.deepEqual(item('sparkline1'), { panel: 'sparkline1', column: 1, row: 7, width: 4, height: 1 });
        // Move it to the right, and switch the layout by its tab
        // The grid has eight rows now, seven in use and a free one
        const seventh = origin.y + 3 + Math.round((6 * (canvas.height - 2)) / 8);
        await test.drag([origin.x + 5, seventh], [origin.x + 5 + Math.round(column * 3), seventh]);
        assert.deepEqual(item('sparkline1'), { panel: 'sparkline1', column: 4, row: 7, width: 4, height: 1 });
        await test.clickText('Narrow');
        assert.equal(canvas.currentLayout.name, 'Narrow');
        await leave(test);
    });

    it('edits lists of lines, layouts and panels in the inspector', async () => {
        const { test } = await open('lines.board.json', newBoard(), 130, 40);
        test.app.execute('add', 'table');
        await test.settle();
        test.app.inspector.editByName('columns');
        await test.settle();
        await test.press('Ctrl+A');
        await test.paste('Queue\nWaiting >');
        await test.clickText(' OK ');
        assert.deepEqual(board(test).panels.table1!.columns, ['Queue', { title: 'Waiting', align: 'right' }]);
        test.app.boardCanvas!.select(null);
        test.app.inspector.editByName('heights');
        await test.settle();
        await test.paste('2fr\n7\nnonsense');
        await test.clickText(' OK ');
        assert.deepEqual(board(test).layouts[0]!.heights, ['2fr', 7]);
        test.app.inspector.editByName('minWidth');
        await test.settle();
        await test.press('Ctrl+A', '9', '0', 'Enter');
        assert.equal(board(test).layouts[0]!.minWidth, 90);
        test.app.execute('addLayout');
        assert.equal(board(test).layouts.length, 3);
        test.app.execute('removeLayout');
        test.app.boardCanvas!.select('table1');
        test.app.execute('removePanel');
        assert.ok(!('table1' in board(test).panels));
        assert.deepEqual(checkBoard(board(test)), []);
        await leave(test);
    });

    it('duplicates, aligns and reorders controls', async () => {
        const { test } = await open('order.form.json', FORM);
        test.app.form!.select(2);
        test.app.execute('alignLeft');
        assert.equal(form(test).controls[2]!.at[0], 2);
        test.app.execute('alignRight');
        test.app.execute('alignCenter');
        assert.equal(form(test).controls[2]!.at[0], 18);
        await test.press('Ctrl+D');
        assert.equal(form(test).controls.length, 4);
        test.app.execute('earlier');
        test.app.execute('earlier');
        assert.deepEqual(
            form(test).controls.map(control => control.type),
            ['input', 'button', 'radio', 'button']
        );
        test.app.execute('later');
        test.app.execute('showTypes');
        await test.settle();
        assert.ok(test.shows('export interface TokenForm'));
        await leave(test);
    });

    it('starts a new file under a name that does not exist yet', async () => {
        const { test, file } = await open('fresh.board.json', null);
        assert.ok(test.app.isBoard);
        await test.press('F2');
        await until(() => !test.app.document.changed);
        assert.deepEqual(checkBoard(JSON.parse(await fs.readFile(file, 'utf8'))), []);
        await leave(test);
    });

    it('works at every size', async () => {
        const { test } = await open('sizes.form.json', FORM);
        for (const design of [FORM, newBoard()]) {
            test.app.load(design, null);
            for (const [cols, rows] of [
                [40, 15],
                [62, 20],
                [80, 25],
                [100, 30],
                [217, 48],
                [300, 80]
            ] as const) {
                await test.resize(cols, rows);
                await test.press('Tab', 'Tab');
                test.screen();
            }
        }
        await leave(test);
    });
});

describe('Design files', () => {
    it('keep their content when they are formatted', () => {
        for (const design of [FORM, newForm(), newBoard()]) {
            assert.deepEqual(JSON.parse(formatDesign(design)), JSON.parse(JSON.stringify(design)));
        }
        assert.deepEqual(checkForm(newForm()), []);
        assert.match(formatDesign(FORM), /\n {8}\{ "type": "input", "name": "description"/);
    });

    it('turn rows of names into items of the grid', () => {
        const data: BoardFile = {
            board: 'X',
            panels: { a: { type: 'bars' }, b: { type: 'log' }, c: { type: 'list' } },
            layouts: [{ rows: ['a b', 'a c', '. c'] }]
        };
        assert.deepEqual(normalizeBoard(data).layouts[0]!.items, [
            { panel: 'a', column: 1, row: 1, width: 6, height: 2 },
            { panel: 'b', column: 7, row: 1, width: 6, height: 1 },
            { panel: 'c', column: 7, row: 2, width: 6, height: 2 }
        ]);
    });

    it('count a drag as one step of undo', () => {
        const document = new DesignDocument(newForm());
        for (let i = 0; i < 5; i++) {
            document.edit(draft => ((draft as FormFile).size[0] = 50 + i), 'drag');
        }
        document.endGroup();
        document.edit(draft => ((draft as FormFile).size[0] = 70), 'drag');
        document.undo();
        assert.equal((document.data as FormFile).size[0], 54);
        document.undo();
        assert.equal((document.data as FormFile).size[0], 46);
        assert.equal(document.undo(), false);
    });

    it('read choices with values of their own', () => {
        assert.deepEqual(parseOption('A~l~l = *'), { label: 'A~l~l', value: '*' });
        assert.equal(parseOption('Plain'), 'Plain');
    });
});
