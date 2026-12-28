---
title: Overview
description: All panels of textdesk for dashboards, the data each of them takes, and the options and keys they share.
---

# Panels

These views are made for a [`Grid`](../guide/layouts.md) or a [`Window`](../guide/windows.md).

<Demo name="gallery" rows={40}>

![The gallery sample with one panel of every kind](/img/screenshots/gallery.png)

</Demo>

| View                                   | Shows                            | Data                                                      |
| -------------------------------------- | -------------------------------- | --------------------------------------------------------- |
| [`BarList`](charts.md#barlist)         | One horizontal bar per item      | `{ label: value }`, or a list of `{ label, value, tone }` |
| [`Columns`](charts.md#columns)         | Vertical columns over time       | Numbers, oldest first                                     |
| [`Sparkline`](charts.md#sparkline)     | A small chart in one or two rows | Numbers, oldest first                                     |
| [`Gauge`](charts.md#gauge)             | How full something is            | `{ label, value, max, text, tone }`, or a list of them    |
| [`BigNumber`](charts.md#bignumber)     | One number in large digits       | A number, a text, or `{ value, label, note, tone }`       |
| [`Table`](table.md)                    | Rows and columns                 | Rows as objects or lists                                  |
| [`List`](lists-and-trees.md#list)      | Lines to choose from             | Texts, or `{ text, value, note, tone }`                   |
| [`Tree`](lists-and-trees.md#tree)      | Branches that open and close     | `{ text, children, expanded, load, value, note, tone }`   |
| [`LogView`](log-and-text.md#logview)   | Lines that arrive over time      | Texts, or `{ text, time, source, tone }`                  |
| [`TextView`](log-and-text.md#textview) | Longer text to read              | A text                                                    |

## New data

Every panel takes new data through its property `data`, which draws it again:

```ts
const accounts = new BarList({ title: 'Accounts' });
accounts.data = { connected: 412, failing: 14 };
```

Assign a new value. A change inside the old array or object is not noticed.

A panel without data shows `No data`.

## Common options

| Option        | Meaning                                                                         |
| ------------- | ------------------------------------------------------------------------------- |
| `title`       | Title in the frame. Can be changed later                                        |
| `command`     | [Command](../guide/commands.md) that Enter or a double click sends              |
| `contextMenu` | A [`Menu`](../guide/menus-and-keys.md#context-menus) for the right mouse button |
| `help`        | A line for the status line while the panel has the focus                        |
| `topic`       | Its [help topic](../guide/help.md) for F1                                       |
| `pane`        | Background: `'blue'` or `'cyan'`                                                |
| `emptyText`   | Shown instead of `No data`. Not for charts                                      |

## What Enter sends

The command of a panel comes with data:

| View      | Data of the command                  | Without a command               |
| --------- | ------------------------------------ | ------------------------------- |
| Charts    | The data of the chart                | Enter zooms the panel, and back |
| `Table`   | The row, as an object                | Nothing happens                 |
| `List`    | The `value` of the item, or its text | Nothing happens                 |
| `Tree`    | The `value` of the node, or its text | Enter opens and closes a branch |
| `LogView` | The line, as an object               | Nothing happens                 |

```ts given=openQueue
interface Queue {
    name: string;
    waiting: number;
}

class Queues extends Application {
    queues = new Table<Queue>({
        title: 'Queues',
        columns: ['Name', { title: 'Waiting', align: 'right' }],
        command: 'queue.open'
    });
    override main = new Grid({ panels: { queues: this.queues } });
    override commands = {
        'queue.open': (queue: Queue) => openQueue(queue.name)
    };
}
```

## Filter and search

Tables, lists, trees, logs and texts can be filtered:

| Key       | Does                                                                  |
| --------- | --------------------------------------------------------------------- |
| `/` or F7 | Opens the filter. Only rows that contain the text are shown           |
| Enter     | Goes to the rows and keeps the filter                                 |
| Esc       | Removes the filter                                                    |
| A letter  | Jumps to the next row that starts with it, in tables, lists and trees |

In code, set `filter`: `table.filter = 'failing'`. The command `cm.filter` opens the filter of the panel that has the focus.

## See Also

- [Panels and layouts](../guide/layouts.md) - put panels on the screen
- [Dashboards from files](../designer/dashboards.md) - the same panels, drawn in the designer
- [Colours and themes](../guide/themes.md#colours-with-a-meaning) - the values of `tone`
- [Your own views](../guide/custom-views.md) - when none of these fits
