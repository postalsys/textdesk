import type { ReactNode } from 'react';
import clsx from 'clsx';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import Layout from '@theme/Layout';
import CodeBlock from '@theme/CodeBlock';
import Heading from '@theme/Heading';
import Demo from '@site/src/components/Demo';

import styles from './index.module.css';

const EXAMPLE = `import { Application, BarList, cm, Columns, Grid, StatusLine } from 'textdesk';

class Dashboard extends Application {
    accounts = new BarList({ title: 'Accounts' });
    messages = new Columns({ title: 'New messages' });

    override main = new Grid({
        panels: { accounts: this.accounts, messages: this.messages },
        layouts: [
            { minWidth: 100, rows: ['accounts messages'] },
            { rows: ['accounts', 'messages'] }
        ]
    });
    override status = new StatusLine().item('~Alt+X~ Exit', cm.quit);

    override onStart() {
        this.every(2000, async () => {
            this.accounts.data = await countAccounts();
            this.messages.data = await messagesByHour();
        });
    }
}

await new Dashboard().run();`;

interface ScreenProps {
    name: string;
    alt: string;
    className?: string;
}

function Screen({ name, alt, className }: ScreenProps): ReactNode {
    return <img className={clsx(styles.screen, className)} src={useBaseUrl(`/img/screenshots/${name}.png`)} alt={alt} loading="lazy" />;
}

function Hero(): ReactNode {
    const { siteConfig } = useDocusaurusContext();
    return (
        <header className={styles.hero}>
            <div className="container">
                <Heading as="h1" className={styles.title}>
                    {siteConfig.title}
                </Heading>
                <p className={styles.tagline}>{siteConfig.tagline}</p>
                <div className={styles.actions}>
                    <Link className={styles.button} to="/docs/getting-started/first-dashboard">
                        <b>G</b>et started
                    </Link>
                    <Link className={styles.button} to="/live">
                        <b>T</b>ry it live
                    </Link>
                    <code className={styles.install}>npm install textdesk</code>
                </div>
                <div className={styles.heroScreen}>
                    <Demo name="monitor" rows={32}>
                        <Screen name="monitor" alt="A system monitor with gauges, a chart of the network and a table of processes" />
                    </Demo>
                </div>
            </div>
        </header>
    );
}

interface PartProps {
    title: string;
    text: ReactNode;
    link: { to: string; label: string };
    children: ReactNode;
}

function Part({ title, text, link, children }: PartProps): ReactNode {
    return (
        <section className={styles.part}>
            <div className={clsx('container', styles.columns)}>
                <div className={styles.text}>
                    <Heading as="h2">{title}</Heading>
                    <p>{text}</p>
                    <Link to={link.to}>{link.label}</Link>
                </div>
                <div className={styles.picture}>{children}</div>
            </div>
        </section>
    );
}

export default function Home(): ReactNode {
    return (
        <Layout
            title="Text user interface framework for Node.js"
            description="textdesk is a TypeScript framework for terminal dashboards and control panels in the style of Borland Turbo Vision, with a visual designer."
        >
            <Hero />
            <main>
                <Part
                    title="A program is one class"
                    text="Set the panels, the menu and the status line as fields, and hand new data to a panel when there is some. The framework draws what has changed, and restores the terminal when the program ends or crashes. Written in TypeScript, without native code or runtime dependencies."
                    link={{ to: '/docs/getting-started/first-dashboard', label: 'Build your first dashboard' }}
                >
                    <CodeBlock language="ts">{EXAMPLE}</CodeBlock>
                </Part>
                <Part
                    title="From a phone to a full screen"
                    text="A dashboard has as many layouts as it needs, and the one that fits the terminal is used. When there is not enough room for all panels, they scroll, and one key gives a panel the whole screen."
                    link={{ to: '/docs/guide/layouts', label: 'Panels and layouts' }}
                >
                    <div className={styles.sizes}>
                        <Screen name="first-dashboard" alt="A dashboard with 80 columns, its panels side by side" className={styles.wide} />
                        <Screen name="first-dashboard-narrow" alt="The same dashboard with 44 columns, its panels under each other" className={styles.narrow} />
                    </div>
                </Part>
                <Part
                    title="Draw dialogs instead of counting columns"
                    text="The designer runs in the terminal too. It saves dialogs and dashboards as JSON files that are easy to compare in version control, with TypeScript types for their values."
                    link={{ to: '/docs/designer/overview', label: 'The designer' }}
                >
                    <Screen name="designer-form" alt="The designer with a dialog, a list of controls and the properties of the selected one" />
                </Part>
                <Part
                    title="Menus, windows and the mouse"
                    text="Drop-down menus with highlighted letters, floating windows with shadows, message boxes, a file dialog and every usual control. Everything works with the keyboard and with the mouse, in any modern terminal and over SSH."
                    link={{ to: '/live#gallery', label: 'Try the gallery' }}
                >
                    <Screen name="windows" alt="Two floating windows above a chart" />
                </Part>
                <section className={styles.banner}>
                    <div className="container">
                        <p>
                            textdesk is made by the team behind{' '}
                            <a href="https://emailengine.app/?utm_source=textdesk.postalsys.com&utm_medium=homepage&utm_campaign=oss-docs">EmailEngine</a>, a
                            self-hosted email API, and <a href="https://nodemailer.com/">Nodemailer</a>.
                        </p>
                    </div>
                </section>
            </main>
        </Layout>
    );
}
