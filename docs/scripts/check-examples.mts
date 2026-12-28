// Compiles the code of the documentation against the packages of this checkout: the programs in examples/ and every ```ts
// block of the pages. Needs `npm run build` in the root of the repository.
//
// A block without imports is a part of a program. It is completed like this:
// - names that textdesk exports are imported,
// - a block that begins with `override` or a method is put into a class that extends Application,
// - any other block runs in a method of one, so `this` is the application, and `app` is another name for it,
// - names listed in the fence, as in ```ts given=store,refresh, stand for something of the reader.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const site = fileURLToPath(new URL('..', import.meta.url));
const pages = path.join(site, 'docs');
const examples = path.join(site, 'examples');
const output = path.join(examples, '.snippets');
const { readCode } = createRequire(import.meta.url)('./include-code.js') as { readCode: (reference: string) => string };

const packages = path.join(site, '..', 'packages', 'textdesk', 'dist', 'esm');
const exportsOf = (file: string): string[] => {
    const text = fs.readFileSync(path.join(packages, file), 'utf8');
    const listed = [...text.matchAll(/export (?:type )?\{([^}]*)\}/g)].flatMap(match => match[1]!.split(',').map(name => name.replace(/\btype\b/, '').trim()));
    const starred = [...text.matchAll(/export \* from '\.\/([^']+)\.js'/g)].flatMap(match => declared(`${match[1]}.d.ts`));
    return [...listed, ...starred].filter(Boolean);
};
const declared = (file: string): string[] =>
    [...fs.readFileSync(path.join(packages, file), 'utf8').matchAll(/export (?:declare )?(?:abstract )?(?:class|const|function|interface|type) (\w+)/g)].map(
        match => match[1]!
    );

const main = [...new Set(exportsOf('index.d.ts'))];
const testing = declared('testing/index.d.ts');

const importsFor = (code: string, names: readonly string[], from: string): string => {
    const used = names.filter(
        name => new RegExp(`(?<![.\\w'])${name}\\b(?!')`).test(code) && !new RegExp(`(class|const|interface|function|type) ${name}\\b`).test(code)
    );
    return used.length ? `import { ${used.join(', ')} } from '${from}';\n` : '';
};

function complete(code: string, meta: string): string {
    const given = /given=(\S+)/.exec(meta)?.[1]?.split(',') ?? [];
    const declarations = given.map(name => `declare const ${name}: any;\n`).join('');
    if (/^import /m.test(code)) {
        return declarations + code;
    }
    const head = importsFor(`${code} Application`, main, 'textdesk') + importsFor(code, testing, 'textdesk/testing') + declarations;
    const first = code.split('\n').find(line => line.trim() && !line.trim().startsWith('//')) ?? '';
    if (/^(override|async \w+\(|\w+ = |\w+\(.*\{$)/.test(first)) {
        return `${head}export class Example extends Application {\n${code}\n}\n`;
    }
    if (/^(export |class |interface )/.test(first)) {
        return `${head}${code}\nexport {};\n`;
    }
    return `${head}export class Example extends Application {\nasync example(app: Application): Promise<void> {\n${code}\n}\n}\n`;
}

fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output);
let count = 0;
for (const name of (fs.readdirSync(pages, { recursive: true }) as string[]).filter(item => item.endsWith('.md'))) {
    const text = fs.readFileSync(path.join(pages, name), 'utf8');
    for (const match of text.matchAll(/^```(\w+)([^\n]*)\n([\s\S]*?)^```$/gm)) {
        const [, language, meta = '', code = ''] = match;
        const reference = /file=(\S+)/.exec(meta)?.[1];
        if (reference) {
            // Throws when the file or the region does not exist
            readCode(reference);
        } else if (language === 'ts') {
            const line = text.slice(0, match.index).split('\n').length;
            fs.writeFileSync(path.join(output, `${name.replace(/\.md$/, '').replaceAll('/', '.')}.line${line}.ts`), complete(code, meta));
            count++;
        }
    }
}

const tsc = createRequire(import.meta.url).resolve('typescript/bin/tsc');
const { status } = spawnSync(process.execPath, [tsc, '-p', examples, '--noUnusedLocals', 'false'], { stdio: 'inherit' });
console.log(status ? 'The code of the documentation has mistakes' : `The examples and ${count} code blocks compile`);
process.exitCode = status ?? 1;
