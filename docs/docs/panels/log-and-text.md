---
title: Logs and text
description: Reference for the LogView and TextView panels of textdesk, with following, pausing, filtering and wrapping.
---

# Logs and text

## LogView

Lines that arrive over time.

![A log with times, sources and coloured lines](/img/screenshots/log-view.png)

```ts file=lists.ts#log

```

A line is a text, or an object:

| Property | Meaning                                                                  |
| -------- | ------------------------------------------------------------------------ |
| `text`   | The text. Line breaks make several lines                                 |
| `time`   | A `Date`, shown as hours, minutes and seconds in local time, or a text   |
| `source` | Name of the part that wrote the line, shown in a column of 6 to 12 cells |
| `tone`   | [Colour with a meaning](../guide/themes.md#colours-with-a-meaning)       |

Besides the [common options](overview.md#common-options):

| Option  | Default | Meaning                                         |
| ------- | ------- | ----------------------------------------------- |
| `lines` |         | Lines at the start                              |
| `limit` | `5000`  | The oldest lines are dropped beyond this number |

| Member             | Meaning                                             |
| ------------------ | --------------------------------------------------- |
| `append(...lines)` | Adds lines at the end                               |
| `clear()`          | Removes all lines                                   |
| `follow`           | `true` while new lines scroll into view. Can be set |
| `lines`            | The lines, as objects                               |
| `data`             | Assign a list to replace all lines                  |

### Following new lines

The view follows new lines until the user scrolls up, and again after End. While it does not follow, the mark `Paused` is shown in the corner and the text stays in place.

| Key         | Does                                |
| ----------- | ----------------------------------- |
| Space       | Pauses, and follows again           |
| End         | Goes to the newest line and follows |
| Left, Right | Show the rest of long lines         |

## TextView

Longer text to read. It wraps and scrolls.

![A text that wraps at the width of its panel](/img/screenshots/text-view.png)

```ts file=lists.ts#text

```

Besides the [common options](overview.md#common-options):

| Option    | Default | Meaning                                                                 |
| --------- | ------- | ----------------------------------------------------------------------- |
| `text`    |         | The text                                                                |
| `wrap`    | `true`  | Wraps long lines. `false` keeps the lines as they are, for code or JSON |
| `content` |         | Paragraphs with a look of their own, in place of `text`. Since 1.1      |

Assign `text`, `content` or `data` to replace it. The command `cm.copy` copies the whole text while the view has the focus.

To edit text, use a [`Memo`](../controls/text-fields.md#memo).

### Headings and colours

A paragraph in `content` is a text, or an object:

| Property  | Meaning                                                            |
| --------- | ------------------------------------------------------------------ |
| `text`    | The text of the paragraph                                          |
| `heading` | `true` for the colour of headings                                  |
| `tone`    | [Colour with a meaning](../guide/themes.md#colours-with-a-meaning) |
| `indent`  | Cells in front of every line of the paragraph                      |

```ts
new TextView({
    title: 'Effects',
    content: [
        { text: 'What it does', heading: true },
        { text: 'Sets a new password and ends every open session.', indent: 2 },
        '',
        { text: 'The server', heading: true },
        { text: 'Can keep running.', indent: 2, tone: 'good' }
    ]
});
```

![A text with two headings, indented paragraphs and one of them in green](/img/screenshots/text-content.png)

`text` holds the same as plain text, one line for each paragraph.

## See Also

- [Overview](overview.md) - filter, commands and options that all panels share
- [Samples](../getting-started/samples.md#log-viewer) - a program that follows a file
- [Text from outside](../deployment/untrusted-text.md) - log lines can not harm the terminal
- [Windows](../guide/windows.md) - show a text in a window
