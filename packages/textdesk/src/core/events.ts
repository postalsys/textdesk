/** A key press. `key` is a name such as `a`, `Enter`, `F4`, `Ctrl+C` or `Alt+Shift+Left`. */
export interface KeyEvent {
    type: 'key';
    key: string;
    /** The text the key types, or an empty string. */
    char: string;
    ctrl: boolean;
    alt: boolean;
    shift: boolean;
}

export type MouseAction = 'down' | 'up' | 'drag' | 'move' | 'wheel';

/** A mouse event. Views receive it with `x` and `y` relative to their own top left corner. */
export interface MouseEvent {
    type: 'mouse';
    action: MouseAction;
    x: number;
    y: number;
    button: 'left' | 'middle' | 'right' | 'none';
    /** 1 for a click, 2 for a double click. Only set for `down`. */
    clicks: number;
    /** Direction of the wheel: -1 up or left, 1 down or right. */
    wheel: number;
    /** The wheel moved sideways. */
    horizontal: boolean;
    ctrl: boolean;
    alt: boolean;
    shift: boolean;
}

/** Text pasted by the user, as one block. */
export interface PasteEvent {
    type: 'paste';
    text: string;
}

export interface ResizeEvent {
    type: 'resize';
    cols: number;
    rows: number;
}

export interface FocusEvent {
    type: 'focus';
    focused: boolean;
}

/** An answer of the terminal to a question of the framework. */
export interface ReplyEvent {
    type: 'reply';
    data: string;
}

export type InputEvent = KeyEvent | MouseEvent | PasteEvent | ResizeEvent | FocusEvent | ReplyEvent;

export function keyEvent(name: string, char = '', modifiers: Partial<Pick<KeyEvent, 'ctrl' | 'alt' | 'shift'>> = {}): KeyEvent {
    const { ctrl = false, alt = false, shift = false } = modifiers;
    return { type: 'key', key: `${ctrl ? 'Ctrl+' : ''}${alt ? 'Alt+' : ''}${shift ? 'Shift+' : ''}${name}`, char, ctrl, alt, shift };
}
