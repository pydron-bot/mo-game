// Puts the built engine into ./engine, which package.json points to.
//   npm run engine                       the commit in package.json, from GitHub
//   npm run engine -- ../fresnel-engine  a checkout next door, as it is now
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const target = join(root, 'engine');
const { engineCommit } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const shell = process.platform === 'win32'; // npm is a script there
const run = (cwd, command, ...args) => execFileSync(command, args, { cwd, stdio: 'inherit', shell: shell && command === 'npm' });

const given = process.argv[2];
const source = given ? resolve(given) : join(root, '.engine-source');
if (!given) {
  mkdirSync(source, { recursive: true });
  if (!existsSync(join(source, '.git'))) run(source, 'git', 'init', '-q');
  run(source, 'git', 'fetch', '-q', '--depth', '1', 'https://github.com/pydron-bot/fresnel-engine', engineCommit);
  run(source, 'git', 'checkout', '-q', '--force', 'FETCH_HEAD');
  run(source, 'npm', 'ci', '--no-audit', '--no-fund');
}
run(source, 'npm', 'run', '-s', 'build');

const pkg = JSON.parse(readFileSync(join(source, 'package.json'), 'utf8'));
if (pkg.name !== 'fresnel-engine') throw new Error(`${source} is not Fresnel Engine`);
rmSync(target, { recursive: true, force: true });
mkdirSync(target);
cpSync(join(source, 'dist'), join(target, 'dist'), { recursive: true });
delete pkg.devDependencies;
delete pkg.scripts;
writeFileSync(join(target, 'package.json'), JSON.stringify(pkg, null, 2) + '\n');
console.log(`Engine ${pkg.version} is in ./engine`);
