---
title: Command line
description: The textdesk command that writes types for design files and shows a test pattern, and the textdesk-designer command.
---

# Command line

## textdesk

The package `textdesk` installs this command. Run it in a project with `npx textdesk`.

### textdesk types

```bash
npx textdesk types forms dashboards/overview.board.json
```

Writes a `.ts` file with the types next to every `.form.json` and `.board.json` file. The arguments are files and folders. Folders are searched with everything below them, except `node_modules` and names that start with a dot. The designer does the same when it saves.

```bash
npx textdesk types --check forms
```

Writes nothing, and exits with status 1 when a file is missing or not up to date. Run it in CI when design files are also edited by hand.

A design file with mistakes, or a call that finds no design files, also ends with status 1.

### textdesk pattern

```bash
npx textdesk pattern
```

Shows a [test pattern](../deployment/terminals.md) for the terminal: frames, colours, character widths, and keys and mouse events as they arrive. Alt+X ends it.

### textdesk --version

Prints the version. `-v` does the same.

## textdesk-designer

The package `textdesk-designer` installs the [designer](../designer/overview.md). It is also [a single program](../designer/overview.md#without-nodejs) that needs no Node.js.

```bash
npx textdesk-designer [file]
```

Opens a `.form.json` or `.board.json` file, or starts a new one under this name. `--version` prints the version and `--help` the usage.

## See Also

- [The designer](../designer/overview.md) - draw dialogs and dashboards
- [Forms from files](../designer/forms.md) - use the types of a form
- [Dashboards from files](../designer/dashboards.md) - use the types of a dashboard
- [Terminals](../deployment/terminals.md) - read the test pattern
