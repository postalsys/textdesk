---
title: Forms from files
description: Load dialogs made with the textdesk designer, read their values with types, and the format of .form.json files.
---

# Forms from files

A form file describes a dialog. It is drawn in the [designer](overview.md) or written by hand, and `loadForm` makes a dialog from it.

<Demo name="form" rows={24}>

![A dialog that was loaded from a form file](/img/screenshots/form.png)

</Demo>

```ts file=form.ts#form

```

`TokenForm` is imported from the file with the types, which the designer writes next to the JSON file:

```ts file=token.form.ts title="token.form.ts"

```

:::note[The ending of the import]
Import `./token.form.ts` when Node.js or a bundler runs the TypeScript files, and `./token.form.js` when `tsc` compiles them.
:::

## loadForm

`loadForm<T>(source)` resolves with a `Form`. The source is one of these:

- A file URL such as `new URL('./token.form.json', import.meta.url)`, which is independent of the current folder
- A path
- The content of the file, for programs that are [bundled](../deployment/binaries.md)

A file with mistakes is refused. The message of the error names the file and everything that is wrong with it.

## Form

A `Form` is a [`Dialog`](../guide/dialogs.md) that is filled from the file, so `desktop.exec` opens it and `cm.ok` closes it after its values were checked.

| Member        | Meaning                                                                                          |
| ------------- | ------------------------------------------------------------------------------------------------ |
| `values`      | An object with the value of every named control. Assign an object with some of them to set these |
| `field(name)` | A control by its name, for example to set `disabled` or `onChange`. Throws when there is none    |
| `fields`      | All named controls                                                                               |

```ts
import { loadForm, type Input } from 'textdesk';

const form = await loadForm('./forms/token.form.json');
form.field<Input>('description').validate = () => null;
form.field('account').disabled = true;
```

## File format

```json file=token.form.json title="token.form.json"

```

| Property    | Meaning                                                                                                 |
| ----------- | ------------------------------------------------------------------------------------------------------- |
| `form`      | Name of the form, made of letters, digits and `_`. The type is called `TokenForm` for `Token`. Required |
| `size`      | Width and height with the frame. Required                                                               |
| `controls`  | The controls, in tab order. Required                                                                    |
| `title`     | Title in the frame                                                                                      |
| `resizable` | The user can change the size                                                                            |

### Controls

| `type`     | Makes                                                                  | Properties of its own                                         |
| ---------- | ---------------------------------------------------------------------- | ------------------------------------------------------------- |
| `label`    | A [`Label`](../controls/labels-and-buttons.md#label) without a control |                                                               |
| `text`     | A [`StaticText`](../controls/labels-and-buttons.md#statictext)         | `text`, `tone`                                                |
| `input`    | An [`Input`](../controls/text-fields.md#input)                         | `kind`, `placeholder`, `minLength`, `maxLength`, `min`, `max` |
| `password` | An `Input` that shows dots                                             | `minLength`, `maxLength`                                      |
| `memo`     | A [`Memo`](../controls/text-fields.md#memo)                            | `maxLength`                                                   |
| `checkbox` | A [`CheckBox`](../controls/choices.md#checkbox)                        |                                                               |
| `checks`   | A [`CheckGroup`](../controls/choices.md#checkgroup)                    | `options`                                                     |
| `radio`    | A [`RadioGroup`](../controls/choices.md#radiogroup)                    | `options`                                                     |
| `combo`    | A [`ComboBox`](../controls/choices.md#combobox)                        | `options`                                                     |
| `list`     | A [`List`](../controls/choices.md#list)                                | `options`                                                     |
| `button`   | A [`Button`](../controls/labels-and-buttons.md#button)                 | `command`, `default`                                          |
| `progress` | A [`ProgressBar`](../controls/labels-and-buttons.md#progressbar)       |                                                               |
| `group`    | A [`GroupBox`](../controls/labels-and-buttons.md#groupbox)             | `text`, the title                                             |

All of them take these:

| Property          | Meaning                                                                                                                             |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `at`              | Column and row, counted from the top left corner of the dialog with its frame. Required                                             |
| `width`, `height` | Size in cells. The smallest useful one when left out                                                                                |
| `name`            | Name of the value. Required for controls that have one, and different for each                                                      |
| `label`           | Label with the highlighted letter between tildes                                                                                    |
| `labelAt`         | Column and row of the label. When left out, the label is at the left in column 2, or above the control when there is no room for it |
| `value`           | The value at the start                                                                                                              |
| `required`        | The value must not be empty. Not for `list`                                                                                         |
| `help`            | A line for the status line                                                                                                          |
| `anchor`          | A list of the edges `left`, `right`, `top` and `bottom` that the control keeps its distance to                                      |
| `disabled`        | The control can not be used at first                                                                                                |

`options` is a list of texts or of `{ "label", "value" }`.

## See Also

- [The designer](overview.md) - draw the file instead of writing it
- [Command line](../reference/command-line.md) - write and check the types in CI
- [Controls](../controls/overview.md) - what the properties do
- [Single binaries](../deployment/binaries.md) - put the file into the program
