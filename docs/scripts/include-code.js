// Remark plugin that fills code blocks from the programs in examples/, so that the pages show code that runs:
//
//   ```ts file=charts.ts#gauge
//   ```
//
// The part after # is a region of the file, between "// #region gauge" and "// #endregion". Without it the whole file is
// shown. The marks of the regions themselves are left out.

const fs = require('node:fs');
const path = require('node:path');

const EXAMPLES = path.join(__dirname, '..', 'examples');
const MARK = /^\s*\/\/ #(region|endregion)/;

function readCode(reference) {
    const [name, region] = reference.split('#');
    const file = path.join(EXAMPLES, name);
    let lines = fs.readFileSync(file, 'utf8').trimEnd().split('\n');
    if (region) {
        const start = lines.findIndex(line => line.trim() === `// #region ${region}`);
        const end = lines.findIndex((line, i) => i > start && line.trim() === '// #endregion');
        if (start < 0 || end < 0) {
            throw new Error(`${name} has no region ${region}`);
        }
        lines = lines.slice(start + 1, end);
    }
    lines = lines.filter(line => !MARK.test(line));
    const indent = Math.min(...lines.filter(line => line.trim()).map(line => line.length - line.trimStart().length));
    return lines.map(line => line.slice(indent)).join('\n');
}

module.exports = () => tree => {
    const walk = node => {
        const reference = node.type === 'code' && /(?:^|\s)file=(\S+)/.exec(node.meta ?? '')?.[1];
        if (reference) {
            node.value = readCode(reference);
        }
        node.children?.forEach(walk);
    };
    walk(tree);
};
module.exports.readCode = readCode;
