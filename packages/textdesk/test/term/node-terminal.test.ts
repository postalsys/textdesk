import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { describe, it } from 'node:test';
import type { ReadStream, WriteStream } from 'node:tty';
import { NodeTerminal } from '../../src/term/node-terminal.js';

class FakeInput extends EventEmitter {
    isTTY = true;
    raw = false;
    setRawMode(raw: boolean): this {
        this.raw = raw;
        return this;
    }
    resume(): this {
        return this;
    }
    pause(): this {
        return this;
    }
}

class FakeOutput extends EventEmitter {
    isTTY = true;
    columns = 80;
    rows = 25;
    writableNeedDrain = false;
    text = '';
    write(data: string): boolean {
        this.text += data;
        return true;
    }
}

const TITLE_BEFORE = 'The shell';

async function start(platform: NodeJS.Platform): Promise<{ terminal: NodeTerminal; input: FakeInput; output: FakeOutput }> {
    const [input, output] = [new FakeInput(), new FakeOutput()];
    const terminal = new NodeTerminal({
        input: input as unknown as ReadStream,
        output: output as unknown as WriteStream,
        env: {},
        platform,
        clipboardTools: false
    });
    const started = terminal.start({ onEvent() {}, onRefresh() {}, onClose() {} });
    input.emit('data', Buffer.from('\x1b[?61;52c'));
    await started;
    return { terminal, input, output };
}

/** Sends a signal to the listeners in this process only, and returns the status it would end with. */
function signalled(signal: NodeJS.Signals): { exit?: number; kill?: string } {
    const { exit, kill } = process;
    const seen: { exit?: number; kill?: string } = {};
    process.exit = ((code: number) => {
        seen.exit = code;
    }) as typeof process.exit;
    process.kill = ((_pid: number, name: string) => {
        seen.kill = name;
        return true;
    }) as typeof process.kill;
    try {
        process.emit(signal, signal);
    } finally {
        Object.assign(process, { exit, kill });
    }
    return seen;
}

describe('NodeTerminal', () => {
    it('puts the title of the window back on Windows, where the terminal can not', async () => {
        const before = process.title;
        process.title = TITLE_BEFORE;
        const windows = await start('win32');
        const linux = await start('linux');
        const untitled = await start('win32');
        const old = process.title;
        process.title = before;
        for (const { terminal } of [windows, linux]) {
            terminal.setTitle('Monitor');
        }
        for (const { terminal } of [windows, linux, untitled]) {
            terminal.stop();
        }
        assert.ok(windows.output.text.endsWith(`\x1b]2;${old}\x1b\\`));
        assert.ok(linux.output.text.endsWith('\x1b[23;2t'));
        assert.ok(untitled.output.text.endsWith('\x1b[23;2t'));
    });

    it('ends with an exit status on Windows, which has no signals to send', async () => {
        for (const [signal, status] of [
            ['SIGHUP', 129],
            ['SIGINT', 130]
        ] as const) {
            const { terminal, input, output } = await start('win32');
            assert.deepEqual(signalled(signal), { exit: status });
            assert.equal(input.raw, false);
            assert.ok(output.text.includes('\x1b[?1049l'));
            terminal.stop();
        }
    });

    it('restores the terminal on Ctrl+Break', async () => {
        const { terminal, input, output } = await start('win32');
        assert.ok(signalled('SIGBREAK').exit! >= 128);
        assert.equal(input.raw, false);
        assert.ok(output.text.includes('\x1b[?1049l'));
        terminal.stop();
    });

    it('ends by the signal elsewhere', async () => {
        const { terminal } = await start('linux');
        assert.deepEqual(signalled('SIGTERM'), { kill: 'SIGTERM' });
        terminal.stop();
    });
});
