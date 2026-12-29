import os from 'node:os';
import type { ReadStream, WriteStream } from 'node:tty';
import type { InputEvent } from '../core/events.js';
import * as ansi from './ansi.js';
import { clipboardTools, copyWithTool, pasteWithTool } from './clipboard.js';
import { InputParser } from './input.js';
import { isProbeEnd, PROBE, readCapabilities, takesClipboard } from './probe.js';
import { DEFAULT_CAPABILITIES, type Capabilities, type Terminal, type TerminalHandlers } from './terminal.js';

export interface NodeTerminalOptions {
    input?: ReadStream;
    output?: WriteStream;
    env?: NodeJS.ProcessEnv;
    /** The system the program runs on. Only tests have a reason to change it. */
    platform?: NodeJS.Platform;
    /** Report clicks, drags and the wheel. On by default. */
    mouse?: boolean;
    /** Use the clipboard programs of the system (pbcopy, wl-copy, xclip, PowerShell) in local sessions. On by default. */
    clipboardTools?: boolean;
    /** How long to wait for the terminal's answers, in milliseconds. */
    probeTimeout?: number;
}

/** After this time a lone Esc is the Esc key and not the beginning of a sequence. */
const ESCAPE_DELAY = 50;
// SIGBREAK is Ctrl+Break on Windows, which arrives as a signal in every mode. Other systems never send it
const SIGNALS = ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGQUIT', 'SIGBREAK'] as const;

/** The terminal the process runs in. Restores it on exit, on signals and when the program crashes. */
export class NodeTerminal implements Terminal {
    capabilities: Capabilities = DEFAULT_CAPABILITIES;
    private input: ReadStream;
    private output: WriteStream;
    private env: NodeJS.ProcessEnv;
    private windows: boolean;
    private platform: NodeJS.Platform;
    private options: NodeTerminalOptions;
    private parser = new InputParser();
    private handlers: TerminalHandlers | null = null;
    private escapeTimer: NodeJS.Timeout | null = null;
    private active = false;
    private probeReply: ((reply: string) => void) | null = null;
    private titleBefore = '';
    private titled = false;
    private takesClipboard = false;
    private reported: { cols: number; rows: number } | null = null;

    constructor(options: NodeTerminalOptions = {}) {
        this.options = options;
        this.input = options.input ?? process.stdin;
        this.output = options.output ?? process.stdout;
        this.env = options.env ?? process.env;
        this.platform = options.platform ?? process.platform;
        this.windows = this.platform === 'win32';
        this.parser.shiftedFunctions = this.env.TERM !== 'linux';
    }

    get cols(): number {
        return this.reported?.cols ?? this.output.columns ?? 80;
    }

    get rows(): number {
        return this.reported?.rows ?? this.output.rows ?? 24;
    }

    get ready(): boolean {
        return !this.output.writableNeedDrain;
    }

    whenReady(callback: () => void): void {
        this.output.once('drain', callback);
    }

    write(data: string): void {
        if (this.active) {
            this.output.write(data);
        }
    }

    async start(handlers: TerminalHandlers): Promise<void> {
        if (!this.input.isTTY || !this.output.isTTY || this.env.TERM === 'dumb') {
            throw new Error('This program needs an interactive terminal');
        }
        this.handlers = handlers;
        this.input.on('data', this.onData);
        this.input.on('end', this.onEnd);
        this.input.on('error', this.onEnd);
        // Stays attached for good: a terminal that has gone reports the last write as failed later on
        this.output.on('error', this.onOutputError);
        this.output.on('resize', this.onResize);
        process.on('exit', this.restore);
        // Runs before Node prints the error of a crash, so the message lands on the normal screen
        process.on('uncaughtExceptionMonitor', this.restore);
        process.on('SIGCONT', this.onContinue);
        for (const signal of SIGNALS) {
            process.on(signal, this.onSignal);
        }
        if (this.windows) {
            // Node.js reads the title of the window here. The terminals of Windows can not keep the old one themselves
            this.titleBefore = process.title;
        }
        this.input.setRawMode(true);
        this.input.resume();
        this.active = true;
        this.output.write(ansi.pushTitle + ansi.enterAltScreen + ansi.hideCursor + ansi.disableWrap);
        this.capabilities = await this.probe();
        if (this.active) {
            this.output.write(this.setup());
        }
    }

    stop(): void {
        this.restore();
        if (!this.handlers) {
            return;
        }
        this.handlers = null;
        this.input.off('data', this.onData);
        this.input.off('end', this.onEnd);
        this.input.off('error', this.onEnd);
        this.output.off('resize', this.onResize);
        process.off('exit', this.restore);
        process.off('uncaughtExceptionMonitor', this.restore);
        process.off('SIGCONT', this.onContinue);
        for (const signal of SIGNALS) {
            process.off(signal, this.onSignal);
        }
        this.input.pause();
    }

