---
title: Text from outside
description: How textdesk keeps escape sequences in data away from the terminal, and what to watch for when labels come from data.
---

# Text from outside

A terminal obeys what it receives. A mailbox name or a log line with an escape sequence in it could move the cursor, change the title of the window or put text on the clipboard of the person who looks at it.

textdesk draws all text through one filter. Before a text reaches the terminal:

- Control characters, which every escape sequence needs, become spaces.
- Invisible characters that reorder a line or hide in it, such as bidirectional controls and zero-width spaces, are removed.

This holds for every panel, control, dialog and title, and for `text` of the [canvas](../guide/custom-views.md#canvas). Data can be shown without preparing it first.

## Rules for programs

**Do not write to standard output while an application runs.** `console.log` and `process.stdout.write` bypass the filter and the picture. Show messages in a [`LogView`](../panels/log-and-text.md#logview) or a [dialog](../guide/dialogs.md).

**Keep data out of labels.** Labels of buttons, menu items, choices and status items give tildes a meaning. A tilde in data would disappear and mark a letter. Replace it, or put the data into a view that takes plain text:

```ts given=name
new Menu().item(name.replaceAll('~', '-'), 'account.open', '', { data: name });
```

**Filter text that leaves the application.** `sanitize(text)` applies the same filter to a text that you print later, for example after `run()` has ended:

```ts given=summary
await app.run();
console.log(sanitize(summary));
```

## Reporting a problem

Text that reaches the terminal unfiltered is a security problem. Report it as described in the [security policy](https://github.com/postalsys/textdesk/blob/master/SECURITY.md), not in a public issue.

## See Also

- [Your own views](../guide/custom-views.md) - `text` and `label` of the canvas
- [Text fields](../controls/text-fields.md) - pasted text is filtered as well
- [Menus and keys](../guide/menus-and-keys.md) - where labels are used
- [Terminals](terminals.md) - what terminals can be told to do
