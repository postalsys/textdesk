// Starts every live demo of static/live in a browser, presses keys where that says something, and fails when a text is
// missing or the page reports an error. Run `node scripts/build-live.mjs` first.
// Uses the Chrome of the system with CHECK_CHANNEL=chrome, and otherwise the browser of the screenshots.
import fs from 'node:fs/promises';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Page } from 'playwright-core';

const folder = fileURLToPath(new URL('../static/live/', import.meta.url));
const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };

/** Texts to wait for, and keys to press between them. A key is written as `[F2]`. */
const CHECKS: Record<string, readonly string[]> = {
    'first-dashboard': ['webhooks', '[F10]', 'About', '[Escape]'],
    layouts: ['Memory'],
    charts: ['Accounts'],
    lists: ['Accounts', '[/]', 'Filter'],
    menus: ['juri@example.com', '[Alt+a]', 'Resume all'],
    tasks: ['Can keep running', '[ArrowDown]', 'Starts the three accounts'],
    windows: ['New messages', '[F2]', 'Notes'],
    dialogs: ['Answers', '[F8]', 'accounts.json', '[Escape]', '[F2]', 'Delete the account'],
    controls: ['Controls', '[F1]', 'Mail server'],
    themes: ['New account'],
    'custom-view': ['Busy hours'],
    form: ['Tokens', '[F2]', 'New Access Token', '[Enter]', 'Nightly backup: api'],
    board: ['webhooks'],
    gallery: ['LogView', '[F2]', 'Every Control'],
    monitor: ['redis-server', '[F8]', 'Stop node', '[y]'],
    // Changes the form, saves it and sees that the mark of a changed file goes away
    'designer&arg=token.form.json': ['New Access Token', '[Tab]', '[ArrowRight]', '*token.form.json', '[F2]', '═ token.form.json'],
    'designer&arg=overview.board.json': ['Wide 76+'],
    pattern: ['Narrow frames'],
    'first-dashboard&end': ['webhooks', '[Alt+x]', 'The program has ended', '[Enter]', 'webhooks']
};

const server = http.createServer(async (request, response) => {
    const name = path.basename(new URL(request.url ?? '/', 'http://localhost').pathname);
    try {
        const data = await fs.readFile(path.join(folder, name));
        response.writeHead(200, { 'Content-Type': TYPES[path.extname(name)] ?? 'application/octet-stream' }).end(data);
    } catch {
        response.writeHead(name.endsWith('.svg') ? 204 : 404).end();
    }
});
await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
const { port } = server.address() as AddressInfo;

const screen = (page: Page): Promise<string> =>
    page.evaluate(() => {
        const { terminal } = window as any;
        const line = (_: unknown, y: number): string => terminal.buffer.active.getLine(y)?.translateToString(true) ?? '';
        return terminal ? Array.from({ length: terminal.rows }, line).join('\n') : '';
    });

async function check(page: Page, steps: readonly string[]): Promise<void> {
    for (const step of steps) {
        const key = /^\[(.+)\]$/.exec(step)?.[1];
        if (key) {
            await page.keyboard.press(key);
            // Esc with a key right behind it is Alt and that key
            await page.waitForTimeout(key === 'Escape' ? 120 : 0);
            continue;
        }
        const end = Date.now() + 10000;
        while (!(await screen(page).catch(() => '')).includes(step)) {
            if (Date.now() > end) {
                throw new Error(`"${step}" was not shown:\n${await screen(page)}`);
            }
            await page.waitForTimeout(30);
        }
    }
}

const { CHECK_CHANNEL: channel } = process.env;
const browser = await chromium.launch(channel ? { channel } : {});
const queue = Object.entries(CHECKS);
let failed = 0;
async function work(): Promise<void> {
    for (let next = queue.shift(); next; next = queue.shift()) {
        const [name, steps] = next;
        const page = await browser.newPage({ viewport: { width: 900, height: 620 } });
        const errors: string[] = [];
        page.on('pageerror', error => errors.push(error.message));
        try {
            await page.goto(`http://127.0.0.1:${port}/demo.html#name=${name}`);
            await check(page, steps);
        } catch (error) {
            errors.push((error as Error).message);
        }
        failed += errors.length ? 1 : 0;
        console.log(`${name}: ${errors.length ? errors.join('\n') : 'ok'}`);
        await page.close();
    }
}
await Promise.all(Array.from({ length: 4 }, work));
await browser.close();
server.close();
process.exitCode = failed ? 1 : 0;
