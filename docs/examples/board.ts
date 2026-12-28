import { Application, cm, key, loadBoard, MenuBar, StatusLine } from 'textdesk';
import type { OverviewBoard } from './overview.board.ts';

const wave = (length: number): number[] =>
    Array.from({ length }, (_, i) =>
        Math.round(50 + 35 * Math.sin(i / 4) + 12 * Math.sin(i / 1.7))
    );

const store = {
    accountStates: async () => ({ connected: 412, syncing: 9, failing: 14 }),
    messagesByHour: async () => wave(24),
    memory: async () => ({ used: 212, limit: 512 }),
    queues: async () => [
        { queue: 'webhooks', waiting: 128 },
        { queue: 'submit', waiting: 17 }
    ]
};

class Overview extends Application {
    override menu = new MenuBar().sub('~F~ile', menu =>
        menu.item('E~x~it', cm.quit, key.AltX)
    );
    override status = new StatusLine()
        .item('~F5~ Zoom', cm.zoom)
        .item('~F10~ Menu', cm.menu);

    // #region board
    override async onStart(): Promise<void> {
        const board = await loadBoard<OverviewBoard>(
            new URL('./overview.board.json', import.meta.url)
        );
        board.connect({
            accounts: () => store.accountStates(),
            messages: () => store.messagesByHour(),
            memory: async () => {
                const { used, limit } = await store.memory();
                return { value: used, max: limit, text: `${used} MB` };
            },
            queues: () => store.queues()
        });
        this.desktop.main = board;
    }
    // #endregion
}

await new Overview().run();
