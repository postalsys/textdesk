---
title: The designer
description: Draw dashboards and dialogs for textdesk in the terminal with textdesk-designer, with the mouse or the keyboard, and save them as JSON files.
---

# The designer

`textdesk-designer` draws dialogs and dashboards in the terminal and saves them as JSON files, with TypeScript types next to them.

```bash
npm install --save-dev textdesk-designer
npx textdesk-designer forms/token.form.json
```

A file that does not exist yet is started as a new one. The ending of its name decides what it becomes: `.form.json` for a [dialog](forms.md), `.board.json` for a [dashboard](dashboards.md). Without a name, the designer starts with an empty dialog.

## Without Node.js

The designer is also a single program for each system, which needs no Node.js:

| System               | Download                                                                                                                            |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| macOS, Apple silicon | [textdesk-designer-arm.pkg](https://github.com/postalsys/textdesk/releases/latest/download/textdesk-designer-arm.pkg), an installer |
| Linux, x64           | [textdesk-designer.tar.gz](https://github.com/postalsys/textdesk/releases/latest/download/textdesk-designer.tar.gz)                 |
| Windows, x64         | [textdesk-designer.exe](https://github.com/postalsys/textdesk/releases/latest/download/textdesk-designer.exe)                       |

The installer puts the command `textdesk-designer` into `/usr/local/bin`. On Linux, unpack it to a folder in your path:

```bash
curl -LO https://github.com/postalsys/textdesk/releases/latest/download/textdesk-designer.tar.gz
sudo tar -xzf textdesk-designer.tar.gz -C /usr/local/bin
textdesk-designer forms/token.form.json
```

On Windows, run the program in a terminal, not with a double click, so that it can be given a file:

```powershell
.\textdesk-designer.exe forms\token.form.json
```

The files for macOS and Windows are signed by Postal Systems OÜ. [hashes.txt](https://github.com/postalsys/textdesk/releases/latest/download/hashes.txt) lists the checksums of all files, signed with the GPG key `B6F07B59064F9CCA`.

## Dialogs

<Demo name="designer" arg="token.form.json" rows={34}>

![A dialog in the designer, with the field Account selected](/img/screenshots/designer-form.png)

</Demo>

The list at the left has the types of controls. Click one and draw it on the form, or press Enter to add it at a free place. Then drag it, or pull its green handles.

The inspector at the right shows the properties of what is selected. Press Enter or click twice to edit one. Without a selection, it shows those of the form itself.

`Checks` warns about mistakes: highlighted letters that are used twice, controls that reach out of the form, or a form without a button.

## Dashboards

<Demo name="designer" arg="overview.board.json" rows={34}>

![A dashboard in the designer, with its two layouts at the top](/img/screenshots/designer-board.png)

</Demo>

Panels lie on a grid with 12 columns and are drawn with sample data. Each layout is arranged on its own: click its name at the top to switch. The Layout menu adds a copy of a layout, deletes one, and shows a panel that is missing in it.

`Checks` tells when a panel is in no layout, and when there is no layout for narrow terminals.

## Keys

These work while the canvas in the middle has the focus:

| Key                        | Does                                                               |
| -------------------------- | ------------------------------------------------------------------ |
| Tab, Shift+Tab             | Selects the next or previous control or panel                      |
| Arrows                     | Move it                                                            |
| Shift and arrows           | Change its size                                                    |
| Enter                      | Goes to its properties                                             |
| Delete                     | Removes a control. A panel is only taken out of the present layout |
| Ctrl+PageDown, Ctrl+PageUp | Next and previous layout                                           |
| Esc                        | Selects the form or dashboard itself                               |

And these everywhere:

| Key            | Does                                              |
| -------------- | ------------------------------------------------- |
| F2             | Saves the file and its types                      |
| F3             | Opens another file                                |
| F4             | Goes to the properties                            |
| F9             | Opens the design as an application would          |
| Ctrl+D         | Duplicates a control                              |
| Ctrl+Z, Ctrl+Y | Undo and redo. One drag is one step               |
| F6             | Moves between the canvas and the panels around it |

The Arrange menu aligns a control in the form and changes its place in the tab order.

## What it saves

Saving `token.form.json` also writes `token.form.ts` with the types of the values. The JSON file has one line for each control or panel, so that changes are easy to read in version control. Commit both files.

Files written by hand can be opened too. A dashboard whose layouts are given as `rows` is turned into the 12 columns of the designer.

## See Also

- [Forms from files](forms.md) - use a dialog in a program, and its file format
- [Dashboards from files](dashboards.md) - use a dashboard in a program, and its file format
- [Command line](../reference/command-line.md) - write the types without the designer
- [Dialogs](../guide/dialogs.md) - make a dialog in code instead
