---
title: Testing
description: Test textdesk applications without a terminal, by sending keys, clicks and text to a virtual one and reading the screen as text.
---

# Testing

`textdesk/testing` has a virtual terminal and a driver that acts as the user. A test needs no real terminal, so it also runs in CI, with any test runner:

```ts file=accounts.test.ts title="accounts.test.ts"

```

The program under test takes its terminal through the options of `Application`:

```ts file=accounts.ts title="accounts.ts"

```

Keep the class in a file that does not call `run()`, and start it from another one. `startApp` calls `run()` itself.

## TestTerminal

`new TestTerminal(cols, rows, capabilities)` is a terminal of a given size, 80 by 25 when left out. `capabilities` overrides what it can do, for example `{ colors: '16' }`.

| Property    | Holds                                                                      |
| ----------- | -------------------------------------------------------------------------- |
| `copied`    | A list of the texts that the application has copied                        |
| `clipboard` | What a paste finds on the system clipboard. `null` when it can not be read |
| `title`     | The title that the application has set                                     |
| `output`    | Everything that was sent, with escape sequences                            |

## The driver

`startApp(app)` starts the application and resolves with the driver. All methods that act on the application return a promise.

| Method                         | Does                                                                                                                   |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `press(...keys)`               | Presses keys, for example `press('F10', 'Down', 'Enter')`. The names are those of [`key`](menus-and-keys.md#key-names) |
| `type(text)`                   | Types a text, letter by letter                                                                                         |
| `paste(text)`                  | Pastes a text as one block                                                                                             |
| `clickText(text, options)`     | Clicks on the first place where the text is shown. `{ clicks: 2 }` makes it a double click                             |
| `click(x, y, options)`         | Clicks at a point, counted from 0                                                                                      |
| `drag([x, y], [x, y])`         | Presses the button at one point and lets go at another                                                                 |
| `mouse(action, x, y, options)` | Sends any mouse event                                                                                                  |
| `resize(cols, rows)`           | Changes the size of the terminal                                                                                       |
| `settle()`                     | Waits until promises that need no timer, file or network are done                                                      |
| `stop()`                       | Ends the application, as closing the terminal does                                                                     |
| `screen()`                     | Returns the screen as text                                                                                             |
| `shows(text)`                  | Tells whether a text is on the screen                                                                                  |
| `locate(text)`                 | Returns the position of a text. Throws when it is not there                                                            |
| `buffer()`                     | Returns the screen with its colours. `buffer().attrAt(x, y)` is the colour of one cell                                 |

`app` is the application, `terminal` the virtual terminal, and `done` a promise for the result of `run()`.

Every method waits for `settle()` itself. When the application reads files or calls an API, wait for the result in the test, for example in a loop until `shows` returns `true`.

:::tip[A picture of a failure]
`console.log(test.screen())` prints what the user would see. The error of `locate` and `clickText` contains the screen already.
:::

## Timers

Timers run in real time. `every` calls its function once at the start, so the first data is there after `startApp`. To test later updates, call the function that `every` runs, or execute `cm.refresh`.

## See Also

- [The application](application.md) - options and lifecycle
- [Commands](commands.md) - `app.execute` runs a command without a key
- [Dialogs](dialogs.md) - what to press to answer them
- [Terminals](../deployment/terminals.md) - capabilities that a test can set
