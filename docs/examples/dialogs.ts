import {
    Application,
    Button,
    cm,
    confirmBox,
    Dialog,
    fileDialog,
    Grid,
    Input,
    inputBox,
    key,
    Label,
    LogView,
    Memo,
    MenuBar,
    messageBox,
    progressBox,
    typedConfirm
} from 'textdesk';

class Dialogs extends Application {
    log = new LogView({ title: 'Answers' });
    override main = new Grid({ panels: { log: this.log } });

    override menu = new MenuBar().sub('~D~ialogs', menu =>
        menu
            .item('~M~essage', 'message', key.F1)
            .item('~C~onfirm', 'confirm', key.F2)
            .item('~I~nput', 'input', key.F3)
            .item('~T~yped confirmation', 'typed', key.F4)
            .item('~P~rogress', 'progress', key.F6)
            .item('~F~ile', 'file', key.F8)
            .item('~O~wn dialog', 'own', key.F9)
    );

    override commands = {
        // #region message
        message: async () => {
            const answer = await messageBox(this, 'The export is ready. Open it now?', {
                title: 'Export',
                buttons: [
                    ['~O~pen', 'open'],
                    ['~L~ater', cm.cancel]
                ]
            });
            this.note(`chose ${answer}`);
        },
        // #endregion
        // #region confirm
        confirm: async () => {
            if (await confirmBox(this, 'Delete the account juri@example.com?')) {
                this.note('deleted');
            }
        },
        // #endregion
        // #region input
        input: async () => {
            const name = await inputBox(this, '~N~ame of the account', {
                title: 'New account',
                required: true,
                maxLength: 40
            });
            if (name !== null) {
                this.note(`created ${name}`);
            }
        },
        // #endregion
        // #region typed
        typed: async () => {
            const sure = await typedConfirm(
                this,
                'All stored credentials are encrypted again with the new secret. This can not be undone.',
                {
                    word: 'CHANGE',
                    button: '~C~hange the secret'
                }
            );
            this.note(sure ? 'changed' : 'left as it was');
        },
        // #endregion
        // #region progress
        progress: async () => {
            const count = await progressBox(
                this,
                async (report, signal) => {
                    let done = 0;
                    while (done < 200 && !signal.aborted) {
                        await exportRecord(done);
                        done++;
                        report({ value: done / 200, text: `${done} of 200 accounts` });
                    }
                    return done;
                },
                { title: 'Export' }
            );
            this.note(`${count} accounts exported`);
        },
        // #endregion
        // #region file
        file: async () => {
            const file = await fileDialog(this, { pattern: '*.json' });
            if (file) {
                this.note(`opened ${file}`);
            }
        },
        // #endregion
        own: () => this.addNote()
    };

    // #region own
    async addNote(): Promise<void> {
        const dialog = new Dialog({
            title: 'New note',
            width: 48,
            height: 14,
            resizable: true
        });
        const title = new Input({ name: 'title', label: '~T~itle', required: true });
        const text = new Memo({ name: 'text', label: 'Te~x~t' });

        dialog.add(new Label('~T~itle', title), 3, 2);
        dialog.add(title, 10, 2, 34, 1).anchor = ['left', 'right'];
        dialog.add(new Label('Te~x~t', text), 3, 4);
        dialog.add(text, 10, 4, 34, 5).anchor = ['left', 'right', 'top', 'bottom'];

        const buttons = [
            new Button('O~K~', cm.ok, { default: true }),
            new Button('Cancel', cm.cancel)
        ];
        for (const button of dialog.addButtons(10, buttons)) {
            button.anchor = ['bottom'];
        }

        if ((await this.desktop.exec(dialog)) === cm.ok) {
            this.note(`${title.value}: ${text.value}`);
        }
    }
    // #endregion

    note(text: string): void {
        this.log.append(text);
    }
}

async function exportRecord(index: number): Promise<void> {
    // The work of the example stops here, so that there is something to see
    await new Promise(resolve => setTimeout(resolve, index < 128 ? 1 : 3600000));
}

await new Dialogs().run();
