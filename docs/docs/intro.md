---
slug: /
title: Introduction
description: textdesk is a TypeScript framework for dashboards and control panels in the terminal, in the style of Borland Turbo Vision.
---

# Introduction

textdesk is a text user interface framework for dashboards and control panels, in the style of Borland Turbo Vision. It is written in TypeScript for Node.js 22 or newer, has no native code and no runtime dependencies, and runs on Linux, macOS and Windows.

<Demo name="monitor" rows={32}>

![The system monitor sample: gauges for the processor cores, memory and disk, a chart of the network and a table of processes](/img/screenshots/monitor.png)

</Demo>

## What it does

- **Tiled panels.** A dashboard has one or more [layouts](guide/layouts.md), and the one that fits the terminal is used, from 40 columns by 15 rows up to a full screen.
- **Charts from block characters.** [Bars, columns, gauges, sparklines and large numbers](panels/charts.md), next to [tables](panels/table.md), [trees and lists](panels/lists-and-trees.md) and [logs](panels/log-and-text.md) that follow new lines.
- **Menus and windows.** Drop-down [menus, a status line and shortcuts](guide/menus-and-keys.md), [floating windows](guide/windows.md) with shadows and [dialogs](guide/dialogs.md), all usable with the keyboard and the mouse.
- **A visual designer.** [`textdesk-designer`](designer/overview.md) draws dashboards and dialogs in the terminal and saves them as JSON files with TypeScript types.
- **Any modern terminal.** The framework [asks the terminal](deployment/terminals.md) what it can do. Without 24-bit colours it uses 256, 16 or none.
- **Tests without a screen.** A [virtual terminal](guide/testing.md) sends keys and clicks and returns the screen as text.

## How a program is built

A program is a class that extends `Application`. Its parts are fields:

```ts
import { Application, BarList, cm, Grid, StatusLine } from 'textdesk';

class Demo extends Application {
    accounts = new BarList({ title: 'Accounts' });
    override main = new Grid({ panels: { accounts: this.accounts } });
    override status = new StatusLine().item('~Alt+X~ Exit', cm.quit);

    override onStart(): void {
        this.every(2000, () => {
            this.accounts.data = { connected: 412, failing: 14 };
        });
    }
}

await new Demo().run();
```

Objects stay alive between two frames. A program changes them, for example by setting `data`, and the framework draws what is different.

## Two packages

| Package                                                                | Purpose                                                    |
| ---------------------------------------------------------------------- | ---------------------------------------------------------- |
| [`textdesk`](https://www.npmjs.com/package/textdesk)                   | The framework, the test driver and the `textdesk` command  |
| [`textdesk-designer`](https://www.npmjs.com/package/textdesk-designer) | The designer. Only needed while a program is being written |

Both are released together with the same version number, under the MIT licence.

## See Also

- [Installation](getting-started/installation.md) - requirements and the first program
- [Your first dashboard](getting-started/first-dashboard.md) - a complete program, step by step
- [Samples](getting-started/samples.md) - three programs to run and read
- [Terminals](deployment/terminals.md) - what was tested, and keys that terminals keep for themselves
