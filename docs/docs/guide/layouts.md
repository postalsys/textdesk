---
title: Panels and layouts
description: Arrange panels with the Grid of textdesk, with several layouts for different terminal sizes, fixed and shared sizes, zooming and scrolling.
---

# Panels and layouts

A `Grid` puts views side by side, each in a frame with its `title`. It can have several layouts and uses the one that fits the terminal:

```ts file=layouts.ts#grid

```

With 80 columns, the first layout is used:

<Demo name="layouts" rows={22}>

![Four panels in the wide layout](/img/screenshots/layout-wide.png)

</Demo>

With 44 columns, the second one. It leaves `messages` out:

![Three panels under each other in the narrow layout](/img/screenshots/layout-narrow.png)

## Options

`new Grid({ panels, layouts })`

`panels` is an object of views. Its names are used in the layouts, and any [view](custom-views.md) can be a panel. The views are also available as `grid.views`.

`layouts` is a list of layouts. Without it, all panels lie side by side in one row.

| Layout option | Meaning                                                                                                                 |
| ------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `rows`        | Names of the panels, row by row, separated by spaces. A name in several places makes one larger panel. `.` leaves a gap |
| `columns`     | Widths of the columns: a number of cells, or a share such as `'2fr'`. Equal shares when left out                        |
| `heights`     | Heights of the rows, in the same form                                                                                   |
| `minWidth`    | The layout is used from this width on                                                                                   |
| `minHeight`   | And from this height on                                                                                                 |
| `items`       | The places as numbers instead of `rows`, as the [designer](../designer/dashboards.md) writes them                       |
| `name`        | A name, shown in the designer                                                                                           |

Sizes include the frames. A panel with one line of content needs a height of 3.

A layout that names an unknown panel, or in which two panels overlap, throws an error when the grid is created.

## Which layout is used

Of the layouts whose `minWidth` and `minHeight` fit, the one with the largest `minWidth` is used, and among equal ones the one with the largest `minHeight`. When none fits, the smallest one is used.

Give the last layout no `minWidth`, so that the application also works in a narrow terminal such as a phone.

A panel that is missing in a layout is hidden. It keeps its data, and new data can be set as usual.

## When there is not enough room

Rows with a share do not get lower than their content needs, for example three lines for a chart. When all rows together are higher than the grid, the grid scrolls. The mouse wheel moves it, it follows the focus, and `▲` and `▼` in the right edge show that there is more.

## Focus and zoom

One panel has the focus. Its frame is a double line, and it gets the keys.

- F6 and Shift+F6, or Tab and Shift+Tab, move to the next and the previous panel, in reading order.
- F5 gives the panel the whole grid, and F5 or Esc returns to the layout.
- A click moves the focus.

![The panel New messages, zoomed with F5](/img/screenshots/layout-zoomed.png)

In code, call `focus()` on a view and `toggleZoom()` on the grid:

```ts
queues = new Table({ title: 'Queues', columns: ['Queue', 'Waiting'] });
override main = new Grid({ panels: { queues: this.queues } });

override onStart(): void {
    this.queues.focus();
}
```

## Panes

The panel has the colours of its view. The option `pane: 'cyan'` gives a view the background that Turbo Vision used for tools, which sets a list for navigation apart from the data:

```ts
new Tree({ title: 'Mailboxes', pane: 'cyan', nodes: [{ text: 'INBOX' }] });
```

## See Also

- [Panels](../panels/overview.md) - the views that show data
- [Dashboards from files](../designer/dashboards.md) - layouts drawn in the designer
- [Windows](windows.md) - views that float above the grid
- [Your own views](custom-views.md) - put something else into a panel
