import {
    BOARD_PANELS,
    buildPanel,
    clamp,
    Panel,
    View,
    type BoardFile,
    type BoardPanel,
    type BoardPanelType,
    type Canvas,
    type GridItem,
    type GridLayout,
    type KeyEvent,
    type MouseEvent
} from 'textdesk';
import { GRID_COLUMNS, type DesignDocument } from './document.js';
import { sampleData } from './samples.js';

interface Cell {
    column: number;
    row: number;
}

type Drag = { mode: 'move'; from: Cell; item: GridItem } | { mode: 'resize'; item: GridItem } | { mode: 'draw'; from: Cell; type: BoardPanelType };

/** Shows one layout of a dashboard as a grid of panels, and lets the user move, resize, draw and delete them. */
export class BoardCanvas extends View {
    readonly document: DesignDocument;
    /** Name of the selected panel, or null for the dashboard itself. */
    selected: string | null = null;
    layoutIndex = 0;
    /** Type to draw next, or null for selecting. */
    tool: BoardPanelType | null = null;
    onSelect: () => void = () => {};
    private drag: Drag | null = null;
    private preview: GridItem | null = null;

    constructor(document: DesignDocument) {
        super();
        this.document = document;
        this.focusable = true;
        this.pane = 'blue';
    }

    get board(): BoardFile {
        return this.document.data as BoardFile;
    }

    get currentLayout(): GridLayout {
        return this.board.layouts[clamp(this.layoutIndex, 0, this.board.layouts.length - 1)];
    }

    get items(): readonly GridItem[] {
        return this.currentLayout.items ?? [];
    }

    get item(): GridItem | null {
        return this.items.find(item => item.panel === this.selected) ?? null;
    }

    /** Rows in use, and one more to put new panels into. */
    private get rowCount(): number {
        return Math.max(this.currentLayout.heights?.length ?? 0, ...this.items.map(item => item.row + item.height - 1), 1) + 1;
    }

    select(name: string | null): void {
        if (this.selected !== name) {
            this.selected = name;
            this.document.endGroup();
        }
        this.onSelect();
        this.invalidate();
    }

    showLayout(index: number): void {
        const count = this.board.layouts.length;
        this.layoutIndex = (index + count) % count;
        this.onSelect();
        this.invalidate();
    }

    step(direction: 1 | -1): void {
        const names = [null, ...[...this.items].sort((a, b) => a.row - b.row || a.column - b.column).map(item => item.panel)];
        const index = names.indexOf(this.selected);
        this.select(names[(index + direction + names.length) % names.length] ?? null);
    }

    /** Changes the items of the present layout. */
    changeItems(change: (items: GridItem[], board: BoardFile) => GridItem[] | void, group = ''): void {
        const { layoutIndex } = this;
        this.document.edit(draft => {
            const board = draft as BoardFile;
            const layout = board.layouts[layoutIndex];
            const items = [...(layout.items ?? [])];
            layout.items = change(items, board) ?? items;
        }, group);
    }

    private fits(item: GridItem): boolean {
        const apart = (other: GridItem): boolean =>
            other.panel === item.panel ||
            item.column >= other.column + other.width ||
            other.column >= item.column + item.width ||
            item.row >= other.row + other.height ||
            other.row >= item.row + item.height;
        return (
            item.column >= 1 && item.row >= 1 && item.width >= 1 && item.height >= 1 && item.column + item.width - 1 <= GRID_COLUMNS && this.items.every(apart)
        );
    }

    /** Puts a panel into a place when it is free. */
    place(item: GridItem, group = ''): boolean {
        if (!this.fits(item)) {
            return false;
        }
        this.changeItems(items => {
            const index = items.findIndex(other => other.panel === item.panel);
            items.splice(index < 0 ? items.length : index, index < 0 ? 0 : 1, item);
        }, group);
        return true;
    }

    private freePlace(width: number, height: number): GridItem {
        for (let row = 1; row < 100; row++) {
            for (let column = 1; column + width - 1 <= GRID_COLUMNS; column++) {
                const item = { panel: '', column, row, width, height };
                if (this.fits(item)) {
                    return item;
                }
            }
        }
        return { panel: '', column: 1, row: 100, width, height };
    }

    /** Adds a new panel and selects it. */
    addPanel(type: BoardPanelType, place: GridItem | null = null): void {
        const names = Object.keys(this.board.panels);
        let number = 1;
        while (names.includes(`${type}${number}`)) {
            number++;
        }
        const name = `${type}${number}`;
        const panel: BoardPanel = { type, title: name, ...(type === 'table' ? { columns: ['Name', { title: 'Value', align: 'right' }] } : {}) };
        const item = { ...(place && this.fits(place) ? place : this.freePlace(4, 2)), panel: name };
        this.changeItems((items, board) => {
            board.panels[name] = panel;
            items.push(item);
        });
        this.tool = null;
        this.select(name);
    }

