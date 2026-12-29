import assert from 'node:assert/strict';
import { after, describe, it } from 'node:test';
import { processes, stopReading } from '../monitor/system.ts';
import { read } from '../monitor/windows.ts';

describe('Readings of the system monitor on Windows', { skip: process.platform !== 'win32' }, () => {
    after(stopReading);

    // Without the rights of an administrator, this includes processes that keep their time to themselves
    it('have a processor time or null for every process', async () => {
        const list = (await read()).processes;
        assert.ok(list.length > 5);
        assert.deepEqual(
            list.filter(({ cpu }) => cpu !== null && typeof cpu !== 'number'),
            []
        );
    });

    it('give a load that is a number or null', async () => {
        await processes();
        const list = await processes();
        assert.ok(list.some(({ pid }) => pid === process.pid));
        assert.ok(list.every(({ cpu }) => cpu === null || Number.isFinite(cpu)));
    });
});
