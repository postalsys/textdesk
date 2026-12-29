#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';
import { generateTypes } from './forms/typegen.js';
import { version } from './package-info.js';
import { runPattern } from './pattern.js';

const USAGE = `textdesk ${version}

Usage:
  textdesk types <file or folder>...   Write a .ts file with types next to every
                                       .form.json and .board.json file
  textdesk types --check <...>         Only check that the .ts files are up to date
  textdesk pattern                     Show a test pattern: frames, colours,
                                       character widths, keys and the mouse
  textdesk --version
`;

const DESIGN = /\.(form|board)\.json$/;

async function findDesigns(target: string): Promise<string[]> {
    const stat = await fs.stat(target);
    if (!stat.isDirectory()) {
        return [target];
    }
    const names = await fs.readdir(target, { withFileTypes: true });
    const found = await Promise.all(
        names
            .filter(item => item.name !== 'node_modules' && !item.name.startsWith('.'))
            .map(async item => {
                const full = path.join(target, item.name);
                return item.isDirectory() ? findDesigns(full) : DESIGN.test(item.name) ? [full] : [];
            })
    );
    return found.flat().sort();
}

async function types(targets: string[], check: boolean): Promise<number> {
    const files = (await Promise.all(targets.map(findDesigns))).flat();
    let failed = 0;
    for (const file of files) {
        const output = file.replace(/\.json$/, '.ts');
        try {
            const source = generateTypes(JSON.parse(await fs.readFile(file, 'utf8')));
            const present = await fs.readFile(output, 'utf8').catch(() => null);
            // Git may have given the file the line ends of Windows
            if (present?.replaceAll('\r\n', '\n') === source) {
                continue;
            }
            if (check) {
                failed++;
                console.error(`${output} is not up to date`);
            } else {
                await fs.writeFile(output, source);
                console.log(output);
            }
        } catch (error) {
            failed++;
            console.error(`${file}: ${(error as Error).message}`);
        }
    }
    if (!files.length) {
        console.error('No .form.json or .board.json files found');
        return 1;
    }
    return failed ? 1 : 0;
}

async function main(args: string[]): Promise<number> {
    if (args.includes('--version') || args.includes('-v')) {
        console.log(version);
        return 0;
    }
    const [command, ...rest] = args;
    const targets = rest.filter(arg => arg !== '--check');
    if (command === 'types' && targets.length) {
        return types(targets, rest.includes('--check'));
    }
    if (command === 'pattern') {
        await runPattern();
        return 0;
    }
    console.error(USAGE);
    return command === '--help' || command === 'help' ? 0 : 1;
}

main(process.argv.slice(2)).then(
    code => {
        process.exitCode = code;
    },
    (error: unknown) => {
        console.error((error as Error).message);
        process.exitCode = 1;
    }
);
