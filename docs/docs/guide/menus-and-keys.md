---
title: Menus and keys
description: Menu bars, submenus, context menus, the status line and keyboard shortcuts in textdesk, with highlighted letters and check marks.
---

# Menus and keys

## The menu bar

```ts file=menus.ts#menu

```

<Demo name="menus" rows={18}>

![The Account menu with a shortcut, a check mark, a disabled item and an explanation in the status line](/img/screenshots/menu.png)

</Demo>

`sub` adds a menu to the bar, or a submenu to a menu. It takes a callback that fills the menu, or a `Menu` made earlier. `line` adds a line between groups.

![A submenu](/img/screenshots/submenu.png)

F10 opens the first menu. Alt and the highlighted letter opens a menu directly. In a terminal that does not send Alt, press Esc and then the letter.

When the menus do not fit side by side, the bar folds into one item that holds all of them. The highlighted letters still work.

## Menu items

`item(label, command, key, options)`

| Argument  | Meaning                                                                                |
| --------- | -------------------------------------------------------------------------------------- |
| `label`   | The text. The letter between tildes is highlighted and chooses the item: `'~O~pen...'` |
| `command` | The [command](commands.md) to send                                                     |
| `key`     | A shortcut that works while the menu is closed. An empty string for none               |
| `options` | See below                                                                              |

| Option    | Meaning                                                                                    |
| --------- | ------------------------------------------------------------------------------------------ |
| `help`    | Explains the item in the status line while it is highlighted                               |
| `data`    | Data for the command                                                                       |
| `enabled` | A function that decides whether the item can be chosen, on top of the state of its command |
| `checked` | A function that decides whether the item has a mark                                        |
| `hint`    | Text at the right edge instead of the shortcut                                             |

`sub` takes the same options as its last argument.

:::tip[Every command needs a place in a menu]
No terminal passes on every key. A command that has only a shortcut can not be reached where the terminal uses that key itself.
:::

## Context menus

A view with a `contextMenu` opens it on a click with the right mouse button:

```ts file=menus.ts#context-menu

```

![The context menu of a table](/img/screenshots/context-menu.png)

Tables, lists and trees first move to the row under the pointer, so a handler finds the row that the menu was opened for in `selected`.

`app.openMenu(menu, x, y)` opens a menu at any point of the screen.

## Badges in the menu bar

`badges` are short texts at the right end of the menu bar, for what has to be in view on every screen, such as the server the program works on. They are there since version 1.1.

```ts
const menu = new MenuBar().sub('~F~ile', menu => menu.item('E~x~it', cm.quit));
menu.badges = [{ text: 'redis.example.com' }, { text: 'running', tone: 'good' }];
```

A badge with a `tone` has a [background with a meaning](themes.md#colours-with-a-meaning). Assign a new list to change them. When there is not enough room for all of them, the first ones are left out, so the most important one comes last.

## The status line

```ts file=menus.ts#status

```

`item(label, command, key, data)` adds an item. The part between tildes is also its key, unless `key` gives another one. A click on an item sends its command.

Items that do not fit are left out from the right, so put the most useful ones first. While a menu item with `help` is highlighted, or a view with `help` has the focus, that text is shown instead of the items. `app.setHint(text)` shows a text of your own until it is called with an empty string.

A [window](windows.md) can bring a status line of its own.

## Key names

`key` holds the names of keys, with completion in the editor: `key.F4`, `key.CtrlS`, `key.AltX`, `key.ShiftF6`. They are plain strings, so other combinations are written out: `'Ctrl+Shift+F5'`.

The modifiers are `Ctrl`, `Alt` and `Shift`. The named keys are `Enter`, `Esc`, `Tab`, `Space`, `Backspace`, `Insert`, `Delete`, `Home`, `End`, `PageUp`, `PageDown`, `Up`, `Down`, `Left`, `Right` and `F1` to `F12`.

## Who gets a key

1. An open menu gets every key.
2. The focused view, then its parents.
3. The status line.
4. Shortcuts in the menus. They do not work while a dialog is open.
5. Alt and the letter of a menu.
6. The [keys of the framework](../reference/keyboard.md), such as F6.
7. `onKey` of the application.

A shortcut that the focused view uses itself never reaches the menu. For example, F7 opens the filter in a table and Ctrl+A selects all in a text field.

## See Also

- [Commands](commands.md) - what happens after an item was chosen
- [Keyboard](../reference/keyboard.md) - every key that already has a meaning
- [Terminals](../deployment/terminals.md#keys-that-do-not-arrive) - keys that terminals keep for themselves
- [Help](help.md) - longer explanations, shown by F1
