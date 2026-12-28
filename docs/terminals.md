# Terminals

At start, the framework asks the terminal what it can do. It does not go by names, so new terminals work without an update.

`npx textdesk pattern` shows what your terminal makes of it: frames, blocks, colours, character widths, and the keys and mouse events as they arrive.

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

## What is used, and what happens without it

| Feature                                 | Without it                                                         |
| --------------------------------------- | ------------------------------------------------------------------ |
| 24-bit colours                          | the nearest of 256 colours, then 16, then bold and reverse video   |
| Synchronized output                     | the same output without the guarantee, which can flicker           |
| Kitty keyboard protocol                 | the older key codes, where some combinations can not be told apart |
| Size reports in the input               | the resize signal                                                  |
| Joined emoji, skin tones and flags      | the first emoji alone, and the two letters of a flag               |
| Mouse reports                           | the keyboard                                                       |
| Bracketed paste                         | pasted text arrives as typed keys                                  |
| Clipboard through the terminal (OSC 52) | `pbcopy`, `wl-copy`, `xclip` or `xsel`, only in local sessions     |

`TEXTDESK_COLORS` set to `truecolor`, `256`, `16` or `mono` overrides the detection. `NO_COLOR` is respected.

The smallest terminal is 40 columns by 15 rows. Below that, the application waits until there is more room.

## Keys that do not arrive

| Key                              | Reason                                        | Instead                                                 |
| -------------------------------- | --------------------------------------------- | ------------------------------------------------------- |
| F10                              | GNOME Terminal and others open their own menu | Alt and the letter, a click, or Esc and then the letter |
| Alt and a letter on a Mac        | Option types special characters               | Esc and then the letter, or the settings below          |
| F1 to F12 on a Mac laptop        | they control brightness and sound             | hold Fn, or click the status line                       |
| Shift+Insert, Ctrl+Shift+C and V | the terminal uses them itself                 | they work, but the terminal does the pasting            |

On a Mac, let Option send Alt:

- **Terminal:** Settings, Profiles, Keyboard, "Use Option as Meta key"
- **iTerm2:** Settings, Profiles, Keys, Left Option key: Esc+
- **Ghostty:** `macos-option-as-alt = true`
- **kitty:** `macos_option_as_alt yes`

To select text with the mouse while an application runs, hold Shift (Option in Terminal and iTerm2).

## Gaps in frames and bars

Frames and bars are drawn with characters, so extra space between lines shows as gaps. Set the line spacing to 1.0. If gaps remain, the font draws its block characters too small. Most modern terminals draw them themselves and ignore the font.
