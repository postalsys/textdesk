// Bundles the live demos into static/live/ from the sources of this checkout, see live/README.md. Runs before `npm start`
// and `npm run build`. The root of the repository needs `npm ci && npm run build` first, for the generated files.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const site = fileURLToPath(new URL('..', import.meta.url));
const root = path.join(site, '..');
const output = path.join(site, 'static', 'live');

/** The demos by name. The examples of the pages can all be demos. */
const EXAMPLES = [
    'first-dashboard',
    'layouts',
    'charts',
    'lists',
    'menus',
    'tasks',
    'windows',
    'dialogs',
    'controls',
    'themes',
    'custom-view',
    'form',
    'board'
];
const demos = {
    host: path.join(site, 'live/host.ts'),
    designer: path.join(site, 'live/designer.ts'),
    pattern: path.join(site, 'live/pattern.ts'),
    gallery: path.join(root, 'samples/gallery/main.ts'),
    monitor: path.join(root, 'samples/monitor/main.ts'),
    ...Object.fromEntries(EXAMPLES.map(name => [name, path.join(site, 'examples', `${name}.ts`)]))
};

if (!fs.existsSync(path.join(root, 'packages/textdesk/src/package-info.ts'))) {
    console.error('Run "npm ci && npm run build" in the root of the repository first.');
    process.exit(1);
}

/** Sends the imports of the programs to the sources of the packages and to the stand-ins for Node.js. */
const browser = {
    name: 'browser',
    setup({ onResolve }) {
        onResolve({ filter: /^textdesk$/ }, () => ({ path: path.join(root, 'packages/textdesk/src/index.ts') }));
        onResolve({ filter: /^node:/ }, ({ path: name }) => ({ path: path.join(site, 'live/node', `${name.replace(/^node:|\/promises$/g, '')}.ts`) }));
        onResolve({ filter: /^\.\/system\.ts$/ }, () => ({ path: path.join(site, 'live/machine.ts') }));
    }
};

fs.rmSync(output, { recursive: true, force: true });
await build({
    entryPoints: demos,
    outdir: output,
    bundle: true,
    splitting: true,
    format: 'esm',
    target: 'es2022',
    minify: true,
    legalComments: 'none',
    nodePaths: [path.join(site, 'node_modules')],
    plugins: [browser],
    logLevel: 'warning'
});
const copies = {
    'demo.html': 'live/demo.html',
    'host.css': 'node_modules/@xterm/xterm/css/xterm.css',
    'plex.woff2': 'node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-400-normal.woff2',
    'plex-ext.woff2': 'node_modules/@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-ext-400-normal.woff2'
};
for (const [name, source] of Object.entries(copies)) {
    fs.copyFileSync(path.join(site, source), path.join(output, name));
}
const size = fs.readdirSync(output).reduce((sum, name) => sum + fs.statSync(path.join(output, name)).size, 0);
console.log(`${Object.keys(demos).length - 1} live demos, ${Math.round(size / 1024)} KB`);
