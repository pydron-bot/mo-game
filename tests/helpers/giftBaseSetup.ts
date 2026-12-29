/**
 * Computes the shared 100-seed baseline win count once before parallel gift delta workers start
 * (eliminates 300 redundant simulated nights across `moGifts1..4.test.ts`).
 */
import type { GlobalSetupContext } from 'vitest/node';
import { runNight } from './moBots';

declare module 'vitest' {
  export interface ProvidedContext {
    giftBaseWins: number;
  }
}

export function setup({ provide }: GlobalSetupContext) {
  let baseWins = 0;
  for (let s = 1; s <= 100; s++) {
    if (runNight(s * 53 + 7, 0.27, 0.65, 900).phase === 'woke_won') baseWins++;
  }
  provide('giftBaseWins', baseWins);
}
