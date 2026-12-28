---
title: Table
description: Reference for the Table panel of textdesk, with columns that adapt to the width, sorting, filtering and a selection that survives new data.
---

# Table

Rows and columns that can be sorted, filtered and opened.

<Demo name="lists" rows={41}>

![A table of accounts, sorted by the number of messages](/img/screenshots/table.png)

</Demo>

```ts file=lists.ts#table

```

## Options

Besides the [common options](overview.md#common-options):

| Option     | Meaning                                                                                                      |
| ---------- | ------------------------------------------------------------------------------------------------------------ |
| `columns`  | The columns, see below. Required                                                                             |
| `rows`     | The rows at the start: objects, or lists of values in the order of the columns                               |
| `sort`     | Key of the column to sort by at first. A minus in front reverses the order: `'-messages'`                    |
| `id`       | Property that identifies a row. The current row then stays the same one when the rows are replaced or sorted |
| `onSelect` | Called with the row that becomes the current one, or with `null`                                             |

:::tip[Set id when the data is replaced]
Without `id`, the highlight stays on the same line, and another row may move under it between two updates. That matters when a key acts on the highlighted row.
:::

## Columns

A column is a title, or an object:

| Property   | Default                 | Meaning                                                                                                        |
| ---------- | ----------------------- | -------------------------------------------------------------------------------------------------------------- |
| `title`    |                         | The heading                                                                                                    |
| `key`      | the title in lower case | Property of the row                                                                                            |
| `align`    | `'left'`                | `'right'` for numbers                                                                                          |
| `format`   |                         | A function that turns the value into text. Gets the value and the row                                          |
| `tone`     |                         | A [tone](../guide/themes.md#colours-with-a-meaning), or a function that returns one from the value and the row |
| `width`    | from the content        | A fixed width in cells                                                                                         |
| `priority` | `0`                     | Decides which columns stay in a narrow table                                                                   |
| `sortable` | `true`                  | `false` when the column can not be sorted by                                                                   |

When the table is too narrow, long texts are shortened first. Then the columns with the lowest `priority` are left out, and among equal ones the rightmost.

## Sorting

| Action                | Does                                          |
| --------------------- | --------------------------------------------- |
| Click on a heading    | Sorts by it. Another click reverses the order |
| Ctrl+Left, Ctrl+Right | Sorts by the previous or next column          |
| Ctrl+Up, Ctrl+Down    | Smallest or largest value first               |

Values are compared as they are and not as `format` shows them: numbers by size, dates by time, everything else as text by the rules of the language, with numbers inside texts by size.

In code, `sortBy(key, descending)` sorts, and `sort` returns the present order.

## Filter

`/` or F7 opens the [filter](overview.md#filter-and-search). A row is shown when one of its columns contains the text, as `format` writes it.

![The table with the filter "con"](/img/screenshots/table-filter.png)

## Properties

| Property   | Meaning                                                       |
| ---------- | ------------------------------------------------------------- |
| `rows`     | The rows. Assign a list to replace them. `data` does the same |
| `selected` | The current row, or `null` in an empty table                  |
| `filter`   | Text of the filter                                            |
| `sort`     | The order, such as `'-messages'`                              |

## See Also

- [Overview](overview.md) - commands, keys and options that all panels share
- [Lists and trees](lists-and-trees.md) - for data without columns
- [Commands](../guide/commands.md) - act on the row that was opened
- [Menus and keys](../guide/menus-and-keys.md#context-menus) - a menu for the right mouse button
