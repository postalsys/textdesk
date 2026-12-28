---
title: Overview
description: All controls of textdesk for dialogs, the options they share, how values are checked and the keys for editing.
---

# Controls

Controls are the parts of a [dialog](../guide/dialogs.md#dialogs-of-your-own). They are placed in code, or drawn in the [designer](../designer/forms.md).

![A dialog with every control, from the gallery sample](/img/screenshots/every-control.png)

| Control                                                    | Value                     | For                                  |
| ---------------------------------------------------------- | ------------------------- | ------------------------------------ |
| [`Input`](text-fields.md#input)                            | text                      | One line of text, numbers, passwords |
| [`Memo`](text-fields.md#memo)                              | text                      | Several lines of text                |
| [`CheckBox`](choices.md#checkbox)                          | `true` or `false`         | One switch                           |
| [`CheckGroup`](choices.md#checkgroup)                      | list of the chosen values | Any number of choices                |
| [`RadioGroup`](choices.md#radiogroup)                      | the chosen value          | One of a few choices                 |
| [`ComboBox`](choices.md#combobox)                          | the chosen value          | One of many choices, in one line     |
| [`List`](choices.md#list)                                  | the chosen value          | One of many choices, all visible     |
| [`Button`](labels-and-buttons.md#button)                   |                           | Sends a command                      |
| [`Label`, `StaticText`, `GroupBox`](labels-and-buttons.md) |                           | Text and order                       |
| [`ProgressBar`](labels-and-buttons.md#progressbar)         | share from 0 to 1         | Work in progress                     |

## Common options

`Input`, `Memo`, `CheckBox`, `CheckGroup`, `RadioGroup` and `ComboBox` share these:

| Option     | Meaning                                                                                                                                                   |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`     | Name of the value in `getValues()` of the dialog                                                                                                          |
| `label`    | Name in messages, with the highlighted letter between tildes. It is drawn by a [`Label`](labels-and-buttons.md#label) of its own, except for a `CheckBox` |
| `value`    | The value at the start                                                                                                                                    |
| `required` | The value must not be empty. A `CheckBox` has to be on                                                                                                    |
| `validate` | A function that returns a message when the value is not acceptable, or `null`                                                                             |
| `onChange` | Called with the new value after the user has changed it                                                                                                   |
| `help`     | A line for the status line while the control has the focus                                                                                                |
| `disabled` | The control can not be used                                                                                                                               |
| `visible`  | `false` hides it                                                                                                                                          |
| `anchor`   | Edges it keeps its distance to in a [resizable dialog](../guide/dialogs.md#sizes)                                                                         |

`value`, `disabled` and `visible` are also properties that can be changed while the dialog is open.

## Checking values

A dialog checks its controls when it is closed with OK. The first one with a problem gets the focus, its message is shown, and the dialog stays open. Hidden and disabled controls are not checked.

```ts
const secret = new Input({
    name: 'secret',
    label: '~S~ecret',
    required: true,
    validate: value => (value.includes(' ') ? 'The secret can not contain spaces' : null)
});
```

`validate` is called with the value also when it is empty, unless `required` has found that already.

## Controls that depend on each other

Use `onChange` to change another control:

```ts
const port = new Input({ name: 'port', label: '~P~ort', kind: 'integer', value: '993' });
const security = new ComboBox({
    name: 'security',
    label: '~S~ecurity',
    options: ['TLS', 'STARTTLS'],
    onChange: value => {
        port.value = value === 'TLS' ? '993' : '143';
    }
});
```

Setting `value` in code does not call `onChange`.

## Moving around

| Key              | Does                                                                                           |
| ---------------- | ---------------------------------------------------------------------------------------------- |
| Tab, Shift+Tab   | Next and previous control                                                                      |
| Arrows           | The same, where the control does not use them itself                                           |
| Alt and a letter | Jumps to the control with this highlighted letter. A button is pressed, and a choice is chosen |
| The letter alone | The same, while the focus is not in a text field                                               |
| Enter            | Presses the default button                                                                     |
| Esc              | Cancels                                                                                        |

## See Also

- [Dialogs](../guide/dialogs.md) - put controls into a window and wait for the answer
- [Forms from files](../designer/forms.md) - draw the dialog instead of counting columns
- [Text fields](text-fields.md) - checks and keys for text
- [Choices](choices.md) - check boxes, radio buttons and lists
