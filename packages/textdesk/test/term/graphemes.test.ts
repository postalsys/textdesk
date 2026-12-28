import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { graphemes } from '../../src/term/graphemes.js';

const official = (text: string): string[] => Array.from(new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(text), part => part.segment);

describe('graphemes', () => {
    it('agrees with the official splitter', () => {
        const parts = [
            'a',
            'õ',
            'e\u0301',
            'o\u0303\u0301',
            '漢',
            '한',
            '\u1112\u1161\u11ab',
            '각\u11a8',
            '😀',
            '❤️',
            '❤',
            '👍🏽',
            '👩‍💻',
            '👨‍👩‍👧‍👦',
            '🏳️‍🌈',
            '🇪🇪',
            '🇪🇪🇫🇮',
            '🇪',
            '🏴\u{e0067}\u{e0062}\u{e0065}\u{e006e}\u{e0067}\u{e007f}',
            '1️⃣',
            '═',
            '█',
            'ก็',
            'ہ',
            'שָׁ',
            '\u200d',
            'x\u200dy',
            ' ',
            '\ufe0f'
        ];
        for (const first of parts) {
            for (const second of parts) {
                const text = `${first}${second}z`;
                assert.deepEqual(graphemes(text), official(text), JSON.stringify(text));
            }
        }
    });

    it('agrees on every emoji and on every single code point', () => {
        for (let code = 0x20; code < 0x1fbff; code++) {
            if (code >= 0xd800 && code <= 0xdfff) {
                continue;
            }
            const text = String.fromCodePoint(code);
            assert.deepEqual(graphemes(text), [text]);
        }
    });
});