    copy(text: string): void {
        this.write(ansi.copyToClipboard(text));
        // Starting PowerShell takes its time, so it is only used where the terminal does not take the text
        if (this.options.clipboardTools !== false && !(this.windows && this.takesClipboard)) {
            void copyWithTool(text, clipboardTools(this.env, this.platform));
        }
    }

    async paste(): Promise<string | null> {
        return this.options.clipboardTools === false ? null : pasteWithTool(clipboardTools(this.env, this.platform));
    }

    setTitle(title: string): void {
        this.titled = true;
        this.write(ansi.setTitle(title));
    }

    /** Leaves the terminal as it was found. Safe to call at any time and more than once. */
    readonly restore = (): void => {
        if (!this.active) {
            return;
        }
        this.active = false;
        const { capabilities } = this;
        try {
            this.output.write(
                (capabilities.kittyKeyboard ? ansi.disableKittyKeyboard : '') +
                    (capabilities.resizeReports ? ansi.disableResizeReports : '') +
                    ansi.disableMouse +
                    ansi.disablePaste +
                    ansi.restoreAltEscape +
                    ansi.endSync +
                    ansi.enableWrap +
                    ansi.resetStyle +
                    ansi.cursorDefault +
                    ansi.leaveAltScreen +
                    ansi.showCursor +
                    ansi.popTitle +
                    (this.windows && this.titled ? ansi.setTitle(this.titleBefore) : '')
            );
            this.input.setRawMode(false);
        } catch {
            // The terminal is gone, there is nothing left to restore
        }
    };

    private setup(): string {
        const { capabilities } = this;
        return (
            ansi.enterAltScreen +
            ansi.disableWrap +
            ansi.enablePaste +
            ansi.enableAltEscape +
            (this.options.mouse === false ? '' : ansi.enableMouse) +
            (capabilities.resizeReports ? ansi.enableResizeReports : '') +
            (capabilities.kittyKeyboard ? ansi.enableKittyKeyboard : '') +
            ansi.clearScreen
        );
    }

    private async probe(): Promise<Capabilities> {
        const replies: string[] = [];
        this.parser.expectReplies = true;
        await new Promise<void>(resolve => {
            const timer = setTimeout(resolve, this.options.probeTimeout ?? 1000);
            this.probeReply = reply => {
                replies.push(reply);
                if (isProbeEnd(reply)) {
                    clearTimeout(timer);
                    resolve();
                }
            };
            this.output.write(PROBE);
        });
        this.probeReply = null;
        this.parser.expectReplies = false;
        this.takesClipboard = takesClipboard(replies);
        return readCapabilities(replies, this.env, this.platform);
    }

    private emit(events: readonly InputEvent[]): void {
        for (const event of events) {
            if (event.type === 'reply') {
                this.probeReply?.(event.data);
            } else {
                if (event.type === 'resize') {
                    if (event.cols < 1 || event.rows < 1) {
                        continue;
                    }
                    this.reported = { cols: event.cols, rows: event.rows };
                }
                this.handlers?.onEvent(event);
            }
        }
    }

    private readonly onData = (data: Buffer): void => {
        if (this.escapeTimer) {
            clearTimeout(this.escapeTimer);
            this.escapeTimer = null;
        }
        this.emit(this.parser.feed(data));
        // While the terminal is answering, a slow connection may cut an answer in two
        if (this.parser.pending && !this.probeReply) {
            this.escapeTimer = setTimeout(() => {
                this.escapeTimer = null;
                this.emit(this.parser.flush());
            }, ESCAPE_DELAY);
        }
    };

    private readonly onResize = (): void => {
        // With reports on, the size arrives in the input as well. The latest one of the two counts
        this.reported = null;
        this.handlers?.onEvent({ type: 'resize', cols: this.cols, rows: this.rows });
    };

    private readonly onEnd = (): void => {
        // The window was closed or the connection was cut. There is nothing left to write to
        this.active = false;
        this.handlers?.onClose();
    };

    private readonly onOutputError = (): void => {
        if (this.active) {
            this.onEnd();
        }
    };

    private readonly onSignal = (signal: NodeJS.Signals): void => {
        this.restore();
        process.off(signal, this.onSignal);
        if (process.listenerCount(signal) > 0) {
            return;
        }
        if (this.windows) {
            // Windows has no signals that a process could send to itself, so this is the status a shell would show
            process.exit(128 + (os.constants.signals[signal] ?? 0));
        } else {
            // The default action, which sets the exit status other programs expect
            process.kill(process.pid, signal);
        }
    };

    private readonly onContinue = (): void => {
        if (this.active) {
            this.input.setRawMode(true);
            this.output.write(this.setup());
            this.handlers?.onRefresh();
        }
    };
}
