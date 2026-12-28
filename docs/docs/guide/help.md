---
title: Help
description: Context-sensitive help in textdesk with F1, short explanations in the status line and the built-in list of keys.
---

# Help

F1 opens a window with help for the part of the screen that has the focus:

![The help window of the system monitor, with a text about the table of processes and the list of keys](/img/screenshots/help.png)

The texts are in `helpTopics`. A view names its topic with the option `topic`:

```ts
queues = new Table({ title: 'Queues', topic: 'queues', columns: ['Queue', 'Waiting'] });
override main = new Grid({ panels: { queues: this.queues } });

override helpTopics = {
    index: 'Shows the state of the mail server. The panels update every two seconds.',
    queues: 'Messages that wait to be sent.\n\nPress / to filter, and Enter to open a queue.'
};
```

A view without a topic uses that of its nearest parent that has one, for example a dialog. Without any, the topic `index` is shown. The list of general keys is always added below.

The key works without your help. To put help into a menu as well, use the command `cm.help`. `openHelp(app, topic)` opens a certain topic.

## Short explanations

`help` is one line that the status line shows while the view has the focus or the menu item is highlighted:

```ts
new Input({ name: 'account', label: '~A~ccount', help: 'Leave empty for all accounts' });
new Menu().item('~D~elete...', 'account.delete', key.F8, {
    help: 'Deletes the highlighted account'
});
```

## See Also

- [Menus and keys](menus-and-keys.md) - the status line and menu items
- [Translation](translation.md) - change the list of keys and the title of the window
- [Keyboard](../reference/keyboard.md) - what the list of general keys describes
- [Dialogs](dialogs.md) - windows that can have a topic of their own
