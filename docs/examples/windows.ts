import {
    Application,
    cm,
    Columns,
    Grid,
    key,
    LogView,
    MenuBar,
    StatusLine,
    TextView,
    Window
} from 'textdesk';

const wave = (length: number): number[] =>
    Array.from({ length }, (_, i) =>
        Math.round(50 + 35 * Math.sin(i / 4) + 12 * Math.sin(i / 1.7))
    );

class Windows extends Application {
    override main = new Grid({
        panels: { messages: new Columns({ title: 'New messages', data: wave(70) }) }
    });

    override menu = new MenuBar().sub('~W~indow', menu =>
        menu
            .item('~N~otes', 'notes', key.F2)
            .item('~L~og', 'log', key.F3)
            .line()
            .item('~T~ile', cm.tile)
            .item('C~a~scade', cm.cascade)
            .item('~M~ove with keys', cm.move, key.CtrlF5)
            .item('~C~lose', cm.close, key.AltF3)
    );

    override status = new StatusLine()
        .item('~F2~ Notes', 'notes')
        .item('~F3~ Log', 'log')
        .item('~F6~ Next', cm.next)
        .item('~F10~ Menu', cm.menu);

    override commands = {
        // #region open
        notes: () => {
            const window = new Window({
                title: 'Notes',
                x: 4,
                y: 2,
                width: 42,
                height: 11
            });
            window.setContent(
                new TextView({
                    text: 'Drag the title to move a window, and its lower right corner to resize it.'
                })
            );
            this.desktop.open(window);
        },
        // #endregion
        log: () => {
            const window = new Window({
                title: 'Log',
                x: 32,
                y: 7,
                width: 44,
                height: 10
            });
            window.setContent(
                new LogView({
                    lines: [
                        '12:04:18 listening on port 3000',
                        '12:04:19 liis@example.com connected'
                    ]
                })
            );
            this.desktop.open(window);
        }
    };
}

await new Windows().run();
