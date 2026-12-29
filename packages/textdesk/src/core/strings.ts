/** Every text the framework itself shows. Replace any of them with `setStrings`, for example to translate an application. */
export const strings = {
    ok: 'O~K~',
    cancel: 'Cancel',
    yes: '~Y~es',
    no: '~N~o',
    close: '~C~lose',
    help: 'Help',
    menu: 'Menu',
    confirm: 'Confirm',
    message: 'Message',
    error: 'Error',
    warning: 'Warning',
    typeToConfirm: 'Type ~{word}~ to continue',
    tooSmall: 'This window is too small',
    tooSmallNeeds: 'It needs {cols} x {rows}, now {width} x {height}',
    pressAgainToExit: 'Press Ctrl+C again to exit',
    escHint: 'Press a highlighted letter to open its menu',
    nextField: 'Next field',
    move: 'Arrows move, Shift and arrows resize, Enter ends',
    noData: 'No data',
    noMatches: 'Nothing matches',
    filter: 'Filter',
    find: 'Find',
    lines: '{count} lines',
    follow: 'Following',
    paused: 'Paused',
    required: '{field} is required',
    invalid: '{field} is not valid',
    invalidEmail: '{field} is not a valid email address',
    invalidNumber: '{field} has to be a number',
    invalidInteger: '{field} has to be a whole number',
    invalidUrl: '{field} has to be a web address',
    tooShort: '{field} needs at least {count} characters',
    tooLow: '{field} has to be {limit} or more',
    tooHigh: '{field} has to be {limit} or less',
    fileName: '~N~ame',
    files: '~F~iles',
    open: '~O~pen',
    save: '~S~ave',
    openFile: 'Open a File',
    saveFile: 'Save a File',
    chooseFolder: 'Choose a Folder',
    choose: 'Choo~s~e',
    columnName: 'Name',
    columnSize: 'Size',
    columnChanged: 'Changed',
    newFolder: 'N~e~w folder',
    newFolderName: 'Name of the new folder',
    replaceFile: '{name} already exists. Replace it?',
    fileNotFound: '{name} does not exist',
    drives: 'Drives',
    cannotRead: 'Cannot read {name}',
    theme: 'Colour Theme',
    themeBorland: 'Borland blue',
    themeBlackwhite: 'Black and white',
    themeMonochrome: 'Monochrome green',
    themeContrast: 'High contrast',
    working: 'Working...',
    stopping: 'Stopping...',
    findTitle: 'Find',
    replaceTitle: 'Replace',
    findText: '~F~ind',
    replaceWith: '~R~eplace with',
    matchCase: '~M~atch case',
    replaceAll: 'Replace ~a~ll',
    notFound: 'Not found: {text}',
    helpKeysTitle: 'Keyboard',
    helpKeys: `F10          Open the menu
Alt+letter   Open a menu by its highlighted letter
Esc, letter  The same, where Alt does not work
F6           Next panel or window
F5           Zoom a panel or window, and back
Tab          Next field in a dialog
Alt+X        Leave the program

The items in the bottom line can be clicked.

On a Mac, the Option key types special characters unless the terminal is told to use it as Alt:
Terminal: Settings, Profiles, Keyboard, "Use Option as Meta key".
iTerm2: Settings, Profiles, Keys, Left Option key: Esc+.
The function keys need the Fn key, unless macOS is set to use them as standard function keys.`
};

export type Strings = typeof strings;

/** Replaces texts of the framework. Texts that are not given stay as they are. */
export function setStrings(replacements: Partial<Strings>): void {
    Object.assign(strings, replacements);
}

/** Fills the `{name}` places of a text. */
export function format(text: string, values: Record<string, string | number>): string {
    return text.replace(/\{(\w+)\}/g, (whole, name: string) => (name in values ? String(values[name]) : whole));
}
