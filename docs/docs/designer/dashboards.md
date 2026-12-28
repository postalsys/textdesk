---
title: Dashboards from files
description: Load dashboards made with the textdesk designer, connect their panels to data sources, and the format of .board.json files.
---

# Dashboards from files

A board file describes the panels of a dashboard and their layouts. The program connects the panels to their data.

<Demo name="board" rows={20}>

![A dashboard that was loaded from a board file](/img/screenshots/board.png)

</Demo>

```ts file=board.ts#board

```

`OverviewBoard` is imported from the file with the types, which the designer writes next to the JSON file. It says which data every panel takes, so a source that returns something else is a compile error.

## loadBoard

`loadBoard<T>(source)` resolves with a `Board`. The source is a file URL, a path, or the content of the file, as for [`loadForm`](forms.md#loadform). A file with mistakes is refused with a message that lists them.

## Board

A `Board` is a [`Grid`](../guide/layouts.md) with panels made from the file.

| Member             | Meaning                                                                                                                       |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------- |
| `connect(sources)` | Functions that return data, by name. Each is called again and again while the dashboard is on the screen. May return promises |
| `update(data)`     | Sets data by hand, by the same names                                                                                          |
| `view(name)`       | The view of a panel, for example to set `onSelect` of a table. Throws when there is none                                      |

A source is called for the first time when the dashboard appears, and then `refresh` seconds after it has finished. Slow sources do not hold up the others. An error of a source goes to [`onError`](../guide/application.md#errors) of the application.

What a file can not hold, such as functions for `format` or `tone`, is set on the view:

```ts
import { loadBoard, type Columns } from 'textdesk';

const board = await loadBoard('./overview.board.json');
board.view<Columns>('messages').summary = data => `${data.at(-1) ?? 0} in the last hour`;
```

## File format

```json file=overview.board.json title="overview.board.json"

```

| Property  | Meaning                                                                                                             |
| --------- | ------------------------------------------------------------------------------------------------------------------- |
| `board`   | Name of the dashboard, made of letters, digits and `_`. The type is called `OverviewBoard` for `Overview`. Required |
| `panels`  | The panels by name. Required                                                                                        |
| `layouts` | At least one layout. Required                                                                                       |
| `title`   | Title of the dashboard                                                                                              |
| `refresh` | Seconds between two updates, `2` when left out                                                                      |

### Panels

| `type`      | Makes                                            | Properties of its own              |
| ----------- | ------------------------------------------------ | ---------------------------------- |
| `bars`      | [`BarList`](../panels/charts.md#barlist)         | `max`, `tone`                      |
| `columns`   | [`Columns`](../panels/charts.md#columns)         | `max`, `tone`                      |
| `sparkline` | [`Sparkline`](../panels/charts.md#sparkline)     | `tone`                             |
| `gauge`     | [`Gauge`](../panels/charts.md#gauge)             |                                    |
| `number`    | [`BigNumber`](../panels/charts.md#bignumber)     | `tone`                             |
| `table`     | [`Table`](../panels/table.md)                    | `columns` (required), `sort`, `id` |
| `list`      | [`List`](../panels/lists-and-trees.md#list)      |                                    |
| `tree`      | [`Tree`](../panels/lists-and-trees.md#tree)      |                                    |
| `log`       | [`LogView`](../panels/log-and-text.md#logview)   |                                    |
| `text`      | [`TextView`](../panels/log-and-text.md#textview) | `text`                             |

All of them take these:

| Property  | Meaning                                                            |
| --------- | ------------------------------------------------------------------ |
| `title`   | Title in the frame. The name of the panel when left out            |
| `data`    | Name of the data source. The name of the panel when left out       |
| `command` | [Command](../guide/commands.md) that Enter or a double click sends |
| `help`    | A line for the status line                                         |
| `pane`    | Background: `blue` or `cyan`                                       |

Two panels with the same `data` show the same source, which is then called once.

### Layouts

A layout has `name`, `minWidth`, `minHeight`, `columns` and `heights` as in a [`Grid`](../guide/layouts.md#options), and the places of the panels in one of two forms:

- `items`, a list of `{ panel, column, row, width, height }`, counted from 1. The designer uses 12 columns.
- `rows`, names of the panels row by row, which is shorter to write by hand.

## See Also

- [The designer](overview.md) - draw the file instead of writing it
- [Panels](../panels/overview.md) - the data that every panel takes
- [Panels and layouts](../guide/layouts.md) - which layout is used, zooming and scrolling
- [Command line](../reference/command-line.md) - write and check the types in CI
