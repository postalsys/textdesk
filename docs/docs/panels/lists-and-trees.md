---
title: Lists and trees
description: Reference for the List and Tree panels of textdesk, with notes, colours, branches that load on demand and selection.
---

# Lists and trees

## List

Lines of text, one of them current.

![A list of regions with their response times](/img/screenshots/list.png)

```ts file=lists.ts#list

```

An item is a text, or an object:

| Property   | Default  | Meaning                                                                 |
| ---------- | -------- | ----------------------------------------------------------------------- |
| `text`     |          | The text                                                                |
| `value`    | the text | What the item stands for                                                |
| `note`     |          | Text at the right edge                                                  |
| `tone`     |          | [Colour with a meaning](../guide/themes.md#colours-with-a-meaning)      |
| `noteTone` |          | Shows the note as a badge in this tone. Since 1.1                       |
| `heading`  | `false`  | A line above a group of items, see below. Since 1.1                     |
| `disabled` | `false`  | The item can be highlighted and read, but Enter does nothing. Since 1.1 |

Besides the [common options](overview.md#common-options), a list has `items` and `onSelect`, which is called with the item that becomes the current one.

| Property   | Meaning                                                 |
| ---------- | ------------------------------------------------------- |
| `items`    | The items. `data` does the same                         |
| `value`    | Value of the current item. Assign a value to move there |
| `selected` | The current item as an object, or `null`                |

A list with `onSelect` shows its current row also while the focus is elsewhere, because other parts of the screen may depend on it.

### Groups

An item with `heading` is a line between the items. Keys, clicks and typed letters pass over it, it is never `selected`, and a filter leaves it out. With an empty text it makes a gap.

```ts
const tasks = new List({
    title: 'Tasks',
    items: [
        { text: 'Sign-in', heading: true },
        { text: '  Reset the password', value: 'password' },
        { text: '', heading: true },
        { text: 'Accounts', heading: true },
        {
            text: '  Start paused accounts',
            value: 'start',
            note: '3',
            noteTone: 'warning'
        },
        { text: '  Remove all accounts', value: 'remove', disabled: true }
    ]
});
```

In a dialog, a `List` is a [control](../controls/choices.md#list) that holds the chosen value.

## Tree

Branches that open and close.

![A tree of mailboxes with an open branch and one that loads on demand](/img/screenshots/tree.png)

```ts file=lists.ts#tree

```

A node has the properties of a list item, and these:

| Property   | Meaning                                                                                                   |
| ---------- | --------------------------------------------------------------------------------------------------------- |
| `children` | Nodes of the branch                                                                                       |
| `expanded` | `true` when the branch is open                                                                            |
| `load`     | A function that returns the children, or a promise for them, when the branch is opened for the first time |

Besides the [common options](overview.md#common-options), a tree has `nodes` and `onSelect`.

| Key   | Does                                                       |
| ----- | ---------------------------------------------------------- |
| Right | Opens a branch, or moves to its first node                 |
| Left  | Closes a branch, or moves to its parent                    |
| Space | Opens or closes a branch                                   |
| Enter | Sends the `command`. Without one, opens or closes a branch |

A click on the mark of a branch opens or closes it.

| Member               | Meaning                                                                              |
| -------------------- | ------------------------------------------------------------------------------------ |
| `nodes`              | The nodes. `data` does the same                                                      |
| `selected`           | The current node, or `null`                                                          |
| `toggle(node, open)` | Opens or closes a branch, and loads it when needed. Returns a promise                |
| `rebuild()`          | Shows the tree again after nodes were changed in place, for example their `children` |

With a [filter](overview.md#filter-and-search), the tree shows the nodes that contain the text and the branches they are in. Branches that were never loaded are not searched.

## See Also

- [Overview](overview.md) - commands, keys and options that all panels share
- [Table](table.md) - for data with columns
- [Panels and layouts](../guide/layouts.md#panes) - give a tree for navigation another background
- [Choices](../controls/choices.md) - lists in dialogs
