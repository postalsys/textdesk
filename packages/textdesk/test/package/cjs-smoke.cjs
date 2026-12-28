'use strict';

// Loads the built CommonJS package in plain Node with require(esm) switched off, as a pkg binary does.

const assert = require('node:assert/strict');
const textdesk = require('textdesk');
const { startApp, TestTerminal } = require('textdesk/testing');

class Small extends textdesk.Application {
    constructor(options) {
        super(options);
        this.main = new textdesk.Grid({ panels: { bars: new textdesk.BarList({ title: 'Accounts', data: { connected: 3 } }) } });
    }
}

async function main() {
    const test = await startApp(new Small({ terminal: new TestTerminal(60, 20) }));
    assert.match(test.screen(), /═ Accounts ═[^]*connected █+/);
    await test.stop();
    assert.equal(textdesk.version, require('textdesk/package.json').version);
    console.log('The CommonJS build works');
}

main();
