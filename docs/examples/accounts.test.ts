import assert from 'node:assert/strict';
import { it } from 'node:test';
import { startApp, TestTerminal } from 'textdesk/testing';
import { AccountList } from './accounts.ts';

const start = () =>
    startApp(
        new AccountList(
            [
                { id: 'liis@example.com', state: 'connected' },
                { id: 'mari@example.com', state: 'paused' }
            ],
            { terminal: new TestTerminal(60, 16) }
        )
    );

it('pauses an account after a question', async () => {
    const test = await start();
    await test.press('F8');
    assert.ok(test.shows('Pause liis@example.com?'));
    await test.clickText('Yes');
    assert.equal(test.app.accounts.rows[0]?.state, 'paused');
    await test.stop();
});

it('does not offer it for an account that is paused already', async () => {
    const test = await start();
    await test.press('Down', 'F8');
    assert.ok(!test.shows('Pause mari@example.com?'));
    assert.equal(test.app.isEnabled('account.pause'), false);
    await test.stop();
});
