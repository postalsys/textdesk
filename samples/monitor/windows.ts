// Reads the state of a Windows machine through PowerShell. One PowerShell stays open and answers a line with a line
// of JSON, because starting it takes longer than reading, and would show up among the processes.
import { spawn, type ChildProcess } from 'node:child_process';
import { createInterface } from 'node:readline';

export interface Reading {
    /** `cpu` is the processor time since the process started, in seconds, or null when Windows does not tell it. */
    processes: { pid: number; name: string; cpu: number | null; memory: number }[];
    drives: { name: string; free: number; total: number }[];
    /** Bytes through the network since the machine started. */
    network: number;
}

// Written without double quotes, which would need escaping on the command line. The .NET classes work in every language
// of Windows, unlike the text that programs such as netstat print
const SCRIPT = `
$ErrorActionPreference = 'SilentlyContinue'
$out = New-Object IO.StreamWriter([Console]::OpenStandardOutput(), (New-Object Text.UTF8Encoding $false))
while ($null -ne [Console]::In.ReadLine()) {
    $processes = @(foreach ($p in [Diagnostics.Process]::GetProcesses()) {
        if ($p.Id -ne 0) {
            $time = $null
            $time = $p.TotalProcessorTime
            # Not $(if ...) in the table below: without a result that becomes {} in JSON, and not null
            $cpu = if ($null -ne $time) { $time.TotalSeconds } else { $null }
            @{ pid = $p.Id; name = $p.ProcessName; memory = $p.WorkingSet64; cpu = $cpu }
        }
        $p.Dispose()
    })
    $drives = @(foreach ($d in [IO.DriveInfo]::GetDrives()) {
        if ($d.DriveType -eq 'Fixed' -and $d.IsReady) { @{ name = $d.Name; free = $d.TotalFreeSpace; total = $d.TotalSize } }
    })
    $network = 0
    foreach ($n in [Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces()) {
        if ($n.OperationalStatus -eq 'Up' -and @('Loopback', 'Tunnel') -notcontains $n.NetworkInterfaceType) {
            $bytes = $n.GetIPStatistics()
            $network += $bytes.BytesReceived + $bytes.BytesSent
        }
    }
    $out.WriteLine((ConvertTo-Json -Compress -Depth 4 @{ processes = $processes; drives = $drives; network = $network }))
    $out.Flush()
}`;

let shell: ChildProcess | null = null;
let waiting: { resolve: (reading: Reading) => void; reject: (error: Error) => void } | null = null;
let pending: Promise<Reading> | null = null;

function start(): ChildProcess {
    // The full path, because Windows looks for programs in the current folder first
    const program = `${process.env.SystemRoot ?? 'C:\\Windows'}\\System32\\WindowsPowerShell\\v1.0\\powershell.exe`;
    const child = spawn(program, ['-NoProfile', '-NonInteractive', '-Command', SCRIPT], {
        stdio: ['pipe', 'pipe', 'ignore'],
        windowsHide: true
    });
    const ended = (error?: Error): void => {
        shell = null;
        waiting?.reject(error ?? new Error('PowerShell has ended'));
    };
    child.on('error', ended);
    child.on('exit', () => ended());
    child.stdin!.on('error', () => {});
    createInterface({ input: child.stdout! }).on('line', line => {
        try {
            waiting?.resolve(JSON.parse(line) as Reading);
        } catch (error) {
            waiting?.reject(error as Error);
        }
    });
    return child;
}

/** The present state. Everybody who asks while a reading is on its way gets that one. */
export function read(): Promise<Reading> {
    pending ??= new Promise<Reading>((resolve, reject) => {
        waiting = { resolve, reject };
        shell ??= start();
        shell.stdin!.write('\n');
    }).finally(() => {
        waiting = null;
        pending = null;
    });
    return pending;
}

/** Ends PowerShell, which would otherwise keep the program running. */
export function stop(): void {
    shell?.stdin!.end();
}
