import { useEffect, useRef, useState, type ReactNode } from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';

import styles from './styles.module.css';

/** Height of one line of the terminal in live/host.ts, in pixels. */
const LINE = 18;

interface TerminalProps {
    /** Name of the program in scripts/build-live.mjs. */
    name: string;
    /** Argument of the program. */
    arg?: string;
    /** Lines of the terminal. The number of columns follows from the width of the page. */
    rows?: number;
}

const queryOf = ({ name, arg }: TerminalProps): string => `name=${name}${arg ? `&arg=${encodeURIComponent(arg)}` : ''}`;

/** A program of textdesk that runs in the page, see live/README.md. It gets the keys at once, unless `takesFocus` is false. */
export function LiveTerminal({ rows = 24, takesFocus = true, ...program }: TerminalProps & { takesFocus?: boolean }): ReactNode {
    const frame = useRef<HTMLIFrameElement>(null);
    const source = `${useBaseUrl('/live/demo.html')}#${queryOf(program)}`;
    useEffect(() => {
        if (takesFocus) {
            frame.current?.focus();
        }
    }, [source, takesFocus]);
    return (
        <iframe
            ref={frame}
            className={styles.terminal}
            style={{ height: rows * LINE }}
            src={source}
            title={`The program ${program.name}, running in a terminal`}
            allow="clipboard-write"
        />
    );
}

/** A screenshot with a button that starts the program it shows. The screenshot is the content: `<Demo name="charts">![...](...)</Demo>`. */
export default function Demo({ children, ...program }: TerminalProps & { children: ReactNode }): ReactNode {
    // Counts the starts, so that a new number makes a new frame
    const [run, setRun] = useState(0);
    const page = `${useBaseUrl('/live/demo.html')}#${queryOf(program)}`;
    return (
        <div className={styles.demo}>
            {run ? <LiveTerminal key={run} {...program} /> : children}
            <div className={styles.bar}>
                <button type="button" className={styles.button} onClick={() => setRun(run + 1)}>
                    {run ? 'Restart' : 'Run it here'}
                </button>
                {run ? (
                    <>
                        <button type="button" className={styles.button} onClick={() => setRun(0)}>
                            Stop
                        </button>
                        <a href={page} target="_blank" rel="noopener">
                            Open in a tab of its own
                        </a>
                    </>
                ) : null}
            </div>
        </div>
    );
}
