'use strict';

module.exports = {
    printWidth: 160,
    tabWidth: 4,
    singleQuote: true,
    endOfLine: 'lf',
    trailingComma: 'none',
    arrowParens: 'avoid',
    overrides: [
        {
            // Code on the pages of the documentation fits into their text column
            files: ['docs/docs/**/*.md', 'docs/examples/**/*.ts'],
            options: { printWidth: 90 }
        }
    ]
};
