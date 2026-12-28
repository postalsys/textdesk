/** A command is a string, sent by menus, keys and buttons. Applications add their own, for example `customer.new`. */
export type Command = string;

/** The commands the framework knows. */
export const cm = {
    ok: 'ok',
    cancel: 'cancel',
    yes: 'yes',
    no: 'no',
    /** Leaves the application. */
    quit: 'quit',
    /** Opens the menu bar. */
    menu: 'menu',
    help: 'help',
    /** Next and previous panel or window. */
    next: 'next',
    previous: 'previous',
    /** Zooms the current panel or window, and back. */
    zoom: 'zoom',
    close: 'close',
    /** Moves or resizes the current window with the arrow keys. */
    move: 'move',
    tile: 'tile',
    cascade: 'cascade',
    /** Shows the colour themes to choose from. */
    theme: 'theme',
    /** Runs all data sources again. */
    refresh: 'refresh',
    cut: 'cut',
    copy: 'copy',
    paste: 'paste',
    undo: 'undo',
    redo: 'redo',
    selectAll: 'selectAll',
    find: 'find',
    filter: 'filter'
} as const;
