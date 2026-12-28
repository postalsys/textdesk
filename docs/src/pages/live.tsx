import { useEffect, useState, type ReactNode } from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import useBrokenLinks from '@docusaurus/useBrokenLinks';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';
import { LiveTerminal } from '@site/src/components/Demo';

import styles from './live.module.css';

interface Program {
    id: string;
    label: string;
    name: string;
    arg?: string;
    text: ReactNode;
}

const SOURCE = 'https://github.com/postalsys/textdesk/blob/master/';

const PROGRAMS: readonly Program[] = [
    {
        id: 'monitor',
        label: 'System monitor',
        name: 'monitor',
        text: (
            <>
                Watches a machine made up for this page. Click on a heading to sort, press <kbd>/</kbd> to filter and <kbd>F8</kbd> to stop a process.{' '}
                <Link to={`${SOURCE}samples/monitor/main.ts`}>Source</Link>
            </>
        )
    },
    {
        id: 'gallery',
        label: 'Gallery',
        name: 'gallery',
        text: (
            <>
                One panel of every kind. The Dialogs menu holds every control and dialog, and Options changes the colours.{' '}
                <Link to={`${SOURCE}samples/gallery/main.ts`}>Source</Link>
            </>
        )
    },
    {
        id: 'form-designer',
        label: 'Designer: dialog',
        name: 'designer',
        arg: 'token.form.json',
        text: (
            <>
                Click a control and drag it, or pull its green handles. <kbd>F9</kbd> opens the dialog as an application would, and the Test menu shows the file
                and its types. <Link to="/docs/designer/overview">About the designer</Link>
            </>
        )
    },
    {
        id: 'board-designer',
        label: 'Designer: dashboard',
        name: 'designer',
        arg: 'overview.board.json',
        text: (
            <>
                Click <b>Narrow</b> to arrange the layout for small terminals on its own. <kbd>F9</kbd> shows the dashboard with sample data.{' '}
                <Link to="/docs/designer/overview">About the designer</Link>
            </>
        )
    },
    {
        id: 'first-dashboard',
        label: 'First dashboard',
        name: 'first-dashboard',
        text: (
            <>
                The program that the tutorial builds. Make the window narrow to see its other layout.{' '}
                <Link to="/docs/getting-started/first-dashboard">Tutorial</Link>
            </>
        )
    }
];

export default function Live(): ReactNode {
    const { collectAnchor } = useBrokenLinks();
    PROGRAMS.forEach(program => collectAnchor(program.id));
    // Null until the page runs in a browser, so that the server does not choose a program the address does not name
    const [current, setCurrent] = useState<Program | null>(null);
    // The first program leaves the keys to the page. One that the visitor has chosen takes them
    const [chosen, setChosen] = useState(false);
    useEffect(() => {
        const choose = (): void => setCurrent(PROGRAMS.find(program => `#${program.id}` === window.location.hash) ?? PROGRAMS[0]);
        const change = (): void => {
            setChosen(true);
            choose();
        };
        choose();
        window.addEventListener('hashchange', change);
        return () => window.removeEventListener('hashchange', change);
    }, []);
    return (
        <Layout title="Try it live" description="Run textdesk programs in the browser: a system monitor, a gallery of all controls, and the visual designer.">
            <main className={styles.page}>
                <Heading as="h1">Try it live</Heading>
                <p>
                    These programs run in this page, in a terminal emulator. They are the samples and the designer of the repository, without changes. Files are
                    kept in memory and are gone when you leave.
                </p>
                <nav className={styles.tabs} aria-label="Programs">
                    {PROGRAMS.map(program => (
                        <a
                            key={program.id}
                            id={program.id}
                            href={`#${program.id}`}
                            className={clsx(styles.tab, program === current && styles.current)}
                            aria-current={program === current ? 'page' : undefined}
                        >
                            {program.label}
                        </a>
                    ))}
                </nav>
                <div className={styles.screen}>
                    {current ? <LiveTerminal key={current.id} name={current.name} arg={current.arg} rows={34} takesFocus={chosen} /> : null}
                </div>
                <p>{current?.text}</p>
                <p className={styles.note}>
                    Click into the terminal first. Then use the mouse, or <kbd>F10</kbd> for the menu, <kbd>F6</kbd> for the next panel and <kbd>F5</kbd> to
                    zoom one. <kbd>Esc</kbd> and then a highlighted letter opens a menu where the browser keeps <kbd>Alt</kbd> for itself.
                </p>
            </main>
        </Layout>
    );
}
