/** Parallel gift delta worker 7/7 (gifts 12..13, 100 fixed seeds each). */
import { describe, expect, inject, it } from 'vitest';
import { MO_GIFTS } from '../src/rules/gifts';
import { runNight } from './helpers/moBots';

describe('Solo gift delta 7/7', () => {
  it('keeps gifts 12..13 within <=15/100 solo delta', () => {
    const baseWins = inject('giftBaseWins');
    let maxDelta = 0;
    const deltas: string[] = [];
    for (const g of MO_GIFTS.slice(12)) {
      let gw = 0;
      for (let s = 1; s <= 100; s++) if (runNight(s * 53 + 7, 0.27, 0.65, 900, g.id).phase === 'woke_won') gw++;
      deltas.push(`${g.id}:${gw - baseWins >= 0 ? '+' : ''}${gw - baseWins}`);
      maxDelta = Math.max(maxDelta, Math.abs(gw - baseWins));
    }
    console.log(`[gifts 7/7] base=${baseWins}/100: ${deltas.join(', ')}`);
    expect(maxDelta).toBeLessThanOrEqual(15);
  }, 60000);
});
