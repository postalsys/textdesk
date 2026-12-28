---
title: Labels and buttons
description: Reference for the Label, StaticText, GroupBox, Button and ProgressBar controls of textdesk.
---

# Labels and buttons

<Demo name="controls" rows={26}>

![A dialog with text, a group with a progress bar, and three buttons](/img/screenshots/labels.png)

</Demo>

In the live example, F3 opens this dialog.

## Label

The label of another control. It lights up while that control has the focus, and a click on it or its highlighted letter moves the focus there.

```ts
const dialog = new Dialog({ title: 'Token', width: 44, height: 9 });
const description = new Input({ name: 'description', label: '~D~escription' });
dialog.add(new Label('~D~escription', description), 3, 2);
dialog.add(description, 3, 3, 38, 1);
```

Give the control the same `label`, which is the name used in messages about its value.

## StaticText

Text that wraps inside its area.

```ts file=controls.ts#static-text

```

| Option  | Default  | Meaning                                                            |
| ------- | -------- | ------------------------------------------------------------------ |
| `tone`  |          | [Colour with a meaning](../guide/themes.md#colours-with-a-meaning) |
| `align` | `'left'` | `'left'`, `'center'` or `'right'`                                  |

Assign `text` to change it. Lines that do not fit into the height are not shown.

## GroupBox

A frame with a title around other controls. It has no function of its own.

```ts file=controls.ts#group-box

```

Add it to the dialog before the controls inside it, so that they are drawn on top.

## Button

Sends a [command](../guide/commands.md) when it is pressed.

```ts file=controls.ts#button

```

`new Button(label, command, options)`

| Option     | Meaning                                                                            |
| ---------- | ---------------------------------------------------------------------------------- |
| `default`  | Enter presses this button from anywhere in the dialog                              |
| `data`     | Data for the command                                                               |
| `onPress`  | A function that is called instead of sending the command                           |
| `disabled` | The button can not be pressed. It is also dimmed while its command is switched off |

`cm.ok` and `cm.cancel` close the dialog, see [How a dialog closes](../guide/dialogs.md#how-a-dialog-closes). Other commands leave it open.

A button is as wide as its label needs, at least 10 cells, and one cell more in both directions for its shadow. `addButtons` of a dialog puts several into one row.

## ProgressBar

```ts file=controls.ts#progress-bar

```

Assign `value`, a share from 0 to 1. With `null`, a block moves through the bar until the share is known.

For a task that the user waits for, [`progressBox`](../guide/dialogs.md#progress) shows a complete dialog.

## See Also

- [Overview](overview.md) - all controls
- [Dialogs](../guide/dialogs.md) - place controls and wait for the answer
- [Commands](../guide/commands.md) - what a button sends
- [Choices](choices.md) - controls that need a label
