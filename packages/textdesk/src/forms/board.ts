import { BarList, Columns, Sparkline } from '../charts/bars.js';
import { BigNumber, Gauge } from '../charts/gauge.js';
import { List } from '../controls/list.js';
import { LogView } from '../controls/log.js';
import { Table } from '../controls/table.js';
import { TextView } from '../controls/text-view.js';
import { Tree } from '../controls/tree.js';
import { Grid } from '../view/grid.js';
import type { View } from '../view/view.js';
import { checkBoard, type BoardFile, type BoardPanel } from './schema.js';
import { readJson, type JsonSource } from './source.js';

function pick<K extends keyof BoardPanel>(panel: BoardPanel, ...keys: K[]): Partial<Pick<BoardPanel, K>> {
    return Object.fromEntries(keys.filter(key => panel[key] !== undefined).map(key => [key, panel[key]])) as Partial<Pick<BoardPanel, K>>;
}

type Base = { title: string; command?: string; help?: string; pane?: 'blue' | 'cyan' };

const BUILDERS: Record<BoardPanel['type'], (panel: BoardPanel, base: Base) => View> = {
    bars: (panel, base) => new BarList({ ...base, ...pick(panel, 'tone', 'max') }),
    columns: (panel, base) => new Columns({ ...base, ...pick(panel, 'tone', 'max') }),
    sparkline: (panel, base) => new Sparkline({ ...base, ...pick(panel, 'tone') }),
    gauge: (panel, base) => new Gauge({ ...base, ...pick(panel, 'tone') }),
    number: (panel, base) => new BigNumber({ ...base, ...pick(panel, 'tone') }),
    table: (panel, base) => new Table({ ...base, ...pick(panel, 'sort', 'id'), columns: panel.columns ?? [] }),
    list: (_panel, base) => new List(base),
    tree: (_panel, base) => new Tree(base),
    log: (_panel, base) => new LogView(base),
    text: (panel, base) => new TextView({ ...base, ...pick(panel, 'text') })
};

/** Creates the view of one panel of a dashboard file. */
export function buildPanel(name: string, panel: BoardPanel): View {
    const view = BUILDERS[panel.type](panel, { title: panel.title ?? name, ...pick(panel, 'command', 'help', 'pane') });
    view.name = name;
    return view;
}

type Sources = Record<string, () => unknown>;

/** A dashboard made from a file. */
export class Board<T extends object = Record<string, unknown>> extends Grid {
    readonly file: BoardFile;
    private stops: (() => void)[] = [];
    private sources: Sources = {};

    constructor(file: BoardFile) {
        const panels = Object.fromEntries(Object.entries(file.panels).map(([name, panel]) => [name, buildPanel(name, panel)]));
        super({ panels, layouts: file.layouts });
        this.title = file.title ?? '';
        this.file = file;
    }

    /** The view of a panel. */
    view<V extends View = View>(name: string): V {
        const view = this.views[name];
        if (!view) {
            throw new Error(`The dashboard has no panel ${name}`);
        }
        return view as V;
    }

    /** Hands new data to the panels, by the names of their data sources. */
    update(data: Partial<T>): void {
        for (const [name, panel] of Object.entries(this.file.panels)) {
            const key = panel.data ?? name;
            if (Object.hasOwn(data, key)) {
                (this.views[name] as unknown as { data: unknown }).data = (data as Record<string, unknown>)[key];
            }
        }
    }

    /** Connects data sources by name. Each is called again and again while the dashboard is on the screen. */
    connect(sources: { [K in keyof T]?: () => T[K] | Promise<T[K]> }): this {
        this.sources = { ...this.sources, ...(sources as Sources) };
        if (this.stops.length) {
            this.onDetach();
            this.onAttach();
        }
        return this;
    }

    override onAttach(): void {
        const { app } = this;
        if (!app) {
            return;
        }
        const interval = Math.max(0.1, this.file.refresh ?? 2) * 1000;
        this.stops = Object.entries(this.sources).map(([name, source]) =>
            app.every(interval, async () => {
                this.update({ [name]: await source() } as Partial<T>);
            })
        );
    }

    override onDetach(): void {
        this.stops.forEach(stop => stop());
        this.stops = [];
    }
}

/** Loads a dashboard made with the designer. */
export async function loadBoard<T extends object = Record<string, unknown>>(source: JsonSource<BoardFile>): Promise<Board<T>> {
    return new Board<T>(await readJson(source, checkBoard));
}
