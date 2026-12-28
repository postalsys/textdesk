import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { fit, glyphs, sanitize, textWidth, truncate, wrap } from '../../src/term/width.js';

describe('text width', () => {
    const cases: [string, number][] = [
        ['', 0],
        ['abc', 3],
        ['õäöü', 4],
        ['漢字', 4],
        ['😀', 2],
        ['❤️', 2],
        ['👩‍💻', 2],
        ['🇪🇪', 2],
        ['e\u0301', 1],
        ['═║█▏', 4],
        ['ｆｕｌｌ', 8],
        ['한국', 4]
    ];
    for (const [text, width] of cases) {
        it(`measures ${JSON.stringify(text)} as ${width}`, () => assert.equal(textWidth(text), width));
    }

    it('truncates and pads by cells', () => {
        assert.equal(truncate('abcdef', 4), 'abc…');
        assert.equal(truncate('漢字漢字', 5), '漢字…');
        assert.equal(truncate('abc', 0), '');
        assert.equal(truncate('abcd', 1), '…');
        assert.equal(fit('漢', 4), '漢  ');
        assert.equal(fit('ab', 5, 'right'), '   ab');
        assert.equal(fit('ab', 5, 'center'), ' ab  ');
    });

    it('wraps at spaces and breaks only words that are too long', () => {
        assert.deepEqual(wrap('one two three', 7), ['one two', 'three']);
        assert.deepEqual(wrap('abcdefgh ij', 3), ['abc', 'def', 'gh', 'ij']);
        assert.deepEqual(wrap('a\n\nb', 5), ['a', '', 'b']);
    });

    it('never lets control characters through', () => {
        assert.equal(sanitize('a\x1b[31mb\x07c\u009bd'), 'a [31mb c d');
        assert.equal(sanitize('a\u202eb\u200bc'), 'abc');
        for (let code = 0; code < 0xa0; code++) {
            const text = glyphs(`x${String.fromCharCode(code)}y`)
                .map(glyph => glyph.text)
                .join('');
            assert.doesNotMatch(text, /[\x00-\x1f\x7f-\x9f]/);
        }
    });
});
