// Copies the SDK builds and the C#/Python SDKs into public/sdk so they can be downloaded from fairdice.ir/sdk/...
import { cpSync, mkdirSync, existsSync, readFileSync, renameSync, readdirSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(web, '..', '..');
const sdk = join(repo, 'packages', 'fairdice');
const out = join(web, 'public', 'sdk');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

if (!existsSync(join(sdk, 'dist', 'index.mjs'))) {
  execFileSync(process.execPath, [join(sdk, 'scripts', 'build.mjs')], { stdio: 'inherit' });
}
const { version } = JSON.parse(readFileSync(join(sdk, 'package.json'), 'utf8'));
cpSync(join(sdk, 'dist', 'index.mjs'), join(out, 'fairdice.mjs'));
cpSync(join(sdk, 'dist', 'index.cjs'), join(out, 'fairdice.cjs'));
cpSync(join(sdk, 'dist', 'fairdice.global.js'), join(out, 'fairdice.global.js'));
cpSync(join(sdk, 'dist', 'index.d.ts'), join(out, 'fairdice.d.ts'));
cpSync(join(repo, 'sdk', 'python', 'fairdice.py'), join(out, 'fairdice.py'));
cpSync(join(repo, 'sdk', 'csharp', 'FairDice', 'FairDice.cs'), join(out, 'FairDice.cs'));
cpSync(join(repo, 'spec', 'test-vectors.json'), join(out, 'test-vectors.json'));

// npm tarball: npm i https://fairdice.ir/sdk/fairdice-latest.tgz
// Run npm's own JS entry with node when available (no shell needed on Windows).
const npmCli = process.env.npm_execpath;
if (npmCli && npmCli.endsWith('.js')) execFileSync(process.execPath, [npmCli, 'pack', '--pack-destination', out], { cwd: sdk, stdio: 'ignore' });
else execFileSync(process.platform === 'win32' ? 'npm.cmd' : 'npm', ['pack', '--pack-destination', out], { cwd: sdk, stdio: 'ignore', shell: process.platform === 'win32' });
const tgz = readdirSync(out).find((f) => f.endsWith('.tgz'));
if (tgz) {
  cpSync(join(out, tgz), join(out, 'fairdice-latest.tgz'));
  if (tgz !== `fairdice-${version}.tgz`) renameSync(join(out, tgz), join(out, `fairdice-${version}.tgz`));
}
console.log(`sdk files copied to public/sdk (v${version})`);
