# Live demos

The programs of the documentation, running in the browser. `scripts/build-live.mjs` bundles them from this checkout into `static/live/`, and `demo.html#name=charts` there runs one of them. The pages show it in an iframe (`src/components/Demo`).

Nothing of the framework is replaced. `host.ts` makes a `process` whose standard input and output are an xterm.js terminal, and `node/` has stand-ins for the modules of Node.js that the programs import, with files kept in memory. A demo is added in the list at the top of `scripts/build-live.mjs`.
