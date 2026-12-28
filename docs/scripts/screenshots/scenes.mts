// What the screenshots show. A scene starts one program and takes one or more pictures of it. The names of the pictures
// are the file names in static/img/screenshots.
import fs from 'node:fs/promises';
import path from 'node:path';
import { ROOT, type Camera, type Program } from './camera.mts';

export interface Scene extends Program {
    /** Makes files the program needs. */
    prepare?: () => Promise<unknown>;
    shoot: (camera: Camera) => Promise<unknown>;
}

/** 80 columns are as wide as the text of a page, so an image of this width is shown at its full size. */
const PAGE = 80;
const example = (name: string, ...args: string[]): string[] => [`docs/examples/${name}.ts`, ...args];

/** A folder with the same files, sizes and dates every time. The file dialog shows its path. */
const FOLDER = '/tmp/textdesk-demo';
const LOGS = '/tmp/textdesk-demo-logs';
const FILES: Record<string, number> = { 'accounts.json': 18432, 'settings.json': 2210, 'templates.json': 51200, 'notes.txt': 640 };

async function makeFolder(): Promise<void> {
    const date = new Date('2026-11-20T09:30:00Z');
    for (const folder of ['archive', 'exports']) {
        await fs.mkdir(path.join(FOLDER, folder), { recursive: true });
        await fs.utimes(path.join(FOLDER, folder), date, date);
    }
    for (const [name, size] of Object.entries(FILES)) {
        await fs.writeFile(path.join(FOLDER, name), Buffer.alloc(size, ' '));
        await fs.utimes(path.join(FOLDER, name), date, date);
    }
}

/** The designer writes next to the files it opens only when it is told to, and no scene does. */
const design = (name: string): string[] => ['packages/designer/dist/esm/cli.js', path.join(ROOT, 'docs/examples', name)];

const theme = (name: string): Scene => ({
    program: example('themes', name),
    cols: 64,
    rows: 16,
    shoot: async camera => (await camera.waitFor('New account')).save(`theme-${name}`)
});

