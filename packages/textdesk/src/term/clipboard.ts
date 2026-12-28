import { spawn } from 'node:child_process';

interface ClipboardTool {
    copy: readonly string[];
    paste: readonly string[];
}

/** The clipboard programs that fit the environment, best first. None when the session is remote: they would use the wrong machine. */
export function clipboardTools(env: NodeJS.ProcessEnv, platform: NodeJS.Platform): ClipboardTool[] {
    if (env.SSH_TTY || env.SSH_CONNECTION) {
        return [];
    }
    if (platform === 'darwin') {
        return [{ copy: ['pbcopy'], paste: ['pbpaste'] }];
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

function run(command: readonly string[], input: string | null): Promise<string | null> {
    return new Promise(resolve => {
        const child = spawn(command[0], command.slice(1), { stdio: ['pipe', input === null ? 'pipe' : 'ignore', 'ignore'], timeout: 2000 });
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
        if ((await run(tool.copy, text)) !== null) {
            return true;
        }
    }
    return false;
}

/** Reads the clipboard with the first tool that works, or returns null. */
export async function pasteWithTool(tools: readonly ClipboardTool[]): Promise<string | null> {
    for (const tool of tools) {
        const text = await run(tool.paste, null);
        if (text !== null) {
            return text;
        }
    }
    return null;
}
