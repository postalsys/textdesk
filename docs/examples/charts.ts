import {
    Application,
    BarList,
    BigNumber,
    Columns,
    Gauge,
    Grid,
    Sparkline
} from 'textdesk';

const wave = (length: number): number[] =>
    Array.from({ length }, (_, i) =>
        Math.round(50 + 35 * Math.sin(i / 4) + 12 * Math.sin(i / 1.7))
    );

// #region bar-list
const accounts = new BarList({
    title: 'Accounts',
    data: [
        { label: 'connected', value: 412, tone: 'good' },
        { label: 'syncing', value: 96, tone: 'info' },
        { label: 'failing', value: 14, tone: 'problem' }
    ]
});
// #endregion

// #region columns
const messages = new Columns({
    title: 'New messages',
    data: wave(24),
    label: index => String(index).padStart(2, '0'),
    labelStep: 6,
    summary: data => `${data.reduce((a, b) => a + b, 0)} today`,
    toneOf: value => (value > 85 ? 'warning' : null)
});
// #endregion

// #region sparkline
const load = new Sparkline({
    title: 'Load',
    data: wave(80),
    format: value => `${value}%`
});
// #endregion

// #region gauge
const space = new Gauge({
    title: 'Resources',
    data: [
        { label: 'Memory', value: 48 },
        { label: 'Disk', value: 420, max: 512, text: '420 of 512 GB' },
        { label: 'Queue', value: 95 },
        { label: 'Uptime', text: '12 days' }
    ]
});
// #endregion

// #region big-number
const total = new BigNumber({
    title: 'Today',
    data: { value: 1284, label: 'messages', note: '12% more than yesterday' }
});
// #endregion

class Charts extends Application {
    override main = new Grid({
        panels: { accounts, messages, load, space, total },
        layouts: [
            {
                rows: ['accounts', 'messages', 'load', 'space', 'total'],
                heights: [8, 14, 4, 6, 8]
            }
        ]
    });
}

await new Charts().run();
