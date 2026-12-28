#!/usr/bin/env node
import { Designer } from './app.js';
import { version } from './package-info.js';

const USAGE = `textdesk-designer ${version}

Usage:
  textdesk-designer [file]   Open a .form.json or .board.json file, or start a new one
  textdesk-designer --version
`;

async function main([first]: string[]): Promise<void> {
    if (first === '--version' || first === '-v') {
        console.log(version);
    } else if (first?.startsWith('-')) {
        console.error(USAGE);
        process.exitCode = first === '--help' || first === '-h' ? 0 : 1;
    } else {
        await new Designer({ file: first }).run();
    }
}

main(process.argv.slice(2)).catch((error: unknown) => {
    console.error((error as Error).message);
    process.exitCode = 1;
});
