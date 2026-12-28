// Gallery: every panel, control and dialog in one place.
// Run: node samples/gallery/main.ts
import {
    Application,
    BarList,
    BigNumber,
    cm,
    Columns,
    confirmBox,
    fileDialog,
    Gauge,
    Grid,
    inputBox,
    key,
    loadForm,
    LogView,
    Menu,
    MenuBar,
    messageBox,
    progressBox,
    Sparkline,
    StatusLine,
    Table,
    TextView,
    Tree,
    typedConfirm,
    Window
} from 'textdesk';
import type { ControlsForm } from './controls.form.ts';

const wave = (length: number, shift = 0): number[] =>
    Array.from({ length }, (_, i) => Math.round(50 + 35 * Math.sin((i + shift) / 4) + 12 * Math.sin((i + shift) / 1.7)));

class Gallery extends Application {
    bars = new BarList({
        title: 'BarList',
        data: [
            { label: 'Fine', value: 412, tone: 'good' },
            { label: 'Watch', value: 96, tone: 'warning' },
            { label: 'Problem', value: 14, tone: 'problem' },
            { label: 'Neutral', value: 2, tone: 'neutral' }
        ]
    });
    columns = new Columns({
        title: 'Columns',
        data: wave(24),
        label: i => String(i).padStart(2, '0'),
        labelStep: 6,
        summary: data => `${data.reduce((a, b) => a + b, 0)} in total`
    });
    gauge = new Gauge({
        title: 'Gauge',
        data: [
            { label: 'Memory', value: 48 },
            { label: 'Disk', value: 82 },
            { label: 'Queue', value: 95 },
            { label: 'Limit', text: '4.0 GB' }
        ]
    });
    spark = new Sparkline({ title: 'Sparkline', data: wave(60) });
    number = new BigNumber({ title: 'BigNumber', data: { value: 1284, label: 'messages today', note: '12% more than yesterday' } });
    table = new Table({
        title: 'Table',
        columns: [{ title: 'Name', priority: 2 }, { title: 'City' }, { title: 'Size', align: 'right', priority: 1 }],
        rows: [
            ['Mari Tamm', 'Tartu', 120],
            ['Jüri Õunapuu', 'Narva', 87],
            ['Liis Saar', 'Haapsalu', 45],
            ['漢字 emoji 😀', 'Võru', 9]
        ],
        contextMenu: new Menu().item('~C~opy name', 'copyName').item('~S~how...', 'show')
    });
    tree = new Tree({
        title: 'Tree',
        pane: 'cyan',
        nodes: [
            {
                text: 'projects',
                expanded: true,
                children: [{ text: 'console', expanded: true, children: [{ text: 'forms' }, { text: 'src' }] }, { text: 'notes' }]
            },
            { text: 'loaded on demand', load: async () => [{ text: 'first' }, { text: 'second' }] }
        ]
    });
    log = new LogView({ title: 'LogView', lines: [{ time: '19:31:02', source: 'server', text: 'started' }] });

    override main = new Grid({
        panels: {
            tree: this.tree,
            bars: this.bars,
            columns: this.columns,
            gauge: this.gauge,
            spark: this.spark,
            number: this.number,
            table: this.table,
            log: this.log
        },
        layouts: [
            {
                minWidth: 110,
                columns: [26, '1fr', '1fr'],
                rows: ['tree bars columns', 'tree gauge number', 'tree table spark', 'tree table log'],
                heights: ['3fr', 7, 3, '2fr']
            },
            { minWidth: 70, rows: ['bars columns', 'gauge number', 'spark spark', 'table tree', 'log log'], heights: ['2fr', 7, 3, '2fr', 5] },
            { rows: ['bars', 'columns', 'gauge', 'number', 'spark', 'table', 'tree', 'log'] }
        ]
    });

