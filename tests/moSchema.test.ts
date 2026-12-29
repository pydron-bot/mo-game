/**
 * Pure Studio document schema & `game/` manifest verification (Job 209).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { MO_GIFTS } from '../src/rules/gifts';
import { ALL_PIECES } from '../src/rules/pieces';
import { MoSim, MO_DT } from '../src/rules/sim';
import { DEFAULT_MO_TUNING } from '../src/rules/tuning';
import { createDefaultMoBundle, validateMoBundle } from '../src/schema';

describe('Mơ Studio document schema & game/ project folder', () => {
  it('validates all default documents with zero issues and enforces Ella defaults', () => {
    const bundle = createDefaultMoBundle();
    expect(validateMoBundle(bundle)).toEqual([]);
    expect(bundle.words.heroName).toBe('Ella');
    expect(bundle.words.heroAge).toBe(8);
    expect(bundle.words.heroHeightMeters).toBe(1.28);
    // Keep Roll Call name line unchanged until owner decides.
    expect(bundle.words.rollCallNameStages).toEqual(['Mơ', 'Mo', 'M', '…']);
    expect(bundle.gifts.length).toBe(MO_GIFTS.length);
    expect(bundle.pieces.length).toBe(ALL_PIECES.length);

    // Every default enemy respects >= 0.45 s light / >= 0.80 s heavy warning floors.
    for (const en of bundle.enemies) {
      expect(en.telegraphSec).toBeGreaterThanOrEqual(en.heavy ? 0.8 : 0.45);
    }
    expect(bundle.weapons.find((w) => w.id === 'staff')?.damage[0]).toBe(DEFAULT_MO_TUNING.staffDamage1);
    expect(bundle.weapons.find((w) => w.id === 'hat')?.speed).toBe(DEFAULT_MO_TUNING.hatSpeed);
  });

  it('rejects documents that weaken enemy telegraph warnings below safety floors', () => {
    const bad = createDefaultMoBundle();
    bad.enemies.find((e) => e.id === 'whisper')!.telegraphSec = 0.2;
    bad.enemies.find((e) => e.id === 'roll_call')!.telegraphSec = 0.5;
    const issues = validateMoBundle(bad);
    expect(issues.some((i) => i.doc === 'enemy:whisper')).toBe(true);
    expect(issues.some((i) => i.doc === 'enemy:roll_call')).toBe(true);
  });

  it('matches game/project.fresnel checksums and produces identical nights for same seed', () => {
    const gameDir = path.resolve(process.cwd(), 'game');
    const manifestPath = path.join(gameDir, 'project.fresnel');
    expect(fs.existsSync(manifestPath)).toBe(true);
    const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    expect(manifest.format).toBe('fresnel-manifest-v1');
    const entries = Object.values(manifest.documents) as Array<{ path: string; hash: string }>;
    expect(entries.length).toBeGreaterThan(40);
    for (const doc of entries) {
      const text = fs.readFileSync(path.join(gameDir, doc.path), 'utf8');
      const digest = crypto.createHash('sha256').update(text, 'utf8').digest('hex');
      expect(digest).toBe(doc.hash);
    }

    const a = new MoSim(2026);
    const b = new MoSim(2026);
    for (let i = 0; i < 180; i++) {
      const inp = { moveX: i % 60 < 30 ? 0.6 : -0.6, attackPressed: i % 25 === 0 };
      a.step(inp, MO_DT);
      b.step(inp, MO_DT);
    }
    expect(a.stateHash()).toBe(b.stateHash());
  });
});
