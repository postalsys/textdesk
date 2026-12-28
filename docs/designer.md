# Forms, dashboards and the designer

The package `textdesk-designer` draws dialogs and dashboards in the terminal and saves them as JSON files.

```
npm install --save-dev textdesk-designer
npx textdesk-designer forms/token.form.json
```

A file that does not exist yet is started as a new one. The ending decides what it becomes: `.form.json` for a dialog, `.board.json` for a dashboard. Saving also writes a `.ts` file with the types next to it.

## Dialogs

![A dialog in the designer](images/designer.png)

Click a type at the left and draw it on the form, or press Enter to add it at a free place. Then drag it, pull its green handles, or use the keys:

| Key              | Does                                    |
| ---------------- | --------------------------------------- |
| Tab              | selects the next control                |
| Arrows           | move it                                 |
| Shift and arrows | change its size                         |
| Enter, F4        | edit its properties                     |
| Ctrl+D           | duplicate it                            |
| Delete           | remove it                               |
| Ctrl+Z, Ctrl+Y   | undo and redo                           |
| F9               | open the dialog as an application would |

The lower right panel warns about letters that are used twice, controls that reach out of the form and similar mistakes.

In the program:

```ts
import { cm, loadForm } from 'textdesk';
import type { TokenForm } from './token.form.js';

const form = await loadForm<TokenForm>(new URL('./token.form.json', import.meta.url));
form.values = { description: 'backup' };
if ((await this.desktop.exec(form)) === cm.ok) {
    await issueToken(form.values); // typed: description, account and scope
}
```

`loadForm` takes a file URL, a path or the content of the file. Pass the content when the program is bundled: `import design from './token.form.json' with { type: 'json' }` or `require('./token.form.json')`.

`form.field('scope')` returns one control, for example to disable it or to set `onChange`.

## Dashboards

![A dashboard in the designer](images/board.png)

Panels lie on a grid with 12 columns. Every layout is arranged on its own: click its name at the top, and use the Layout menu to add one or to show a panel in it. The panels are drawn with sample data.

```ts
import { loadBoard } from 'textdesk';
import type { OverviewBoard } from './overview.board.js';

const board = await loadBoard<OverviewBoard>(new URL('./overview.board.json', import.meta.url));
board.connect({
    accounts: () => store.accountsByState(),
    queues: () => store.queues()
});
this.desktop.main = board;
```

`connect` calls each source again and again, `refresh` seconds apart, while the dashboard is on the screen. `board.update({ accounts })` sets data by hand, and `board.view('queues')` returns the view of a panel.

## Types without the designer

```
npx textdesk types forms            writes the .ts files
npx textdesk types --check forms    fails when one is not up to date, for CI
```

## Files written by hand

Both formats are plain JSON, and mistakes are reported with their place when a file is loaded. A layout can also be given as rows of panel names, as in a `Grid`. The designer turns them into items when it opens the file.
