import { attr, Color as C, VGA, type Attr } from '../term/colors.js';

/** The background a view stands on: blue panes show data, cyan ones hold tools and gray ones are dialogs. */
export type PaneName = 'blue' | 'cyan' | 'gray';

export interface PaneColors {
    frame: Attr;
    frameActive: Attr;
    /** Close, zoom and resize marks, and selection handles. */
    icon: Attr;
    text: Attr;
    /** Values that should stand out. */
    strong: Attr;
    /** Labels and side notes. */
    muted: Attr;
    heading: Attr;
    hot: Attr;
    disabled: Attr;
    /** The current row while its view has the focus. */
    current: Attr;
    /** The current row while the focus is elsewhere. */
    marked: Attr;
    scroll: Attr;
}

/** Meanings a value or chart can have. Every theme gives each of them a colour. */
export type Tone = 'good' | 'warning' | 'problem' | 'info' | 'accent' | 'neutral' | 'strong';

export interface Theme {
    name: string;
    /** The 16 colours, as `#RRGGBB`. */
    colors: readonly string[];
    desktop: Attr;
    shadow: Attr;
    panes: Record<PaneName, PaneColors>;
    menu: { text: Attr; hot: Attr; disabled: Attr; current: Attr; currentHot: Attr; currentDisabled: Attr };
    button: { text: Attr; hot: Attr; default: Attr; focused: Attr; disabled: Attr; shadow: Attr };
    /** Checkboxes, radio buttons and lists inside dialogs. */
    list: { text: Attr; hot: Attr; focused: Attr; disabled: Attr; current: Attr; marked: Attr; value: Attr; divider: Attr };
    input: { text: Attr; selected: Attr; disabled: Attr; placeholder: Attr; arrow: Attr; arrowSide: Attr };
    /** Foreground colours on a dark and on a light background. */
    tones: Record<Tone, readonly [dark: number, light: number]>;
}

const pane = (background: number, colors: Partial<Record<keyof PaneColors, number>>, selected: { current: Attr; marked: Attr; scroll: Attr }): PaneColors => ({
    frame: attr(colors.frame ?? C.lightGray, background),
    frameActive: attr(colors.frameActive ?? C.white, background),
    icon: attr(colors.icon ?? C.lightGreen, background),
    text: attr(colors.text ?? C.yellow, background),
    strong: attr(colors.strong ?? C.white, background),
    muted: attr(colors.muted ?? C.lightGray, background),
    heading: attr(colors.heading ?? C.lightCyan, background),
    hot: attr(colors.hot ?? C.yellow, background),
    disabled: attr(colors.disabled ?? C.darkGray, background),
    ...selected
});

const BLUE_ON_CYAN = attr(C.blue, C.cyan);

/** The colours of Turbo Vision and the Turbo Pascal 7 IDE. */
export const borlandTheme: Theme = {
    name: 'borland',
    colors: VGA,
    desktop: attr(C.blue, C.lightGray),
    shadow: attr(C.darkGray, C.black),
    panes: {
        blue: pane(C.blue, {}, { current: attr(C.blue, C.lightGray), marked: attr(C.white, C.blue), scroll: BLUE_ON_CYAN }),
        cyan: pane(
            C.cyan,
            { muted: C.black, heading: C.white, disabled: C.lightGray },
            { current: attr(C.blue, C.green), marked: attr(C.white, C.cyan), scroll: BLUE_ON_CYAN }
        ),
        gray: pane(
            C.lightGray,
            { frame: C.black, text: C.black, strong: C.white, muted: C.black, heading: C.white },
            { current: attr(C.white, C.green), marked: attr(C.white, C.lightGray), scroll: BLUE_ON_CYAN }
        )
    },
    menu: {
        text: attr(C.black, C.lightGray),
        hot: attr(C.red, C.lightGray),
        disabled: attr(C.darkGray, C.lightGray),
        current: attr(C.black, C.green),
        currentHot: attr(C.red, C.green),
        currentDisabled: attr(C.darkGray, C.green)
    },
    button: {
        text: attr(C.black, C.green),
        hot: attr(C.yellow, C.green),
        default: attr(C.lightCyan, C.green),
        focused: attr(C.white, C.green),
        disabled: attr(C.darkGray, C.lightGray),
        shadow: attr(C.black, C.lightGray)
    },
    list: {
        text: attr(C.black, C.cyan),
        hot: attr(C.yellow, C.cyan),
        focused: attr(C.white, C.cyan),
        disabled: attr(C.darkGray, C.cyan),
        current: attr(C.white, C.green),
        marked: attr(C.yellow, C.cyan),
        value: attr(C.white, C.cyan),
        divider: BLUE_ON_CYAN
    },
    input: {
        text: attr(C.white, C.blue),
        selected: attr(C.white, C.green),
        disabled: attr(C.lightGray, C.blue),
        placeholder: attr(C.cyan, C.blue),
        arrow: attr(C.black, C.green),
        arrowSide: attr(C.green, C.lightGray)
    },
    tones: {
        good: [C.lightGreen, C.green],
        warning: [C.yellow, C.brown],
        problem: [C.lightRed, C.red],
        info: [C.lightCyan, C.blue],
        accent: [C.lightBlue, C.magenta],
        neutral: [C.lightGray, C.darkGray],
        strong: [C.white, C.black]
    }
};

