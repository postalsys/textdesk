import type { InputEvent } from '../core/events.js';
import type { ColorDepth } from './colors.js';

/** What a terminal can do, found out by asking it. */
export interface Capabilities {
    colors: ColorDepth;
    /** Shows a frame only when it is complete, so redraws do not flicker. */
    sync: boolean;
    /** Tells apart key combinations that share a code in older terminals. */
    kittyKeyboard: boolean;
    /** Reports size changes in the input stream. */
    resizeReports: boolean;
    /** Frame and block characters take exactly one cell. */
    narrowFrames: boolean;
    /** Has the blocks that fill one to seven eighths of a cell. Without them, bars are drawn in halves. */
    eighthBlocks: boolean;
    /** Shows an emoji joined from several, such as a woman with a laptop, as one character of two cells. */
    joinedEmoji: boolean;
    /** Gives a symbol with an emoji mark, such as a red heart, two cells. */
    wideSymbols: boolean;
    /** Shows a flag, which is made of two letters, in two cells. */
    flags: boolean;
    /** Name and version, when the terminal tells them. */
    name: string;
}

export const DEFAULT_CAPABILITIES: Capabilities = {
    colors: 'truecolor',
    sync: false,
    kittyKeyboard: false,
    resizeReports: false,
    narrowFrames: true,
    eighthBlocks: true,
    joinedEmoji: true,
    wideSymbols: true,
    flags: true,
    name: ''
};

export interface TerminalHandlers {
    onEvent(event: InputEvent): void;
    /** The terminal needs a complete redraw, for example after the process was suspended. */
    onRefresh(): void;
    /** Input has ended, for example because the connection was closed. */
    onClose(): void;
}

/** The connection between an application and a screen. `NodeTerminal` is a real one, `TestTerminal` a virtual one. */
export interface Terminal {
    readonly cols: number;
    readonly rows: number;
    readonly capabilities: Capabilities;
    start(handlers: TerminalHandlers): Promise<void>;
    stop(): void;
    write(data: string): void;
    /** False while the terminal is still busy with earlier output. */
    readonly ready: boolean;
    /** Calls back once, when `ready` is true again. */
    whenReady(callback: () => void): void;
    /** Puts text on the system clipboard, as far as the terminal allows it. */
    copy(text: string): void;
    /** Reads the system clipboard, or returns null when that is not possible. */
    paste(): Promise<string | null>;
    setTitle(title: string): void;
}
