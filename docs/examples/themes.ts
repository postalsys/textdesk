import {
    Application,
    BarList,
    Button,
    cm,
    Color,
    Dialog,
    Grid,
    Label,
    Input,
    MenuBar,
    StatusLine,
    Table,
    borlandTheme,
    themes
} from 'textdesk';

// #region own-theme
const colors = [...borlandTheme.colors];
colors[Color.blue] = '#1C2B3A';
colors[Color.cyan] = '#2F6F7E';

themes.night = { ...borlandTheme, name: 'night', colors };
// #endregion

class Themes extends Application {
    override main = new Grid({
        panels: {
            accounts: new BarList({
                title: 'Accounts',
                data: [
                    { label: 'connected', value: 412, tone: 'good' },
                    { label: 'syncing', value: 96, tone: 'info' },
                    { label: 'failing', value: 14, tone: 'problem' }
                ]
            }),
            queues: new Table({
                title: 'Queues',
                columns: ['Queue', { title: 'Waiting', align: 'right' }],
                rows: [
                    ['webhooks', 128],
                    ['submit', 17],
                    ['export', 2]
                ]
            })
        },
        layouts: [{ rows: ['accounts queues'] }]
    });
    override menu = new MenuBar()
        .sub('~F~ile', menu => menu.item('E~x~it', cm.quit))
        .sub('~O~ptions', menu => menu.item('Colour ~t~heme...', cm.theme));
    override status = new StatusLine()
        .item('~F1~ Help', cm.help)
        .item('~F10~ Menu', cm.menu);

    override async onStart(): Promise<void> {
        const dialog = new Dialog({ title: 'New account', width: 40, height: 8 });
        const name = new Input({ value: 'liis@example.com' });
        dialog.add(new Label('~N~ame', name), 3, 2);
        dialog.add(name, 9, 2, 27, 1);
        dialog.addButtons(4, [
            new Button('O~K~', cm.ok, { default: true }),
            new Button('Cancel', cm.cancel)
        ]);
        await this.desktop.exec(dialog);
    }
}

await new Themes({ theme: process.argv[2] ?? 'borland' }).run();
