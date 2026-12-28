import { cm, type Command } from '../core/commands.js';
import type { KeyEvent, MouseEvent } from '../core/events.js';
import { clamp, type Rect } from '../core/geometry.js';
import type { Canvas } from './canvas.js';
import { Group } from './group.js';
import { Panel } from './panel.js';
import type { View, ViewOptions } from './view.js';

/** The size of a row or column: a number of cells, or a share of what is left such as `1fr` or `2.5fr`. */
export type Track = number | `${number}fr`;

/** The place of one panel, counted in columns and rows of the grid from 1. */
export interface GridItem {
    panel: string;
    column: number;
    row: number;
    width: number;
    height: number;
}

export interface GridLayout {
    name?: string;
    /** The layout is used from this width on. The widest one that fits wins. */
    minWidth?: number;
    minHeight?: number;
    /** Panel names row by row, separated by spaces. A name in several places makes one larger panel, and `.` leaves a gap. */
    rows?: readonly string[];
    /** The same as `rows` in numbers, as the designer writes it. */
    items?: readonly GridItem[];
    /** Widths of the columns. Equal shares when left out. */
    columns?: readonly Track[];
    /** Heights of the rows. Equal shares when left out. */
    heights?: readonly Track[];
}

export interface GridOptions<P extends Record<string, View> = Record<string, View>> extends ViewOptions {
    panels: P;
    layouts?: readonly GridLayout[];
}

const MIN_ROW = 3;

function itemsFromRows(rows: readonly string[]): GridItem[] {
    const found = new Map<string, GridItem>();
    rows.forEach((line, rowIndex) => {
        line.trim()
            .split(/\s+/)
            .forEach((panel, columnIndex) => {
                const [column, row] = [columnIndex + 1, rowIndex + 1];
                const item = found.get(panel);
                if (panel === '.' || panel === '') {
                    return;
                }
                if (!item) {
                    found.set(panel, { panel, column, row, width: 1, height: 1 });
                    return;
                }
                item.width = Math.max(item.width, column - item.column + 1);
                item.height = row - item.row + 1;
            });
    });
    return [...found.values()];
}

/** Checks that a layout names known panels and that no two of them overlap. Returns a list of problems. */
export function checkLayout(layout: GridLayout, names: readonly string[]): string[] {
    const items = layout.items ?? itemsFromRows(layout.rows ?? []);
    const taken = new Map<string, string>();
    const problems: string[] = [];
    for (const item of items) {
        if (!names.includes(item.panel)) {
            problems.push(`Unknown panel: ${item.panel}`);
        }
        for (let row = item.row; row < item.row + item.height; row++) {
            for (let column = item.column; column < item.column + item.width; column++) {
                const other = taken.get(`${column},${row}`);
                if (other && other !== item.panel) {
                    problems.push(`${item.panel} overlaps ${other}`);
                }
                taken.set(`${column},${row}`, item.panel);
            }
        }
    }
    return [...new Set(problems)];
}

/** Splits a length into tracks. Shares are rounded so that the tracks fill the length exactly. */
export function splitTracks(tracks: readonly Track[], length: number, minimum: readonly number[]): number[] {
    const share = (track: Track): number => (typeof track === 'number' ? 0 : parseFloat(track) || 0);
    const sizes = tracks.map((track, i) => (typeof track === 'number' ? track : (minimum[i] ?? 0)));
    let open = tracks.map((_, i) => i).filter(i => share(tracks[i]) > 0);
    // Tracks whose share is below their minimum keep the minimum, and the others divide the rest
    for (;;) {
        const fixed = sizes.reduce((sum, size, i) => (open.includes(i) ? sum : sum + size), 0);
        const free = Math.max(0, length - fixed);
        const total = open.reduce((sum, i) => sum + share(tracks[i]), 0);
        const small = open.filter(i => (free * share(tracks[i])) / total < (minimum[i] ?? 0));
        if (small.length) {
            open = open.filter(i => !small.includes(i));
            continue;
        }
        let used = 0;
        let weight = 0;
        for (const i of open) {
            weight += share(tracks[i]);
            const end = Math.round((free * weight) / total);
            sizes[i] = end - used;
            used = end;
        }
        return sizes;
    }
}

/** Panels side by side, arranged by the layout that fits the size of the terminal. */
export class Grid<P extends Record<string, View> = Record<string, View>> extends Group {
    readonly views: P;
    private frames = new Map<string, Panel>();
    private layouts: readonly GridLayout[];
    private zoomed: Panel | null = null;
    private contentHeight = 0;

    constructor(options: GridOptions<P>) {
        super(options);
        this.views = options.panels;
        for (const [name, view] of Object.entries(options.panels)) {
            view.name ||= name;
            this.frames.set(name, this.add(new Panel(view)));
        }
        const names = Object.keys(options.panels);
        this.layouts = options.layouts?.length ? options.layouts : [{ rows: names }];
        const problems = this.layouts.flatMap(layout => checkLayout(layout, names));
        if (problems.length) {
            throw new Error(`Grid layout: ${problems.join(', ')}`);
        }
    }

    /** The frame around a view of the grid. */
    panel(name: keyof P & string): Panel | undefined {
        return this.frames.get(name);
    }

