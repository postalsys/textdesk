import fs from 'node:fs/promises';
import path from 'node:path';
import {
    Application,
    Board,
    BOARD_PANELS,
    checkBoard,
    checkForm,
    cm,
    fileDialog,
    Form,
    FORM_CONTROLS,
    generateTypes,
    Grid,
    key,
    List,
    Menu,
    MenuBar,
    messageBox,
    StatusLine,
    TextView,
    Window,
    type ApplicationOptions,
    type BoardFile,
    type BoardPanelType,
    type FormControlType,
    type FormFile
} from 'textdesk';
import { BoardCanvas } from './board-canvas.js';
import { DesignDocument, isBoard, newBoard, newForm, normalizeBoard, type Design } from './document.js';
import { FormCanvas } from './form-canvas.js';
import { Inspector } from './inspector.js';
import { boardProperties, controlProperties, formProperties, panelProperties, type Property } from './properties.js';
import { sampleBoardData } from './samples.js';

const NAMES: Record<string, string> = {
    label: 'Label',
    text: 'Text',
    input: 'Input',
    password: 'Password',
    memo: 'Text field',
    checkbox: 'Checkbox',
    checks: 'Checkboxes',
    radio: 'Radio group',
    combo: 'Combo box',
    list: 'List',
    button: 'Button',
    progress: 'Progress',
    group: 'Group'
};
const PANEL_NAMES: Record<string, string> = {
    bars: 'Bar list',
    columns: 'Columns',
    sparkline: 'Sparkline',
    gauge: 'Gauge',
    number: 'Big number',
    table: 'Table',
    list: 'List',
    tree: 'Tree',
    log: 'Log',
    text: 'Text'
};

/** Reads a design file and tells what is wrong when it is not one. */
export async function readDesign(file: string): Promise<Design> {
    const data: unknown = JSON.parse(await fs.readFile(file, 'utf8'));
    const board = typeof data === 'object' && data !== null && 'board' in data;
    const problems = board ? checkBoard(data) : checkForm(data);
    if (problems.length) {
        throw new Error(problems.join('\n'));
    }
    return board ? normalizeBoard(data as BoardFile) : (data as FormFile);
}

/** The designer. It edits one file at a time. */
export class Designer extends Application {
    document!: DesignDocument;
    canvas!: FormCanvas | BoardCanvas;
    readonly palette = new List<string>({ title: 'Add', command: 'add', pane: 'cyan', help: 'Enter adds the highlighted type. Or click a type and draw it' });
    readonly inspector = new Inspector();
    readonly problems = new List({ title: 'Checks', emptyText: 'No problems found' });
    private readonly first: string | null;

    override menu = new MenuBar()
        .sub('~F~ile', menu =>
            menu
                .item('New ~f~orm', 'newForm')
                .item('New ~d~ashboard', 'newBoard')
                .item('~O~pen...', 'open', key.F3)
                .item('~S~ave', 'save', key.F2)
                .item('Save ~a~s...', 'saveAs')
                .line()
                .item('E~x~it', cm.quit, key.AltX)
        )
        .sub('~E~dit', menu =>
            menu
                .item('~U~ndo', 'undoStep', key.CtrlZ)
                .item('~R~edo', 'redoStep', key.CtrlY)
                .line()
                .item('D~u~plicate', 'duplicate', key.CtrlD, { enabled: () => !this.isBoard })
                .item('~D~elete', 'delete')
                .item('Edit ~p~roperties', 'editProperties', key.F4)
        )
        .sub('~A~rrange', menu =>
            menu
                .item('~L~eft', 'alignLeft', '', { enabled: () => !this.isBoard })
                .item('~C~enter', 'alignCenter', '', { enabled: () => !this.isBoard })
                .item('~R~ight', 'alignRight', '', { enabled: () => !this.isBoard })
                .line()
                .item('~E~arlier in tab order', 'earlier', '', { enabled: () => !this.isBoard })
                .item('La~t~er in tab order', 'later', '', { enabled: () => !this.isBoard })
        )
        .sub('~L~ayout', menu =>
            menu
                .item('~N~ext', 'nextLayout', 'Ctrl+PageDown', { enabled: () => this.isBoard })
                .item('~A~dd a copy', 'addLayout', '', { enabled: () => this.isBoard })
                .item('~D~elete this layout', 'removeLayout', '', { enabled: () => this.isBoard })
                .line()
                .item('~S~how a panel...', 'choosePanel', '', { enabled: () => this.isBoard })
                .item('Delete the panel ~e~verywhere', 'removePanel', '', { enabled: () => this.isBoard })
        )
        .sub('~T~est', menu => menu.item('~T~ry it', 'test', key.F9).item('Show the ~f~ile', 'showFile').item('Show the t~y~pes', 'showTypes'))
        .sub('~H~elp', menu => menu.item('~K~eys', cm.help, key.F1).item('Colour ~t~heme...', cm.theme));

