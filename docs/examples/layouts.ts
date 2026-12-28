import { Application, BarList, Columns, Gauge, Grid, Table } from 'textdesk';

const wave = (length: number): number[] =>
    Array.from({ length }, (_, i) =>
        Math.round(50 + 35 * Math.sin(i / 4) + 12 * Math.sin(i / 1.7))
    );

class Layouts extends Application {
    accounts = new BarList({
        title: 'Accounts',
        data: { connected: 412, syncing: 9, failing: 14 }
    });
    messages = new Columns({ title: 'New messages', data: wave(48) });
    memory = new Gauge({ title: 'Memory', data: { value: 48 } });
    queues = new Table({
        title: 'Queues',
        columns: ['Queue', { title: 'Waiting', align: 'right' }],
        rows: [
            ['webhooks', 128],
            ['submit', 17],
            ['export', 2]
        ]
    });

    // #region grid
    override main = new Grid({
        panels: {
            accounts: this.accounts,
            messages: this.messages,
            memory: this.memory,
            queues: this.queues
        },
        layouts: [
            {
                minWidth: 76,
                columns: ['2fr', '3fr'],
                heights: ['1fr', 3, 7],
                rows: ['accounts messages', 'memory   messages', 'queues   queues']
            },
            {
                heights: [6, 3, '1fr'],
                rows: ['accounts', 'memory', 'queues']
            }
        ]
    });
    // #endregion
}

await new Layouts().run();
