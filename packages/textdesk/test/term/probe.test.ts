import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ScreenBuffer } from '../../src/screen/buffer.js';
import { Renderer } from '../../src/screen/renderer.js';
import { isProbeEnd, readCapabilities, takesClipboard } from '../../src/term/probe.js';

const MODERN = [
    '\x1bP>|rex 1.0.1\x1b\\',
    '\x1b[?0u',
    '\x1b[?2026;2$y',
    '\x1b[?2048;2$y',
    '\x1bP1$r0;38:2::1:2:3m\x1b\\',
    '\x1b[1;8R',
    '\x1b[2;3R',
    '\x1b[3;3R',
    '\x1b[4;3R',
    '\x1b[?62;22c'
];

describe('readCapabilities', () => {
    it('reads the answers of a modern terminal', () => {
        assert.deepEqual(readCapabilities(MODERN, { TERM: 'xterm' }), {
            colors: 'truecolor',
            sync: true,
            kittyKeyboard: true,
            resizeReports: true,
            narrowFrames: true,
            eighthBlocks: true,
            joinedEmoji: true,
            wideSymbols: true,
            flags: true,
            name: 'rex 1.0.1'
        });
    });

    it('goes by the environment where there is no answer', () => {
        const colors = (env: NodeJS.ProcessEnv): string => readCapabilities([], env).colors;
        assert.equal(colors({ TERM: 'xterm-256color' }), '256');
        assert.equal(colors({ TERM: 'xterm-256color', COLORTERM: 'truecolor' }), 'truecolor');
        assert.equal(colors({ TERM: 'linux' }), '16');
        assert.equal(colors({ TERM: 'vt220' }), 'mono');
        assert.equal(colors({ TERM: 'xterm-256color', COLORTERM: 'truecolor', NO_COLOR: '1' }), 'mono');
        assert.equal(colors({ TERM: 'xterm', NO_COLOR: '1', TEXTDESK_COLORS: '256' }), '256');
        assert.equal(readCapabilities([], {}).joinedEmoji, true);
    });

    it('expects 24-bit colours on Windows, where nothing tells', () => {
        const colors = (env: NodeJS.ProcessEnv): string => readCapabilities([], env, 'win32').colors;
        assert.equal(colors({}), 'truecolor');
        assert.equal(colors({ TERM: 'xterm-256color' }), 'truecolor');
        assert.equal(colors({ NO_COLOR: '1' }), 'mono');
        assert.equal(colors({ TEXTDESK_COLORS: '16' }), '16');
    });

    it('reads whether the terminal takes text for the clipboard', () => {
        assert.equal(takesClipboard(['\x1b[?0u', '\x1b[?61;4;6;7;14;21;22;23;24;28;32;42;52c']), true);
        assert.equal(takesClipboard(['\x1b[?62;52;22c']), true);
        assert.equal(takesClipboard(['\x1b[?62;152;22c', '\x1b[1;52R']), false);
        assert.equal(takesClipboard([]), false);
    });

    it('notices terminals with other character widths', () => {
        const { narrowFrames, joinedEmoji, wideSymbols, flags } = readCapabilities(['\x1b[1;15R\x1b[2;5R\x1b[3;2R\x1b[4;5R'], {});
        assert.deepEqual([narrowFrames, joinedEmoji, wideSymbols, flags], [false, false, false, false]);
    });

    it('does not trust the width of a flag where emoji are not joined, as in Terminal on macOS', () => {
        const { joinedEmoji, flags } = readCapabilities(['\x1b[1;8R\x1b[2;5R\x1b[3;2R\x1b[4;3R'], {});
        assert.deepEqual([joinedEmoji, flags], [false, false]);
    });

    it('is not misled when the first width gets lost, as in Windows Terminal', () => {
        const { narrowFrames, joinedEmoji, wideSymbols, flags } = readCapabilities(['\x1b[2;5R\x1b[3;2R\x1b[4;5R'], {});
        assert.deepEqual([narrowFrames, joinedEmoji, wideSymbols, flags], [true, false, false, false]);
    });

    it('expects no flags on Windows, whatever width they have', () => {
        assert.equal(readCapabilities(MODERN, {}, 'win32').flags, false);
    });

    it('expects blocks of eighths everywhere but in the classic console of Windows', () => {
        const eighths = (replies: string[], env: NodeJS.ProcessEnv, platform?: NodeJS.Platform): boolean =>
            readCapabilities(replies, env, platform).eighthBlocks;
        const classic = ['\x1b[?2026;0$y', '\x1b[?61;1;6;7;21;22;23;24;28;32;42;52c'];
        assert.equal(eighths(classic, {}, 'win32'), false);
        assert.equal(eighths([], {}, 'win32'), false);
        assert.equal(eighths(['\x1b[?2026;2$y'], {}, 'win32'), true);
        assert.equal(eighths(classic, { WT_SESSION: 'x' }, 'win32'), true);
        assert.equal(eighths(classic, { TERM_PROGRAM: 'vscode' }, 'win32'), true);
        assert.equal(eighths(classic, {}), true);
    });

    it('refuses modes that are locked or unknown', () => {
        const { sync, resizeReports } = readCapabilities(['\x1b[?2026;0$y\x1b[?2048;4$y'], {});
        assert.deepEqual([sync, resizeReports], [false, false]);
    });

    it('knows the last answer', () => {
        assert.equal(isProbeEnd('\x1b[?62;22c'), true);
        assert.equal(isProbeEnd('\x1b[?0u'), false);
    });
});

describe('Composed emoji', () => {
    const draw = (options: { splitEmoji?: boolean; narrowSymbols?: boolean; flagLetters?: boolean }): string => {
        const buffer = new ScreenBuffer(8, 1);
        buffer.write(0, 0, '👩‍💻❤️😀👍🏽', 0x1f);
        return new Renderer({ depth: '16', sync: false, ...options }).render(buffer, null);
    };

    it('are drawn as they are where the terminal can', () => {
        assert.ok(draw({}).includes('👩‍💻') && draw({}).includes('❤️') && draw({}).includes('👍🏽'));
    });

    it('show the letters of a flag where there are no flags', () => {
        const buffer = new ScreenBuffer(4, 1);
        buffer.write(0, 0, '🇪🇪', 0x1f);
        assert.ok(new Renderer({ depth: '16', sync: false, flagLetters: true }).render(buffer, null).includes('EE'));
    });

    it('are simplified where it can not, and keep their two cells', () => {
        const output = draw({ splitEmoji: true, narrowSymbols: true });
        assert.ok(
            output.includes('👩') &&
                !output.includes('💻') &&
                !output.includes('\ufe0f') &&
                output.includes('😀') &&
                output.includes('👍') &&
                !output.includes('🏽')
        );
        assert.ok(output.includes('\x1b[1;5H'), 'what follows is placed by its column');
    });
});
