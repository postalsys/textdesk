---
title: Your own views
description: Write a view for textdesk that draws on a canvas and reacts to keys and the mouse, with a reference of the View and Canvas classes.
---

# Your own views

A view is a rectangle that draws itself and reacts to events. The smallest one extends `View` and has a `draw` method:

```ts
class Clock extends View {
    override title = 'Clock';

    draw(canvas: Canvas): void {
        canvas.text(1, 0, new Date().toLocaleTimeString(), canvas.colors.strong);
    }
}
```

It can be a panel of a [grid](layouts.md) or the content of a [window](windows.md), like the built-in ones.

## A view with data, keys and the mouse

<Demo name="custom-view" rows={16}>

![A map of the busy hours of a week, with one hour chosen](/img/screenshots/custom-view.png)

</Demo>

```ts file=custom-view.ts#view

```

- The setter `data` stores the new values and calls `invalidate()`, which asks for a redraw.
- `focusable` lets the view take the focus. `this.focused` tells whether it has it.
- `onKey` and `onMouse` return `true` for events they have used. Everything else goes to the parent, so that Tab and F6 keep working.

## View

Methods to override:

| Method                       | Called                                                                                        |
| ---------------------------- | --------------------------------------------------------------------------------------------- |
| `draw(canvas)`               | For every frame in which the view is visible. The canvas covers exactly the view              |
| `layout()`                   | After the size has changed                                                                    |
| `minSize()`                  | By a grid, for the smallest useful size                                                       |
| `onKey(event)`               | For keys while the view has the focus. `event.key` is a name such as `Enter`, `Ctrl+S` or `a` |
| `onMouse(event)`             | For mouse events, with `x` and `y` counted from the corner of the view                        |
| `onPaste(text)`              | For pasted text                                                                               |
| `onCommand(command, data)`   | For [commands](commands.md) sent by the view or its children                                  |
| `onFocus(focused)`           | When the view gets or loses the focus                                                         |
| `onAttach()`, `onDetach()`   | When the view is put on the screen, and when it is taken off or the application ends          |
| `getCursor()`                | For the place of the text cursor, or `null`                                                   |
| `getScroll()`, `scrollTo(n)` | For a scroll bar in the frame. `getScroll` returns `{ position, visible, total }`, or `null`  |

Methods and properties to use:

| Member                   | Meaning                                                                 |
| ------------------------ | ----------------------------------------------------------------------- |
| `width`, `height`        | Size of the view                                                        |
| `invalidate()`           | Asks for a redraw. Several requests lead to one                         |
| `focus()`                | Moves the focus here                                                    |
| `send(command, data)`    | Sends a command up through the parents                                  |
| `app`                    | The application, or `null` while the view is not on the screen          |
| `visible`, `disabled`    | Can be changed at any time                                              |
| `title`, `help`, `topic` | Title in the frame, line for the status line, and [help topic](help.md) |

Start timers of a view in `onAttach` with `this.app?.every(...)` and stop them in `onDetach`.

`event.action` of a mouse event is `down`, `up`, `drag` or `wheel`. `event.clicks` is 2 for a double click, and `event.wheel` is -1 or 1. After a `down` that a view has used, it gets the `drag` and `up` events too, wherever the mouse is.

## Canvas

Coordinates start from 0 at the top left of the view. Nothing outside the view is touched.

| Method                                   | Draws                                                         |
| ---------------------------------------- | ------------------------------------------------------------- |
| `text(x, y, text, attr, maxWidth)`       | Text, cut with `…` at `maxWidth`. Returns the column after it |
| `textRight(end, y, text, attr)`          | Text that ends before the column `end`                        |
| `label(x, y, label, attr, hot)`          | A label with its highlighted letter between tildes            |
| `put(x, y, char, attr)`                  | One character                                                 |
| `fill(x, y, width, height, attr, char)`  | An area, with spaces when no character is given               |
| `clear(attr, char)`                      | The whole view                                                |
| `box(x, y, width, height, attr, double)` | A frame                                                       |
| `horizontal(x, y, width, attr)`          | A line                                                        |
| `sub(area)`                              | Returns a canvas for a part, with coordinates of its own      |

`canvas.colors` has the colours of the background that the view stands on: `text`, `strong`, `muted`, `heading`, `hot`, `disabled`, `current` and others. `canvas.tone('good')` returns a [colour with a meaning](themes.md#colours-with-a-meaning), and `canvas.badge('good')` one for a short text on a coloured background, since version 1.1. All of them follow the theme.

`drawBar` and `drawColumn` draw the bars of the built-in charts, with eight steps per cell.

`text` is safe for data from outside: control characters never reach the terminal. `label` gives tildes a meaning, so do not use it for data. See [Text from outside](../deployment/untrusted-text.md).

## Extending the built-in views

The built-in views can be extended too. Their internal fields are private, so a name in your class can not collide with them:

```ts
class Totals extends Table {
    override onKey(event: KeyEvent): boolean {
        if (event.key === 'Space') {
            this.send('row.mark', this.selected);
            return true;
        }
        return super.onKey(event);
    }
}
```

## See Also

- [Panels](../panels/overview.md) - views that exist already
- [Colours and themes](themes.md) - tones and the parts of a theme
- [Testing](testing.md) - check what a view draws
- [Text from outside](../deployment/untrusted-text.md) - why drawing goes through the canvas
