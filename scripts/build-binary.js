// Builds a textdesk program into one executable file: Node.js and the program together.
//
// Usage: node scripts/build-binary.js <program.ts or .js> <output file>
//
// 1. esbuild bundles the program and its dependencies into one CommonJS file.
// 2. Node.js turns that into a "single executable application" blob.
// 3. A copy of the running Node.js gets the blob. The result works on the same system and processor type.
//
// See https://textdesk.postalsys.com/docs/deployment/binaries

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { build } from 'esbuild';
import { inject } from 'postject';

const [entry, output] = process.argv.slice(2);
if (!entry || !output) {
    console.error('Usage: node scripts/build-binary.js <program> <output file>');
    process.exit(1);
}

const mac = process.platform === 'darwin';
const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'textdesk-binary-'));
const bundle = path.join(folder, 'program.cjs');
const blob = path.join(folder, 'program.blob');
const config = path.join(folder, 'config.json');

try {
    await build({
        entryPoints: [entry],
        outfile: bundle,
        bundle: true,
        platform: 'node',
        format: 'cjs',
        target: 'node22',
        minify: true,
        legalComments: 'none'
    });
    fs.writeFileSync(config, JSON.stringify({ main: bundle, output: blob, disableExperimentalSEAWarning: true, useCodeCache: true }));
    execFileSync(process.execPath, ['--experimental-sea-config', config], { stdio: 'inherit' });

    fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
    fs.copyFileSync(fs.realpathSync(process.execPath), output);
    fs.chmodSync(output, 0o755);
    if (mac) {
        // macOS refuses a program whose signature no longer fits its content
        execFileSync('codesign', ['--remove-signature', output]);
    }
    await inject(output, 'NODE_SEA_BLOB', fs.readFileSync(blob), {
        sentinelFuse: 'NODE_SEA_FUSE_fce680ab2cc467b6e072b8b5df1996b2',
        ...(mac ? { machoSegmentName: 'NODE_SEA' } : {})
    });
    if (mac) {
        // An ad hoc signature is enough for this Mac. To give the program to others, sign it with a Developer ID
        execFileSync('codesign', ['--sign', '-', output]);
    }
    console.log(`${output}: ${Math.round(fs.statSync(output).size / 1024 / 1024)} MB`);
} finally {
    fs.rmSync(folder, { recursive: true, force: true });
}