    /** Puts a panel that this layout does not show into it. */
    showPanel(name: string): void {
        this.place({ ...this.freePlace(4, 2), panel: name });
        this.select(name);
    }

    /** Takes the selected panel out of this layout. It stays in the others. */
    hide(): void {
        const name = this.selected;
        if (name) {
            this.changeItems(items => items.filter(item => item.panel !== name));
            this.select(null);
        }
    }

    /** Deletes the selected panel from the dashboard. */
    remove(): void {
        const name = this.selected;
        if (name && Object.keys(this.board.panels).length > 1) {
            this.document.edit(draft => {
                const board = draft as BoardFile;
                delete board.panels[name];
                for (const layout of board.layouts) {
                    layout.items = (layout.items ?? []).filter(item => item.panel !== name);
                }
            });
            this.select(null);
        }
    }

    rename(from: string, to: string): void {
        this.document.edit(draft => {
            const board = draft as BoardFile;
            board.panels = Object.fromEntries(Object.entries(board.panels).map(([name, panel]) => [name === from ? to : name, panel]));
            for (const layout of board.layouts) {
                layout.items = (layout.items ?? []).map(item => (item.panel === from ? { ...item, panel: to } : item));
            }
        });
        this.select(to);
    }

    addLayout(): void {
        const source = this.currentLayout;
        this.document.edit(draft => {
            const { minWidth: _width, minHeight: _height, ...rest } = structuredClone(source);
            (draft as BoardFile).layouts.push({ ...rest, name: `${source.name ?? 'Layout'} copy`, minWidth: (source.minWidth ?? 0) + 20 });
        });
        this.showLayout(this.board.layouts.length - 1);
    }

    removeLayout(): void {
        const { layoutIndex } = this;
        if (this.board.layouts.length > 1) {
            this.document.edit(draft => {
                (draft as BoardFile).layouts.splice(layoutIndex, 1);
            });
            this.showLayout(Math.min(layoutIndex, this.board.layouts.length - 1));
        }
    }

    override onKey(event: KeyEvent): boolean {
        const arrows: Record<string, [number, number]> = { Left: [-1, 0], Right: [1, 0], Up: [0, -1], Down: [0, 1] };
        const arrow = arrows[event.key.replace('Shift+', '')];
        const { item } = this;
        if (arrow) {
            if (item) {
                const [dx, dy] = arrow;
                const next = event.shift
                    ? { ...item, width: item.width + dx, height: item.height + dy }
                    : { ...item, column: item.column + dx, row: item.row + dy };
                this.place(next, event.shift ? 'resize' : 'move');
            }
            return true;
        }
        switch (event.key) {
            case 'Tab':
            case 'Shift+Tab':
                this.step(event.shift ? -1 : 1);
                return true;
            case 'Ctrl+PageDown':
            case 'Ctrl+PageUp':
                this.showLayout(this.layoutIndex + (event.key === 'Ctrl+PageDown' ? 1 : -1));
                return true;
            case 'Esc':
                if (!this.tool && this.selected === null) {
                    return false;
                }
                this.tool = null;
                this.select(null);
                return true;
            case 'Delete':
            case 'Backspace':
                this.hide();
                return true;
            case 'Enter':
                this.send('editProperties');
                return true;
            default:
                return false;
        }
    }

    private get tabs(): { x: number; width: number; label: string }[] {
        let x = 1;
        return this.board.layouts.map((layout, i) => {
            const label = ` ${layout.name || `Layout ${i + 1}`}${layout.minWidth ? ` ${layout.minWidth}+` : ''} `;
            const tab = { x, width: label.length, label };
            x += label.length + 1;
            return tab;
        });
    }

    // The first row shows the layouts, the grid starts in the third
    private edges(): { columns: number[]; rows: number[] } {
        const { rowCount } = this;
        const height = Math.max(rowCount * 2, this.height - 2);
        return {
            columns: Array.from({ length: GRID_COLUMNS + 1 }, (_, i) => Math.round((i * this.width) / GRID_COLUMNS)),
            rows: Array.from({ length: rowCount + 1 }, (_, i) => 2 + Math.round((i * height) / rowCount))
        };
    }

    private cellAt(x: number, y: number): Cell {
        const { columns, rows } = this.edges();
        const find = (edges: number[], value: number): number => clamp(edges.findLastIndex(edge => edge <= value) + 1, 1, edges.length - 1);
        return { column: find(columns, x), row: find(rows, y) };
    }

