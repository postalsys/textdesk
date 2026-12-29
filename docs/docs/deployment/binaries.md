---
title: Single binaries
description: Turn a textdesk program into one executable file for Linux, macOS or Windows with the single executable applications of Node.js, or with pkg.
---

# Single binaries

A program made with textdesk needs no native code, so it can become one executable file that runs on machines without Node.js. The file contains Node.js itself and is therefore about 120 MB.

The repository has a script that does all steps:

```bash
node scripts/build-binary.js samples/monitor/main.ts out/monitor
./out/monitor
```

## In your project

1. Install the tools:

    ```bash
    npm install --save-dev esbuild postject
    ```

2. Copy [`scripts/build-binary.js`](https://github.com/postalsys/textdesk/blob/master/scripts/build-binary.js) into your project.
3. Run it with your program and the name of the output file.

The script bundles the program into one file with esbuild, makes a [single executable application](https://nodejs.org/api/single-executable-applications.html) blob from it and puts that into a copy of the Node.js it runs with.

## What the program has to do

**No `await` at the top level.** The bundle is CommonJS, which does not have it:

```ts
class Console extends Application {}

new Console().run().catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
});
```

**Design files are part of the bundle.** Import [forms](../designer/forms.md) and [dashboards](../designer/dashboards.md) and pass their content, because there is no file next to the program any more:

```js
import design from './token.form.json' with { type: 'json' };

const form = await loadForm(design);
```

## Systems

- A binary runs on the system and processor type it was built on. Build once for each, for example in a CI matrix.
- On macOS, a program needs a signature. The script signs it for the present machine. To give the file to others, sign it with a Developer ID certificate and have it notarized.
- On Windows, give the output file a name that ends in `.exe`. The program carries no valid signature, so sign it before you give it to others.

## pkg

[pkg](https://github.com/yao-pkg/pkg) works too, because the package contains CommonJS and does not depend on modules that are ES modules only.

## See Also

- [Forms from files](../designer/forms.md#loadform) - sources that `loadForm` accepts
- [Samples](../getting-started/samples.md) - the system monitor, which CI builds this way on Linux, macOS and Windows
- [Terminals](terminals.md) - what the target machine needs
- [Installation](../getting-started/installation.md) - requirements without a binary
