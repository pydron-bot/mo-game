/**
 * Parallel balance worker 1/2: 0.35s/40% and 0.27s/65% profiles (60 fixed seeds each, Brave).
 */
import { describe, expect, it } from 'vitest';
import { runNight } from './helpers/moBots';

describe('Mơ balance profiles 1/2', () => {
  it('checks 0.35s/40% and 0.27s/65% across 60 seeds each', () => {
    let w0 = 0;
    let w1 = 0;
    let stuck = 0;
    let maxAtk = 0;
    let minLight = Infinity;
    let minHeavy = Infinity;
    for (let s = 1; s <= 60; s++) {
      const r0 = runNight(s * 97 + 11, 0.35, 0.40, 900, undefined, 28, 'brave');
      if (r0.phase === 'playing') stuck++;
      if (r0.phase === 'woke_won') w0++;
      maxAtk = Math.max(maxAtk, r0.maxAttackers);
      minLight = Math.min(minLight, r0.minLightWarn);
      minHeavy = Math.min(minHeavy, r0.minHeavyWarn);

      const r1 = runNight(s * 97 + 11, 0.27, 0.65, 900, undefined, 28, 'brave');
      if (r1.phase === 'playing') stuck++;
      if (r1.phase === 'woke_won') w1++;
      maxAtk = Math.max(maxAtk, r1.maxAttackers);
      minLight = Math.min(minLight, r1.minLightWarn);
      minHeavy = Math.min(minHeavy, r1.minHeavyWarn);
    }
    console.log(`[bal 1/2] 0.35s/40%=${w0}/60 | 0.27s/65%=${w1}/60 | stuck=${stuck} | maxAtk=${maxAtk} | minL=${minLight.toFixed(2)} | minH=${minHeavy.toFixed(2)}`);
    expect(stuck).toBe(0);
    expect(maxAtk).toBeLessThanOrEqual(2);
    expect(minLight).toBeGreaterThanOrEqual(0.45);
    expect(minHeavy).toBeGreaterThanOrEqual(0.8);
    expect(w1).toBeGreaterThanOrEqual(w0);
  }, 60000);
});
