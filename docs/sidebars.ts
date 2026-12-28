import type { SidebarsConfig } from '@docusaurus/plugin-content-docs';

const sidebars: SidebarsConfig = {
    docsSidebar: [
        'intro',
        {
            type: 'category',
            label: 'Getting Started',
            collapsed: false,
            items: ['getting-started/installation', 'getting-started/first-dashboard', 'getting-started/samples']
        },
        {
            type: 'category',
            label: 'Guide',
            collapsed: false,
            items: [
                'guide/application',
                'guide/layouts',
                'guide/commands',
                'guide/menus-and-keys',
                'guide/windows',
                'guide/dialogs',
                'guide/themes',
                'guide/help',
                'guide/translation',
                'guide/custom-views',
                'guide/testing'
            ]
        },
        {
            type: 'category',
            label: 'Panels',
            collapsed: false,
            items: ['panels/overview', 'panels/charts', 'panels/table', 'panels/lists-and-trees', 'panels/log-and-text']
        },
        {
            type: 'category',
            label: 'Controls',
            items: ['controls/overview', 'controls/text-fields', 'controls/choices', 'controls/labels-and-buttons']
        },
        {
            type: 'category',
            label: 'Designer',
            items: ['designer/overview', 'designer/forms', 'designer/dashboards']
        },
        {
            type: 'category',
            label: 'Deployment',
            items: ['deployment/terminals', 'deployment/binaries', 'deployment/untrusted-text']
        },
        {
            type: 'category',
            label: 'Reference',
            items: ['reference/keyboard', 'reference/command-line']
        },
        {
            type: 'html',
            value: `
                <div class="sidebar-ecosystem">
                    <div class="sidebar-ecosystem__title">From the textdesk team</div>
                    <a href="https://emailengine.app/?utm_source=textdesk.postalsys.com&utm_medium=sidebar&utm_campaign=oss-docs">
                        <strong>EmailEngine</strong>
                        <span>Self-hosted email API for Gmail, Microsoft 365 and IMAP</span>
                    </a>
                    <a href="https://nodemailer.com/">
                        <strong>Nodemailer</strong>
                        <span>The standard email sending library for Node.js</span>
                    </a>
                    <a href="https://imapkit.com/">
                        <strong>ImapKit</strong>
                        <span>Scriptable IMAP server for testing IMAP clients</span>
                    </a>
                </div>
            `,
            defaultStyle: false
        }
    ]
};

export default sidebars;
