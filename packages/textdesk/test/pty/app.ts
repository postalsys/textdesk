// A small application for the pseudo-terminal tests. The first argument chooses how it ends.
import { Application, BarList, cm, Grid, key, MenuBar, messageBox, StatusLine } from '../../src/index.js';

const mode = process.argv[2] ?? '';

class Small extends Application {
    bars = new BarList({ title: 'Accounts', data: { connected: 412, 'võru 漢字': 14 } });
    override main = new Grid({ panels: { bars: this.bars } });
    override menu = new MenuBar().sub('~F~ile', menu => menu.item('~M~essage', 'message').item('E~x~it', cm.quit, key.AltX));
    override status = new StatusLine().item('~F10~ Menu', cm.menu);
    override commands = {
        message: () => messageBox(this, 'Hello from a real terminal')
    };

    override onStart(): void {
        this.bars.title = `Accounts ${JSON.stringify(this.capabilities)}`;
        if (mode === 'throw') {
            this.after(50, () => {
                throw new Error('thrown on purpose');
            });
        }
        if (mode === 'outside') {
            // An error that the application can not see, as from a library
            setTimeout(() => {
                throw new Error('thrown outside');
            }, 50);
        }
        if (mode === 'exit') {
            setTimeout(() => process.exit(3), 50);
        }
    }
}

const result = await new Small({ title: 'Small' }).run();
console.log(`ended ${String(result)}`);
