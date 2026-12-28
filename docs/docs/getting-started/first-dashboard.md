---
title: Your first dashboard
description: Build a terminal dashboard with textdesk step by step, with panels, live data, layouts, a menu and a status line.
---

# Your first dashboard

This page builds a dashboard with three panels that update every two seconds. The [complete program](#the-complete-program) is at the end.

<Demo name="first-dashboard" rows={24}>

![The finished dashboard: a bar chart, a table and a column chart between a menu bar and a status line](/img/screenshots/first-dashboard.png)

</Demo>

## A panel with data

An application is a class that extends `Application`. The view in `main` fills the screen between the menu and the status line, and a [`Grid`](../guide/layouts.md) puts panels side by side there:

```ts
import { Application, BarList, Grid } from 'textdesk';

class Dashboard extends Application {
    accounts = new BarList({ title: 'Accounts' });
    override main = new Grid({ panels: { accounts: this.accounts } });

    override onStart(): void {
        this.accounts.data = { connected: 412, syncing: 9, failing: 14 };
    }
}

await new Dashboard().run();
```

`onStart` runs once the screen is ready. Setting `data` draws the panel again.

Save it as `dashboard.ts` and start it with `node dashboard.ts`. Alt+X ends it, and so does pressing Ctrl+C twice.

## Live data

`every` runs a function at once and then again, two seconds after it has finished. A slow function never runs twice at the same time:

```ts given=loadStats
accounts = new BarList({ title: 'Accounts' });

override onStart(): void {
    this.every(2000, () => this.refresh());
}

async refresh(): Promise<void> {
    const stats = await loadStats();
    this.accounts.data = stats.accounts;
}
```

An error in `refresh` ends the application, restores the terminal and rejects `run()`. Override [`onError`](../guide/application.md#errors) to handle errors yourself.

## Layouts for wide and narrow terminals

A layout names the panel for every place of the grid. `messages` appears in both rows of the first layout, so it covers both:

```ts
new Grid({
    panels: {
        accounts: new BarList(),
        messages: new Columns(),
        queues: new Table({ columns: ['Queue', 'Waiting'] })
    },
    layouts: [
        {
            minWidth: 72,
            columns: ['2fr', '3fr'],
            rows: ['accounts messages', 'queues messages']
        },
        { rows: ['accounts', 'messages', 'queues'] }
    ]
});
```

The first layout is used from 72 columns on. Below that the panels lie one under the other:

![The same dashboard in a terminal with 44 columns](/img/screenshots/first-dashboard-narrow.png)

## A menu and a status line

Menus, keys, buttons and the status line send [commands](../guide/commands.md). A command is a string: either one the framework knows, from `cm`, or one of your own that `commands` handles.

```ts
override menu = new MenuBar()
    .sub('~F~ile', menu => menu.item('~A~bout...', 'about').line().item('E~x~it', cm.quit, key.AltX))
    .sub('~V~iew', menu => menu.item('~R~efresh now', cm.refresh, key.CtrlR).item('~Z~oom panel', cm.zoom, key.F5));

override status = new StatusLine().item('~F5~ Zoom', cm.zoom).item('~F6~ Next panel', cm.next).item('~F10~ Menu', cm.menu);

override commands = {
    about: () => messageBox(this, 'My first dashboard', { title: 'About' })
};
```

The tildes mark the highlighted letter, which chooses the item. F10 opens the menu:

![The File menu of the dashboard, opened with F10](/img/screenshots/first-dashboard-menu.png)

## The complete program

`loadStats` stands in for a database or an API.

```ts file=first-dashboard.ts title="dashboard.ts"

```

## See Also

- [The application](../guide/application.md) - how a program starts, ends and handles errors
- [Panels and layouts](../guide/layouts.md) - every option of the grid
- [Charts](../panels/charts.md) - the data that each chart takes
- [Testing](../guide/testing.md) - send keys to this program in a unit test
