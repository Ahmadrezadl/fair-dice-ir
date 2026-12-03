// Builds ESM, CJS and a browser global bundle (window.FairDiceSDK) plus .d.ts files.
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { rmSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
rmSync(join(root, 'dist'), { recursive: true, force: true });
mkdirSync(join(root, 'dist'));

const common = { entryPoints: [join(root, 'src/index.ts')], bundle: true, target: 'es2020', legalComments: 'none' };
const banner = { js: '/*! fairdice v1 | provably fair randomness | https://fairdice.ir | MIT */' };
await build({ ...common, format: 'esm', outfile: join(root, 'dist/index.mjs'), banner });
await build({ ...common, format: 'cjs', platform: 'node', outfile: join(root, 'dist/index.cjs'), banner });
await build({ ...common, format: 'iife', globalName: 'FairDiceSDK', minify: true, outfile: join(root, 'dist/fairdice.global.js'), banner });

const require = createRequire(import.meta.url);
const tsc = require.resolve('typescript/bin/tsc');
execFileSync(process.execPath, [tsc, '-p', join(root, 'tsconfig.json')], { stdio: 'inherit' });
console.log('fairdice: built dist/');
