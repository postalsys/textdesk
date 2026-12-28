// The picture that shows up where a page of the site is shared: static/img/social-card.png.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import type { Browser } from 'playwright-core';
import { IMAGES } from './camera.mts';

const require = createRequire(import.meta.url);

export async function drawSocialCard(browser: Browser): Promise<void> {
    const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
    const screen = (await fs.readFile(path.join(IMAGES, 'monitor.png'))).toString('base64');
    const font = (await fs.readFile(require.resolve('@fontsource/ibm-plex-mono/files/ibm-plex-mono-latin-600-normal.woff2'))).toString('base64');
    await page.setContent(`<!doctype html>
        <style>
            @font-face { font-family: Plex; src: url(data:font/woff2;base64,${font}); }
            body { margin: 0; width: 1200px; height: 630px; overflow: hidden; background: #0000aa; color: #fff; font-family: Plex; }
            h1 { margin: 56px 0 0 64px; font-size: 84px; line-height: 1; }
            p { margin: 22px 0 0 66px; font-size: 29px; color: #55ffff; }
            div { position: absolute; left: 64px; top: 252px; width: 1072px; height: 400px; overflow: hidden; box-shadow: 20px 20px 0 #000; }
            img { width: 1072px; }
        </style>
        <h1>textdesk</h1><p>Dashboards and control panels for the terminal</p><div><img src="data:image/png;base64,${screen}"></div>`);
    await page.evaluate(() => document.fonts.ready);
    await fs.writeFile(path.join(IMAGES, '..', 'social-card.png'), await page.screenshot());
    await page.close();
}
