import { createRequire } from 'node:module';

/**
 * Loads the addon that gives the emulator the widths of joined characters. It reads its tables from the start of the
 * memory that Node.js shares between small buffers, and fails at random when another buffer was there first. Without
 * the shared memory, the tables get their own.
 */
function load(): typeof import('@xterm/addon-unicode-graphemes') {
    const { poolSize } = Buffer;
    Buffer.poolSize = 0;
    try {
        return createRequire(import.meta.url)('@xterm/addon-unicode-graphemes');
    } finally {
        Buffer.poolSize = poolSize;
    }
}

export const { UnicodeGraphemesAddon } = load();
