---
title: Terminals
description: Terminals that textdesk was tested with, how it finds out what a terminal can do, keys that do not arrive, and settings for macOS and Windows.
---

# Terminals

At the start, the framework asks the terminal what it can do. It does not go by names, so new terminals work without an update.

`npx textdesk pattern` shows what your terminal makes of it: frames, blocks, colours, character widths, and the keys and mouse events as they arrive.

<Demo name="pattern" rows={30}>

![The test pattern in a terminal that supports everything](/img/screenshots/pattern.png)

</Demo>

## Tested

| Terminal                     | Version               | How                             |
| ---------------------------- | --------------------- | ------------------------------- |
| Rex                          | 1.0.1                 | in use                          |
| kitty                        | 0.45.0                | test pattern, keys and mouse    |
| Ghostty                      | 1.3.0                 | test pattern, keys and mouse    |
| Alacritty                    | 0.16.1                | test pattern, keys and mouse    |
| GNOME Terminal (VTE)         | 0.84                  | test pattern, keys and mouse    |
| WezTerm                      | 20240203              | test pattern, keys and mouse    |
| Terminal on macOS            | 26.3                  | test pattern                    |
| iTerm2                       | stable, December 2026 | test pattern                    |
| xterm                        | 407                   | test pattern, keys and mouse    |
| tmux                         | 3.6                   | samples, resizing               |
| xterm.js, which VS Code uses | 6.0                   | automated tests on every commit |
| Windows Terminal             | 1.25                  | test pattern, samples, keys     |
| Classic console of Windows   | Windows 11            | test pattern, samples, keys     |
| Windows pseudo console       | Windows Server 2025   | automated tests on every commit |

The smallest terminal is 40 columns by 15 rows. Below that, the application waits until there is more room.

## What is used

| Feature                                 | Without it                                                                 | In `app.capabilities`  |
| --------------------------------------- | -------------------------------------------------------------------------- | ---------------------- |
| 24-bit colours                          | The nearest of 256 colours, then 16, then bold and reverse video           | `colors`               |
| Synchronized output                     | The same output without the guarantee, which can flicker                   | `sync`                 |
| Kitty keyboard protocol                 | The older key codes, where some combinations can not be told apart         | `kittyKeyboard`        |
| Size reports in the input               | The resize signal                                                          | `resizeReports`        |
| Joined emoji, skin tones and flags      | The first emoji alone, and the two letters of a flag                       | `joinedEmoji`, `flags` |
| Blocks of one eighth of a cell          | Half and full blocks, so bars and charts have coarser steps                | `eighthBlocks`         |
| Mouse reports                           | The keyboard                                                               |                        |
| Bracketed paste                         | Pasted text arrives as typed keys                                          |                        |
| Clipboard through the terminal (OSC 52) | `pbcopy`, `wl-copy`, `xclip`, `xsel` or PowerShell, only in local sessions |                        |

## Environment variables

| Variable          | Effect                                                                            |
| ----------------- | --------------------------------------------------------------------------------- |
| `TEXTDESK_COLORS` | `truecolor`, `256`, `16` or `mono` instead of what was detected                   |
| `NO_COLOR`        | Any value that is not empty switches colours off                                  |
| `COLORTERM`       | `truecolor` or `24bit` is believed when the terminal does not answer the question |

## Keys that do not arrive

| Key                              | Reason                                        | Instead                                                 |
| -------------------------------- | --------------------------------------------- | ------------------------------------------------------- |
| F10                              | GNOME Terminal and others open their own menu | Alt and the letter, a click, or Esc and then the letter |
| Alt and a letter on a Mac        | Option types special characters               | Esc and then the letter, or the settings below          |
| F1 to F12 on a Mac laptop        | They control brightness and sound             | Hold Fn, or click the status line                       |
| Shift+Insert, Ctrl+Shift+C and V | The terminal uses them itself                 | They work, but the terminal does the pasting            |

Give every command a place in a menu, so that it can be reached without its key.

On a Mac, let Option send Alt:

- **Terminal:** Settings, Profiles, Keyboard, "Use Option as Meta key"
- **iTerm2:** Settings, Profiles, Keys, Left Option key: Esc+
- **Ghostty:** `macos-option-as-alt = true`
- **kitty:** `macos_option_as_alt yes`

## Windows

Windows Terminal and the classic console window both work, with `cmd.exe`, PowerShell or any other shell in them.

| Node.js                                  | Keyboard | Mouse and bracketed paste |
| ---------------------------------------- | -------- | ------------------------- |
| 22.17 and later 22.x, 24.2 and later, 26 | yes      | yes                       |
| 22.0 to 22.16, 24.0 and 24.1             | yes      | no                        |

The earlier versions translate the keys themselves and drop everything else. Without bracketed paste, a line break in pasted text acts as Enter. They also send the same codes for Shift+F1 and F11, and for Shift+F2 and F12, which arrive as F11 and F12.

- **Colours:** 24-bit colours are used unless `TEXTDESK_COLORS` or `NO_COLOR` says otherwise, because older consoles show them without saying so.
- **Bars and charts:** the classic console draws them in steps of half a cell, because its usual fonts have no smaller blocks. Windows Terminal draws all of them.
- **Flags:** shown as their two letters, because the fonts of Windows have no flags.
- **Clipboard:** Ctrl+V reads it with PowerShell, which takes a moment to start. Ctrl+Shift+V and Shift+Insert paste through the terminal, at once.
- **Keys that Windows takes:** Alt+F4 closes the whole window and Alt+Space opens its menu. Windows Terminal uses Alt+Enter and F11 for the full screen. Do not give these to commands.

## Selecting text with the mouse

While an application runs, the terminal sends mouse events to it. Hold Shift to select text as usual, or Option in Terminal and iTerm2.

## Gaps in frames and bars

Frames and bars are drawn with characters, so extra space between lines shows as gaps. Set the line spacing to 1.0. If gaps remain, the font draws its block characters too small. Most modern terminals draw them themselves and ignore the font.

## Options

`NodeTerminal` is the terminal of the process. Make one yourself to change its options:

```ts
class Demo extends Application {}

const app = new Demo({ terminal: new NodeTerminal({ mouse: false }) });
```

| Option            | Default                    | Meaning                                                           |
| ----------------- | -------------------------- | ----------------------------------------------------------------- |
| `mouse`           | `true`                     | `false` leaves the mouse to the terminal                          |
| `clipboardTools`  | `true`                     | `false` never runs programs such as `xclip` or PowerShell         |
| `probeTimeout`    | `1000`                     | How long to wait for the answers of the terminal, in milliseconds |
| `input`, `output` | the streams of the process | Other terminal streams                                            |
| `env`             | `process.env`              | Other environment variables                                       |

## See Also

- [Keyboard](../reference/keyboard.md) - all keys that have a meaning
- [Colours and themes](../guide/themes.md) - what is shown in fewer colours
- [Installation](../getting-started/installation.md) - requirements
- [The application](../guide/application.md#the-terminal-is-always-restored) - how the terminal is left behind
