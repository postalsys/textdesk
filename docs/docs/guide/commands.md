---
title: Commands
description: How commands connect menus, keys and buttons with the code of a textdesk application, and the list of commands that the framework handles.
---

# Commands

Menus, shortcuts, the status line, buttons and panels do not call functions. They send a command, which is a string, and the application says in `commands` what to do for it:

```ts given=pauseAccount
interface Account {
    id: string;
}

class Accounts extends Application {
    override commands = {
        'account.pause': (account: Account) => pauseAccount(account.id),
        about: () => messageBox(this, 'Accounts 1.0')
    };
}
```

One command can be sent from several places, and it can be switched off everywhere at once. Names of your own can be any string. A prefix such as `account.` keeps them apart from the built-in ones.

A handler may return a promise. Its errors go to [`onError`](application.md#errors).

## Data

A command can come with data, which the handler gets as its argument:

- A [panel](../panels/overview.md) sends what was chosen, such as the row of a table.
- A [menu item](menus-and-keys.md) sends its `data` option, and a [button](../controls/labels-and-buttons.md) too.
- `view.send(command, data)` and `app.execute(command, data)` take it as an argument.

## Who gets a command

1. The view that sent it, or the focused view when it came from a menu or a key.
2. The parents of that view: its panel or window, the grid, the desktop.
3. `commands` of the application.
4. The framework, for the commands below.

The first one that handles a command ends the search. So `cm.copy` copies from the field that has the focus, and `cm.zoom` zooms the panel or window the focus is in. An entry in `commands` replaces what the application does for `cm.quit`, `cm.help`, `cm.theme`, `cm.menu` and `cm.refresh`.

A [view of your own](custom-views.md) handles commands in `onCommand`.

## Switching commands off

```ts
app.setEnabled('account.pause', false);
app.setEnabled(['account.pause', 'account.delete'], true);
```

A command that is off is dimmed in menus, in the status line and on buttons, and its key does nothing. `isEnabled(command)` tells the state.

To decide it when a menu opens, use the [`enabled` option](menus-and-keys.md#menu-items) of the item instead.

## Built-in commands

`cm` holds the names of the commands that the framework knows.

| Command                              | Does                                                         |
| ------------------------------------ | ------------------------------------------------------------ |
| `cm.quit`                            | Ends the application, after `onQuit`                         |
| `cm.menu`                            | Opens the first menu                                         |
| `cm.help`                            | Shows the [help](help.md) for the focused view               |
| `cm.theme`                           | Opens the dialog to choose a [theme](themes.md)              |
| `cm.refresh`                         | Runs all functions given to [`every`](application.md#timers) |
| `cm.next`, `cm.previous`             | Moves to the next or previous panel or window                |
| `cm.zoom`                            | Zooms the panel or window, and back                          |
| `cm.close`                           | Closes the [window](windows.md)                              |
| `cm.move`                            | Moves and resizes the window with the arrow keys             |
| `cm.tile`, `cm.cascade`              | Arranges all windows                                         |
| `cm.ok`, `cm.yes`                    | Closes a [dialog](dialogs.md) after its values were checked  |
| `cm.cancel`, `cm.no`                 | Closes a dialog without checks                               |
| `cm.cut`, `cm.copy`, `cm.paste`      | Clipboard, in text fields                                    |
| `cm.undo`, `cm.redo`, `cm.selectAll` | Editing, in text fields                                      |
| `cm.filter`, `cm.find`               | Opens the filter of a table, list, tree, log or text         |

## See Also

- [Menus and keys](menus-and-keys.md) - the places that send commands
- [Keyboard](../reference/keyboard.md) - keys that send commands without your help
- [Panels](../panels/overview.md) - what a panel sends for Enter and a double click
- [Dialogs](dialogs.md) - commands that close a dialog
