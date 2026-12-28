/** The escape sequences the framework sends. Everything it writes to a terminal is made of these and text. */

export const ESC = '\x1b';
export const CSI = '\x1b[';
export const ST = '\x1b\\';

export const enterAltScreen = `${CSI}?1049h`;
export const leaveAltScreen = `${CSI}?1049l`;
export const clearScreen = `${CSI}0m${CSI}2J`;
export const hideCursor = `${CSI}?25l`;
export const showCursor = `${CSI}?25h`;
export const beginSync = `${CSI}?2026h`;
export const endSync = `${CSI}?2026l`;
export const resetStyle = `${CSI}0m`;

/** Autowrap is off while the framework runs, so that the last cell of the screen can be written. */
export const disableWrap = `${CSI}?7l`;
export const enableWrap = `${CSI}?7h`;

/** Button presses, drags and the wheel, with coordinates that also work past column 223. */
export const enableMouse = `${CSI}?1000h${CSI}?1002h${CSI}?1006h`;
export const disableMouse = `${CSI}?1006l${CSI}?1002l${CSI}?1000l`;

export const enablePaste = `${CSI}?2004h`;
export const disablePaste = `${CSI}?2004l`;

/** The terminal reports size changes in the input stream, so they arrive in order and survive SSH. */
export const enableResizeReports = `${CSI}?2048h`;
export const disableResizeReports = `${CSI}?2048l`;

/** Kitty keyboard protocol: 1 tells apart ambiguous keys, 4 adds the key of the base layout. */
export const enableKittyKeyboard = `${CSI}>5u`;
export const disableKittyKeyboard = `${CSI}<u`;

/** xterm sends Alt and a letter as an accented letter unless it is told to put Esc in front. The old setting is kept and restored. */
export const enableAltEscape = `${CSI}?1036;1039s${CSI}?1036h${CSI}?1039h`;
export const restoreAltEscape = `${CSI}?1036;1039r`;

/** Moves the cursor. Coordinates start from 0. */
export const moveTo = (x: number, y: number): string => `${CSI}${y + 1};${x + 1}H`;

/** Cursor shapes: a steady bar for inserting text and a steady underline for overwriting. */
export const cursorBar = `${CSI}6 q`;
export const cursorUnderline = `${CSI}4 q`;
export const cursorDefault = `${CSI}0 q`;

/** Asks the terminal to put text on the system clipboard, also through SSH. */
export const copyToClipboard = (text: string): string => `${ESC}]52;c;${Buffer.from(text, 'utf8').toString('base64')}${ST}`;

// Control characters end a title early or start another sequence

export const setTitle = (title: string): string => `${ESC}]2;${title.replace(/[\x00-\x1f\x7f-\x9f]/g, ' ')}${ST}`;
/** Saves and restores the window title on the terminal's own stack. */
export const pushTitle = `${CSI}22;2t`;
export const popTitle = `${CSI}23;2t`;