    override status = new StatusLine()
        .item('~F1~ Help', cm.help)
        .item('~F2~ Save', 'save')
        .item('~F9~ Try it', 'test')
        .item('~F4~ Properties', 'editProperties')
        .item('~F6~ Next panel', cm.next)
        .item('~F10~ Menu', cm.menu);

    override helpTopics = {
        index: `Click a type at the left and draw it on the canvas, or press Enter to add it at a free place.

On the canvas:
Tab                Next control or panel
Arrows             Move it
Shift and arrows   Change its size
Enter              Edit its properties
Delete             Remove it
Ctrl+D             Duplicate it (forms)
Ctrl+PageDown      Next layout (dashboards)
Esc                Select the form or dashboard itself

F9 opens the design as an application would. Saving also writes a .ts file with its types.`
    };

    override commands = {
        newForm: () => this.replace(newForm(), null),
        newBoard: () => this.replace(newBoard(), null),
        open: () => this.open(),
        save: () => this.save(),
        saveAs: () => this.save(true),
        undoStep: () => this.document.undo(),
        redoStep: () => this.document.redo(),
        duplicate: () => this.form?.duplicate(),
        delete: () => (this.form ? this.form.remove() : this.boardCanvas?.hide()),
        alignLeft: () => this.form?.align('left'),
        alignCenter: () => this.form?.align('center'),
        alignRight: () => this.form?.align('right'),
        earlier: () => this.form?.reorder(-1),
        later: () => this.form?.reorder(1),
        nextLayout: () => this.boardCanvas?.showLayout(this.boardCanvas.layoutIndex + 1),
        addLayout: () => this.boardCanvas?.addLayout(),
        removeLayout: () => this.boardCanvas?.removeLayout(),
        removePanel: () => this.boardCanvas?.remove(),
        choosePanel: () => this.choosePanel(),
        showPanel: (name: string) => this.boardCanvas?.showPanel(name),
        editProperties: () => this.inspector.focus(),
        add: (type: string) => this.add(type),
        test: () => this.test(),
        showFile: () => this.showText('File', this.document.serialize()),
        showTypes: () => this.showTypes()
    };

    constructor(options: ApplicationOptions & { file?: string | undefined } = {}) {
        super({ title: 'textdesk designer', ...options });
        this.first = options.file ?? null;
        this.inspector.commit = (name, value) => this.commit(name, value);
        this.palette.onSelect = () => this.arm();
        this.load(newForm(), null);
        this.main = this.desktop.main;
    }

    get isBoard(): boolean {
        return isBoard(this.document.data);
    }

    get form(): FormCanvas | null {
        return this.canvas instanceof FormCanvas ? this.canvas : null;
    }

    get boardCanvas(): BoardCanvas | null {
        return this.canvas instanceof BoardCanvas ? this.canvas : null;
    }

    override async onStart(): Promise<void> {
        if (this.first) {
            await this.openFile(this.first);
        }
        this.canvas.focus();
    }

    override async onQuit(): Promise<boolean> {
        return this.mayLeave();
    }

    /** Asks what to do with unsaved changes. Resolves with false when the user wants to stay. */
    private async mayLeave(): Promise<boolean> {
        if (!this.document.changed || (!this.document.path && this.isUntouched)) {
            return true;
        }
        const answer = await messageBox(this, `${this.fileName} has been changed. Save it first?`, {
            title: 'Unsaved changes',
            buttons: [
                ['~S~ave', cm.yes],
                ['~D~iscard', cm.no],
                ['Cancel', cm.cancel]
            ]
        });
        return answer === cm.no || (answer === cm.yes && (await this.save()));
    }

