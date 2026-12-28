# Guide

## The application

An application is a class that extends `Application`. Set its parts as fields and call `run()`:

```ts
import { Application, cm, key, MenuBar, StatusLine } from 'textdesk';

class Console extends Application {
    override main = /* a view that fills the screen, usually a Grid */;
    override menu = new MenuBar().sub('~F~ile', menu => menu.item('E~x~it', cm.quit, key.AltX));
    override status = new StatusLine().item('~F10~ Menu', cm.menu);
    override commands = { save: () => this.save() };
}

await new Console({ title: 'Console' }).run();
```

`run()` resolves when the application ends, with the value given to `quit(result)`. It rejects when a command, a timer or `onStart` throws. The terminal is restored in every case: at the end, after an error, on a signal and when something calls `process.exit()`.

Methods to override:

| Method           | Called                                                                         |
| ---------------- | ------------------------------------------------------------------------------ |
| `onStart()`      | once the screen is ready                                                       |
| `onQuit()`       | before the application ends. Return `false` to stay                            |
| `onKey(event)`   | for keys that nothing else has used                                            |
| `onError(error)` | for errors in commands and timers. Ends the application unless you override it |

To show another main view later, set `app.desktop.main`.

## Panels and layouts

A `Grid` puts views side by side, each in a frame with its `title`:

```ts
new Grid({
    panels: { accounts: this.accounts, messages: this.messages, queues: this.queues },
    layouts: [{ minWidth: 100, columns: ['2fr', '3fr'], heights: ['1fr', 8], rows: ['accounts messages', 'accounts queues'] }, { rows: ['accounts', 'queues'] }]
});
```

- `rows` names the panel in every place of the grid. A name in several places makes one larger panel, and `.` leaves a gap.
- `columns` and `heights` are numbers of cells or shares such as `2fr`. Equal shares are the default.
- The layout with the largest `minWidth` that fits is used. Give the last one no `minWidth`, so that it also works on a phone.
- When there are more rows than fit, the grid scrolls and follows the focus.

F6 and Tab move between panels, and F5 zooms one to the full screen.

Every panel takes new data through `data`:

```ts
this.accounts.data = { connected: 412, failing: 14 };
```

## Timers

```ts
override onStart(): void {
    this.every(2000, () => this.refresh());
}
```

`every` runs a function now and then again, that long after it has finished. A slow function never runs twice at the same time. The command `cm.refresh` runs all of them at once. `after` runs a function once. Both stop with the application.

All changes until the next frame are drawn together, and only the cells that changed are sent.

## Commands

Menus, keys, status items and buttons send commands, which are plain strings. A command goes to the view it came from, then up through its parents, then to `commands` of the application.

```ts
override commands = {
    'account.pause': (row: Account) => this.pause(row)
};
```

A command can return a promise. `app.setEnabled('account.pause', false)` dims it in menus, in the status line and on buttons, and switches off its key.

## Menus and hotkeys

```ts
new MenuBar().sub('~F~ile', menu =>
    menu
        .item('~O~pen...', 'open', key.F3, { help: 'Opens a file' })
        .line()
        .sub('~R~ecent', recent => recent.item('~1~ notes.txt', 'open', '', { data: 'notes.txt' }))
);
```

The letter between tildes is highlighted and chooses the item. The bar folds into one menu when it does not fit. A view can have a `contextMenu`, which opens with the right mouse button.

Give every command a place in a menu. No terminal passes on every key, see [Terminals](terminals.md).

## Dialogs

```ts
const answer = await confirmBox(this, 'Delete this account?');
const name = await inputBox(this, 'Name', { required: true });
const file = await fileDialog(this, { pattern: '*.json' });

const sure = await typedConfirm(this, 'All credentials will be written again.', { word: 'CHANGE', button: '~C~hange' });

const count = await progressBox(this, async (report, signal) => {
    for (let i = 0; i < 100 && !signal.aborted; i++) {
        await step(i);
        report({ value: i / 100, text: `${i} of 100` });
    }
});
```

Dialogs of your own are drawn in the [designer](designer.md), or made in code:

```ts
const dialog = new Dialog({ title: 'Token', width: 40, height: 9 });
const input = new Input({ name: 'description', label: '~D~escription', required: true });
dialog.add(new Label('~D~escription', input), 3, 2);
dialog.add(input, 3, 3, 34, 1);
dialog.addButtons(5, [new Button('O~K~', cm.ok, { default: true }), new Button('Cancel', cm.cancel)]);

if ((await this.desktop.exec(dialog)) === cm.ok) {
    console.log(input.value);
}
```

Positions count from the top left corner of the window, frame included. `exec` waits for the answer, and the rest of the application keeps running meanwhile. `desktop.open(window)` opens a window that does not block.

A dialog larger than the terminal scrolls. In a dialog with `resizable: true`, set `anchor` on its controls: `['left', 'right']` stretches a field, and `['bottom']` keeps a button at the lower edge.

## Help

```ts
override helpTopics = {
    index: 'Shown by F1 when the focused view has no topic of its own.',
    queues: 'About the queues.'
};
queues = new Table({ title: 'Queues', topic: 'queues', columns: ['Queue', 'Waiting'] });
```

The list of general keys is added below. A short `help` text on a view or menu item appears in the status line.

## Colours

`app.theme` takes `borland`, `blackwhite`, `monochrome`, `contrast` or a `Theme` of your own. `cm.theme` opens a dialog to choose one. Charts and tables take a `tone` with a meaning (`good`, `warning`, `problem`, `info`, `accent`, `neutral`, `strong`), so they fit every theme.

## Translation

All texts of the framework are in `strings`, and `setStrings` replaces them:

```ts
setStrings({ yes: '~J~ah', no: '~E~i', cancel: 'Loobu' });
```

Call it before the application is made.

## Views of your own

```ts
class Clock extends View {
    override title = 'Clock';

    draw(canvas: Canvas): void {
        canvas.text(1, 0, new Date().toLocaleTimeString(), canvas.colors.strong);
    }
}
```

`draw` gets a canvas that covers exactly the view. Call `invalidate()` after a change. `onKey` and `onMouse` return `true` for events they have used. Text from outside is safe to draw: control characters never reach the terminal.

## Testing

```ts
import { startApp, TestTerminal } from 'textdesk/testing';

const test = await startApp(new Console({ terminal: new TestTerminal(100, 30) }));
await test.press('F10', 'Down', 'Enter');
await test.type('backup');
await test.clickText('Create');
assert.ok(test.shows('Saved'));
await test.resize(60, 20);
console.log(test.screen());
await test.stop();
```

`screen()` returns the screen as text, and `buffer()` gives access to the colour of every cell.
