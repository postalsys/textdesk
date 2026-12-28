# Single binaries

A program made with textdesk needs no native code, so it can be turned into one executable file with the tools of Node.js. The file contains Node.js itself and is therefore about 120 MB.

`scripts/build-binary.js` in this repository does all steps:

```
node scripts/build-binary.js samples/monitor/main.ts out/monitor
./out/monitor
```

In a project of your own, install `esbuild` and `postject` as development dependencies and copy the script. It bundles the program, makes a [single executable application](https://nodejs.org/api/single-executable-applications.html) blob and puts it into a copy of Node.js.

Things to know:

- **The program must not use top-level `await`,** because the bundle is CommonJS. Write `new App().run().catch(...)`.
- **Design files have to be part of the bundle.** Import them and pass the content: `import design from './token.form.json' with { type: 'json' }`, then `loadForm(design)`.
- **A binary runs on the system it was built on.** Build for each system and processor type, for example in a CI matrix.
- **macOS** needs a signature. The script signs for the present machine. To give the file to others, sign it with a Developer ID certificate and have it notarized.
- **pkg** also works, because textdesk ships CommonJS as well.

CI builds the system monitor this way on Linux and macOS, starts it and checks that it draws and ends cleanly.
