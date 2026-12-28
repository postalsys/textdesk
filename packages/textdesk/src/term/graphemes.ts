// Splits text into visible characters. Intl.Segmenter does the same, but it is missing in builds of
// Node.js with a small ICU, as `pkg` puts into its binaries, and can even crash there.

const EXTENDS = /^[\p{M}\p{Emoji_Modifier}\u200c\u200d\ufe0e\ufe0f\u{e0020}-\u{e007f}]$/u;
const PICTOGRAPH = /^\p{Extended_Pictographic}$/u;
const REGIONAL = /^\p{Regional_Indicator}$/u;
const ZERO_WIDTH_JOINER = '\u200d';

/** Korean syllables can be written as separate letters: a leading consonant, a vowel and a final consonant. */
function hangulPart(char: string): 'L' | 'V' | 'T' | 'LV' | 'LVT' | null {
    const code = char.codePointAt(0) ?? 0;
    if ((code >= 0x1100 && code <= 0x115f) || (code >= 0xa960 && code <= 0xa97c)) {
        return 'L';
    }
    if ((code >= 0x1160 && code <= 0x11a7) || (code >= 0xd7b0 && code <= 0xd7c6)) {
        return 'V';
    }
    if ((code >= 0x11a8 && code <= 0x11ff) || (code >= 0xd7cb && code <= 0xd7fb)) {
        return 'T';
    }
    if (code >= 0xac00 && code <= 0xd7a3) {
        return (code - 0xac00) % 28 === 0 ? 'LV' : 'LVT';
    }
    return null;
}

const HANGUL_NEXT: Record<string, readonly string[]> = { L: ['L', 'V', 'LV', 'LVT'], V: ['V', 'T'], LV: ['V', 'T'], T: ['T'], LVT: ['T'] };

/** Text without anything that could join characters: ASCII, Latin, Greek and Cyrillic letters, frames and blocks. */
const SIMPLE = /^[\x20-\x7e\u00a1-\u00ac\u00ae-\u02ff\u0370-\u0482\u048a-\u052f\u2010-\u2027\u2190-\u21ff\u2500-\u25ff]*$/;

/** Splits text into grapheme clusters. */
export function graphemes(text: string): string[] {
    if (SIMPLE.test(text)) {
        return [...text];
    }
    const clusters: string[] = [];
    let last = '';
    // Whether the present cluster is a pictograph that a joiner can connect with another one
    let pictograph = false;
    let flags = 0;
    for (const char of text) {
        const joined =
            last !== '' &&
            last >= ' ' &&
            (EXTENDS.test(char) ||
                (pictograph && last === ZERO_WIDTH_JOINER && PICTOGRAPH.test(char)) ||
                (flags === 1 && REGIONAL.test(char)) ||
                (HANGUL_NEXT[hangulPart(last) ?? '']?.includes(hangulPart(char) ?? '') ?? false));
        if (joined) {
            clusters[clusters.length - 1] += char;
            flags = REGIONAL.test(char) ? 2 : 0;
        } else {
            clusters.push(char);
            flags = REGIONAL.test(char) ? 1 : 0;
            pictograph = PICTOGRAPH.test(char);
        }
        last = char;
    }
    return clusters;
}
