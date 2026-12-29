import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { InputEvent } from '../../src/core/events.js';
import { InputParser } from '../../src/term/input.js';

const names = (events: InputEvent[]): string[] => events.map(event => (event.type === 'key' ? event.key : event.type));
const parse = (data: string | Buffer): string[] => names(new InputParser().feed(data));

describe('InputParser keys', () => {
    const cases: [string, string, string[]][] = [
        ['plain text', 'aB ', ['a', 'B', 'Space']],
        ['accents and emoji', 'õ😀', ['õ', '😀']],
        ['control keys', '\x03\r\t\x7f\x00', ['Ctrl+C', 'Enter', 'Tab', 'Backspace', 'Ctrl+Space']],
        ['alt and a letter', '\x1bx\x1bX', ['Alt+X', 'Alt+Shift+X']],
        ['alt and a symbol', '\x1b?', ['Alt+?']],
        ['alt with a control key', '\x1b\r\x1b\x03', ['Alt+Enter', 'Ctrl+Alt+C']],
        ['arrows in both modes', '\x1b[A\x1bOB', ['Up', 'Down']],
        ['modified arrows', '\x1b[1;5C\x1b[1;2D\x1b[1;4A', ['Ctrl+Right', 'Shift+Left', 'Alt+Shift+Up']],
        ['function keys', '\x1bOP\x1b[15~\x1b[21~\x1b[24~', ['F1', 'F5', 'F10', 'F12']],
        ['modified function keys', '\x1b[1;2R\x1b[17;5~\x1b[13;3~', ['Shift+F3', 'Ctrl+F6', 'Alt+F3']],
        ['Linux console function keys', '\x1b[[A\x1b[[E', ['F1', 'F5']],
        ['alt sent as a double escape', '\x1b\x1b[A', ['Alt+Up']],
        ['shift and tab', '\x1b[Z', ['Shift+Tab']],
        ['Kitty protocol', '\x1b[27u\x1b[99;5u\x1b[120;3u\x1b[13;5u', ['Esc', 'Ctrl+C', 'Alt+X', 'Ctrl+Enter']],
        ['Kitty protocol with shift', '\x1b[97:65;2u\x1b[99;6u', ['A', 'Ctrl+Shift+C']],
        ['Kitty protocol on a Cyrillic layout', '\x1b[1089::99;5u', ['Ctrl+C']],
        ['Kitty key releases are ignored', '\x1b[97;1:3u\x1b[1;1:3A', []],
        ['Kitty keypad', '\x1b[57414u\x1b[57404u', ['Enter', '5']],
        ['modifyOtherKeys', '\x1b[27;5;105~', ['Ctrl+I']],
        ['focus reports', '\x1b[I\x1b[O', ['focus', 'focus']]
    ];
    for (const [title, input, expected] of cases) {
        it(`reads ${title}`, () => assert.deepEqual(parse(input), expected));
        it(`reads ${title} one byte at a time`, () => {
            const parser = new InputParser();
            const events = [...Buffer.from(input)].flatMap(byte => parser.feed(Buffer.from([byte])));
            assert.deepEqual(names([...events, ...parser.flush()]), expected);
        });
    }

    it('takes a lone escape as the Esc key only after a pause', () => {
        const parser = new InputParser();
        assert.deepEqual(parser.feed('\x1b'), []);
        assert.equal(parser.pending, true);
        assert.deepEqual(names(parser.flush()), ['Esc']);
        assert.equal(parser.pending, false);
    });

    it('reads two quick Esc presses', () => {
        const parser = new InputParser();
        assert.deepEqual(names([...parser.feed('\x1b\x1b'), ...parser.flush()]), ['Esc', 'Esc']);
    });

    it('survives broken sequences', () => {
        for (const input of ['\x1b[\x01', '\x1b[999', '\x1bP never ends', '\x1b[<;;M', '\x1b[1;', '\x1b]52;c;', '\x1b[99999999999u']) {
            const parser = new InputParser();
            parser.feed(input);
            parser.flush();
            assert.ok(names([...parser.feed('ok'), ...parser.flush()]).includes('k'), JSON.stringify(input));
        }
    });
});

describe('InputParser mouse, paste and reports', () => {
    it('reads clicks, drags, releases and the wheel', () => {
        const events = new InputParser().feed('\x1b[<0;11;6M\x1b[<32;12;6M\x1b[<0;12;6m\x1b[<65;1;1M\x1b[<2;300;250M');
        const brief = events.map(e => (e.type === 'mouse' ? [e.action, e.button, e.x, e.y, e.wheel] : []));
        assert.deepEqual(brief, [
            ['down', 'left', 10, 5, 0],
            ['drag', 'left', 11, 5, 0],
            ['up', 'left', 11, 5, 0],
            ['wheel', 'none', 0, 0, 1],
            ['down', 'right', 299, 249, 0]
        ]);
    });

    it('counts double clicks, but not across time or place', () => {
        let time = 1000;
        const parser = new InputParser(() => time);
        const clicks = (x: number): number => {
            const [event] = parser.feed(`\x1b[<0;${x};1M`);
            return event?.type === 'mouse' ? event.clicks : 0;
        };
        assert.deepEqual([clicks(5), clicks(5), clicks(5)], [1, 2, 1]);
        assert.equal(clicks(6), 1);
        time += 1000;
        assert.equal(clicks(6), 1);
    });

    it('collects a paste as one block, also when it is cut anywhere', () => {
        const text = 'one\r\ntwo \x1b[A õ';
        const input = Buffer.from(`\x1b[200~${text}\x1b[201~x`);
        for (let cut = 1; cut < input.length; cut++) {
            const parser = new InputParser();
            const events = [...parser.feed(input.subarray(0, cut)), ...parser.feed(input.subarray(cut))];
            assert.deepEqual(events[0], { type: 'paste', text: 'one\ntwo \x1b[A õ' });
            assert.deepEqual(names(events), ['paste', 'x']);
        }
    });

    it('reads function keys as rxvt and older Node.js versions on Windows send them', () => {
        const parser = new InputParser();
        const read = (codes: string[]): string[] => codes.flatMap(code => names([...parser.feed(`\x1b[${code}`), ...parser.flush()]));
        assert.deepEqual(read(['14^', '15^', '29~', '34~', '21^']), ['Ctrl+F4', 'Ctrl+F5', 'Shift+F6', 'Shift+F10', 'Ctrl+F10']);
        assert.deepEqual(read(['28^', '23$', '24@', '23^']), ['Ctrl+Shift+F5', 'Shift+F11', 'Ctrl+Shift+F12', 'Ctrl+F11']);
        assert.deepEqual(names([...parser.feed('\x1b\x1b[29~\x1b\x1b[14^')]), ['Alt+Shift+F6', 'Ctrl+Alt+F4']);
        parser.shiftedFunctions = false;
        assert.deepEqual(read(['29~', '20~']), ['F9']);
        // The start of an answer is not a key
        assert.deepEqual(names(parser.feed('\x1b[?2026;2$y')), ['reply']);
    });

    it('reads size reports and answers', () => {
        const parser = new InputParser();
        assert.deepEqual(parser.feed('\x1b[48;48;217;768;1736t'), [{ type: 'resize', rows: 48, cols: 217 }]);
        parser.expectReplies = true;
        assert.deepEqual(names(parser.feed('\x1b[1;8R\x1b[?62;22c\x1bP>|rex 1.0\x1b\\\x1b[?2026;2$y')), ['reply', 'reply', 'reply', 'reply']);
    });
});
