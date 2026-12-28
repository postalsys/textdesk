import { Application, cm, Grid, key, loadForm, LogView, MenuBar } from 'textdesk';
import type { TokenForm } from './token.form.ts';

class Tokens extends Application {
    log = new LogView({ title: 'Tokens' });
    override main = new Grid({ panels: { log: this.log } });
    override menu = new MenuBar().sub('~T~oken', menu =>
        menu.item('~N~ew...', 'token.new', key.F2).item('E~x~it', cm.quit, key.AltX)
    );
    override commands = { 'token.new': () => this.newToken() };

    // #region form
    async newToken(): Promise<void> {
        const form = await loadForm<TokenForm>(
            new URL('./token.form.json', import.meta.url)
        );
        form.values = { description: 'Nightly backup', scope: 'api' };

        if ((await this.desktop.exec(form)) === cm.ok) {
            // description, account, scope and log, with their types
            const { description, scope } = form.values;
            this.log.append(`${description}: ${scope}`);
        }
    }
    // #endregion
}

await new Tokens().run();
