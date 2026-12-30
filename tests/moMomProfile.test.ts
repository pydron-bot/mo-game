import { describe, expect, it } from 'vitest';
import { halfWidth, portrait, profileAt } from '../src/people/family/head';

describe("Mom's side view", () => {
  // Depth of the middle of her face in the side view, in millimetres.
  const p = portrait(true).attributes.position;
  const depth = (mm: number) => {
    let z = 0,
      best = Infinity;
    for (let i = 0; i < p.count; i++) {
      const off = Math.abs(p.getX(i)) * 4 + Math.abs(p.getY(i) - mm / 1000);
      if (p.getZ(i) > 0.05 && off < best) [best, z] = [off, p.getZ(i)];
    }
    return (z + profileAt(0, mm / 1000)) * 1000;
  };

  it('keeps the forehead in front of the eyes, a clear nose, and a chin under the lips', () => {
    expect(depth(1504)).toBeGreaterThan(136);
    expect(depth(1433) - depth(1478)).toBeGreaterThan(18);
    expect(depth(1433) - depth(1404)).toBeGreaterThan(12);
    expect(Math.abs(depth(1404) - depth(1369))).toBeLessThan(12);
  });

  it('is narrow at the nose and leaves the cheeks where they are', () => {
    expect(profileAt(0.03, 1.433)).toBeLessThan(profileAt(0, 1.433) * 0.55);
    expect(profileAt(0.1, 1.433)).toBeLessThan(0.001);
    expect(profileAt(0, 1.62)).toBeCloseTo(0, 4);
    expect(halfWidth(1.44, 0)).toBeGreaterThan(0.1);
    expect(halfWidth(1.44, 0.3)).toBe(0);
  });
});
