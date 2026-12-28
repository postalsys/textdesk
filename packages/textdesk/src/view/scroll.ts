import { clamp } from '../core/geometry.js';
import type { Attr } from '../term/colors.js';
import type { Canvas } from './canvas.js';

/** Where a scrolling view stands: `position` is the first visible row of `total`, `visible` how many fit. */
export interface ScrollState {
    position: number;
    visible: number;
    total: number;
}

const thumbAt = (state: ScrollState, track: number): number => {
    const range = Math.max(1, state.total - state.visible);
    return clamp(Math.round((state.position / range) * (track - 1)), 0, track - 1);
};

/** Draws a vertical scroll bar. */
export function drawScrollBar(canvas: Canvas, x: number, y: number, height: number, state: ScrollState, attr: Attr = canvas.colors.scroll): void {
    if (height < 3) {
        return;
    }
    canvas.put(x, y, '▲', attr);
    canvas.fill(x, y + 1, 1, height - 2, attr, '▒');
    canvas.put(x, y + 1 + thumbAt(state, height - 2), '■', attr);
    canvas.put(x, y + height - 1, '▼', attr);
}

/** The new position after a click or drag at `row` of a scroll bar with this height. */
export function scrollBarTarget(row: number, height: number, state: ScrollState, dragging: boolean): number {
    const last = Math.max(0, state.total - state.visible);
    const track = height - 2;
    if (dragging) {
        return clamp(Math.round(((row - 1) / Math.max(1, track - 1)) * last), 0, last);
    }
    if (row <= 0) {
        return clamp(state.position - 1, 0, last);
    }
    if (row >= height - 1) {
        return clamp(state.position + 1, 0, last);
    }
    const thumb = thumbAt(state, track);
    if (row - 1 === thumb) {
        return state.position;
    }
    return clamp(state.position + (row - 1 < thumb ? -1 : 1) * Math.max(1, state.visible - 1), 0, last);
}
