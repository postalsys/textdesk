import { CSI, ESC, moveTo, resetStyle, ST } from './ansi.js';
import type { ColorDepth } from './colors.js';
import type { Capabilities } from './terminal.js';

/** Characters whose width decides whether frames and charts stay aligned. */
const FRAME_CHARACTERS = '═║░█▏■▲';
const JOINED_EMOJI = '👩\u200d💻';
const WIDE_SYMBOL = '❤\ufe0f';
const FLAG = '\u{1f1ea}\u{1f1ea}';

/**
 * Writes each text at the start of a row of its own and asks where the cursor is afterwards. The row in an answer
 * tells its text, because Windows Terminal often loses the first answer after the change to the alternate screen.
 */
const measure = (...texts: string[]): string => texts.map((text, row) => `${moveTo(0, row)}${text}${CSI}6n`).join('');

const modeQuery = (mode: number): string => `${CSI}?${mode}$p`;

/**
 * Everything the framework asks a terminal, in one write. Terminals skip questions they do not know. The
 * last one, for the device attributes, is answered by every terminal, so its answer ends the wait.
 */
export const PROBE =
    `${CSI}>0q${CSI}?u${modeQuery(2026)}${modeQuery(2048)}` +
    `${CSI}38;2;1;2;3m${ESC}P$qm${ST}${resetStyle}` +
    `${measure(FRAME_CHARACTERS, JOINED_EMOJI, WIDE_SYMBOL, FLAG)}${CSI}c`;

/** The answer to the last question of the probe. */
export const isProbeEnd = (reply: string): boolean => /^\x1b\[\?[\d;]*c$/.test(reply);

function environmentDepth(env: NodeJS.ProcessEnv, platform: NodeJS.Platform): ColorDepth {
    const term = env.TERM || '';
    // The console of Windows shows 24-bit colours since 2017, but older ones do not answer the question about them,
    // and nothing in the environment tells
    if (platform === 'win32' || /^(truecolor|24bit)$/i.test(env.COLORTERM || '') || /-(direct|truecolor)$/.test(term)) {
        return 'truecolor';
    }
    if (/256/.test(term)) {
        return '256';
    }
    return /^(vt\d|dumb)/.test(term) ? 'mono' : '16';
}

function forcedDepth(env: NodeJS.ProcessEnv): ColorDepth | null {
    const forced = (env.TEXTDESK_COLORS || '').toLowerCase();
    if (forced === 'truecolor' || forced === '256' || forced === '16' || forced === 'mono') {
        return forced;
    }
    // https://no-color.org: any value that is not empty counts
    return env.NO_COLOR ? 'mono' : null;
}

/**
 * The classic console of Windows draws only what its font has, and none of the usual ones has blocks of eighths. It
 * does not tell its name, so it is what is left: other terminals on Windows know synchronized output or set a variable.
 */
const isClassicConsole = (env: NodeJS.ProcessEnv, platform: NodeJS.Platform, sync: boolean, name: string): boolean =>
    platform === 'win32' && !sync && !name && !env.WT_SESSION && !env.TERM_PROGRAM;

/** True when the terminal says that programs can put text on the clipboard through it. */
export const takesClipboard = (replies: readonly string[]): boolean => replies.some(reply => /^\x1b\[\?(\d+;)*52(;\d+)*c$/.test(reply));

/** Works out the capabilities from the answers and, where a terminal did not answer, from the environment. */
export function readCapabilities(replies: readonly string[], env: NodeJS.ProcessEnv, platform: NodeJS.Platform = 'linux'): Capabilities {
    const text = replies.join('');
    // 1 and 2 mean the terminal knows the mode, 3 that it is always on. 0 and 4 mean it can not be used
    const mode = (number: number): boolean => new RegExp(`\\[\\?${number};[123]\\$y`).test(text);

    const name = /\x1bP>\|([^\x1b\x07]*)/.exec(text)?.[1] ?? '';
    const trueColor = /38[:;]2[:;][\d:;]*1[:;]2[:;]3/.test(text);
    // One answer for every measured text, with its row. Without an answer the usual width is assumed
    const columns = new Map([...text.matchAll(/\[(\d+);(\d+)R/g)].map(match => [Number(match[1]) - 1, Number(match[2]) - 1]));
    const takes = (row: number, width: number): boolean => (columns.get(row) ?? width) === width;
    const depth = environmentDepth(env, platform);
    const sync = mode(2026);
    return {
        colors: forcedDepth(env) ?? (trueColor ? 'truecolor' : depth),
        sync,
        kittyKeyboard: /\[\?\d+u/.test(text),
        resizeReports: mode(2048),
        narrowFrames: takes(0, FRAME_CHARACTERS.length),
        eighthBlocks: !isClassicConsole(env, platform, sync, name),
        joinedEmoji: takes(1, 2),
        wideSymbols: takes(2, 2),
        // Terminal on macOS reports the right width for a flag and draws it too narrow, which moves the rest of
        // the line. It does the same with joined emoji, where it can be measured. The fonts of Windows have no flags,
        // and Windows Terminal cuts the letters it shows instead
        flags: platform !== 'win32' && takes(3, 2) && takes(1, 2),
        name
    };
}
