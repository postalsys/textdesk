---
title: Colours and themes
description: The four colour themes of textdesk, colours with a meaning for charts and tables, and how to make a theme of your own.
---

# Colours and themes

An application uses one theme, which gives every part of the screen its colours. The default has the 16 colours of a VGA text screen, as Turbo Vision used them.

```ts
class Demo extends Application {}

const app = new Demo({ theme: 'contrast' });
app.theme = 'borland';
```

`theme` takes a name or a `Theme` object, and can be changed while the application runs. The command `cm.theme` opens a dialog in which the user chooses one. It does not save the choice: read `app.theme.name` in `onQuit` to do so.

## The themes

### borland

<Demo name="themes" arg="borland" rows={18}>

![The Borland theme: blue panels, a gray dialog and green buttons](/img/screenshots/theme-borland.png)

</Demo>

### blackwhite

![The black and white theme, with reverse video for what is selected](/img/screenshots/theme-blackwhite.png)

### monochrome

The black and white theme in the green of a phosphor screen.

![The monochrome theme in shades of green](/img/screenshots/theme-monochrome.png)

### contrast

White and yellow on black, for small screens in bright light and for people who need more contrast.

![The high contrast theme](/img/screenshots/theme-contrast.png)

## Colours with a meaning

Charts, tables, lists and texts do not take a colour. They take a `tone` that says what a value means, so they fit every theme:

| Tone      | For                                          |
| --------- | -------------------------------------------- |
| `good`    | Everything is in order                       |
| `warning` | Needs attention soon                         |
| `problem` | Needs attention now                          |
| `info`    | A plain value. The default of charts         |
| `accent`  | Something to tell apart, without a judgement |
| `neutral` | Less important than the rest                 |
| `strong`  | More important than the rest                 |

```ts
new BarList({
    title: 'Accounts',
    data: [
        { label: 'connected', value: 412, tone: 'good' },
        { label: 'failing', value: 14, tone: 'problem' }
    ]
});
```

The black and white themes can not show all of them as different colours. Do not let a tone be the only sign of a problem: write it as text too.

## A theme of your own

A theme is an object. Start from an existing one. The smallest change is another set of the 16 colours:

```ts file=themes.ts#own-theme

```

![A theme with a dark blue-gray instead of blue](/img/screenshots/theme-night.png)

A theme that is added to `themes` can be chosen by its name, and appears in the dialog of `cm.theme`.

| Part      | Holds                                                                         |
| --------- | ----------------------------------------------------------------------------- |
| `colors`  | The 16 colours as `#RRGGBB`, in the order of `Color`                          |
| `panes`   | Colours of frames, texts and rows on the `blue`, `cyan` and `gray` background |
| `menu`    | The menu bar, menus and the status line                                       |
| `button`  | Buttons                                                                       |
| `list`    | Check boxes, radio buttons and lists in dialogs                               |
| `input`   | Text fields                                                                   |
| `tones`   | For every tone, a colour for dark and one for light backgrounds               |
| `desktop` | The background when there is no main view                                     |
| `shadow`  | Text under a shadow                                                           |

Except for `colors` and `tones`, colours are pairs of a foreground and a background, made with `attr`: `attr(Color.yellow, Color.blue)`.

## Terminals with fewer colours

In a terminal without 24-bit colours, the framework uses the nearest of 256, then the 16 colours of the terminal, then bold and reverse video. `TEXTDESK_COLORS` and `NO_COLOR` [override the detection](../deployment/terminals.md#environment-variables).

## See Also

- [Charts](../panels/charts.md) - where tones are used most
- [Your own views](custom-views.md) - draw with the colours of the theme
- [Terminals](../deployment/terminals.md) - how colours are detected
- [The application](application.md) - other options of the constructor
