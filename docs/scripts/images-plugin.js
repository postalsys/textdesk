// Remark plugin for the images of the docs. Runs after Docusaurus has turned a Markdown image into an <img> with the
// pixel size of its file.
//
// - A screenshot is taken at two pixels per CSS pixel and marked so (see scripts/screenshots/camera.mts). It gets half of
//   its pixel size as width and height, so that it is shown at the size it had on the screen.
// - It links to its own file, because a wide one is scaled down to the text column.

const fs = require('node:fs');
const path = require('node:path');

/** Pixels per metre from the pHYs chunk, which the screenshots have right after the header. 0 when there is none. */
function pixelsPerMetre(file) {
    const head = Buffer.alloc(54);
    const handle = fs.openSync(file, 'r');
    fs.readSync(handle, head, 0, head.length, 0);
    fs.closeSync(handle);
    return head.toString('latin1', 37, 41) === 'pHYs' ? head.readUInt32BE(41) : 0;
}

const isDouble = file => Math.round(pixelsPerMetre(file) * 0.0254) === 192;

function processImage(node, parent, index, vfile) {
    const attribute = name => node.attributes.find(entry => entry.name === name);
    const source = attribute('src')?.value;
    // require("!url-loader?...!./../../static/img/file.png").default
    const match = typeof source?.value === 'string' && source.value.match(/!([^!"]+\.png)"/);
    if (!match || !isDouble(path.resolve(path.dirname(vfile.path), match[1]))) {
        return;
    }
    for (const size of [attribute('width'), attribute('height')]) {
        size.value = String(Math.round(Number(size.value) / 2));
    }
    // An image that is a link already stays as it is
    if (parent.type !== 'link' && parent.name !== 'a') {
        parent.children[index] = {
            type: 'mdxJsxTextElement',
            name: 'a',
            attributes: [
                { type: 'mdxJsxAttribute', name: 'href', value: source },
                { type: 'mdxJsxAttribute', name: 'target', value: '_blank' },
                { type: 'mdxJsxAttribute', name: 'className', value: 'screenshot' },
                { type: 'mdxJsxAttribute', name: 'title', value: 'Open the image in full size' }
            ],
            children: [node]
        };
    }
}

module.exports = () => (tree, vfile) => {
    const walk = node =>
        (node.children ?? []).forEach((child, index) => {
            if (child.type === 'mdxJsxTextElement' && child.name === 'img') {
                processImage(child, node, index, vfile);
            } else {
                walk(child);
            }
        });
    walk(tree);
};