export const scenes: Record<string, Scene> = {
    gallery: {
        program: ['samples/gallery/main.ts'],
        cols: 130,
        rows: 40,
        shoot: async camera => {
            await camera.waitFor('LogView');
            await camera.save('gallery');
            await camera.press('F2');
            await camera.waitFor('Every Control');
            await camera.save('every-control', { frame: 'Every Control', margin: 1 });
        }
    },
    monitor: {
        program: ['samples/monitor/main.ts'],
        cols: 100,
        rows: 30,
        ticks: 90,
        shoot: async camera => (await camera.waitFor('redis-server')).save('monitor')
    },
    logs: {
        program: ['samples/logs/main.ts', path.join(LOGS, 'server.log')],
        cols: 110,
        rows: 20,
        prepare: async () => {
            await fs.mkdir(LOGS, { recursive: true });
            await fs.writeFile(path.join(LOGS, 'server.log'), SERVER_LOG);
        },
        shoot: async camera => (await camera.waitFor('server.log')).save('logs')
    },
    'first-dashboard': {
        program: example('first-dashboard'),
        cols: PAGE,
        rows: 22,
        ticks: 47,
        shoot: async camera => {
            await camera.waitFor('webhooks');
            await camera.save('first-dashboard');
            await camera.press('F10');
            await camera.waitFor('About');
            await camera.save('first-dashboard-menu');
        }
    },
    'first-dashboard-narrow': {
        program: example('first-dashboard'),
        cols: 44,
        rows: 26,
        ticks: 47,
        shoot: async camera => (await camera.waitFor('webhooks')).save('first-dashboard-narrow')
    },
    'layout-wide': {
        program: example('layouts'),
        cols: PAGE,
        rows: 20,
        shoot: async camera => {
            await camera.waitFor('webhooks');
            await camera.save('layout-wide');
            await camera.press('F6', 'F5');
            await camera.save('layout-zoomed');
        }
    },
    'layout-narrow': {
        program: example('layouts'),
        cols: 44,
        rows: 20,
        shoot: async camera => (await camera.waitFor('webhooks')).save('layout-narrow')
    },
    charts: {
        program: example('charts'),
        cols: PAGE,
        rows: 40,
        shoot: async camera => {
            await camera.waitFor('messages');
            // The panel with the focus has a double frame. Below the last one the picture would show it
            await camera.save('bar-list', { frame: 'Accounts' });
            await camera.save('columns', { frame: 'New messages' });
            await camera.save('sparkline', { frame: 'Load' });
            await camera.save('gauge', { frame: 'Resources' });
            await camera.save('big-number', { frame: 'Today' });
        }
    },
    lists: {
        program: example('lists'),
        cols: PAGE,
        rows: 41,
        shoot: async camera => {
            await camera.waitFor('Release notes');
            await camera.save('table', { frame: 'Accounts' });
            await camera.press('/');
            await camera.type('con');
            await camera.save('table-filter', { frame: 'Accounts' });
            await camera.press('Escape', 'F6');
            await camera.save('list', { frame: 'Regions' });
            await camera.press('F6');
            await camera.save('tree', { frame: 'Mailboxes' });
            await camera.save('log-view', { frame: 'Log' });
            await camera.save('text-view', { frame: 'Release notes' });
        }
    },
    menus: {
        program: example('menus'),
        cols: 64,
        rows: 16,
        shoot: async camera => {
            await camera.waitFor('juri@example.com');
            await camera.press('Alt+a', 'ArrowDown');
            await camera.save('menu');
            await camera.press('Escape');
            await camera.press('Alt+f', 'ArrowDown', 'ArrowRight');
            await camera.save('submenu');
            await camera.press('Escape', 'Escape');
            await camera.click('mari@', { button: 'right' });
            await camera.save('context-menu');
        }
    },
    tasks: {
        program: example('tasks'),
        cols: PAGE,
        rows: 16,
        shoot: async camera => {
            await camera.waitFor('Can keep running');
            await camera.save('tasks');
            await camera.save('text-content', { frame: 'Effects' });
            await camera.save('badges', { rows: 1 });
        }
    },
    windows: {
        program: example('windows'),
        cols: PAGE,
        rows: 22,
        shoot: async camera => {
            await camera.waitFor('New messages');
            await camera.press('F2', 'F3');
            await camera.save('windows');
        }
    },
    dialogs: {
        program: example('dialogs'),
        cols: PAGE,
        rows: 30,
        cwd: FOLDER,
        prepare: makeFolder,
        shoot: async camera => {
            const shots = [
                // First, while there are no answers behind it
                ['F8', 'file-dialog', 'Open a File'],
                ['F1', 'message-box', 'Export'],
                ['F2', 'confirm-box', 'Confirm'],
                ['F4', 'typed-confirm', 'Confirm'],
                ['F9', 'own-dialog', 'New note']
            ] as const;
            await camera.waitFor('Answers');
            for (const [key, name, title] of shots) {
                await camera.press(key);
                await camera.waitFor(title);
                await camera.save(name, { frame: title, margin: 1 });
                await camera.press('Escape');
            }
            await camera.press('F3');
            await camera.type('liis');
            await camera.save('input-box', { frame: 'New account', margin: 1 });
            await camera.press('Escape');
            await camera.press('F6');
            await camera.waitFor('128 of 200');
            await camera.save('progress-box', { frame: 'Export', margin: 1 });
        }
    },
    controls: {
        program: example('controls'),
        cols: PAGE,
        rows: 30,
        shoot: async camera => {
            const shots = [
                ['F1', 'text-fields', 'Mail server'],
                ['F2', 'choices', 'Export'],
                ['F3', 'labels', 'Update']
            ] as const;
            await camera.waitFor('Controls');
            for (const [key, name, title] of shots) {
                await camera.press(key);
                await camera.waitFor(title);
                await camera.save(name, { frame: title, margin: 1 });
                await camera.press('Escape');
            }
        }
    },
    help: {
        program: ['samples/monitor/main.ts'],
        cols: PAGE,
        rows: 26,
        ticks: 90,
        shoot: async camera => {
            await camera.waitFor('redis-server');
            await camera.press('F1');
            await camera.waitFor('Keyboard');
            await camera.save('help');
        }
    },
    'theme-borland': theme('borland'),
    'theme-blackwhite': theme('blackwhite'),
    'theme-monochrome': theme('monochrome'),
    'theme-contrast': theme('contrast'),
    'theme-night': theme('night'),
    'custom-view': {
        program: example('custom-view'),
        cols: 58,
        rows: 15,
        shoot: async camera => {
            await camera.waitFor('Busy hours');
            await camera.press('ArrowDown', 'ArrowDown', ...Array<string>(13).fill('ArrowRight'));
            await camera.save('custom-view');
        }
    },
    form: {
        program: example('form'),
        cols: 64,
        rows: 28,
        shoot: async camera => {
            await camera.waitFor('Tokens');
            await camera.press('F2');
            await camera.waitFor('New Access Token');
            await camera.save('form', { frame: 'New Access Token', margin: 1 });
        }
    },
    board: {
        program: example('board'),
        cols: PAGE,
        rows: 20,
        shoot: async camera => (await camera.waitFor('webhooks')).save('board')
    },
    'designer-form': {
        program: design('token.form.json'),
        cols: 120,
        rows: 32,
        shoot: async camera => {
            await camera.waitFor('New Access Token');
            await camera.press('Tab', 'Tab');
            await camera.save('designer-form');
        }
    },
    'designer-board': {
        program: design('overview.board.json'),
        cols: 120,
        rows: 32,
        shoot: async camera => {
            await camera.waitFor('Inspector: dashboard');
            await camera.press('Tab');
            await camera.save('designer-board');
        }
    },
    pattern: {
        program: ['packages/textdesk/dist/esm/cli.js', 'pattern'],
        cols: 90,
        rows: 30,
        shoot: async camera => {
            await camera.waitFor('Narrow frames');
            await camera.press('Control+ArrowLeft', 'Alt+Enter');
            await camera.save('pattern');
        }
    }
};

const SERVER_LOG = `2026-11-20T09:30:02Z info  listening on 127.0.0.1:3000
2026-11-20T09:30:02Z info  loaded 412 accounts
2026-11-20T09:30:04Z debug imap pool started with 8 workers
2026-11-20T09:30:09Z info  liis@example.com connected
2026-11-20T09:30:11Z warn  mari@example.com: the server is slow to answer, 4.2 s
2026-11-20T09:30:12Z error juri@example.com: authentication failed
2026-11-20T09:30:15Z info  sales@example.com connected
2026-11-20T09:30:31Z info  webhook delivered to https://hooks.example.com/mail in 84 ms
2026-11-20T09:30:38Z debug 3 messages in the submit queue
2026-11-20T09:30:44Z warn  webhook answered with 503, trying again in 30 s
2026-11-20T09:31:02Z info  support@example.com connected
2026-11-20T09:31:14Z info  webhook delivered to https://hooks.example.com/mail in 112 ms
`;
