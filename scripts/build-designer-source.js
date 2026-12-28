// Turns a clean copy of the repository into the source package of the designer: one folder with the designer as npm gets
// it and the framework in its node_modules. The binaries are built from it, and it is a file of the release itself.
//
// Usage: npm run build-source, in a copy made by .github/release/build-source.sh. It DELETES everything else there, so
// it refuses to run in a git checkout.

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const root = process.cwd();
if (fs.existsSync(path.join(root, '.git'))) {
    console.error('This deletes the files around it. Run it through .github/release/build-source.sh');
    process.exit(1);
}

const run = (command, ...args) => execFileSync(command, args, { cwd: root, stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' });

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'textdesk-designer-'));
const app = path.join(work, 'app');

/** Packs a package as for npm, unpacks it into a folder and returns the packed file. */
function unpack(folder, target) {
    // The scripts of the package print too, the result is the JSON at the end
    const [{ filename }] = JSON.parse(run('npm', 'pack', '--json', '--silent', '--ignore-scripts', '--pack-destination', work, `./packages/${folder}`));
    fs.mkdirSync(target, { recursive: true });
    execFileSync('tar', ['-xzf', path.join(work, filename), '-C', target, '--strip-components', '1']);
    return path.join(work, filename);
}

run('npm', 'ci');
run('npm', 'run', 'build');
for (const folder of ['textdesk', 'designer']) {
    // Done by "prepack" for npm, which builds once more
    fs.copyFileSync(path.join(root, 'LICENSE'), path.join(root, 'packages', folder, 'LICENSE'));
}
unpack('designer', app);
const framework = unpack('textdesk', path.join(app, 'node_modules', 'textdesk'));
fs.mkdirSync(path.join(app, 'vendor'));
fs.copyFileSync(framework, path.join(app, 'vendor', 'textdesk.tgz'));
for (const name of ['winconf.cjs', 'assets']) {
    fs.cpSync(path.join(root, 'packages/designer', name), path.join(app, name), { recursive: true });
}

const file = path.join(app, 'package.json');
const { scripts: _scripts, ...manifest } = JSON.parse(fs.readFileSync(file, 'utf8'));
// pkg can only start CommonJS
manifest.bin = { [manifest.name]: './dist/cjs/cli.js' };
// `npm install` would look for a version that is only being published in the same minutes
manifest.dependencies.textdesk = 'file:./vendor/textdesk.tgz';
fs.writeFileSync(file, `${JSON.stringify(manifest, null, 4)}\n`);

for (const name of fs.readdirSync(root)) {
    fs.rmSync(path.join(root, name), { recursive: true, force: true });
}
fs.cpSync(app, root, { recursive: true });
fs.rmSync(work, { recursive: true, force: true });
