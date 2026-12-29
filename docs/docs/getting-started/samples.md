---
title: Samples
description: Three complete textdesk programs to run and read, a system monitor, a log viewer and a gallery of all panels, controls and dialogs.
---

# Samples

The [samples folder](https://github.com/postalsys/textdesk/tree/master/samples) of the repository holds three programs. They run from TypeScript, without a build of their own:

```bash
git clone https://github.com/postalsys/textdesk.git
cd textdesk
npm install
npm run build
```

`npm run pattern` shows the [test pattern](../deployment/terminals.md), to see how your terminal draws them.

## System monitor

```bash
node samples/monitor/main.ts
```

<Demo name="monitor" rows={32}>

![The system monitor](/img/screenshots/monitor.png)

</Demo>

Shows the load of the processor cores, memory, disk, network and processes, and updates every two seconds. F8 stops the highlighted process after a question. It works on Linux, macOS and Windows, where it reads the machine through PowerShell.

Read [its source](https://github.com/postalsys/textdesk/blob/master/samples/monitor/main.ts) for live data, a sorted table that keeps its selection, help topics and a confirmed action.

## Log viewer

```bash
node samples/logs/main.ts /var/log/syslog
```

![The log viewer with lines coloured by level](/img/screenshots/logs.png)

Follows a file while it grows and counts its lines by level. F3 opens another file, and F7 filters the lines.

Read [its source](https://github.com/postalsys/textdesk/blob/master/samples/logs/main.ts) for a `LogView` with many lines, the file dialog and a menu item with a check mark.

## Gallery

```bash
node samples/gallery/main.ts
```

<Demo name="gallery" rows={40}>

![The gallery with one panel of every kind](/img/screenshots/gallery.png)

</Demo>

Shows every kind of panel, and every control and dialog through its menus. Use it to try a control before you write code for it, and to see how a theme or a terminal draws them.

## See Also

- [Your first dashboard](first-dashboard.md) - a program explained step by step
- [Panels](../panels/overview.md) - reference for the views in these samples
- [Single binaries](../deployment/binaries.md) - turns the system monitor into one executable file
- [Documentation examples](https://github.com/postalsys/textdesk/tree/master/docs/examples) - the programs shown on this site
