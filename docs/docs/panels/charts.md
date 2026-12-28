---
title: Charts
description: Reference for the BarList, Columns, Sparkline, Gauge and BigNumber charts of textdesk, with their data and options.
---

# Charts

All charts have the [common options](overview.md#common-options) and these:

| Option   | Default                                  | Meaning                                                                                              |
| -------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `data`   |                                          | The values at the start                                                                              |
| `format` | short form                               | A function that turns a value into text. Without it, 9,999 stays as it is and 12,500 becomes `12.5k` |
| `tone`   | `'info'`, and `'strong'` for `BigNumber` | [Colour with a meaning](../guide/themes.md#colours-with-a-meaning) for all charts except `Gauge`     |

Enter or a double click sends the `command` of a chart. Without one, they zoom the panel.

## BarList

One horizontal bar per item, with its label and value.

<Demo name="charts" rows={40}>

![A bar chart of accounts by state](/img/screenshots/bar-list.png)

</Demo>

```ts file=charts.ts#bar-list

```

The data is a list of `{ label, value, tone }`, or an object such as `{ connected: 412, failing: 14 }` when no item needs a tone of its own.

| Option | Default           | Meaning                                                                            |
| ------ | ----------------- | ---------------------------------------------------------------------------------- |
| `max`  | the largest value | Value of a full bar. Set it to compare the bars with a limit instead of each other |

With enough room, there is an empty line between bars. Bars that do not fit are reached by scrolling. In a very narrow panel only the numbers are shown.

## Columns

Vertical columns for values over time.

![A column for every hour of a day, with high values in yellow](/img/screenshots/columns.png)

```ts file=charts.ts#columns

```

The data is a list of numbers, oldest first. When there are more values than cells, the latest ones are shown.

| Option      | Default           | Meaning                                                                                              |
| ----------- | ----------------- | ---------------------------------------------------------------------------------------------------- |
| `max`       | the largest value | Value of a full column                                                                               |
| `label`     |                   | A function that returns the text below a column, from its index in the data                          |
| `labelStep` | as many as fit    | Labels every how many columns                                                                        |
| `summary`   |                   | A line at the top: a text, or a function that makes it from the data                                 |
| `toneOf`    |                   | A function that returns the tone of one column from its value and index, or `null` for the usual one |

A chart that grows with time keeps a limited number of values:

```ts given=countMessages
messages = new Columns({ title: 'New messages' });

override onStart(): void {
    this.every(60000, async () => {
        this.messages.data = [...this.messages.data, await countMessages()].slice(-120);
    });
}
```

## Sparkline

A small column chart without labels, with the latest value at the right. It needs one row, so with its frame a height of 3.

![A sparkline of the load over time](/img/screenshots/sparkline.png)

```ts file=charts.ts#sparkline

```

It has only the common options.

## Gauge

How full something is, for one or several values.

![Gauges for memory, disk and a queue, and a line with the uptime](/img/screenshots/gauge.png)

```ts file=charts.ts#gauge

```

The data is one item or a list of them:

| Property | Default             | Meaning               |
| -------- | ------------------- | --------------------- |
| `value`  |                     | The value             |
| `max`    | `100`               | Value of a full gauge |
| `label`  |                     | Text before the gauge |
| `text`   | the share, as `48%` | Text behind it        |
| `tone`   | by share            | A fixed colour        |

A list can also have lines with only `label`, `text` and `tone`, for facts that belong next to the gauges.

The colour follows the share. These options say where it changes:

| Option    | Default | Meaning                                 |
| --------- | ------- | --------------------------------------- |
| `warning` | `0.75`  | From this share on, the gauge is yellow |
| `problem` | `0.9`   | From this share on, it is red           |

## BigNumber

One number that can be read from a distance.

![The number 1,284 in large digits, with two lines of text below](/img/screenshots/big-number.png)

```ts file=charts.ts#big-number

```

The data is a number, a text, or an object:

| Property | Meaning                                                  |
| -------- | -------------------------------------------------------- |
| `value`  | A number, written with `format`, or a text               |
| `label`  | What the number counts                                   |
| `note`   | A second line, such as the change since yesterday        |
| `tone`   | Colour of the number, instead of the `tone` of the chart |

Large digits need three rows for the number and one for each line below. They exist for digits, spaces and `, . - : %`. A value with other characters, or a panel that is too small, shows the value as plain text.

## See Also

- [Overview](overview.md) - options and keys that all panels share
- [Table](table.md) - when the exact values matter more than their shape
- [The application](../guide/application.md#timers) - update a chart again and again
- [Your own views](../guide/custom-views.md) - `drawBar` and `drawColumn` for a chart of your own
