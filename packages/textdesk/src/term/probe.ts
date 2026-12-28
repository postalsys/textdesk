import { CSI, ESC, moveTo, resetStyle, ST } from './ansi.js';
import type { ColorDepth } from './colors.js';
import type { Capabilities } from './terminal.js';

/** Characters whose width decides whether frames and charts stay aligned. */
const FRAME_CHARACTERS = '═║░█▏■▲';

const modeQuery = (mode: number): string => `${CSI}?${mode}$p`;

/**
 * Everything the framework asks a terminal, in one write. Terminals skip questions they do not know. The
 * last one, for the device attributes, is answered by every terminal, so its answer ends the wait.
 */
export const PROBE =
    `${CSI}>0q${CSI}?u${modeQuery(2026)}${modeQuery(2048)}` +
    `${CSI}38;2;1;2;3m${ESC}P$qm${ST}${resetStyle}` +
    `${moveTo(0, 0)}${FRAME_CHARACTERS}${CSI}6n${CSI}c`;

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
    const cursor = /\[(\d+);(\d+)R/.exec(text);
    const depth = environmentDepth(env);
    return {
        colors: forcedDepth(env) ?? (trueColor ? 'truecolor' : depth),
        sync: mode(2026),
        kittyKeyboard: /\[\?\d+u/.test(text),
        resizeReports: mode(2048),
        narrowFrames: !cursor || Number(cursor[2]) === FRAME_CHARACTERS.length + 1,
        name
    };
}
