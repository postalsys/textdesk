# textdesk documentation

The Docusaurus site published at [textdesk.postalsys.com](https://textdesk.postalsys.com/). The pages are in `docs/`, the homepage in `src/pages/index.tsx`, the programs that the pages show in `examples/`, and the browser parts of the live demos in `live/`.

Run `npm install && npm run build` in the root of the repository first, because the site compiles and runs the packages of this checkout. Then:

```bash
npm install
npm start                # dev server with hot reload
npm run build            # static site in build/, broken links fail the build
npm run typecheck
npm run check:examples   # compiles all code of the pages
npm run check:live       # starts every live demo in a browser, after a build
```

## Screenshots

```bash
npx playwright-core install chromium-headless-shell   # once
npm run screenshots                                   # all of them, about ten seconds
npm run screenshots -- charts dialogs                 # only some scenes
npm run screenshots -- --list
```

The scenes are in `scripts/screenshots/scenes.mts`. Each starts a program, presses keys and saves pictures to `static/img/screenshots/`. The same sources give the same files, so `git status` shows what looks different.

## Publishing

`.github/workflows/docs.yml` in the root builds the site for pull requests and deploys it to GitHub Pages from master. There is no manual deploy.
