import type { BoardFile, BoardPanel } from 'textdesk';

const wave = (length: number): number[] => Array.from({ length }, (_, i) => Math.round(50 + 35 * Math.sin(i / 4) + 12 * Math.sin(i / 1.7)));

/** Believable data for a panel, so that a dashboard can be judged before its program exists. */
export function sampleData(panel: BoardPanel): unknown {
    switch (panel.type) {
        case 'bars':
            return [
                { label: 'connected', value: 412, tone: 'good' },
                { label: 'syncing', value: 96, tone: 'info' },
                { label: 'failing', value: 14, tone: 'problem' }
            ];
        case 'columns':
            return wave(24);
        case 'sparkline':
            return wave(60);
        case 'gauge':
            return [
                { label: 'Memory', value: 48 },
                { label: 'Disk', value: 82 }
            ];
        case 'number':
            return { value: 1284, label: 'sample' };
        case 'table':
            return Array.from({ length: 5 }, (_, row) =>
                (panel.columns ?? []).map((column, i) =>
                    typeof column !== 'string' && column.align === 'right' ? (row + 1) * 37 : `${i ? 'value' : 'row'} ${row + 1}`
                )
            );
        case 'list':
            return ['first', 'second', 'third'];
        case 'tree':
            return [{ text: 'root', expanded: true, children: [{ text: 'branch' }, { text: 'leaf' }] }];
        case 'log':
            return ['started', 'connected', 'ready'].map((text, i) => ({ time: `12:00:0${i}`, source: 'sample', text }));
        default:
            return panel.text ?? 'Sample text';
    }
}

/** Sample data for all panels, by the names of their data sources. */
export const sampleBoardData = (board: BoardFile): Record<string, unknown> =>
    Object.fromEntries(Object.entries(board.panels).map(([name, panel]) => [panel.data ?? name, sampleData(panel)]));