const REVERSE = attr(C.black, C.lightGray);
const NORMAL = attr(C.lightGray, C.black);
const BRIGHT = attr(C.white, C.black);
const DIM = attr(C.darkGray, C.black);

const DARK_PANE: PaneColors = {
    frame: NORMAL,
    frameActive: BRIGHT,
    icon: BRIGHT,
    text: NORMAL,
    strong: BRIGHT,
    muted: NORMAL,
    heading: BRIGHT,
    hot: BRIGHT,
    disabled: DIM,
    current: REVERSE,
    marked: BRIGHT,
    scroll: NORMAL
};

/** Black, white and gray, with reverse video for everything selected. */
export const blackWhiteTheme: Theme = {
    name: 'blackwhite',
    colors: VGA,
    desktop: DIM,
    shadow: DIM,
    panes: {
        blue: DARK_PANE,
        cyan: DARK_PANE,
        gray: {
            frame: REVERSE,
            frameActive: attr(C.white, C.lightGray),
            icon: REVERSE,
            text: REVERSE,
            strong: REVERSE,
            muted: REVERSE,
            heading: REVERSE,
            hot: attr(C.white, C.lightGray),
            disabled: attr(C.darkGray, C.lightGray),
            current: NORMAL,
            marked: attr(C.white, C.lightGray),
            scroll: NORMAL
        }
    },
    menu: {
        text: REVERSE,
        hot: attr(C.white, C.lightGray),
        disabled: attr(C.darkGray, C.lightGray),
        current: NORMAL,
        currentHot: BRIGHT,
        currentDisabled: DIM
    },
    button: { text: NORMAL, hot: BRIGHT, default: BRIGHT, focused: attr(C.black, C.white), disabled: attr(C.darkGray, C.lightGray), shadow: REVERSE },
    list: { text: NORMAL, hot: BRIGHT, focused: BRIGHT, disabled: DIM, current: attr(C.black, C.white), marked: BRIGHT, value: BRIGHT, divider: DIM },
    input: { text: BRIGHT, selected: attr(C.black, C.white), disabled: DIM, placeholder: DIM, arrow: BRIGHT, arrowSide: REVERSE },
    tones: {
        good: [C.lightGray, C.black],
        warning: [C.white, C.black],
        problem: [C.white, C.black],
        info: [C.lightGray, C.black],
        accent: [C.white, C.black],
        neutral: [C.darkGray, C.darkGray],
        strong: [C.white, C.black]
    }
};

function phosphor(hex: string): string {
    const light = parseInt(hex.slice(1, 3), 16) * 0.3 + parseInt(hex.slice(3, 5), 16) * 0.59 + parseInt(hex.slice(5, 7), 16) * 0.11;
    const part = (value: number): string => Math.round(value).toString(16).padStart(2, '0');
    return `#${part(light * 0.2)}${part(light)}${part(light * 0.3)}`;
}

/** The black and white theme on a green phosphor screen. */
export const monochromeTheme: Theme = { ...blackWhiteTheme, name: 'monochrome', colors: VGA.map(phosphor) };

const CONTRAST_CURRENT = attr(C.black, C.yellow);
const CONTRAST_PANE: PaneColors = {
    ...DARK_PANE,
    frame: BRIGHT,
    frameActive: attr(C.yellow, C.black),
    text: BRIGHT,
    muted: BRIGHT,
    heading: attr(C.lightCyan, C.black),
    hot: attr(C.yellow, C.black),
    disabled: NORMAL,
    current: CONTRAST_CURRENT,
    marked: attr(C.yellow, C.black),
    scroll: BRIGHT
};

/** White and yellow on black, for small screens in bright light and for weak eyes. */
export const contrastTheme: Theme = {
    ...borlandTheme,
    name: 'contrast',
    desktop: NORMAL,
    shadow: DIM,
    panes: { blue: CONTRAST_PANE, cyan: CONTRAST_PANE, gray: CONTRAST_PANE },
    menu: {
        text: attr(C.black, C.white),
        hot: attr(C.red, C.white),
        disabled: attr(C.darkGray, C.white),
        current: CONTRAST_CURRENT,
        currentHot: attr(C.red, C.yellow),
        currentDisabled: attr(C.darkGray, C.yellow)
    },
    button: {
        text: attr(C.black, C.white),
        hot: attr(C.red, C.white),
        default: attr(C.black, C.white),
        focused: CONTRAST_CURRENT,
        disabled: NORMAL,
        shadow: DIM
    },
    list: {
        text: BRIGHT,
        hot: attr(C.yellow, C.black),
        focused: attr(C.yellow, C.black),
        disabled: NORMAL,
        current: CONTRAST_CURRENT,
        marked: attr(C.yellow, C.black),
        value: BRIGHT,
        divider: BRIGHT
    },
    input: {
        text: attr(C.black, C.white),
        selected: CONTRAST_CURRENT,
        disabled: attr(C.darkGray, C.white),
        placeholder: attr(C.darkGray, C.white),
        arrow: attr(C.yellow, C.black),
        arrowSide: BRIGHT
    }
};

export const themes: Record<string, Theme> = {
    borland: borlandTheme,
    blackwhite: blackWhiteTheme,
    monochrome: monochromeTheme,
    contrast: contrastTheme
};
