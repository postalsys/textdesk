---
title: Installation
description: Install textdesk from npm, with the requirements for Node.js, TypeScript and the terminal.
---

# Installation

```bash
npm install textdesk
```

## Requirements

- **Node.js 22 or newer.** On Windows, the mouse needs 22.17, 24.2 or a later version. Earlier ones only pass on the keyboard, see [Terminals](../deployment/terminals.md#windows).
- **Linux, macOS or Windows.** On Windows 10 and 11, Windows Terminal and the classic console window both work.
- **An interactive terminal** with at least 40 columns and 15 rows. In a smaller one, the application shows how much room it needs and continues when there is enough.

`run()` rejects with `This program needs an interactive terminal` when standard input or output is not a terminal, for example in a pipe or a CI job, or when `TERM` is `dumb`.

## Modules

The package has ES modules and CommonJS, each with type declarations:

```ts
import { Application } from 'textdesk';
```

```js
const { Application } = require('textdesk');
```

`textdesk/testing` holds the [test driver](../guide/testing.md) and is imported in the same way.

## TypeScript

textdesk can be used from JavaScript, but its API is made for TypeScript. The examples on this site set the parts of an application as class fields with `override`, which reports a misspelled name when `noImplicitOverride` is on.

Node.js runs `.ts` files directly since version 22.18, without a build step:

```bash
node dashboard.ts
```

## Check your terminal

The package has a test pattern that shows how a terminal draws frames, blocks, colours and wide characters, and which keys and mouse events reach a program:

```bash
npx textdesk pattern
```

![The test pattern: characters with their expected width, shapes, the 16 colours, and what the terminal answered](/img/screenshots/pattern.png)

If the bars on the left are not in line or the frames have gaps, see [Terminals](../deployment/terminals.md).

## The designer

The [visual designer](../designer/overview.md) is a package of its own, installed as a development dependency:

```bash
npm install --save-dev textdesk-designer
```

It can also be [downloaded as a single program](../designer/overview.md#without-nodejs) for macOS, Linux and Windows.

## See Also

- [Your first dashboard](first-dashboard.md) - a complete program, step by step
- [Samples](samples.md) - programs that come with the source
- [Terminals](../deployment/terminals.md) - tested terminals and settings to change
- [Single binaries](../deployment/binaries.md) - programs that run without Node.js on the machine
