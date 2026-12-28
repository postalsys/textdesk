---
title: Windows
description: Floating windows in textdesk, how to open, move, zoom and arrange them, their options and their content.
---

# Windows

A `Window` floats above the main view. The user moves it by its title, resizes it at its lower right corner, zooms and closes it.

```ts file=windows.ts#open

```

<Demo name="windows" rows={24}>

![Two windows above a panel. The active one has a double frame with marks to close and zoom it](/img/screenshots/windows.png)

</Demo>

`setContent` fills the window with one view, whose scroll bar then appears in the frame. Every [panel](../panels/overview.md) and every [view of your own](custom-views.md) can be the content, also a [`Grid`](layouts.md).

To place several views in a window, use `add(view, x, y, width, height)`. Positions count from the top left corner, frame included. See [Dialogs](dialogs.md#dialogs-of-your-own) for an example with anchors.

## Opening

| Call                       | Behaviour                                                                                                      |
| -------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `app.desktop.open(window)` | Opens the window beside the others and returns it                                                              |
| `app.desktop.exec(window)` | Opens it as a modal window, which has to be closed first. Returns a promise for the command it was closed with |

The application keeps running behind a modal window: timers fire and panels update.

`window.close(result)` closes a window. The result is `cm.close` unless one is given.

## Options

| Option      | Default  | Meaning                                    |
| ----------- | -------- | ------------------------------------------ |
| `title`     |          | Title in the frame                         |
| `width`     | `60`     | Width with the frame                       |
| `height`    | `18`     | Height with the frame                      |
| `x`, `y`    | centred  | Position on the desktop, from 0            |
| `closable`  | `true`   | Shows the mark `[■]`                       |
| `zoomable`  | `true`   | Shows the mark `[↑]`                       |
| `resizable` | `true`   | Lets the user change the size              |
| `movable`   | `true`   | Lets the user move it                      |
| `pane`      | `'blue'` | Background: `'blue'`, `'cyan'` or `'gray'` |

A window that does not fit is shown smaller, and returns to its size when the terminal grows. When views were added at fixed positions, their area never gets smaller than it was designed, and the window scrolls instead.

## Methods

| Method                    | Does                                             |
| ------------------------- | ------------------------------------------------ |
| `moveTo(x, y)`            | Moves the window                                 |
| `resizeTo(width, height)` | Changes its size                                 |
| `toggleZoom()`            | Fills the desktop, or returns to the size before |
| `close(result)`           | Closes it                                        |

`app.desktop.windows` lists the open windows from back to front, and `app.desktop.activate(window)` brings one to the front.

## Keys

| Key             | Does                                                               |
| --------------- | ------------------------------------------------------------------ |
| F6, Shift+F6    | Next and previous window, with the main view in the round          |
| Alt+1 to Alt+9  | The window with this number, shown in its frame                    |
| F5              | Zooms the window, and back                                         |
| Ctrl+F5         | Arrow keys move it, Shift and the arrow keys resize it, Enter ends |
| Alt+F3, Ctrl+F4 | Closes it                                                          |

The commands `cm.tile` and `cm.cascade` arrange all windows. They have no key, so give them a place in a menu.

## A status line for a window

While a window is active, its `status` replaces that of the application:

```ts
const window = new Window({ title: 'Log' });
window.setContent(new LogView());
window.status = new StatusLine()
    .item('~F7~ Filter', cm.filter)
    .item('~Alt+F3~ Close', cm.close);
app.desktop.open(window);
```

The application needs a status line too, otherwise there is no row for it.

## See Also

- [Dialogs](dialogs.md) - windows that ask for something
- [Commands](commands.md#built-in-commands) - commands that act on windows
- [Panels and layouts](layouts.md) - the main view behind the windows
- [Keyboard](../reference/keyboard.md) - all keys
