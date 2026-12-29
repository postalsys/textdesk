// System monitor: live charts, a sorted table, zooming and a confirmed action.
// Run: node samples/monitor/main.ts
import { Application, cm, Columns, confirmBox, fileSize, Gauge, Grid, key, MenuBar, messageBox, StatusLine, Table, type GaugeItem } from 'textdesk';
import { cpuLoad, disks, memory, networkRate, processes, stopReading, type Process } from './system.ts';

const HISTORY = 120;
// Memory and the disks. A Windows machine often has several
const SPACE_HEIGHT = process.platform === 'win32' ? 6 : 4;
const percent = (value: number): string => `${value.toFixed(1)}%`;
const usage = (label: string, { used, total }: { used: number; total: number }): GaugeItem => ({
    label,
    value: used,
    max: total,
    text: `${fileSize(used)} of ${fileSize(total)}`
});

class Monitor extends Application {
    cpu = new Gauge({ title: 'Processor' });
    space = new Gauge({ title: 'Memory and disk' });
    network = new Columns({ title: 'Network', summary: data => `${fileSize(data.at(-1) ?? 0)}/s` });
    processes = new Table<Process>({
        title: 'Processes',
        columns: [
            { title: 'PID', key: 'pid', align: 'right', priority: 1 },
            { title: 'Name', key: 'name', priority: 3 },
            {
                title: 'CPU',
                key: 'cpu',
                align: 'right',
                priority: 3,
                // Windows tells the load of a protected process only to administrators
                format: value => (value === null ? '-' : percent(value as number)),
                tone: value => ((value as number) > 80 ? 'problem' : (value as number) > 30 ? 'warning' : null)
            },
            { title: 'Memory', key: 'memory', align: 'right', priority: 2, format: value => fileSize(value as number) }
        ],
        sort: '-cpu',
        id: 'pid',
        topic: 'processes'
    });

    override main = new Grid({
        panels: { processes: this.processes, cpu: this.cpu, space: this.space, network: this.network },
        layouts: [
            { minWidth: 80, columns: ['2fr', '3fr'], rows: ['cpu processes', 'space processes', 'network processes'], heights: ['2fr', SPACE_HEIGHT, '3fr'] },
            { rows: ['cpu', 'space', 'processes'], heights: ['1fr', SPACE_HEIGHT, '2fr'] }
        ]
    });

    override menu = new MenuBar()
        .sub('~F~ile', menu => menu.item('E~x~it', cm.quit, key.AltX))
        .sub('~V~iew', menu =>
            menu
                .item('~Z~oom panel', cm.zoom, key.F5)
                .item('~N~ext panel', cm.next, key.F6)
                .item('~F~ilter processes', cm.filter, key.F7)
                .item('~R~efresh now', cm.refresh, key.CtrlR)
                .line()
                .item('Colour ~t~heme...', cm.theme)
        )
        .sub('~P~rocess', menu => menu.item('~S~top...', 'stop', key.F8, { help: 'Ends the highlighted process after a question' }))
        .sub('~H~elp', menu => menu.item('~K~eys', cm.help, key.F1));

    override status = new StatusLine()
        .item('~F1~ Help', cm.help)
        .item('~F5~ Zoom', cm.zoom)
        .item('~F6~ Next panel', cm.next)
        .item('~F8~ Stop process', 'stop')
        .item('~F10~ Menu', cm.menu);

    override commands = {
        stop: () => this.stopProcess()
    };

    override helpTopics = {
        index: 'The panels update every two seconds. F5 zooms the current one.',
        processes: 'Click on a heading to sort by it, or press Ctrl and an arrow key.\nPress / to filter, and F8 to stop the highlighted process.'
    };

    override onStart(): void {
        this.processes.focus();
        this.every(2000, () => this.refresh());
    }

    async refresh(): Promise<void> {
        const [ram, drives, rate, list] = await Promise.all([memory(), disks(), networkRate(), processes()]);
        this.cpu.data = cpuLoad().map((load, i) => ({ label: `Core ${i + 1}`, value: load * 100 }));
        this.space.data = [usage('Memory', ram), ...drives.map(drive => usage(`Disk ${drive.name}`, drive))];
        this.network.data = [...this.network.data, rate].slice(-HISTORY);
        this.processes.rows = list;
    }

    async stopProcess(): Promise<void> {
        const target = this.processes.selected;
        // Windows has no way to ask a process to end
        const warning = process.platform === 'win32' ? '\nIt ends at once, without saving its work.' : '';
        if (!target || !(await confirmBox(this, `Stop ${target.name} with the process ID ${target.pid}?${warning}`))) {
            return;
        }
        try {
            process.kill(target.pid, 'SIGTERM');
        } catch (error) {
            await messageBox(this, `The process could not be stopped: ${(error as Error).message}`, { title: 'Error' });
        }
    }
}

// No top-level await, so that the sample can also be built into a single binary
new Monitor({ title: 'System monitor' })
    .run()
    .catch((error: unknown) => {
        console.error(error);
        process.exitCode = 1;
    })
    .finally(stopReading);
