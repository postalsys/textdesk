import type { ReactNode } from 'react';
import Link from '@docusaurus/Link';
import useBaseUrl from '@docusaurus/useBaseUrl';
import useDocusaurusContext from '@docusaurus/useDocusaurusContext';
import Layout from '@theme/Layout';
import Heading from '@theme/Heading';

import styles from './index.module.css';

export default function Home(): ReactNode {
    const { siteConfig } = useDocusaurusContext();
    return (
        <Layout
            title="Text user interface framework for Node.js"
            description="textdesk is a TypeScript framework for terminal dashboards and control panels in the style of Borland Turbo Vision, with a visual designer."
        >
            <header className={styles.hero}>
                <div className="container">
                    <Heading as="h1" className={styles.title}>
                        {siteConfig.title}
                    </Heading>
                    <p className={styles.tagline}>{siteConfig.tagline}</p>
                    <Link className={styles.button} to="/docs/">
                        <b>D</b>ocumentation
                    </Link>
                    <img
                        className={styles.screen}
                        src={useBaseUrl('/img/gallery.png')}
                        alt="A textdesk dashboard with a tree, charts, gauges, a table and a log"
                    />
                </div>
            </header>
        </Layout>
    );
}
