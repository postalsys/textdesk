import { clamp } from '../core/geometry.js';

interface Snapshot {
    text: string;
    cursor: number;
    anchor: number;
}

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
const MAX_UNDO = 200;

/** Text with a cursor, a selection and undo. Input fields and the multi-line editor share it. */
export class TextEdit {
    text = '';
    /** Position of the cursor, always between two visible characters. */
    cursor = 0;
    /** The other end of the selection. Equal to the cursor when nothing is selected. */
    anchor = 0;
    maxLength: number;
    readonly multiline: boolean;
    private undoStack: Snapshot[] = [];
    private redoStack: Snapshot[] = [];
    private typing = false;

    constructor(multiline = false, maxLength = Infinity) {
        this.multiline = multiline;
        this.maxLength = maxLength;
    }

    /** Replaces everything and forgets the history. */
    set(text: string): void {
        this.text = this.clean(text);
        this.cursor = this.multiline ? 0 : this.text.length;
        this.anchor = this.cursor;
        this.undoStack = [];
        this.redoStack = [];
        this.typing = false;
    }

    get selection(): { from: number; to: number } {
        return { from: Math.min(this.cursor, this.anchor), to: Math.max(this.cursor, this.anchor) };
    }

    get selected(): string {
        const { from, to } = this.selection;
        return this.text.slice(from, to);
    }

    // Control characters have no place in a field. Line breaks become spaces where there is only one line
    private clean(text: string): string {
        const lines = text.replace(/\r\n?/g, '\n').replace(/\t/g, this.multiline ? '    ' : ' ');

        return (this.multiline ? lines : lines.replace(/\n+/g, ' ')).replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g, '');
    }

    private snapshot(): Snapshot {
        return { text: this.text, cursor: this.cursor, anchor: this.anchor };
    }

    private remember(typing: boolean): void {
        if (!(typing && this.typing)) {
            this.undoStack.push(this.snapshot());
            this.undoStack.splice(0, this.undoStack.length - MAX_UNDO);
        }
        this.typing = typing;
        this.redoStack = [];
    }

    private replace(from: number, to: number, text: string): void {
        this.text = this.text.slice(0, from) + text + this.text.slice(to);
        this.cursor = from + text.length;
        this.anchor = this.cursor;
    }

    /** Inserts text at the cursor in place of the selection. Returns false when nothing fits. */
    insert(text: string): boolean {
        const { from, to } = this.selection;
        const room = this.maxLength - (this.text.length - (to - from));
        const cleaned = this.clean(text);
        const added = cleaned.length > room ? this.cut(cleaned, room) : cleaned;
        if (!added) {
            return false;
        }
        // Letters typed one after another are undone together, word by word
        this.remember(text.length === 1 && text !== ' ' && from === to);
        this.replace(from, to, added);
        return true;
    }

    private cut(text: string, length: number): string {
        let result = '';
        for (const { segment } of graphemes.segment(text)) {
            if (result.length + segment.length > length) {
                break;
            }
            result += segment;
        }
        return result;
    }

    private before(position: number): number {
        if (position <= 0) {
            return 0;
        }
        const start = Math.max(0, position - 64);
        return graphemes.segment(this.text.slice(start, position)).containing(position - start - 1)!.index + start;
    }

    private after(position: number): number {
        const next = graphemes.segment(this.text.slice(position, position + 64)).containing(0);
        return next ? position + next.segment.length : this.text.length;
    }

    private wordBefore(position: number): number {
        const match = /[\p{L}\p{N}_]+[^\p{L}\p{N}_]*$|[^\p{L}\p{N}_]+$/u.exec(this.text.slice(0, position));
        return match ? match.index : 0;
    }

    private wordAfter(position: number): number {
        const match = /^[^\p{L}\p{N}_]*[\p{L}\p{N}_]+|^[^\p{L}\p{N}_]+/u.exec(this.text.slice(position));
        return match ? position + match[0].length : this.text.length;
    }

    /** Deletes the selection, or the character or word before (-1) or after (1) the cursor. */
    delete(direction: 1 | -1, word = false): boolean {
        let { from, to } = this.selection;
        if (from === to) {
            if (direction < 0) {
                from = word ? this.wordBefore(from) : this.before(from);
            } else {
                to = word ? this.wordAfter(to) : this.after(to);
            }
        }
        if (from === to) {
            return false;
        }
        this.remember(false);
        this.replace(from, to, '');
        return true;
    }

    /** Moves the cursor, and with `select` leaves the other end of the selection where it is. */
    moveTo(position: number, select = false): void {
        this.cursor = clamp(position, 0, this.text.length);
        if (!select) {
            this.anchor = this.cursor;
        }
        this.typing = false;
    }

    /** Moves by one character or word. Without `select`, an existing selection collapses first. */
    move(direction: 1 | -1, word = false, select = false): void {
        const { from, to } = this.selection;
        if (from !== to && !select && !word) {
            this.moveTo(direction < 0 ? from : to);
            return;
        }
        const { cursor } = this;
        const target = direction < 0 ? (word ? this.wordBefore(cursor) : this.before(cursor)) : word ? this.wordAfter(cursor) : this.after(cursor);
        this.moveTo(target, select);
    }

    selectAll(): void {
        this.anchor = 0;
        this.cursor = this.text.length;
        this.typing = false;
    }

    selectWord(position: number): void {
        const isWord = (char: string | undefined): boolean => char !== undefined && /[\p{L}\p{N}_]/u.test(char);
        let [from, to] = [position, position];
        while (from > 0 && isWord(this.text[from - 1])) {
            from--;
        }
        while (to < this.text.length && isWord(this.text[to])) {
            to++;
        }
        this.anchor = from;
        this.cursor = to;
    }

    private step(source: Snapshot[], target: Snapshot[]): boolean {
        const state = source.pop();
        if (!state) {
            return false;
        }
        target.push(this.snapshot());
        Object.assign(this, state);
        this.typing = false;
        return true;
    }

    undo(): boolean {
        return this.step(this.undoStack, this.redoStack);
    }

    redo(): boolean {
        return this.step(this.redoStack, this.undoStack);
    }
}
