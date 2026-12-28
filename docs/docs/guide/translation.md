---
title: Translation
description: Replace the texts of the textdesk framework, such as button labels and messages about wrong values, with setStrings.
---

# Translation

Every text that the framework shows itself is in `strings`: labels of buttons, titles of dialogs, messages about wrong values and the list of keys. `setStrings` replaces them:

```ts
import { setStrings } from 'textdesk';

setStrings({
    yes: '~J~ah',
    no: '~E~i',
    cancel: 'Loobu',
    required: 'Väli {field} on kohustuslik'
});
```

Texts that are not given stay as they are. Call it before the application is made, because dialogs and buttons read the texts when they are created.

- The letter between tildes is the highlighted one. Choose letters that differ within one dialog.
- Places such as `{field}` and `{count}` are filled in by the framework. Keep them in the translation.

TypeScript completes the names. The type `Strings` describes all of them, and [`strings.ts`](https://github.com/postalsys/textdesk/blob/master/packages/textdesk/src/core/strings.ts) shows them with their English texts.

`format` fills such places in texts of your own:

```ts
const text = format('{count} of {total} accounts', { count: 12, total: 412 });
```

## Dates and numbers

Charts write whole numbers below 10,000 with a comma for thousands, and larger ones in a short form such as `12.5k`. Set `format` on a [chart](../panels/charts.md) or a [table column](../panels/table.md) for another notation.

## Wide characters

Chinese, Japanese and Korean characters and emoji take two cells. The framework measures them, so columns and frames stay in line.

## See Also

- [Dialogs](dialogs.md) - most of the translated texts appear there
- [Help](help.md) - the list of keys is one of the texts
- [Text fields](../controls/text-fields.md) - messages about wrong values
- [Terminals](../deployment/terminals.md) - widths of characters in different terminals
