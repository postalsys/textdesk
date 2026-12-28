import {
    Application,
    Button,
    CheckBox,
    CheckGroup,
    cm,
    ComboBox,
    Dialog,
    Grid,
    GroupBox,
    Input,
    key,
    Label,
    List,
    Memo,
    MenuBar,
    ProgressBar,
    RadioGroup,
    StaticText,
    TextView
} from 'textdesk';

class Controls extends Application {
    override main = new Grid({ panels: { text: new TextView({ title: 'Controls' }) } });
    override menu = new MenuBar().sub('~D~ialogs', menu =>
        menu
            .item('~T~ext fields', 'fields', key.F1)
            .item('~C~hoices', 'choices', key.F2)
            .item('~L~abels and buttons', 'labels', key.F3)
    );

    override commands = {
        fields: () => this.fields(),
        choices: () => this.choices(),
        labels: () => this.labels()
    };

    async fields(): Promise<void> {
        const dialog = new Dialog({ title: 'Mail server', width: 56, height: 16 });
        // #region input
        const host = new Input({
            name: 'host',
            label: '~H~ost',
            required: true,
            history: ['imap.example.com', 'mail.example.org']
        });
        const port = new Input({
            name: 'port',
            label: '~P~ort',
            kind: 'integer',
            min: 1,
            max: 65535,
            value: '993'
        });
        const email = new Input({
            name: 'email',
            label: '~E~mail',
            kind: 'email',
            placeholder: 'name@example.com'
        });
        const password = new Input({
            name: 'password',
            label: 'Pass~w~ord',
            password: true,
            minLength: 8
        });
        // #endregion
        // #region memo
        const notes = new Memo({
            name: 'notes',
            label: '~N~otes',
            value: 'Moved to the new server in March.\nAsk Liis before changing the password.'
        });
        // #endregion
        [host, port, email, password].forEach((input, i) => {
            dialog.add(new Label(input.label, input), 3, 2 + i);
            dialog.add(input, 14, 2 + i, input === port ? 9 : 38, 1);
        });
        dialog.add(new Label('~N~otes', notes), 3, 7);
        dialog.add(notes, 14, 7, 38, 4);
        host.value = 'imap.example.com';
        password.value = 'example-password';
        dialog.addButtons(12, [
            new Button('O~K~', cm.ok, { default: true }),
            new Button('Cancel', cm.cancel)
        ]);
        await this.desktop.exec(dialog);
    }

    async choices(): Promise<void> {
        const dialog = new Dialog({ title: 'Export', width: 62, height: 18 });
        // #region check-group
        const include = new CheckGroup({
            name: 'include',
            label: '~I~nclude',
            options: [
                '~A~ccounts',
                '~S~ettings',
                { label: 'Access ~t~okens', value: 'tokens' }
            ],
            value: ['Accounts', 'tokens']
        });
        // #endregion
        // #region radio-group
        const format = new RadioGroup({
            name: 'format',
            label: '~F~ormat',
            options: [
                { label: '~E~ncrypted', value: 'encrypted' },
                { label: '~R~eadable JSON', value: 'json' }
            ],
            value: 'encrypted'
        });
        // #endregion
        // #region combo-box
        const compression = new ComboBox({
            name: 'compression',
            label: '~C~ompression',
            options: ['None', 'gzip', 'zstd'],
            value: 'zstd'
        });
        // #endregion
        // #region check-box
        const checksum = new CheckBox({
            name: 'checksum',
            label: 'Write a chec~k~sum',
            value: true
        });
        // #endregion
        // #region list
        const target = new List<string>({
            name: 'target',
            label: 'Ta~r~get',
            items: ['Local file', 'Backup server', 'Object storage', 'Standard output']
        });
        // #endregion
        dialog.add(new Label('~I~nclude', include), 3, 2);
        dialog.add(include, 3, 3, 26, 3);
        dialog.add(new Label('~F~ormat', format), 32, 2);
        dialog.add(format, 32, 3, 26, 2);
        dialog.add(new Label('~C~ompression', compression), 3, 8);
        dialog.add(compression, 3, 9, 26, 1);
        dialog.add(new Label('Ta~r~get', target), 32, 8);
        dialog.add(target, 32, 9, 26, 4);
        dialog.add(checksum, 3, 11, 26, 1);
        dialog.addButtons(14, [
            new Button('O~K~', cm.ok, { default: true }),
            new Button('Cancel', cm.cancel)
        ]);
        await this.desktop.exec(dialog);
    }

    async labels(): Promise<void> {
        const dialog = new Dialog({ title: 'Update', width: 52, height: 16 });
        // #region static-text
        const text = new StaticText(
            'Version 2.1 is ready to install. The service restarts when the download has finished.'
        );
        const warning = new StaticText('Two accounts are syncing', { tone: 'warning' });
        // #endregion
        // #region group-box
        const group = new GroupBox('Download');
        // #endregion
        // #region progress-bar
        const progress = new ProgressBar({ value: 0.64 });
        // #endregion
        // #region button
        const install = new Button('~I~nstall', 'install', { default: true });
        const details = new Button('~D~etails', '', {
            onPress: () => this.setHint('Version 2.1 fixes two bugs')
        });
        // #endregion
        dialog.add(text, 3, 2, 46, 2);
        dialog.add(warning, 3, 5, 46, 1);
        dialog.add(group, 3, 7, 46, 4);
        dialog.add(progress, 5, 8, 42, 1);
        dialog.addButtons(12, [install, details, new Button('Cancel', cm.cancel)]);
        await this.desktop.exec(dialog.startAt(install));
    }
}

await new Controls().run();
