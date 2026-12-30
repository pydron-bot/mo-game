import { describe, expect, it } from 'vitest';
import { HairEndSwing } from '../src/people/hairSwing';

describe('Job 254 · Hair that moves', () => {
  it('stays completely calm at rest so silhouette is unchanged', () => {
    const hs = new HairEndSwing();
    for (let i = 0; i < 60; i++) {
      const out = hs.step(1 / 60, 0, 0, 0);
      expect(out.pitch).toBe(0);
      expect(out.roll).toBe(0);
    }
  });

  it('trails gently when running, follows through on stop, swings on turns, and settles cleanly', () => {
    const hs = new HairEndSwing();
    const dt = 1 / 60;
    let z = 0;
    let minRunPitch = Infinity;
    for (let i = 0; i < 30; i++) {
      z += 3.6 * dt;
      const o = hs.step(dt, 0, z, 0);
      minRunPitch = Math.min(minRunPitch, o.pitch);
    }
    expect(minRunPitch).toBeLessThan(-0.08);
    expect(minRunPitch).toBeGreaterThan(-0.32);

    // Sudden stop: ends swing forward (`pitch > 0`) during follow-through, then settle back to 0!
    let maxStopPitch = -Infinity;
    let settled = { pitch: 1, roll: 1 };
    for (let i = 0; i < 120; i++) {
      settled = hs.step(dt, 0, z, 0);
      maxStopPitch = Math.max(maxStopPitch, settled.pitch);
    }
    expect(maxStopPitch).toBeGreaterThan(0.0);
    expect(Math.abs(settled.pitch)).toBe(0);

    // Fast turn swings hair ends sideways then settles cleanly to literal 0.
    let yaw = 0;
    let maxAbsRoll = 0;
    for (let i = 0; i < 20; i++) {
      yaw += 3.2 * dt;
      const o = hs.step(dt, 0, z, yaw);
      maxAbsRoll = Math.max(maxAbsRoll, Math.abs(o.roll));
    }
    expect(maxAbsRoll).toBeGreaterThan(0.06);
    for (let i = 0; i < 120; i++) settled = hs.step(dt, 0, z, yaw);
    expect(settled.roll).toBe(0);
  });
});
