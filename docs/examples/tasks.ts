import {
    Application,
    cm,
    Grid,
    key,
    List,
    MenuBar,
    messageBox,
    StatusLine,
    TextView,
    type TextLine
} from 'textdesk';

const EFFECTS: Record<string, readonly (string | TextLine)[]> = {
    password: [
        { text: 'What it does', heading: true },
        { text: 'Sets a new password and ends every open session.', indent: 2 },
        '',
        { text: 'The server', heading: true },
        { text: 'Can keep running.', indent: 2, tone: 'good' }
    ],
    start: [
        { text: 'What it does', heading: true },
        { text: 'Starts the three accounts that are paused.', indent: 2 }
    ],
    remove: [
        { text: 'What it does', heading: true },
        {
            text: 'Removes every account. Not possible while the server runs.',
            indent: 2,
            tone: 'problem'
        }
    ]
};

class Tasks extends Application {
    effects = new TextView({ title: 'Effects' });

    // #region groups
    tasks = new List<string>({
        title: 'Tasks',
        items: [
            { text: 'Sign-in', heading: true },
            { text: '  Reset the password', value: 'password' },
            { text: '', heading: true },
            { text: 'Accounts', heading: true },
            {
                text: '  Start paused accounts',
                value: 'start',
                note: ' 3 ',
                noteTone: 'warning'
            },
            { text: '  Remove all accounts', value: 'remove', disabled: true }
        ],
        onSelect: item => this.show(item?.value),
        command: 'run'
    });
    // #endregion

    override main = new Grid({
        panels: { tasks: this.tasks, effects: this.effects },
        layouts: [
            { minWidth: 60, rows: ['tasks effects'] },
            { rows: ['tasks', 'effects'] }
        ]
    });

    override menu = new MenuBar().sub('~F~ile', menu =>
        menu.item('E~x~it', cm.quit, key.AltX)
    );
    override status = new StatusLine()
        .item('~Enter~ Run', 'run')
        .item('~F10~ Menu', cm.menu);
    override commands = {
        run: () => messageBox(this, `This example does not run "${this.tasks.value}".`)
    };

    override onStart(): void {
        // #region badges
        this.menu!.badges = [
            { text: 'redis.example.com' },
            { text: 'running', tone: 'good' }
        ];
        // #endregion
        this.show(this.tasks.value ?? undefined);
    }

    show(task: string | undefined): void {
        this.effects.content = EFFECTS[task ?? ''] ?? [];
    }
}

await new Tasks().run();
