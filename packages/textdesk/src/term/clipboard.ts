import { spawn } from 'node:child_process';

interface ClipboardTool {
    copy: readonly string[];
    paste: readonly string[];
    /** Milliseconds until the tool is given up. */
    timeout?: number;
}

// The streams are read and written as bytes. The other way, [Console]::InputEncoding, would change the console for good
const POWERSHELL_COPY = '$reader = New-Object IO.StreamReader([Console]::OpenStandardInput(), [Text.Encoding]::UTF8); Set-Clipboard -Value $reader.ReadToEnd()';
const POWERSHELL_PASTE =
    '$bytes = [Text.Encoding]::UTF8.GetBytes([string](Get-Clipboard -Raw)); [Console]::OpenStandardOutput().Write($bytes, 0, $bytes.Length)';

function powershell(env: NodeJS.ProcessEnv): ClipboardTool {
    // With its full path, because Windows looks for programs in the current folder first
    const program = `${env.SystemRoot || 'C:\\Windows'}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`;
    const command = (script: string): string[] => [program, '-NoProfile', '-NonInteractive', '-Command', script];
    // It takes long to start on a busy machine
    return { copy: command(POWERSHELL_COPY), paste: command(POWERSHELL_PASTE), timeout: 10000 };
}

/** The clipboard programs that fit the environment, best first. None when the session is remote: they would use the wrong machine. */
export function clipboardTools(env: NodeJS.ProcessEnv, platform: NodeJS.Platform): ClipboardTool[] {
    if (env.SSH_TTY || env.SSH_CONNECTION) {
        return [];
    }
    if (platform === 'darwin') {
        return [{ copy: ['pbcopy'], paste: ['pbpaste'] }];
    }
    if (platform === 'win32') {
        return [powershell(env)];
    }
    const tools: ClipboardTool[] = [];
    if (env.WAYLAND_DISPLAY) {
        tools.push({ copy: ['wl-copy'], paste: ['wl-paste', '--no-newline'] });
    }
    if (env.DISPLAY) {
        tools.push(
            { copy: ['xclip', '-selection', 'clipboard'], paste: ['xclip', '-selection', 'clipboard', '-o'] },
            { copy: ['xsel', '--clipboard', '--input'], paste: ['xsel', '--clipboard', '--output'] }
        );
    }
    return tools;
}

function run(command: readonly string[], input: string | null, timeout = 2000): Promise<string | null> {
    return new Promise(resolve => {
        const child = spawn(command[0], command.slice(1), {
            stdio: ['pipe', input === null ? 'pipe' : 'ignore', 'ignore'],
            timeout,
            // Gives the tool a console of its own, so that it can not change ours
            windowsHide: true
        });
        const chunks: Buffer[] = [];
        child.on('error', () => resolve(null));
        child.stdout?.on('data', (chunk: Buffer) => chunks.push(chunk));
        // xclip stays in the background to serve the selection, so `exit` counts and not `close`
        child.on(input === null ? 'close' : 'exit', code => resolve(code === 0 ? Buffer.concat(chunks).toString('utf8') : null));
        child.stdin?.on('error', () => {});
        child.stdin?.end(input ?? '');
    });
}

/** Copies with the first tool that works. */
export async function copyWithTool(text: string, tools: readonly ClipboardTool[]): Promise<boolean> {
    for (const tool of tools) {
        if ((await run(tool.copy, text, tool.timeout)) !== null) {
            return true;
        }
    }
    return false;
}

/** Reads the clipboard with the first tool that works, or returns null. */
export async function pasteWithTool(tools: readonly ClipboardTool[]): Promise<string | null> {
    for (const tool of tools) {
        const text = await run(tool.paste, null, tool.timeout);
        if (text !== null) {
            return text;
        }
    }
    return null;
}