    private boxOf(item: GridItem): { x: number; y: number; width: number; height: number } {
        const { columns, rows } = this.edges();
        const [x, y] = [columns[item.column - 1], rows[item.row - 1]];
        return {
            x,
            y,
            width: columns[Math.min(GRID_COLUMNS, item.column - 1 + item.width)] - x,
            height: (rows[item.row - 1 + item.height] ?? rows.at(-1)!) - y
        };
    }

    override onMouse(event: MouseEvent): boolean {
        if (event.action === 'down' && event.button === 'left') {
            this.press(event);
            return true;
        }
        if (event.action === 'drag' && this.drag) {
            this.dragTo(this.cellAt(event.x, event.y));
            return true;
        }
        if (event.action === 'up') {
            const { drag, preview } = this;
            this.drag = null;
            this.preview = null;
            this.document.endGroup();
            if (drag?.mode === 'draw') {
                this.addPanel(drag.type, preview);
            }
            return true;
        }
        return false;
    }

    private press(event: MouseEvent): void {
        if (event.y === 0) {
            const tab = this.tabs.findIndex(({ x, width }) => event.x >= x && event.x < x + width);
            if (tab >= 0) {
                this.showLayout(tab);
            }
            return;
        }
        const cell = this.cellAt(event.x, event.y);
        if (this.tool) {
            this.drag = { mode: 'draw', from: cell, type: this.tool };
            this.preview = { panel: '', ...cell, width: 1, height: 1 };
            return;
        }
        const hit = this.items.find(item => {
            const box = this.boxOf(item);
            return event.x >= box.x && event.x < box.x + box.width && event.y >= box.y && event.y < box.y + box.height;
        });
        this.select(hit?.panel ?? null);
        if (hit) {
            const box = this.boxOf(hit);
            const corner = event.x >= box.x + box.width - 2 && event.y === box.y + box.height - 1;
            this.drag = corner ? { mode: 'resize', item: hit } : { mode: 'move', from: cell, item: hit };
        }
        if (event.clicks === 2) {
            this.send('editProperties');
        }
    }

    private dragTo(cell: Cell): void {
        const { drag } = this;
        if (drag?.mode === 'move') {
            const { item, from } = drag;
            this.place({ ...item, column: item.column + cell.column - from.column, row: item.row + cell.row - from.row }, 'drag');
        } else if (drag?.mode === 'resize') {
            const { item } = drag;
            this.place({ ...item, width: Math.max(1, cell.column - item.column + 1), height: Math.max(1, cell.row - item.row + 1) }, 'drag');
        } else if (drag?.mode === 'draw') {
            const { from } = drag;
            const [column, row] = [Math.min(from.column, cell.column), Math.min(from.row, cell.row)];
            this.preview = { panel: '', column, row, width: Math.abs(cell.column - from.column) + 1, height: Math.abs(cell.row - from.row) + 1 };
            this.invalidate();
        }
    }

    draw(canvas: Canvas): void {
        const { colors, theme } = canvas;
        canvas.clear(colors.text);
        this.tabs.forEach(({ x, label }, i) => canvas.text(x, 0, label, i === this.layoutIndex ? theme.button.focused : colors.muted));
        const { columns, rows } = this.edges();
        for (const y of rows.slice(0, -1)) {
            for (const x of columns.slice(0, -1)) {
                canvas.put(x, y, '·', colors.disabled);
            }
        }
        for (const item of this.items) {
            this.drawItem(canvas, item);
        }
        if (this.preview) {
            const box = this.boxOf(this.preview);
            canvas.fill(box.x, box.y, box.width, box.height, theme.panes.gray.current, '░');
        }
    }

    private drawItem(canvas: Canvas, item: GridItem): void {
        const panel = this.board.panels[item.panel];
        const box = this.boxOf(item);
        if (!panel || !BOARD_PANELS.includes(panel.type)) {
            return;
        }
        // The real view with sample data, so that the preview is what the application will show
        const view = buildPanel(item.panel, panel);
        (view as unknown as { data: unknown }).data = sampleData(panel);
        const frame = new Panel(view);
        frame.setBounds(0, 0, box.width, box.height);
        const area = canvas.sub(box, panel.pane ?? 'blue');
        frame.draw(area);
        if (item.panel === this.selected) {
            const { frameActive, icon } = area.colors;
            area.box(0, 0, box.width, box.height, frameActive, true);
            area.text(2, 0, ` ${panel.title ?? item.panel} `, frameActive, box.width - 4);
            area.text(box.width - 2, box.height - 1, '─┘', icon);
            for (const [x, y] of [
                [0, 0],
                [box.width - 1, 0],
                [0, box.height - 1]
            ] as const) {
                area.put(x, y, '■', icon);
            }
        }
    }
}
