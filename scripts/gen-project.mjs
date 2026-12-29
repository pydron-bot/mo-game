/**
 * Generates `game/` — a valid `fresnel-manifest-v1` Studio project folder from `src/schema/defaults.ts`.
 * Run with `node scripts/gen-project.mjs` after changing schema defaults.
 * Uses canonical sorted-key JSON, real SHA-256 hashes, and deterministic IDs (`[adp]-[a-z0-9]{16}`).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = path.join(root, 'game');
const tmpBundle = path.join(root, '.tmp-schema-bundle.mjs');

// Bundle `src/schema/defaults.ts` cleanly with esbuild from Vite's dependencies.
const esbuild = await import('esbuild');
await esbuild.build({
  entryPoints: [path.join(root, 'src/schema/index.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  outfile: tmpBundle,
});
const schema = await import(`file://${tmpBundle}?t=${Date.now()}`);
fs.rmSync(tmpBundle, { force: true });

const bundle = schema.createDefaultMoBundle();
const issues = schema.validateMoBundle(bundle);
if (issues.length) {
  console.error('Schema validation failed:', issues);
  process.exit(1);
}

const ID_CHARS = 'abcdefghijkmnpqrstuvwxyz23456789';
function stableId(type, key) {
  const digest = crypto.createHash('sha256').update(`mo-game:${type}:${key}`).digest();
  let id = `${type}-`;
  for (let i = 0; i < 16; i++) id += ID_CHARS[digest[i] & 31];
  return id;
}

function sortKeys(value) {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === 'object') {
    const out = {};
    for (const k of Object.keys(value).sort()) out[k] = sortKeys(value[k]);
    return out;
  }
  return value;
}

function canonical(value) {
  return JSON.stringify(sortKeys(value), null, 2) + '\n';
}

const sha256 = (text) => crypto.createHash('sha256').update(text, 'utf8').digest('hex');

fs.rmSync(outDir, { recursive: true, force: true });
const documents = {};
const writeDoc = (kind, key, name, relPath, payload) => {
  const id = stableId('d', `${kind}:${key}`);
  const text = canonical(payload);
  const abs = path.join(outDir, relPath);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, text, 'utf8');
  documents[id] = { kind, name, path: relPath, hash: sha256(text) };
  return id;
};

let entryId = null;
for (const lv of bundle.levels) {
  const id = writeDoc(schema.MO_DOC_KINDS.level, lv.id, lv.label, `Worlds/${lv.id}.mo-level.json`, lv);
  if (lv.id === 'water_puppet_stage') entryId = id;
}
for (const pc of bundle.pieces) {
  writeDoc(schema.MO_DOC_KINDS.piece, pc.id, pc.label, `Prefabs/${pc.id}.mo-piece.json`, pc);
}
for (const en of bundle.enemies) {
  writeDoc(schema.MO_DOC_KINDS.enemy, en.id, en.label, `Characters/${en.id}.mo-enemy.json`, en);
}
for (const wp of bundle.weapons) {
  writeDoc(schema.MO_DOC_KINDS.weapon, wp.id, wp.label, `Prefabs/weapon-${wp.id}.mo-weapon.json`, wp);
}
for (const gf of bundle.gifts) {
  writeDoc(schema.MO_DOC_KINDS.gift, gf.id, gf.name, `Settings/gift-${gf.id}.mo-gift.json`, gf);
}
writeDoc(schema.MO_DOC_KINDS.words, 'main', 'Words & Learning', 'UI/words.mo-words.json', bundle.words);

const manifest = {
  format: 'fresnel-manifest-v1',
  id: stableId('p', 'mo-game'),
  name: 'Mơ',
  engine: { min: '9.0.0-rc.59', saved: '9.0.0-rc.105' },
  entry: `ref:${schema.MO_DOC_KINDS.level}:${entryId}`,
  dependencies: {},
  builds: {
    phone: { target: 'web', quality: 'phone', offline: true },
  },
  documents,
  assets: {},
  missing: {},
};
fs.writeFileSync(path.join(outDir, 'project.fresnel'), canonical(manifest), 'utf8');
console.log(`Wrote game/project.fresnel (${Object.keys(documents).length} documents, 0 validation issues).`);
void execFileSync;
