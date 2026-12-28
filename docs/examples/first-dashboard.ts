import {
    Application,
    BarList,
    cm,
    Columns,
    Grid,
    key,
    MenuBar,
    messageBox,
    StatusLine,
    Table
} from 'textdesk';

// Stands in for a database or an API
let hour = 0;
const loadStats = async () => {
    hour++;
    return {
        accounts: { connected: 412, syncing: 9, failing: 14 },
        messages: Math.round(600 + 380 * Math.sin(hour / 4) + 120 * Math.sin(hour / 1.7)),
        queues: [
            { queue: 'webhooks', waiting: 128, failed: 3 },
            { queue: 'submit', waiting: 17, failed: 0 },
            { queue: 'export', waiting: 2, failed: 0 }
        ]
    };
};

class Dashboard extends Application {
    accounts = new BarList({ title: 'Accounts' });
    messages = new Columns({
        title: 'New messages',
        summary: data => `${data.at(-1) ?? 0} in the last hour`
    });
    queues = new Table({
        title: 'Queues',
        columns: [
            'Queue',
            { title: 'Waiting', align: 'right' },
            { title: 'Failed', align: 'right' }
        ]
    });

    override main = new Grid({
        panels: { accounts: this.accounts, messages: this.messages, queues: this.queues },
        layouts: [
            {
                minWidth: 72,
                columns: ['2fr', '3fr'],
                rows: ['accounts messages', 'queues messages']
            },
            { rows: ['accounts', 'messages', 'queues'] }
        ]
    });

    override menu = new MenuBar()
        .sub('~F~ile', menu =>
            menu.item('~A~bout...', 'about').line().item('E~x~it', cm.quit, key.AltX)
        )
        .sub('~V~iew', menu =>
            menu
                .item('~R~efresh now', cm.refresh, key.CtrlR)
                .item('~Z~oom panel', cm.zoom, key.F5)
        );

    override status = new StatusLine()
        .item('~F5~ Zoom', cm.zoom)
        .item('~F6~ Next panel', cm.next)
        .item('~F10~ Menu', cm.menu);

    override commands = {
        about: () => messageBox(this, 'My first dashboard', { title: 'About' })
    };

    override onStart(): void {
        this.every(2000, () => this.refresh());
    }

    async refresh(): Promise<void> {
        const stats = await loadStats();
        this.accounts.data = stats.accounts;
        this.messages.data = [...this.messages.data, stats.messages].slice(-48);
        this.queues.data = stats.queues;
    }
}

await new Dashboard({ title: 'My dashboard' }).run();
