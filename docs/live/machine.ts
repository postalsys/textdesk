// The machine that the system monitor shows in the documentation, in the live demo and in the screenshots. It has the
// same functions as samples/monitor/system.ts, and moves in the same way every time.
import type { Disk, Process } from '../../samples/monitor/system.ts';

export type { Process };

const GB = 1024 ** 3;
const MB = 1024 ** 2;

let step = 0;
const swing = (speed: number, phase = 0): number => Math.sin(step / speed + phase);
const share = (value: number): number => Math.max(0.01, Math.min(1, value));

export const cpuLoad = (): number[] => [0.6, 0.2, 0.75, 0.35, 0.1, 0.45, 0.88, 0.25].map((load, i) => share(load + 0.1 * swing(2 + (i % 3), i)));
export const memory = async (): Promise<{ used: number; total: number }> => ({ used: (11.4 + 0.4 * swing(9)) * GB, total: 16 * GB });
export const disks = async (): Promise<Disk[]> => [{ name: '/', used: 212 * GB, total: 512 * GB }];

export const networkRate = async (): Promise<number> => {
    step++;
    return Math.max(0, 3.2 * MB * (1 + swing(7)) + 1.4 * MB * swing(2.3) + 0.5 * MB * Math.sin(step * 1.9));
};

const LIST: readonly (readonly [name: string, cpu: number, megabytes: number])[] = [
    ['node', 86.4, 412],
    ['redis-server', 34.1, 188],
    ['postgres', 12.7, 642],
    ['nginx', 6.3, 48],
    ['prometheus', 4.8, 356],
    ['containerd', 2.2, 97],
    ['dockerd', 1.9, 141],
    ['systemd-journald', 0.8, 62],
    ['grafana', 0.7, 224],
    ['sshd', 0.3, 9],
    ['chronyd', 0.1, 4],
    ['cron', 0, 3],
    ['systemd', 0, 13],
    ['systemd-logind', 0, 8],
    ['systemd-resolved', 0, 14],
    ['bash', 0, 5]
];

let running: Process[] = LIST.map(([name, cpu, size], i) => ({ pid: 412 + i * 137, name, cpu, memory: size * MB }));

export const processes = async (): Promise<Process[]> =>
    running.map((item, i) => ({ ...item, cpu: Math.round((item.cpu ?? 0) * (1 + 0.15 * swing(3, i)) * 10) / 10, memory: item.memory }));

export const stopReading = (): void => {};

/** Ends a process of this machine. The live demo calls it for `process.kill`. */
export function stopProcess(pid: number): void {
    running = running.filter(item => item.pid !== pid);
}
