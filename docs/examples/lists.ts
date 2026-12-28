import { Application, Grid, List, LogView, Table, TextView, Tree } from 'textdesk';

// #region table
interface Account {
    id: string;
    state: 'connected' | 'syncing' | 'failing';
    messages: number;
}

const accounts = new Table<Account>({
    title: 'Accounts',
    columns: [
        { title: 'Account', key: 'id', priority: 2 },
        {
            title: 'State',
            key: 'state',
            priority: 1,
            tone: value =>
                value === 'connected' ? 'good' : value === 'failing' ? 'problem' : 'info'
        },
        {
            title: 'Messages',
            key: 'messages',
            align: 'right',
            format: value => (value as number).toLocaleString('en-US')
        }
    ],
    rows: [
        { id: 'liis@example.com', state: 'connected', messages: 18204 },
        { id: 'mari@example.com', state: 'connected', messages: 9120 },
        { id: 'juri@example.com', state: 'failing', messages: 4087 },
        { id: 'support@example.com', state: 'syncing', messages: 45211 },
        { id: 'sales@example.com', state: 'connected', messages: 12 }
    ],
    sort: '-messages',
    id: 'id',
    command: 'account.open'
});
// #endregion

// #region list
const regions = new List<string>({
    title: 'Regions',
    items: [
        { text: 'Tallinn', value: 'tll', note: '12 ms', tone: 'good' },
        { text: 'Frankfurt', value: 'fra', note: '31 ms', tone: 'good' },
        { text: 'Virginia', value: 'iad', note: '118 ms', tone: 'warning' }
    ],
    onSelect: item => showRegion(item?.value ?? null)
});
// #endregion

// #region tree
const mailboxes = new Tree<string>({
    title: 'Mailboxes',
    nodes: [
        { text: 'INBOX', note: '14' },
        {
            text: 'Projects',
            expanded: true,
            children: [
                {
                    text: 'Console',
                    expanded: true,
                    children: [{ text: 'Design' }, { text: 'Reviews', note: '2' }]
                },
                { text: 'Website' }
            ]
        },
        { text: 'Archive', load: async () => [{ text: '2025' }, { text: '2026' }] }
    ]
});
// #endregion

// #region log
const log = new LogView({ title: 'Log', limit: 10000 });

log.append(
    { time: '12:04:18', source: 'server', text: 'listening on 127.0.0.1:3000' },
    {
        time: '12:04:19',
        source: 'imap',
        text: 'liis@example.com connected',
        tone: 'good'
    },
    {
        time: '12:04:21',
        source: 'imap',
        text: 'juri@example.com: authentication failed',
        tone: 'problem'
    },
    {
        time: '12:04:22',
        source: 'webhooks',
        text: 'retrying in 30 seconds',
        tone: 'warning'
    }
);
// #endregion

// #region text
const notes = new TextView({
    title: 'Release notes',
    text: 'The dashboard keeps the selected account when its data is replaced.\n\nLong lines wrap at the width of the panel, and the text scrolls with the arrow keys, the wheel and the scroll bar.'
});
// #endregion

function showRegion(_region: string | null): void {}

class Lists extends Application {
    override main = new Grid({
        panels: { accounts, regions, mailboxes, log, notes },
        layouts: [
            {
                rows: ['accounts', 'regions', 'mailboxes', 'log', 'notes'],
                heights: [9, 7, 10, 7, 8]
            }
        ]
    });
}

await new Lists().run();
