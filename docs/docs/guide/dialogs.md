---
title: Dialogs
description: Message boxes, questions, input, progress and file dialogs in textdesk, and dialogs of your own with checked values and anchors.
---

# Dialogs

The functions on this page open a dialog and return a promise for the answer. The application keeps running meanwhile. The first argument is always the application.

The live example below has all of them in its menu.

## Messages

```ts file=dialogs.ts#message

```

<Demo name="dialogs" rows={26}>

![A message box with the buttons Open and Later](/img/screenshots/message-box.png)

</Demo>

`messageBox(app, text, options)` resolves with the command of the button. After Esc it is `cancel`.

| Option    | Default      | Meaning                                                                |
| --------- | ------------ | ---------------------------------------------------------------------- |
| `title`   | `'Message'`  | Title in the frame                                                     |
| `buttons` | OK           | List of labels and commands. Every button closes the box               |
| `default` | first button | Command of the button that has the focus and that Enter presses        |
| `tone`    |              | [Colour with a meaning](themes.md#colours-with-a-meaning) for the text |

The text wraps, and the box grows with it.

## Questions

```ts file=dialogs.ts#confirm

```

![A question with Yes and No](/img/screenshots/confirm-box.png)

`confirmBox(app, text, options)` resolves with `true` for Yes. Enter answers No, unless `default: 'yes'` is given.

## Questions that need care

```ts file=dialogs.ts#typed

```

![A question whose button works only after the word CHANGE was typed](/img/screenshots/typed-confirm.png)

`typedConfirm(app, text, options)` is for actions that can not be undone. The button works only after `word` was typed exactly, and Enter cancels until the focus is moved to the button.

| Option   | Meaning                                       |
| -------- | --------------------------------------------- |
| `word`   | The word to type. Required                    |
| `button` | Label of the button that goes ahead. Required |
| `title`  | Title in the frame, `'Confirm'` when left out |
| `tone`   | Colour with a meaning for the text            |

## One line of text

```ts file=dialogs.ts#input

```

![A dialog with one text field](/img/screenshots/input-box.png)

`inputBox(app, label, options)` resolves with the text, or with `null` when the user cancels. The options are `title` and those of an [`Input`](../controls/text-fields.md), such as `value`, `kind`, `required` and `validate`.

## Progress

```ts given=exportRecord file=dialogs.ts#progress

```

![A progress bar at 64 percent with a Cancel button](/img/screenshots/progress-box.png)

`progressBox(app, task, options)` shows the box while the task runs and resolves with its result. An error of the task is passed on.

The task gets two arguments:

- `report({ value, text })` updates the box. `value` is the share that is done, from 0 to 1, or `null` while it is not known.
- `signal` is an `AbortSignal`. The Cancel button aborts it, and the box stays open until the task has ended. A task that ignores the signal can not be cancelled.

| Option   | Default        | Meaning                     |
| -------- | -------------- | --------------------------- |
| `title`  |                | Title in the frame          |
| `text`   | `'Working...'` | Text until the first report |
| `cancel` | `true`         | Shows the Cancel button     |

## Files and folders

```ts file=dialogs.ts#file

```

![The file dialog with folders and JSON files](/img/screenshots/file-dialog.png)

`fileDialog(app, options)` resolves with the full path, or with `null` when the user cancels.

| Option    | Default            | Meaning                                                                              |
| --------- | ------------------ | ------------------------------------------------------------------------------------ |
| `mode`    | `'open'`           | `'open'` for an existing file, `'save'` for a file to write, `'folder'` for a folder |
| `pattern` | all files          | Files to show, for example `'*.json'` or `'*.ts;*.js'`                               |
| `folder`  | the current folder | Where to start                                                                       |
| `name`    |                    | Suggested name                                                                       |
| `title`   | by mode            | Title in the frame                                                                   |
| `hidden`  | `false`            | Shows files whose name starts with a dot                                             |

The user can type a path, a name or another pattern, and `~` stands for the home folder. On Windows, the list of drives is above the top folder of each drive. With `'save'`, the dialog asks before it returns the name of an existing file. It only chooses a name: reading and writing is up to the program.

## Dialogs of your own

Draw them in the [designer](../designer/forms.md), or make them in code:

```ts file=dialogs.ts#own

```

![A dialog with a title field, a field for several lines and two buttons](/img/screenshots/own-dialog.png)

`add(view, x, y, width, height)` places a [control](../controls/overview.md) and returns it. Positions count from the top left corner of the dialog, frame included. `addButtons(y, buttons)` puts buttons into one centred row.

`desktop.exec(dialog)` opens the dialog and resolves with the command that closed it.

A dialog is a [window](windows.md) with other defaults: it is gray, and neither `resizable` nor `zoomable`.

### How a dialog closes

| Command              | Does                                                                                                              |
| -------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `cm.ok`, `cm.yes`    | Checks the values. When one is wrong, its message is shown, its control gets the focus, and the dialog stays open |
| `cm.cancel`, `cm.no` | Closes without checks                                                                                             |

Esc and the mark `[■]` cancel. Enter presses the button with `default: true`, except in a field for several lines.

Buttons with other commands leave the dialog open. Handle them in `onDialogCommand` of a class of your own, or in `commands` of the application.

### Values

| Member              | Meaning                                                      |
| ------------------- | ------------------------------------------------------------ |
| `getValues()`       | An object with the values of all controls that have a `name` |
| `setValues(values)` | Sets controls by name                                        |
| `validate()`        | Checks all controls. Returns the first message, or `null`    |
| `startAt(view)`     | Puts the focus there when the dialog opens                   |

A [`List`](../controls/choices.md#list) is not part of `getValues()`. Read its `value`, or use a [form file](../designer/forms.md), whose `values` include it.

### Sizes

A dialog that is larger than the terminal scrolls, and follows the focus.

With `resizable: true`, `anchor` says which edges a control keeps its distance to. `['left', 'right']` stretches a field, `['bottom']` keeps a button at the lower edge, and without an anchor a control stays at the top left.

## See Also

- [Controls](../controls/overview.md) - fields, choices and buttons
- [Forms from files](../designer/forms.md) - dialogs with typed values
- [Windows](windows.md) - options that dialogs share
- [Testing](testing.md) - answer a dialog in a test
