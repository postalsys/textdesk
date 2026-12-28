import { Application, cm, Grid, key, Menu, MenuBar, StatusLine, Table } from 'textdesk';

class Accounts extends Application {
    paused = false;
    showIdle = true;

    // #region context-menu
    accounts = new Table({
        title: 'Accounts',
        columns: ['Account', 'State'],
        rows: [
            ['liis@example.com', 'connected'],
            ['mari@example.com', 'connected'],
            ['juri@example.com', 'failing']
        ],
        contextMenu: new Menu()
            .item('~O~pen', 'account.open')
            .item('~R~econnect', 'account.reconnect')
            .line()
            .item('~D~elete...', 'account.delete')
    });
    // #endregion

    override main = new Grid({ panels: { accounts: this.accounts } });

    // #region menu
    override menu = new MenuBar()
        .sub('~F~ile', menu =>
            menu
                .item('~O~pen...', 'file.open', key.F3, {
                    help: 'Opens a list of accounts'
                })
                .sub('Open ~r~ecent', recent =>
                    recent
                        .item('~1~ team.json', 'file.read', '', { data: 'team.json' })
                        .item('~2~ test.json', 'file.read', '', { data: 'test.json' })
                )
                .line()
                .item('E~x~it', cm.quit, key.AltX)
        )
        .sub('~A~ccount', menu =>
            menu
                .item('~N~ew...', 'account.new', key.CtrlN)
                .item('~D~elete...', 'account.delete', key.F8, {
                    help: 'Deletes the highlighted account'
                })
                .line()
                .item('Show ~i~dle accounts', 'toggleIdle', '', {
                    checked: () => this.showIdle
                })
                .item('~R~esume all', 'resume', '', { enabled: () => this.paused })
        )
        .sub('~H~elp', menu => menu.item('~K~eys', cm.help, key.F1));
    // #endregion

    // #region status
    override status = new StatusLine()
        .item('~F1~ Help', cm.help)
        .item('~F3~ Open', 'file.open')
        .item('~F8~ Delete', 'account.delete')
        .item('~F10~ Menu', cm.menu);
    // #endregion

    override commands = {
        toggleIdle: () => {
            this.showIdle = !this.showIdle;
        }
    };
}

await new Accounts().run();
