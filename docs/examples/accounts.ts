import {
    Application,
    cm,
    confirmBox,
    Grid,
    key,
    MenuBar,
    StatusLine,
    Table,
    type ApplicationOptions
} from 'textdesk';

export interface Account {
    id: string;
    state: 'connected' | 'paused';
}

export class AccountList extends Application {
    accounts = new Table<Account>({
        title: 'Accounts',
        columns: [
            { title: 'Account', key: 'id' },
            { title: 'State', key: 'state' }
        ],
        id: 'id',
        onSelect: () => this.updateCommands()
    });
    override main = new Grid({ panels: { accounts: this.accounts } });
    override menu = new MenuBar().sub('~A~ccount', menu =>
        menu.item('~P~ause...', 'account.pause', key.F8).item('E~x~it', cm.quit, key.AltX)
    );
    override status = new StatusLine().item('~F8~ Pause', 'account.pause');
    override commands = { 'account.pause': () => this.pause() };

    constructor(rows: readonly Account[], options: ApplicationOptions = {}) {
        super(options);
        this.accounts.rows = rows;
    }

    override onStart(): void {
        this.updateCommands();
    }

    updateCommands(): void {
        this.setEnabled('account.pause', this.accounts.selected?.state === 'connected');
    }

    async pause(): Promise<void> {
        const account = this.accounts.selected;
        if (account && (await confirmBox(this, `Pause ${account.id}?`))) {
            this.accounts.rows = this.accounts.rows.map(row =>
                row === account ? { ...row, state: 'paused' } : row
            );
            this.updateCommands();
        }
    }
}
