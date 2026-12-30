// npm run ship -- /path/to/studio-export.zip [--check]
// Read the ZIP using the same project implementation as Studio. No ZIP path becomes a filesystem path.
import { execFileSync } from 'node:child_process';
import { build } from 'esbuild';
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [archive, flag, ...extra] = process.argv.slice(2);
if (!archive || (flag && flag !== '--check') || extra.length) throw Error('npm run ship -- game.zip [--check]');
const root = resolve(import.meta.dirname, '..');
const target = join(root, 'src/campaign.json');
const initial = readFileSync(target);
const bytes = statSync(archive).size;
if (bytes > 128 * 1024 * 1024) throw Error('Choose a game project up to 128 MiB');
const incoming = readFileSync(archive);
const temp = mkdtempSync(join(root, '.ship-'));
try {
  const reader = join(temp, 'read.mjs');
  await build({
    entryPoints: [join(root, 'scripts/ship-data.ts')],
    bundle: true,
    platform: 'node',
    format: 'esm',
    packages: 'external',
    outfile: reader,
  });
  const { readCampaign } = await import(pathToFileURL(reader).href);
  const campaign = await readCampaign(incoming);
  console.log(
    'Validated',
    campaign.data.levels.length,
    'levels,',
    campaign.data.pieces.length,
    'pieces and',
    campaign.scores.length,
    'scores',
  );
  for (const file of [
    'package.json',
    'tsconfig.json',
    'vite.config.ts',
    'index.html',
    'src',
    'docs/house.json',
    'public',
    'tests',
    'game',
  ])
    cpSync(join(root, file), join(temp, file), { recursive: true });
  symlinkSync(join(root, 'engine'), join(temp, 'engine'), 'junction');
  const candidate = join(temp, 'src/campaign.json');
  writeFileSync(candidate, JSON.stringify(campaign, null, 2) + '\n');
  const run = (...args) =>
    execFileSync('npm', args, { cwd: temp, stdio: 'inherit', shell: process.platform === 'win32' });
  run('run', 'build');
  run('test', '--', '--maxWorkers=2', '--minWorkers=1');
  if (flag === '--check') console.log('Checked. Campaign unchanged.');
  else {
    if (!initial.equals(readFileSync(target))) throw Error('Campaign changed during verification. Run again.');
    renameSync(candidate, target);
    console.log('Installed src/campaign.json. The next production build includes this campaign.');
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
