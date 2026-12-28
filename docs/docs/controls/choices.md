---
title: Choices
description: Reference for the CheckBox, CheckGroup, RadioGroup, ComboBox and List controls of textdesk.
---

# Choices

<Demo name="controls" rows={26}>

![A dialog with check boxes, radio buttons, a combo box and a list](/img/screenshots/choices.png)

</Demo>

In the live example, F2 opens this dialog.

All controls on this page have the [common options](overview.md#common-options). `List` is the exception, see below.

## Options to choose from

`CheckGroup`, `RadioGroup` and `ComboBox` take a list called `options`. Each entry is a text, or an object:

| Property   | Default                  | Meaning                                                   |
| ---------- | ------------------------ | --------------------------------------------------------- |
| `label`    |                          | The text, with the highlighted letter between tildes      |
| `value`    | the label without tildes | What the choice stands for. Can be of any type            |
| `note`     |                          | Text at the right edge, in a `CheckGroup` or `RadioGroup` |
| `disabled` | `false`                  | The choice can not be chosen                              |

Give choices a `value` when their label may be translated or reworded.

## CheckBox

One switch. It draws its label itself.

```ts file=controls.ts#check-box

```

The value is `true` or `false`. Space, a click or the highlighted letter changes it. With `required`, it has to be on.

## CheckGroup

Choices that are switched on and off one by one.

```ts file=controls.ts#check-group

```

The value is a list of the values that are on, in the order of the options. With `required`, at least one has to be on.

## RadioGroup

Choices of which exactly one is on.

```ts file=controls.ts#radio-group

```

The value is that of the chosen option. Without `value`, the first one is chosen. Up and Down move the choice along.

## ComboBox

A field that shows one choice and opens a list of all of them.

```ts file=controls.ts#combo-box

```

The value is that of the chosen option. Without `value`, the first one is chosen. Space or Down opens the list, and typing a letter chooses the next option that starts with it.

`setOptions(options)` replaces the choices while the dialog is open. The value stays, if it is still among them.

## List

The [list of the panels](../panels/lists-and-trees.md#list) also works as a control. Use it when all choices should be visible, or when there are so many that a filter helps.

```ts file=controls.ts#list

```

It has `items` instead of `options`, and `onSelect` instead of `onChange`. It is not part of `getValues()` and `validate()` of a dialog: read `target.value`. An item with `disabled` can still be highlighted, so check `selected` when the choice matters. In a [form file](../designer/forms.md), its value is part of `values` like all others.

## See Also

- [Overview](overview.md) - options, checks and keys that controls share
- [Text fields](text-fields.md) - when the value is not one of a list
- [Labels and buttons](labels-and-buttons.md) - give a group a label
- [Forms from files](../designer/forms.md) - values with the types of the choices
