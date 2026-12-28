import { Designer } from '../../packages/designer/src/app.ts';

await new Designer({ file: process.argv[2] }).run();
