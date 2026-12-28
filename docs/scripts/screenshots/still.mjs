// Loaded into a program before it starts (node --import), so that every run draws the same picture.
//
// - Time passes at once and then stands still: the first SHOT_TICKS long timers fire immediately, the others never.
//   A dashboard that updates every two seconds has its history after a moment, and does not change under the camera.
// - The system monitor reads a machine made up for the picture, not the one the script runs on.
import { registerHooks } from 'node:module';

const LONG = 1000;
const { setTimeout: realTimeout } = globalThis;
let ticks = Number(process.env.SHOT_TICKS || 0);
// The first long timer is the limit for the answers of the terminal, which has to stay real
let probing = true;

globalThis.setTimeout = (action, delay = 0, ...args) => {
    if (delay < LONG || probing) {
        probing &&= delay < LONG;
        return realTimeout(action, delay, ...args);
    }
    return ticks-- > 0 ? realTimeout(action, 1, ...args) : realTimeout(() => {}, 2 ** 31 - 1);
};

registerHooks({
    resolve(specifier, context, next) {
        const made = specifier === './system.ts' && context.parentURL?.includes('/samples/monitor/');
        return made ? { url: new URL('../../live/machine.ts', import.meta.url).href, shortCircuit: true } : next(specifier, context);
    }
});
