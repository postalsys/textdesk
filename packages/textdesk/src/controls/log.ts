import type { KeyEvent, MouseEvent } from '../core/events.js';
import { strings } from '../core/strings.js';
import type { Tone } from '../core/theme.js';
import type { Attr } from '../term/colors.js';
import { fit, textWidth } from '../term/width.js';
import type { Canvas } from '../view/canvas.js';
import { ListBase, type ListBaseOptions, type ListColors } from './list-base.js';

export interface LogLine {
    text: string;
    /** Shown in front of the text, as `HH:MM:SS` for dates. */
    time?: Date | string;
    /** Name of the part that wrote the line. */
    source?: string;
    tone?: Tone;
}

export interface LogOptions extends ListBaseOptions {
    lines?: readonly (string | LogLine)[];
    /** Oldest lines are dropped beyond this number. */
    limit?: number;
}

const clock = (time: Date | string): string =>
    typeof time === 'string' ? time : [time.getHours(), time.getMinutes(), time.getSeconds()].map(part => String(part).padStart(2, '0')).join(':');

/** Lines that arrive over time. It follows the newest one until the user scrolls away, and again after End. */
export class LogView extends ListBase {
    limit: number;
    private all: LogLine[] = [];
    private shown: LogLine[] = [];
    private following = true;
    private shift = 0;

    constructor(options: LogOptions = {}) {
        super(options);
        this.limit = options.limit ?? 5000;
        this.append(...(options.lines ?? []));
    }

    /** True while new lines scroll into view. */
    get follow(): boolean {
        return this.following;
    }

    set follow(follow: boolean) {
        this.following = follow;
        if (follow) {
            this.toEnd();
        }
        this.invalidate();
    }

    get lines(): readonly LogLine[] {
        return this.all;
    }

    /** Replaces all lines. */
    set data(lines: readonly (string | LogLine)[]) {
        this.all = [];
        this.shown = [];
        this.append(...lines);
    }

    /** Adds lines at the end. */
    append(...lines: (string | LogLine)[]): void {
        const added = lines.flatMap(line => {
            const full = typeof line === 'string' ? { text: line } : line;
            return full.text.split('\n').map(text => ({ ...full, text }));
        });
        const before = this.shown.length;
        this.all.push(...added);
        const excess = this.all.length - this.limit;
        if (excess > 0) {
            this.all.splice(0, excess);
        }
        this.filterChanged();
        if (this.following) {
            this.toEnd();
        } else {
            // Dropped lines move the rest up, and the view stays on the same text
            const dropped = Math.max(0, before + added.length - this.shown.length);
            this.row = Math.max(0, this.row - (this.filter ? 0 : dropped));
            this.top = Math.max(0, this.top - (this.filter ? 0 : dropped));
            this.settle();
        }
    }

    clear(): void {
        this.data = [];
    }

    private toEnd(): void {
        this.row = this.count - 1;
        this.settle();
    }

    protected override filterChanged(): void {
        const wanted = this.filter.toLowerCase();
        this.shown = wanted ? this.all.filter(line => `${line.source ?? ''} ${line.text}`.toLowerCase().includes(wanted)) : this.all;
    }

    protected get count(): number {
        return this.shown.length;
    }

    protected itemAt(index: number): unknown {
        return this.shown[index];
    }

    override onKey(event: KeyEvent): boolean {
        if (!this.getCursor()) {
            if (event.key === 'Left' || event.key === 'Right') {
                this.shift = Math.max(0, this.shift + (event.key === 'Right' ? 8 : -8));
                this.invalidate();
                return true;
            }
            if (event.key === 'Space') {
                this.follow = !this.following;
                return true;
            }
        }
        const handled = super.onKey(event);
        if (['Up', 'Down', 'PageUp', 'PageDown', 'Home', 'End'].includes(event.key)) {
            this.following = this.row >= this.count - 1;
            this.invalidate();
        }
        return handled;
    }

    override onMouse(event: MouseEvent): boolean {
        const handled = super.onMouse(event);
        if (event.action === 'wheel' || event.action === 'down') {
            this.following = this.top + this.visibleRows >= this.count;
        }
        return handled;
    }

    override scrollTo(position: number): void {
        super.scrollTo(position);
        this.following = this.top + this.visibleRows >= this.count;
    }

    protected drawRow(canvas: Canvas, index: number, y: number, colors: ListColors, attr: Attr | null): void {
        const line = this.shown[index];
        // The newest line is current while following, which is not worth a highlight
        const mark = this.following ? null : attr;
        if (attr !== null && mark === null) {
            canvas.fill(0, y, canvas.width, 1, colors.text);
        }
        let x = 1;
        if (line.time) {
            x = canvas.text(x, y, `${clock(line.time)} `, mark ?? colors.muted);
        }
        if (line.source) {
            const width = Math.min(12, Math.max(textWidth(line.source), 6));
            x = canvas.text(x, y, `${fit(line.source, width)} `, mark ?? colors.heading);
        }
        const text = canvas.sub({ x, y, width: canvas.width - x, height: 1 });
        text.text(-this.shift, 0, line.text, mark ?? (line.tone ? canvas.tone(line.tone, colors.text) : colors.strong));
    }

    override draw(canvas: Canvas): void {
        super.draw(canvas);
        if (!this.following && this.count > this.visibleRows) {
            canvas.textRight(this.width - 1, 0, ` ${strings.paused} `, canvas.colors.current);
        }
    }
}
