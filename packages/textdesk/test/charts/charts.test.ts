import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
    BarList,
    BigNumber,
    Canvas,
    Color,
    Columns,
    foreground,
    Gauge,
    ProgressBar,
    ScreenBuffer,
    shortNumber,
    Sparkline,
    themes,
    type View
} from '../../src/index.js';

/** Draws one view alone and returns its rows. */
function draw(view: View, width: number, height: number, theme = themes.borland!): { rows: string[]; buffer: ScreenBuffer } {
    const buffer = new ScreenBuffer(width, height);
    const area = { x: 0, y: 0, width, height };
    view.setBounds(0, 0, width, height);
    view.draw(new Canvas(buffer, area, area, theme, 'blue'));
    return { rows: buffer.toString().split('\n'), buffer };
}

describe('Charts', () => {
    it('draw bars in steps of an eighth of a cell', () => {
        const { rows } = draw(new BarList({ data: { a: 100, b: 50, c: 1, d: 0 } }), 20, 4);
        assert.deepEqual(rows, [' a ████████████ 100', ' b ██████        50', ' c ▏              1', ' d                0']);
    });

    it('keep the numbers when there is no room for bars', () => {
        const { rows } = draw(new BarList({ data: { connected: 412 } }), 12, 1);
        assert.match(rows[0]!, /^ conn.*412$/);
    });

    it('scroll a list that is too long', () => {
        const bars = new BarList({ data: Object.fromEntries(Array.from({ length: 20 }, (_, i) => [`n${i}`, i])) });
        assert.match(draw(bars, 20, 5).rows[0]!, /n0 /);
        bars.scrollTo(99);
        assert.match(draw(bars, 20, 5).rows[4]!, /n19 /);
        assert.deepEqual(bars.getScroll(), { position: 15, visible: 5, total: 20 });
    });

    it('draw columns with labels and a summary, and the latest values when there are too many', () => {
        const columns = new Columns({ data: [1, 2, 4, 8], label: i => String(i), summary: 'total' });
        const { rows } = draw(columns, 10, 8);
        assert.equal(rows[0], ' total');
        assert.equal(rows[2], '       █');
        assert.equal(rows[6], ' ▅ █ █ █');
        const many = draw(new Columns({ data: Array.from({ length: 100 }, (_, i) => (i === 99 ? 1 : 0)) }), 12, 2);
        assert.equal(many.rows[1], '          █');
    });

    it('give a few values columns of a sensible width', () => {
        const { rows } = draw(new Columns({ data: [5, 5] }), 60, 3);
        assert.equal(rows[0], `${' '.repeat(43)}███████ ███████`);
    });

    it('color a gauge by its share, and show notes between', () => {
        const gauge = new Gauge({
            data: [
                { label: 'Low', value: 10 },
                { label: 'High', value: 95 },
                { label: 'Half', value: 80 },
                { label: 'Limit', text: '4 GB' }
            ]
        });
        const { rows, buffer } = draw(gauge, 30, 4);
        assert.match(rows[0]!, /^ Low {2}██░+ 10%$/);
        assert.match(rows[3]!, /^ Limit +4 GB$/);
        const tones = [0, 1, 2].map(y => buffer.attrAt(7, y) & 15);
        assert.deepEqual(tones, [10, 12, 14]);
    });

    it('draw a big number where it fits, and plain text elsewhere', () => {
        const number = new BigNumber({ data: { value: 42, label: 'open' } });
        assert.ok(draw(number, 20, 6).rows.some(row => row.includes('█ █ ▀▀█')));
        assert.ok(draw(number, 20, 2).rows.some(row => row.includes('42')));
        assert.ok(draw(new BigNumber({ data: 'ok' }), 20, 6).rows.some(row => row.includes('ok')));
    });

    it('draw a big number in its tone, and that of the data first', () => {
        const colorOf = (number: BigNumber): number => foreground(draw(number, 20, 1).buffer.attrAt(9, 0));
        assert.equal(colorOf(new BigNumber({ data: 42 })), Color.white);
        assert.equal(colorOf(new BigNumber({ data: 42, tone: 'problem' })), Color.lightRed);
        assert.equal(colorOf(new BigNumber({ data: { value: 42, tone: 'good' }, tone: 'problem' })), Color.lightGreen);
    });

    it('survive empty, negative and broken data in every size', () => {
        const views = [
            new BarList(),
            new BarList({ data: { a: -5, b: NaN } }),
            new BarList({ data: { a: 0 } }),
            new Columns(),
            new Columns({ data: [-1, NaN, Infinity], label: String }),
            new Gauge(),
            new Gauge({ data: { value: NaN, max: 0 } }),
            new Sparkline(),
            new Sparkline({ data: [0, 0, 0] }),
            new BigNumber(),
            new ProgressBar({ value: null }),
            new ProgressBar({ value: 2 })
        ];
        for (const view of views) {
            for (let width = 0; width < 40; width += 3) {
                for (let height = 0; height < 8; height++) {
                    draw(view, width, height);
                }
            }
        }
    });

    it('look sensible in every theme', () => {
        for (const theme of Object.values(themes)) {
            const { buffer } = draw(new BarList({ data: { a: 1 } }), 20, 1, theme);
            const attr = buffer.attrAt(5, 0);
            assert.notEqual(attr & 15, attr >> 4, theme.name);
        }
    });

    it('shorten numbers', () => {
        assert.deepEqual([0, 999, 1284, 12345, 1.5e6, 2.25e9, 0.123, -45000].map(shortNumber), ['0', '999', '1,284', '12.3k', '1.5M', '2.3G', '0.12', '-45k']);
    });
});
