// Takes the screenshots of the documentation.
//
//   npm run screenshots                     all of them
//   npm run screenshots -- charts dialogs   only some scenes, see scenes.mts
//   npm run screenshots -- --list           the scenes and nothing else
//
// Needs python3, `npm ci && npm run build` in the root of the repository, and once
// `npx playwright-core install chromium-headless-shell`. The same sources give the same files, so
// `git status static/img` shows what really looks different.
import { chromium } from 'playwright-core';
import { Camera } from './camera.mts';
import { scenes } from './scenes.mts';
import { drawSocialCard } from './social-card.mts';

const AT_ONCE = 4;

const CARD = 'social-card';

const args = process.argv.slice(2);
if (args.includes('--list')) {
    console.log([...Object.keys(scenes), CARD].join('\n'));
    process.exit(0);
}
const unknown = args.filter(name => !(name in scenes) && name !== CARD);
if (unknown.length) {
    console.error(`Unknown scene: ${unknown.join(', ')}. There are ${Object.keys(scenes).join(', ')}`);
    process.exit(1);
}

const queue = Object.entries(scenes).filter(([name]) => !args.length || args.includes(name));
const browser = await chromium.launch();
let failed = 0;

async function work(): Promise<void> {
    for (let next = queue.shift(); next; next = queue.shift()) {
        const [name, { shoot, prepare, ...program }] = next;
        try {
            await prepare?.();
            const camera = await Camera.open(browser, program);
            try {
                await shoot(camera);
            } finally {
                await camera.close();
            }
            console.log(`${name}: ${camera.saved.join(', ')}`);
        } catch (error) {
            failed++;
            console.error(`${name}: ${(error as Error).message}`);
        }
    }
}

await Promise.all(Array.from({ length: AT_ONCE }, work));
// Has a screenshot in it, so it comes last
if (!args.length || args.includes(CARD) || args.includes('monitor')) {
    await drawSocialCard(browser);
    console.log(CARD);
}
await browser.close();
process.exitCode = failed ? 1 : 0;