    private get isUntouched(): boolean {
        const text = this.document.serialize();
        return [newForm(), newBoard()].some(design => new DesignDocument(design).serialize() === text);
    }

    private get fileName(): string {
        const { path: file } = this.document;
        const data = this.document.data as Design;
        return file ? path.basename(file) : isBoard(data) ? `${data.board.toLowerCase()}.board.json` : `${data.form.toLowerCase()}.form.json`;
    }

    /** Shows a design. */
    load(design: Design, file: string | null): void {
        const document = new DesignDocument(design, file);
        this.document = document;
        this.canvas = isBoard(design) ? new BoardCanvas(document) : new FormCanvas(document);
        const { canvas } = this;
        canvas.onSelect = () => this.refreshInspector();
        document.onChange = () => this.changed();
        const board = isBoard(design);
        const types = board ? BOARD_PANELS : FORM_CONTROLS;
        this.palette.onSelect = null;
        this.palette.items = types.map(type => ({ text: (board ? PANEL_NAMES : NAMES)[type] ?? type, value: type }));
        this.palette.onSelect = () => this.arm();
        // The views move into a new grid, because a grid is made for its views
        this.desktop.main = new Grid({
            panels: { palette: this.palette, canvas, inspector: this.inspector, problems: this.problems },
            layouts: [
                { minWidth: 118, columns: [16, '1fr', 34], rows: ['palette canvas inspector', 'palette canvas problems'], heights: ['1fr', 8] },
                { minWidth: 78, columns: [15, '1fr', 24], rows: ['palette canvas inspector', 'palette canvas problems'], heights: ['1fr', 6] },
                { rows: ['canvas', 'inspector', 'palette', 'problems'], heights: [16, 14, 8, 6] }
            ]
        });
        this.changed();
        canvas.focus();
    }

    private async replace(design: Design, file: string | null): Promise<void> {
        if (await this.mayLeave()) {
            this.load(design, file);
        }
    }

    private async open(): Promise<void> {
        const file = await fileDialog(this, { pattern: '*.form.json;*.board.json' });
        if (file && (await this.mayLeave())) {
            await this.openFile(file);
        }
    }

