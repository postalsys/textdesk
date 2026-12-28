import { CSI, ESC, moveTo, resetStyle, ST } from './ansi.js';
import type { ColorDepth } from './colors.js';
import type { Capabilities } from './terminal.js';

/** Characters whose width decides whether frames and charts stay aligned. */
const FRAME_CHARACTERS = '═║░█▏■▲';
const JOINED_EMOJI = '👩\u200d💻';
const WIDE_SYMBOL = '❤\ufe0f';
const FLAG = '\u{1f1ea}\u{1f1ea}';

/** Writes a text at the start of a line and asks where the cursor is afterwards. */
const measure = (text: string): string => `${moveTo(0, 0)}${text}${CSI}6n`;

const modeQuery = (mode: number): string => `${CSI}?${mode}$p`;

/**
 * Everything the framework asks a terminal, in one write. Terminals skip questions they do not know. The
 * last one, for the device attributes, is answered by every terminal, so its answer ends the wait.
 */
export const PROBE =
    `${CSI}>0q${CSI}?u${modeQuery(2026)}${modeQuery(2048)}` +
    `${CSI}38;2;1;2;3m${ESC}P$qm${ST}${resetStyle}` +
    `${measure(FRAME_CHARACTERS)}${measure(JOINED_EMOJI)}${measure(WIDE_SYMBOL)}${measure(FLAG)}${CSI}c`;

/** The answer to the last question of the probe. */
export const isProbeEnd = (reply: string): boolean => /^\x1b\[\?[\d;]*c$/.test(reply);

function environmentDepth(env: NodeJS.ProcessEnv): ColorDepth {
    const term = env.TERM || '';
    if (/^(truecolor|24bit)$/i.test(env.COLORTERM || '') || /-(direct|truecolor)$/.test(term)) {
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

/** Works out the capabilities from the answers and, where a terminal did not answer, from the environment. */
export function readCapabilities(replies: readonly string[], env: NodeJS.ProcessEnv): Capabilities {
    const text = replies.join('');
    // 1 and 2 mean the terminal knows the mode, 3 that it is always on. 0 and 4 mean it can not be used
    const mode = (number: number): boolean => new RegExp(`\\[\\?${number};[123]\\$y`).test(text);

    const name = /\x1bP>\|([^\x1b\x07]*)/.exec(text)?.[1] ?? '';
    const trueColor = /38[:;]2[:;][\d:;]*1[:;]2[:;]3/.test(text);
    // One answer for every measured text, in the same order. Without an answer the usual width is assumed
    const columns = [...text.matchAll(/\[\d+;(\d+)R/g)].map(match => Number(match[1]) - 1);
    const takes = (index: number, width: number): boolean => (columns[index] ?? width) === width;
    const depth = environmentDepth(env);
    return {
        colors: forcedDepth(env) ?? (trueColor ? 'truecolor' : depth),
        sync: mode(2026),
        kittyKeyboard: /\[\?\d+u/.test(text),
        resizeReports: mode(2048),
        narrowFrames: takes(0, FRAME_CHARACTERS.length),
        joinedEmoji: takes(1, 2),
        wideSymbols: takes(2, 2),
        // Terminal on macOS reports the right width for a flag and draws it too narrow, which moves the rest of
        // the line. It does the same with joined emoji, where it can be measured
        flags: takes(3, 2) && takes(1, 2),
        name
    };
}
