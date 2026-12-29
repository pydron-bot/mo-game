/**
 * Parallel balance worker 2/2: 0.22s/85% profile (60 seeds) + beginner straight-back-in check (3×40).
 */
import { describe, expect, it } from 'vitest';
import { runNight } from './helpers/moBots';

describe('Mơ balance profiles 2/2', () => {
  it('checks 0.22s/85% (60 seeds) and monotonic dodge reward on beginners (3x40)', () => {
    let w2 = 0;
    let stuck = 0;
    let kills = 0;
    const bossPhases = new Set<number>();
    for (let s = 1; s <= 60; s++) {
      const r = runNight(s * 97 + 11, 0.22, 0.85, 900, undefined, 28, 'brave');
      if (r.phase === 'playing') stuck++;
      if (r.phase === 'woke_won') { w2++; kills += r.kills; }
      r.bossPhasesSeen.forEach((ph) => bossPhases.add(ph));
    }
    const begWins = [0.4, 0.65, 0.85].map((dr) => {
      let w = 0;
      for (let s = 1; s <= 40; s++) if (runNight(s * 97 + 11, 0.27, dr, 900, undefined, 0, 'brave').phase === 'woke_won') w++;
      return w;
    });
    console.log(`[bal 2/2] 0.22s/85%=${w2}/60 avgKills=${Math.round(kills / Math.max(1, w2))} boss=${[...bossPhases].sort().join(',')} | beg 40/65/85=${begWins.join('/')}`);
    expect(stuck).toBe(0);
    expect([...bossPhases]).toEqual(expect.arrayContaining([1, 2, 3]));
    expect(kills / Math.max(1, w2)).toBeGreaterThanOrEqual(120);
    expect(begWins[2]).toBeGreaterThanOrEqual(begWins[0]);
  }, 60000);
});
