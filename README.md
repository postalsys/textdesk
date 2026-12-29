# textdesk

**[Documentation](https://textdesk.postalsys.com/)** | **[Try it live in the browser](https://textdesk.postalsys.com/live)**

A text user interface framework for dashboards and control panels, in the style of Borland Turbo Vision. Written in TypeScript for Node.js, without native code and without runtime dependencies.

![The controls gallery in a terminal](docs/static/img/screenshots/gallery.png)

- **Tiled panels that adapt.** A dashboard can define several layouts, and the one that fits the terminal is used, from 40 x 15 to a full screen.
- **Floating windows and dialogs** with shadows, drop-down menus, a status line, highlighted letters and full mouse support.
- **Charts from block characters:** bars, columns, gauges, sparklines and big numbers, next to tables, trees and logs that follow new lines.
- **Any modern terminal.** The framework asks the terminal what it can do and does not guess from its name. It falls back from 24-bit colours to 256, 16 or none.
- **A visual designer** for dashboards and dialogs, in the package [textdesk-designer](packages/designer).
- **Testable.** A virtual terminal sends keys and clicks and returns the screen as text.

## Install

```
npm install textdesk
```

Node.js 22 or newer, on Linux, macOS or Windows. Both `import` and `require` work.

## A first dashboard

```ts
import { Application, BarList, cm, Columns, Grid, key, MenuBar, messageBox, StatusLine } from 'textdesk';

class Demo extends Application {
    accounts = new BarList({ title: 'Accounts' });
    messages = new Columns({ title: 'New messages' });

    override main = new Grid({
        panels: { accounts: this.accounts, messages: this.messages },
        layouts: [{ minWidth: 100, rows: ['accounts messages'] }, { rows: ['accounts', 'messages'] }]
    });

    override menu = new MenuBar().sub('~F~ile', menu => menu.item('~A~bout...', 'about').line().item('E~x~it', cm.quit, key.AltX));
    override status = new StatusLine().item('~F5~ Zoom', cm.zoom).item('~F6~ Next panel', cm.next).item('~F10~ Menu', cm.menu);

    override commands = {
        about: () => messageBox(this, 'A first dashboard')
    };

    override onStart(): void {
        this.every(2000, async () => {
            this.accounts.data = { connected: 412, syncing: 9, failing: 14 };
            this.messages.data = [...this.messages.data, Math.random() * 100].slice(-60);
        });
    }
}

await new Demo().run();
```

## Documentation

The documentation is at [textdesk.postalsys.com](https://textdesk.postalsys.com/):

- [Your first dashboard](https://textdesk.postalsys.com/docs/getting-started/first-dashboard), step by step
- [Guide](https://textdesk.postalsys.com/docs/guide/application): applications, layouts, commands, menus, windows, dialogs, themes and testing
- [Panels](https://textdesk.postalsys.com/docs/panels/overview) and [controls](https://textdesk.postalsys.com/docs/controls/overview)
- [The designer](https://textdesk.postalsys.com/docs/designer/overview)
- [Terminals](https://textdesk.postalsys.com/docs/deployment/terminals): what is supported, keys that terminals keep for themselves, and settings to change

The [samples](samples) are a system monitor, a log viewer and a gallery of every control. In a checkout, after `npm install` and `npm run build`:

```
node samples/monitor/main.ts
node samples/logs/main.ts /var/log/syslog
node samples/gallery/main.ts
```

`npm run pattern` shows the test pattern.

## License

MIT. All code is written from scratch. Turbo Vision and Borland are names of their respective owners, used here only to describe the style.
