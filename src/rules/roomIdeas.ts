/**
 * Pure room ground-idea rules for 4 AM Market (`morning_market`) and Giant Kitchen (`giant_kitchen`).
 * Zero Three.js or DOM imports so Vitest can verify them deterministically.
 */
import type { RectObstacle } from './types';

export const MARKET_CORE_AWNINGS: readonly { x: number; z: number; hw: number; hh: number }[] = [
  { x: -5.4, z: -2.2, hw: 1.65, hh: 1.05 },
  { x: 5.4, z: -2.2, hw: 1.65, hh: 1.05 },
  { x: 0.0, z: -5.4, hw: 1.85, hh: 1.05 },
];

export const KITCHEN_CORE_STEAM: readonly { x: number; z: number; hw: number; hh: number }[] = [
  { x: -4.8, z: -1.8, hw: 2.3, hh: 1.35 },
  { x: 4.8, z: -1.8, hw: 2.3, hh: 1.35 },
  { x: 0.0, z: -5.0, hw: 2.5, hh: 1.4 },
];

/** Breathing 7-second lacquer steam cycle in the Giant Kitchen (`0` clear tile → `1` thick mist). */
export function steamDensityAt(index: number, time: number): number {
  return 0.5 + 0.5 * Math.sin(time * 0.9 + index * 1.7);
}

/** Threshold above which steam actively slows footsteps and muffles troubles. */
export const STEAM_DENSE_THRESHOLD = 0.52;

/** Returns maximum steam density (`0..1`) under `(x, z)` from all `kind === 'steam'` obstacles. */
export function steamDensityUnder(obstacles: readonly RectObstacle[], x: number, z: number, time: number): number {
  let maxD = 0;
  let sIdx = 0;
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    if (o.kind !== 'steam') continue;
    const d = steamDensityAt(sIdx++, time);
    if (Math.abs(x - o.x) <= o.hw && Math.abs(z - o.z) <= o.hh && d > maxD) {
      maxD = d;
    }
  }
  return maxD;
}

export function isInDenseSteam(obstacles: readonly RectObstacle[], x: number, z: number, time: number): boolean {
  return steamDensityUnder(obstacles, x, z, time) >= STEAM_DENSE_THRESHOLD;
}