    /** The layout for the present size. */
    get currentLayout(): GridLayout {
        const fits = this.layouts.filter(layout => (layout.minWidth ?? 0) <= this.width && (layout.minHeight ?? 0) <= this.height);
        const byWidth = (a: GridLayout, b: GridLayout): number => (b.minWidth ?? 0) - (a.minWidth ?? 0) || (b.minHeight ?? 0) - (a.minHeight ?? 0);
        // Below the smallest layout, that one is still the best there is
        return fits.sort(byWidth)[0] ?? [...this.layouts].sort(byWidth).at(-1)!;
    }

    override layout(): void {
        const layout = this.currentLayout;
        const items = layout.items ?? itemsFromRows(layout.rows ?? []);
        const columnCount = Math.max(layout.columns?.length ?? 0, ...items.map(item => item.column + item.width - 1), 1);
        const rowCount = Math.max(layout.heights?.length ?? 0, ...items.map(item => item.row + item.height - 1), 1);
        const columns = this.tracks(layout.columns, columnCount);
        const heights = this.tracks(layout.heights, rowCount);
        const widths = splitTracks(columns, this.width, []);
        const rowSizes = splitTracks(heights, this.height, this.minimumHeights(items, rowCount));
        const at = (sizes: number[], index: number): number => sizes.slice(0, index).reduce((sum, size) => sum + size, 0);
        this.contentHeight = at(rowSizes, rowCount);
        const shown = new Map(items.map(item => [item.panel, item]));
        for (const [name, frame] of this.frames) {
            const item = shown.get(name);
            const place: Rect | null = item
                ? {
                      x: at(widths, item.column - 1),
                      y: at(rowSizes, item.row - 1),
                      width: at(widths, item.column - 1 + item.width) - at(widths, item.column - 1),
                      height: at(rowSizes, item.row - 1 + item.height) - at(rowSizes, item.row - 1)
                  }
                : null;
            this.placeFrame(frame, place);
        }
        this.sortPanels();
        this.scrollY = clamp(this.scrollY, 0, Math.max(0, this.contentHeight - this.height));
        if (this.current) {
            this.reveal(this.current);
        }
    }

    private placeFrame(frame: Panel, place: Rect | null): void {
        if (this.zoomed) {
            frame.visible = frame === this.zoomed;
            if (frame.visible) {
                frame.setBounds(0, 0, this.width, this.height);
            }
            return;
        }
        frame.visible = place !== null;
        if (place) {
            frame.setBounds(place.x, place.y, place.width, place.height);
        }
    }

    // The focus moves through the panels in reading order
    private sortPanels(): void {
        this.children.sort((a, b) => a.y - b.y || a.x - b.x);
    }

    private tracks(given: readonly Track[] | undefined, count: number): Track[] {
        return Array.from({ length: count }, (_, i) => given?.[i] ?? '1fr');
    }

    private minimumHeights(items: readonly GridItem[], rowCount: number): number[] {
        const minimum = new Array<number>(rowCount).fill(0);
        for (const item of items) {
            const needed = Math.max(MIN_ROW, this.frames.get(item.panel)?.minSize().height ?? 0);
            const each = Math.ceil(needed / item.height);
            for (let row = item.row; row < item.row + item.height; row++) {
                minimum[row - 1] = Math.max(minimum[row - 1], each);
            }
        }
        return minimum;
    }

    get isZoomed(): boolean {
        return this.zoomed !== null;
    }

    /** Gives one panel the whole grid, or returns to the layout. */
    toggleZoom(): void {
        this.zoomed = this.zoomed || !(this.current instanceof Panel) ? null : this.current;
        this.scrollY = 0;
        this.layout();
        this.invalidate();
    }

    protected override reveal(child: View): void {
        if (!this.zoomed && this.contentHeight > this.height) {
            const last = Math.max(child.y + Math.min(child.height, this.height) - this.height, 0);
            this.scrollY = clamp(clamp(this.scrollY, last, child.y), 0, this.contentHeight - this.height);
        }
    }

    override onCommand(command: Command): boolean {
        if (command === cm.zoom) {
            this.toggleZoom();
            return true;
        }
        if (command === cm.next || command === cm.previous) {
            this.leaveZoom();
            // After the last panel the open windows have their turn
            const alone = !this.app?.desktop.windows.length;
            return this.focusNext(command === cm.next ? 1 : -1, alone);
        }
        return false;
    }

    private leaveZoom(): void {
        if (this.zoomed) {
            this.toggleZoom();
        }
    }

    override onKey(event: KeyEvent): boolean {
        if (event.key === 'Esc' && this.zoomed) {
            this.toggleZoom();
            return true;
        }
        if (event.key === 'Tab' || event.key === 'Shift+Tab') {
            this.leaveZoom();
            return this.focusNext(event.key === 'Tab' ? 1 : -1);
        }
        return false;
    }

    override onMouse(event: MouseEvent): boolean {
        const hidden = this.contentHeight - this.height;
        if (event.action === 'wheel' && !event.horizontal && hidden > 0 && !this.zoomed) {
            this.scrollY = clamp(this.scrollY + event.wheel * 3, 0, hidden);
            this.invalidate();
            return true;
        }
        return false;
    }

    override draw(canvas: Canvas): void {
        canvas.clear();
        super.draw(canvas);
        if (this.zoomed) {
            return;
        }
        // Marks in the right edge tell that there are more panels above or below
        const { icon } = canvas.colors;
        if (this.scrollY > 0) {
            canvas.put(this.width - 1, 0, '▲', icon);
        }
        if (this.contentHeight - this.scrollY > this.height) {
            canvas.put(this.width - 1, this.height - 1, '▼', icon);
        }
    }
}