    async openFile(file: string): Promise<void> {
        try {
            this.load(await readDesign(file), path.resolve(file));
        } catch (error) {
            if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
                // A new name on the command line starts a new file
                this.load(file.endsWith('.board.json') ? newBoard() : newForm(), null);
                this.document.path = path.resolve(file);
                this.changed();
                return;
            }
            await messageBox(this, `${path.basename(file)} can not be opened.\n\n${(error as Error).message}`, { title: 'Error' });
        }
    }

    /** Saves the design and its types. Resolves with false when the user cancels. */
    async save(askName = false): Promise<boolean> {
        const { document } = this;
        let file = document.path;
        if (!file || askName) {
            file = await fileDialog(this, { mode: 'save', name: this.fileName, pattern: '*.form.json;*.board.json' });
            if (!file) {
                return false;
            }
        }
        try {
            await fs.writeFile(file, document.serialize());
            await fs.writeFile(file.replace(/\.json$/, '') + '.ts', generateTypes(document.data));
        } catch (error) {
            await messageBox(this, `The file could not be saved.\n\n${(error as Error).message}`, { title: 'Error' });
            return false;
        }
        document.path = file;
        document.markSaved();
        return true;
    }

    private changed(): void {
        const { document, canvas } = this;
        canvas.title = `${document.changed && (document.path || !this.isUntouched) ? '*' : ''}${this.fileName}`;
        this.problems.items = document.problems.map(text => ({ text, tone: 'warning' as const }));
        this.refreshInspector();
        this.invalidate();
    }

    /** The properties of what is selected, on a given copy of the design. */
    private propertiesOf(design: Design): Property[] {
        if (isBoard(design)) {
            const canvas = this.boardCanvas!;
            const layout = design.layouts[Math.min(canvas.layoutIndex, design.layouts.length - 1)];
            const name = canvas.selected;
            if (name && design.panels[name]) {
                const item = layout.items?.find(other => other.panel === name) ?? null;
                return panelProperties(design, name, item, BOARD_PANELS, to => canvas.rename(name, to));
            }
            return boardProperties(design, layout);
        }
        const control = design.controls[this.form!.selected];
        return control ? controlProperties(design, control) : formProperties(design);
    }

    private refreshInspector(): void {
        const { data } = this.document;
        const canvas = this.boardCanvas;
        if (canvas && canvas.selected && !(data as BoardFile).panels[canvas.selected]) {
            canvas.selected = null;
        }
        if (this.form && this.form.selected >= this.form.form.controls.length) {
            this.form.selected = -1;
        }
        const selected = canvas ? canvas.selected : (this.form?.control?.name ?? this.form?.control?.type);
        this.inspector.title = selected ? `Inspector: ${selected}` : canvas ? 'Inspector: dashboard' : 'Inspector: form';
        // The inspector reads from the present data. It must not write to it, so it works on a copy
        this.inspector.properties = this.propertiesOf(structuredClone(data));
    }

    private commit(name: string, value: string | number | boolean | readonly string[] | undefined): void {
        const canvas = this.boardCanvas;
        if (canvas?.selected && name === 'name') {
            canvas.rename(canvas.selected, String(value));
            return;
        }
        this.document.edit(draft => {
            this.propertiesOf(draft)
                .find(property => property.name === name)
                ?.set(value);
        });
    }

    // A click on a type makes the next press on the canvas draw it
    private arm(): void {
        const type = this.palette.value;
        if (this.palette.focused && type) {
            this.canvas.tool = type as FormControlType & BoardPanelType;
            this.setHint('Draw it on the canvas, or press Enter to add it at a free place');
            this.after(4000, () => this.setHint(''));
        }
    }

    private add(type: string): void {
        if (this.form) {
            this.form.tool = null;
            this.form.addAtFreePlace(type as FormControlType);
        } else {
            this.boardCanvas?.addPanel(type as BoardPanelType);
        }
        this.setHint('');
        this.canvas.focus();
    }

    private choosePanel(): void {
        const canvas = this.boardCanvas;
        if (!canvas) {
            return;
        }
        const missing = Object.keys(canvas.board.panels).filter(name => !canvas.items.some(item => item.panel === name));
        const menu = new Menu();
        missing.forEach(name => menu.item(name, 'showPanel', '', { data: name }));
        if (!missing.length) {
            menu.item('This layout shows every panel', '', '', { enabled: () => false });
        }
        const { x, y } = canvas.toScreen(4, 2);
        this.openMenu(menu, x, y);
    }

    private async test(): Promise<void> {
        const problems = isBoard(this.document.data) ? checkBoard(this.document.data) : checkForm(this.document.data);
        if (problems.length) {
            await messageBox(this, problems.join('\n'), { title: 'Not ready yet' });
            return;
        }
        const data = structuredClone(this.document.data) as Design;
        if (isBoard(data)) {
            this.testBoard(data);
            return;
        }
        const form = new Form(data);
        const result = await this.desktop.exec(form);
        await messageBox(this, `Closed with "${result}".\n\n${JSON.stringify(form.values, null, 2)}`, { title: 'Values' });
    }

    private testBoard(data: BoardFile): void {
        const board = new Board(data);
        board.update(sampleBoardData(data));
        const window = new Window({ title: `${data.title ?? data.board} (sample data)`, width: this.cols, height: this.rows - 2 });
        window.setContent(board);
        board.focusable = true;
        this.desktop.open(window);
    }

    private showText(title: string, text: string): void {
        const window = new Window({ title, width: Math.min(100, this.cols - 6), height: this.rows - 6 });
        window.setContent(new TextView({ text, wrap: false }));
        this.desktop.open(window);
    }

    private async showTypes(): Promise<void> {
        try {
            this.showText('Types', generateTypes(this.document.data));
        } catch (error) {
            await messageBox(this, (error as Error).message, { title: 'Not ready yet' });
        }
    }
}