    override menu = new MenuBar()
        .sub('~F~ile', menu =>
            menu
                .item('~O~pen...', 'open', key.F3)
                .item('Save ~a~s...', 'save')
                .item('Choose ~f~older...', 'folder')
                .line()
                .item('Not ~p~ossible now', 'never')
                .line()
                .item('E~x~it', cm.quit, key.AltX)
        )
        .sub('~D~ialogs', menu =>
            menu
                .item('~C~ontrols...', 'controls', key.F2, { help: 'Every input control in one dialog, loaded from a form file' })
                .item('~M~essage...', 'message')
                .item('~Q~uestion...', 'question')
                .item('~I~nput...', 'input')
                .item('~T~yped confirmation...', 'typed')
                .item('~P~rogress...', 'progress')
        )
        .sub('~W~indow', menu =>
            menu
                .item('~N~ew text window', 'window', key.F4)
                .item('~Z~oom', cm.zoom, key.F5)
                .item('Ne~x~t', cm.next, key.F6)
                .item('~M~ove with keys', cm.move, key.CtrlF5)
                .item('~T~ile', cm.tile)
                .item('C~a~scade', cm.cascade)
                .item('~C~lose', cm.close, key.AltF3)
        )
        .sub('~O~ptions', menu =>
            menu.item('Colour ~t~heme...', cm.theme).sub('~S~ubmenu', sub =>
                sub
                    .item('~O~ne', 'message')
                    .item('~T~wo', 'message')
                    .sub('~D~eeper', deep => deep.item('~T~hree', 'message'))
            )
        )
        .sub('~H~elp', menu => menu.item('~K~eys', cm.help, key.F1));

    override status = new StatusLine()
        .item('~F1~ Help', cm.help)
        .item('~F2~ Controls', 'controls')
        .item('~F4~ Window', 'window')
        .item('~F6~ Next', cm.next)
        .item('~F10~ Menu', cm.menu);

    override commands = {
        controls: async () => {
            const form = await loadForm<ControlsForm>(new URL('./controls.form.json', import.meta.url));
            if ((await this.desktop.exec(form)) === cm.ok) {
                const { password, ...shown } = form.values;
                await messageBox(this, JSON.stringify({ ...shown, password: '*'.repeat(password.length) }, null, 2), { title: 'Values' });
            }
        },
        message: () => messageBox(this, 'A message wraps to the width of the box, and the box grows with its text.'),
        question: async () => this.note(`answered ${(await confirmBox(this, 'Is this a question?')) ? 'yes' : 'no'}`),
        input: async () => this.note(`entered ${JSON.stringify(await inputBox(this, 'Your ~n~ame', { title: 'Input' }))}`),
        typed: async () => {
            const sure = await typedConfirm(this, 'This would delete 212 keys that belong to deleted accounts. It can not be undone.', {
                word: 'DELETE',
                button: '~D~elete'
            });
            this.note(sure ? 'confirmed' : 'not confirmed');
        },
        progress: async () => {
            const count = await progressBox(
                this,
                async (report, signal) => {
                    let done = 0;
                    while (done < 50 && !signal.aborted) {
                        await new Promise(resolve => setTimeout(resolve, 60));
                        report({ value: ++done / 50, text: `${done} of 50 records` });
                    }
                    return done;
                },
                { title: 'Working' }
            );
            this.note(`${count} records done`);
        },
        open: async () => this.note(`file ${await fileDialog(this)}`),
        save: async () => this.note(`file ${await fileDialog(this, { mode: 'save', name: 'notes.txt' })}`),
        folder: async () => this.note(`folder ${await fileDialog(this, { mode: 'folder' })}`),
        window: () => {
            const window = this.desktop.open(new Window({ title: 'TextView', width: 50, height: 14 }));
            window.setContent(new TextView({ text: 'A window can be moved by its title, resized at its corner, zoomed and closed.\n\n'.repeat(6) }));
        },
        copyName: () => this.copy(String(this.table.selected?.name ?? '')),
        show: () => messageBox(this, JSON.stringify(this.table.selected))
    };

    note(text: string): void {
        this.log.append({ time: new Date(), source: 'gallery', text });
    }

    override onStart(): void {
        this.setEnabled('never', false);
        let shift = 0;
        this.every(1000, () => {
            this.columns.data = wave(24, ++shift);
            this.spark.data = wave(60, shift);
        });
    }
}

await new Gallery({ title: 'textdesk gallery' }).run();
