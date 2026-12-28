import { themes as prismThemes } from 'prism-react-renderer';
import type { Config } from '@docusaurus/types';
import type * as Preset from '@docusaurus/preset-classic';
import imagesPlugin from './scripts/images-plugin.js';
import includeCode from './scripts/include-code.js';

// This runs in Node.js - Don't use client-side code here (browser APIs, JSX...)

const config: Config = {
    title: 'textdesk',
    tagline: 'Dashboards and control panels for the terminal, in the style of Borland Turbo Vision',
    favicon: 'img/logo.svg',

    future: {
        v4: true
    },

    // Served from GitHub Pages at the root of the domain in static/CNAME
    url: 'https://textdesk.postalsys.com',
    baseUrl: '/',

    organizationName: 'postalsys',
    projectName: 'textdesk',

    onBrokenLinks: 'throw',
    onBrokenAnchors: 'throw',

    i18n: {
        defaultLocale: 'en',
        locales: ['en']
    },

    presets: [
        [
            'classic',
            {
                docs: {
                    sidebarPath: './sidebars.ts',
                    beforeDefaultRemarkPlugins: [includeCode],
                    remarkPlugins: [imagesPlugin],
                    // the site lives in the docs/ folder of the textdesk repository, the pages in docs/docs/
                    editUrl: 'https://github.com/postalsys/textdesk/tree/master/docs/'
                },
                blog: false,
                theme: {
                    customCss: './src/css/custom.css'
                }
            } satisfies Preset.Options
        ]
    ],

    themeConfig: {
        image: 'img/social-card.png',
        colorMode: {
            respectPrefersColorScheme: true
        },
        navbar: {
            title: 'textdesk',
            logo: {
                alt: '',
                src: 'img/logo.svg'
            },
            items: [
                {
                    type: 'docSidebar',
                    sidebarId: 'docsSidebar',
                    position: 'left',
                    label: 'Documentation'
                },
                {
                    to: '/live',
                    label: 'Try it live',
                    position: 'left'
                },
                {
                    href: 'https://github.com/postalsys/textdesk',
                    label: 'GitHub',
                    position: 'right'
                },
                {
                    href: 'https://www.npmjs.com/package/textdesk',
                    label: 'npm',
                    position: 'right'
                }
            ]
        },
        footer: {
            style: 'dark',
            links: [
                {
                    title: 'Docs',
                    items: [
                        {
                            label: 'Introduction',
                            to: '/docs/'
                        },
                        {
                            label: 'Your first dashboard',
                            to: '/docs/getting-started/first-dashboard'
                        },
                        {
                            label: 'The designer',
                            to: '/docs/designer/overview'
                        },
                        {
                            label: 'Try it live',
                            to: '/live'
                        }
                    ]
                },
                {
                    title: 'Community',
                    items: [
                        {
                            label: 'GitHub Issues',
                            href: 'https://github.com/postalsys/textdesk/issues'
                        },
                        {
                            label: 'npm',
                            href: 'https://www.npmjs.com/package/textdesk'
                        }
                    ]
                },
                {
                    title: 'Ecosystem',
                    items: [
                        {
                            label: 'EmailEngine',
                            href: 'https://emailengine.app/?utm_source=textdesk.postalsys.com&utm_medium=footer&utm_campaign=oss-docs'
                        },
                        {
                            label: 'Nodemailer',
                            href: 'https://nodemailer.com/'
                        },
                        {
                            label: 'ImapFlow',
                            href: 'https://imapflow.com/'
                        },
                        {
                            label: 'ImapKit',
                            href: 'https://imapkit.com/'
                        }
                    ]
                }
            ],
            copyright: `Copyright © ${new Date().getFullYear()} Postal Systems OÜ. Licensed under MIT. Turbo Vision and Borland are names of their respective owners.`
        },
        prism: {
            theme: prismThemes.github,
            darkTheme: prismThemes.dracula,
            additionalLanguages: ['bash', 'json']
        }
    } satisfies Preset.ThemeConfig
};

export default config;
