import { expect, it } from 'vitest';
import { createChild } from '../src/people/child/model';

it.each([false, true])('preserves the same profile landmarks in both outfits, close=%s', (close) => {
  const day = createChild('hoodie', close);
  const dream = createChild('dream', close);
  try {
    const g = day.portrait.geometry;
    const p = g.attributes.position;
    expect(dream.portrait.geometry.attributes.position.array).toEqual(p.array);
    const at = (mm: number) => {
      let depth = -Infinity;
      for (let i = 0; i < g.userData.skull; i++) {
        if (Math.abs(p.getY(i) * 1000 - mm) < 0.01) depth = Math.max(depth, p.getZ(i) * 1000);
      }
      expect(Number.isFinite(depth)).toBe(true);
      return depth;
    };
    expect(at(1063)).toBeGreaterThan(at(1084) + 10);
    expect(at(1063)).toBeGreaterThan(at(1051) + 10);
    expect(at(1032)).toBeGreaterThan(at(1027) + 2);
    expect(at(1021)).toBeGreaterThan(at(1013) + 3);
    expect(at(1005)).toBeGreaterThan(at(987) + 25);
    expect(at(985)).toBeCloseTo(68, 1);
    expect(at(1137)).toBeGreaterThan(at(1094) + 4);
  } finally {
    day.dispose();
    dream.dispose();
  }
});
