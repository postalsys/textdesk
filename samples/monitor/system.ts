// Reads the state of the machine, on Linux and macOS.
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import { promisify } from 'node:util';

const run = promisify(execFile);

export interface Process {
    pid: number;
    name: string;
    cpu: number;
    memory: number;
}

interface CpuTimes {
    busy: number;
    total: number;
}

const cpuTimes = (): CpuTimes[] =>
    os.cpus().map(({ times }) => {
        const total = Object.values(times).reduce((sum, value) => sum + value, 0);
        return { busy: total - times.idle, total };
    });

let previousCpu = cpuTimes();

/** Load of every processor core since the last call, from 0 to 1. */
export function cpuLoad(): number[] {
    const now = cpuTimes();
    const load = now.map((core, i) => {
        const before = previousCpu[i] ?? { busy: 0, total: 0 };
        return core.total > before.total ? (core.busy - before.busy) / (core.total - before.total) : 0;
    });
    previousCpu = now;
    return load;
}

/** Memory in use and all memory, in bytes. */
export async function memory(): Promise<{ used: number; total: number }> {
    const total = os.totalmem();
    if (process.platform === 'linux') {
        // The free memory that Linux reports leaves out what caches would give back
        const available = /MemAvailable:\s+(\d+) kB/.exec(await fs.readFile('/proc/meminfo', 'utf8'))?.[1];
        return { used: total - Number(available ?? 0) * 1024, total };
    }
    return { used: total - os.freemem(), total };
}

export async function disk(folder: string): Promise<{ used: number; total: number }> {
    const stat = await fs.statfs(folder);
    return { used: (stat.blocks - stat.bfree) * stat.bsize, total: stat.blocks * stat.bsize };
}

async function networkBytes(): Promise<number> {
    if (process.platform === 'linux') {
        const lines = (await fs.readFile('/proc/net/dev', 'utf8')).split('\n').slice(2);
        return lines.reduce((sum, line) => {
            const [name = '', rest = ''] = line.trim().split(/:\s*/);
            const fields = rest.split(/\s+/).map(Number);
            return name === 'lo' ? sum : sum + (fields[0] || 0) + (fields[8] || 0);
        }, 0);
    }
    const { stdout } = await run('netstat', ['-ib']);
    const seen = new Set<string>();
    return stdout.split('\n').reduce((sum, line) => {
        const fields = line.trim().split(/\s+/);
        const [name = ''] = fields;
        if (!/^en\d/.test(name) || seen.has(name)) {
            return sum;
        }
        seen.add(name);
        return sum + (Number(fields.at(-5)) || 0) + (Number(fields.at(-2)) || 0);
    }, 0);
}

let previousNetwork: { bytes: number; time: number } | null = null;

/** Bytes per second through the network since the last call. */
export async function networkRate(): Promise<number> {
    const now = { bytes: await networkBytes(), time: Date.now() };
    const before = previousNetwork;
    previousNetwork = now;
    return before && now.time > before.time ? Math.max(0, ((now.bytes - before.bytes) * 1000) / (now.time - before.time)) : 0;
}

export async function processes(): Promise<Process[]> {
    const { stdout } = await run('ps', ['-axo', 'pid=,pcpu=,rss=,comm='], { maxBuffer: 16 * 1024 * 1024 });
    return stdout
        .split('\n')
        .map(line => /^\s*(\d+)\s+([\d.,]+)\s+(\d+)\s+(.*)$/.exec(line))
        .filter(match => match !== null)
        .map(([, pid, cpu, rss, name]) => ({
            pid: Number(pid),
            cpu: Number(cpu!.replace(',', '.')),
            memory: Number(rss) * 1024,
            // A path is shortened to its last part. Kernel threads have slashes of their own
            name: name!.startsWith('/') ? name!.split('/').at(-1)! : name!
        }));
}
