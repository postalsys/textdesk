import type { KeyEvent, MouseEvent } from '../core/events.js';
import type { Tone } from '../core/theme.js';
import type { Attr } from '../term/colors.js';
import { textWidth } from '../term/width.js';
import type { Canvas } from '../view/canvas.js';
import { ListBase, type ListBaseOptions, type ListColors } from './list-base.js';

export interface TreeNode<V = unknown> {
    text: string;
    value?: V;
    note?: string;
    tone?: Tone;
    expanded?: boolean;
    children?: TreeNode<V>[];
    /** Loads the children when the node is opened for the first time. */
    load?: () => Promise<TreeNode<V>[]> | TreeNode<V>[];
}

interface Line<V> {
    node: TreeNode<V>;
    prefix: string;
    parent: Line<V> | null;
}

export interface TreeOptions<V = unknown> extends ListBaseOptions {
    nodes?: readonly TreeNode<V>[];
    onSelect?: (node: TreeNode<V> | null) => void;
}

/** A tree whose branches open and close. */
export class Tree<V = unknown> extends ListBase {
    onSelect: ((node: TreeNode<V> | null) => void) | null;
    private roots: TreeNode<V>[] = [];
    private lines: Line<V>[] = [];

    constructor(options: TreeOptions<V> = {}) {
        super(options);
        this.onSelect = options.onSelect ?? null;
        this.nodes = options.nodes ?? [];
    }

    get nodes(): readonly TreeNode<V>[] {
        return this.roots;
    }

    set nodes(nodes: readonly TreeNode<V>[]) {
        this.roots = [...nodes];
        this.rebuild();
    }

    /** The same as `nodes`, so that a grid can fill every panel in one way. */
    set data(nodes: readonly TreeNode<V>[]) {
        this.nodes = nodes;
    }

    get selected(): TreeNode<V> | null {
        return this.lines[this.row]?.node ?? null;
    }

    private matches(node: TreeNode<V>, wanted: string): boolean {
        return node.text.toLowerCase().includes(wanted) || (node.children ?? []).some(child => this.matches(child, wanted));
    }

    /** Lists the visible nodes again after their data has been changed in place. */
    rebuild(): void {
        const current = this.selected;
        const wanted = this.filter.toLowerCase();
        const lines: Line<V>[] = [];
        const visit = (nodes: readonly TreeNode<V>[], indent: string, parent: Line<V> | null): void => {
            const list = wanted ? nodes.filter(node => this.matches(node, wanted)) : nodes;
            list.forEach((node, i) => {
                const last = i === list.length - 1;
                const line = { node, parent, prefix: parent || indent ? indent + (last ? '└─' : '├─') : '' };
                lines.push(line);
                if (node.children && (node.expanded || wanted)) {
                    visit(node.children, parent || indent ? indent + (last ? '  ' : '│ ') : ' ', line);
                }
            });
        };
        visit(this.roots, '', null);
        this.lines = lines;
        const index = current ? lines.findIndex(line => line.node === current) : -1;
        this.row = index >= 0 ? index : this.row;
        this.settle();
    }

    protected override filterChanged(): void {
        this.rebuild();
    }

    protected get count(): number {
        return this.lines.length;
    }

    protected itemAt(index: number): unknown {
        const node = this.lines[index]?.node;
        return node?.value ?? node?.text;
    }

    protected override searchText(index: number): string {
        return this.lines[index]?.node.text ?? '';
    }

    protected override get marksRow(): boolean {
        return this.onSelect !== null;
    }

    protected override rowChanged(): void {
        this.onSelect?.(this.selected);
    }

    private isBranch(node: TreeNode<V>): boolean {
        return Boolean(node.children?.length || node.load);
    }

    /** Opens or closes a branch. */
    async toggle(node: TreeNode<V> | null = this.selected, open = !node?.expanded): Promise<void> {
        if (!node || !this.isBranch(node)) {
            return;
        }
        node.expanded = open;
        if (open && node.load && !node.children) {
            node.children = await node.load();
        }
        this.rebuild();
    }

    private toggleCurrent(open?: boolean): void {
        this.app?.guard(() => this.toggle(this.selected, open));
    }

    override onKey(event: KeyEvent): boolean {
        const line = this.lines[this.row];
        if (line && !this.getCursor()) {
            const { node } = line;
            if (event.key === 'Right') {
                if (this.isBranch(node) && !node.expanded) {
                    this.toggleCurrent(true);
                } else if (node.expanded) {
                    this.moveTo(this.row + 1);
                }
                return true;
            }
            if (event.key === 'Left') {
                if (node.expanded && this.isBranch(node)) {
                    this.toggleCurrent(false);
                } else if (line.parent) {
                    this.moveTo(this.lines.indexOf(line.parent));
                }
                return true;
            }
            if (event.key === 'Space' && this.isBranch(node)) {
                this.toggleCurrent();
                return true;
            }
        }
        return super.onKey(event);
    }

    protected override activate(): boolean {
        if (super.activate()) {
            return true;
        }
        if (this.selected && this.isBranch(this.selected)) {
            this.toggleCurrent();
            return true;
        }
        return false;
    }

    override onMouse(event: MouseEvent): boolean {
        const line = this.lines[this.top + event.y];
        if (event.action === 'down' && event.button === 'left' && line && this.isBranch(line.node)) {
            const mark = 1 + textWidth(line.prefix);
            if (event.x >= mark && event.x < mark + 2) {
                this.moveTo(this.top + event.y);
                this.toggleCurrent();
                return true;
            }
        }
        return super.onMouse(event);
    }

    protected drawRow(canvas: Canvas, index: number, y: number, colors: ListColors, attr: Attr | null): void {
        const { node, prefix } = this.lines[index];
        const text = attr ?? (node.tone ? canvas.tone(node.tone, colors.text) : colors.text);
        const x = canvas.text(1, y, prefix, attr ?? colors.divider);
        const start = this.isBranch(node) ? canvas.text(x, y, node.expanded ? '▼ ' : '► ', attr ?? colors.muted) : x;
        const note = node.note ?? '';
        canvas.text(start, y, node.text, text, canvas.width - 1 - start - (note ? textWidth(note) + 1 : 0));
        if (note) {
            canvas.textRight(canvas.width - 1, y, note, attr ?? colors.muted);
        }
    }
}
