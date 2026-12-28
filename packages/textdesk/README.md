# textdesk

A text user interface framework for dashboards and control panels, in the style of Borland Turbo Vision. Written in TypeScript for Node.js 22 or newer, without native code and without runtime dependencies.

![The controls gallery in a terminal](https://raw.githubusercontent.com/postalsys/textdesk/master/docs/images/gallery.png)

```ts
import { Application, BarList, cm, Grid, StatusLine } from 'textdesk';

class Demo extends Application {
    accounts = new BarList({ title: 'Accounts' });
    override main = new Grid({ panels: { accounts: this.accounts } });
    override status = new StatusLine().item('~Alt+X~ Exit', cm.quit);

    override onStart(): void {
        this.every(2000, () => {
            this.accounts.data = { connected: 412, failing: 14 };
        });
    }
}

await new Demo().run();
```

- [Guide](https://github.com/postalsys/textdesk/blob/master/docs/guide.md)
- [Controls and charts](https://github.com/postalsys/textdesk/blob/master/docs/controls.md)
- [Forms, dashboards and the designer](https://github.com/postalsys/textdesk/blob/master/docs/designer.md)
- [Terminals](https://github.com/postalsys/textdesk/blob/master/docs/terminals.md)
- [Single binaries](https://github.com/postalsys/textdesk/blob/master/docs/binaries.md)

`npx textdesk pattern` shows a test pattern for your terminal.

## License

MIT
