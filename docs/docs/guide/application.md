---
title: The application
description: The Application class of textdesk, how a program starts and ends, methods to override, timers, errors, the clipboard and the state of the terminal.
---

# The application

A program is a class that extends `Application`. It sets its parts as fields and calls `run()`:

```ts given=dashboard
import { Application, cm, key, MenuBar, StatusLine } from 'textdesk';

class Console extends Application {
    override main = dashboard;
    override menu = new MenuBar().sub('~F~ile', menu =>
        menu.item('E~x~it', cm.quit, key.AltX)
    );
    override status = new StatusLine().item('~F10~ Menu', cm.menu);
    override commands = { save: () => this.save() };

    async save(): Promise<void> {}
}

await new Console({ title: 'Console' }).run();
```

## Fields

| Field        | Holds                                                                                            |
| ------------ | ------------------------------------------------------------------------------------------------ |
| `main`       | The view between the menu and the status line, usually a [`Grid`](layouts.md)                    |
| `menu`       | The [menu bar](menus-and-keys.md), or `null`                                                     |
| `status`     | The [status line](menus-and-keys.md#the-status-line), or `null`                                  |
| `commands`   | What to do for each [command](commands.md)                                                       |
| `helpTopics` | Texts for [F1](help.md), by topic                                                                |
| `theme`      | The [colours](themes.md): a name or a `Theme`                                                    |
| `desktop`    | The area between the menu and the status line. Opens and closes [windows](windows.md). Read-only |
| `title`      | Title of the terminal window                                                                     |

`main` is read when the application starts. To show another view later, set `this.desktop.main`.

The constructor takes `title`, `theme` and `terminal`. The terminal is that of the process unless another one is given, such as a [`TestTerminal`](testing.md) or a `NodeTerminal` with [options of its own](../deployment/terminals.md#options).

## Methods to override

| Method           | Called                                                                           |
| ---------------- | -------------------------------------------------------------------------------- |
| `onStart()`      | Once the screen is ready. May return a promise                                   |
| `onQuit()`       | Before `quit` ends the application. Return `false`, or a promise for it, to stay |
| `onKey(event)`   | For keys that nothing else has used. Return `true` when the key was handled      |
| `onError(error)` | For errors in commands, timers and `onStart`. The default ends the application   |

## Ending

`quit(result)` ends the application, and `run()` resolves with the result:

```ts
class Chooser extends Application {
    override commands = { choose: () => this.quit('production') };
}

const environment = await new Chooser().run<string>();
```

The command `cm.quit` calls `quit()` without a result, and Alt+X sends it by default.

Ctrl+C twice within two seconds ends the application without asking `onQuit`, so that a program can always be left. The same happens when the terminal window is closed. Do not rely on `onQuit` to save data.

## Errors

An error in a command, a timer or `onStart`, also in a promise that they return, goes to `onError`. By default the application ends, and `run()` rejects with the error. To keep it running, show the error instead:

```ts
override onError(error: unknown): void {
    void messageBox(this, error instanceof Error ? error.message : String(error), { title: 'Error' });
}
```

`guard(action)` runs a function of your own and passes its errors to `onError` in the same way. Use it for callbacks of other libraries.

## The terminal is always restored

The application switches the terminal to a separate screen and turns on mouse reports and other modes. All of it is undone when the application ends, when an error is thrown anywhere in the process, on `process.exit()`, and on the signals SIGINT, SIGTERM, SIGHUP and SIGQUIT. On Windows, that includes Ctrl+Break and closing the window. The error message of a crash is printed on the normal screen.

If another program has written to the terminal meanwhile, `refreshScreen()` draws everything again.

## Timers

| Method                    | Does                                                                         |
| ------------------------- | ---------------------------------------------------------------------------- |
| `every(interval, action)` | Runs a function now, and again `interval` milliseconds after it has finished |
| `after(delay, action)`    | Runs a function once after `delay` milliseconds                              |

Both return a function that stops them, and both stop with the application. A function given to `every` never runs twice at the same time, however slow it is.

The command `cm.refresh` runs all functions given to `every` at once. Give it a place in the menu to let the user update the data.

```ts given=loadAccounts
accounts = new Table({ title: 'Accounts', columns: ['Account', 'State'] });

override onStart(): void {
    this.every(5000, async () => {
        this.accounts.rows = await loadAccounts();
    });
}
```

## Drawing

A change to a view asks for a redraw. All changes until the next frame are drawn together, at most 60 times a second, and only the cells that differ are sent. While a slow connection has not taken the last frame, no new one is made.

## The clipboard

`copy(text)` puts text on the clipboard of the user. It asks the terminal to do so, which also works over SSH, and in local sessions runs `pbcopy`, `wl-copy`, `xclip` or `xsel` as well.

`paste()` sends the clipboard to the focused view. Where the system clipboard can not be read, such as over SSH, it pastes what was last copied inside the application.

## State

| Property       | Holds                                                                              |
| -------------- | ---------------------------------------------------------------------------------- |
| `cols`, `rows` | Size of the terminal                                                               |
| `capabilities` | What the terminal can do, see [Terminals](../deployment/terminals.md#what-is-used) |
| `focusedView`  | The view that gets the keys, or `null`                                             |
| `tooSmall`     | `true` while the terminal is smaller than 40 columns by 15 rows                    |

## See Also

- [Commands](commands.md) - what menus, keys and buttons send, and who gets it
- [Panels and layouts](layouts.md) - the usual content of `main`
- [Testing](testing.md) - run an application without a terminal
- [Terminals](../deployment/terminals.md) - how the framework finds out what a terminal can do
