---
title: Text fields
description: Reference for the Input and Memo controls of textdesk, with kinds of values, limits, passwords, history and editing keys.
---

# Text fields

<Demo name="controls" rows={26}>

![A dialog with text fields for a mail server and a field for notes](/img/screenshots/text-fields.png)

</Demo>

In the live example, F1 opens this dialog.

## Input

A field for one line of text.

```ts file=controls.ts#input

```

Besides the [common options](overview.md#common-options):

| Option        | Meaning                                                                                |
| ------------- | -------------------------------------------------------------------------------------- |
| `kind`        | What the value is checked for: `'text'`, `'email'`, `'url'`, `'number'` or `'integer'` |
| `min`, `max`  | Limits for numbers                                                                     |
| `minLength`   | Shortest text that is accepted                                                         |
| `maxLength`   | No more than this can be typed or pasted                                               |
| `password`    | Shows dots. The text can not be copied out of the field                                |
| `placeholder` | Shown while the field is empty and does not have the focus                             |
| `history`     | A list of earlier values, offered with the arrow at the right side or the Down key     |

The value is always a text, also for numbers: use `Number(port.value)`. An empty field passes the checks of `kind` and the limits, unless it is `required`.

`'url'` accepts addresses that begin with `http://` or `https://`.

When the dialog is accepted, the value is put at the top of the `history` list, which keeps 20 of them. Pass the same array each time the dialog opens, and save it if the values should outlive the program. Passwords are never added.

## Memo

A field for several lines. Long lines wrap.

```ts file=controls.ts#memo

```

| Option      | Meaning                                              |
| ----------- | ---------------------------------------------------- |
| `maxLength` | No more than this can be typed or pasted             |
| `readOnly`  | The text can be selected and copied, but not changed |

Lines in `value` are separated by `\n`. Enter starts a new line, so the default button is reached with Tab or its highlighted letter.

A `Memo` can also be the content of a [window](../guide/windows.md) or a panel.

## Editing keys

| Key                                     | Does                    |
| --------------------------------------- | ----------------------- |
| Shift and Left, Right, Home, End        | Selects                 |
| Ctrl or Alt and Left, Right             | Moves by words          |
| Ctrl or Alt and Backspace, Delete       | Deletes a word          |
| Ctrl+A                                  | Selects all             |
| Ctrl+C, Ctrl+X, Ctrl+V                  | Copies, cuts and pastes |
| Ctrl+Insert, Shift+Delete, Shift+Insert | The same                |
| Ctrl+Z, Ctrl+Y or Ctrl+Shift+Z          | Undo and redo           |

A double click selects a word. In an `Input`, moving into the field selects its text, so that typing replaces it.

Control characters in pasted text are dropped. In an `Input`, line breaks become spaces.

## See Also

- [Overview](overview.md) - options and checks that all controls share
- [Dialogs](../guide/dialogs.md#one-line-of-text) - `inputBox` asks for one value
- [The application](../guide/application.md#the-clipboard) - how copying works over SSH
- [Translation](../guide/translation.md) - change the messages about wrong values
