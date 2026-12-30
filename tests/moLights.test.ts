import { describe, expect, it } from 'vitest';
import { LIGHTS, LightsMotion, type LightGoal } from '../src/people/lights/motion';
import { TwoLights } from '../src/people/lights/model';
import { isFreeSpot, wallBetween } from '../src/house/geometry';

const goal = (more: Partial<LightGoal> = {}): LightGoal => ({ x: 0, y: 0, z: 0, facingX: 0, facingZ: 1, ...more });
const run = (m: LightsMotion, sec: number, here: boolean, g: () => LightGoal, see?: () => void, dt = 1 / 60) => {
  for (let t = 0; t < sec; t += dt) {
    m.step(dt, here, g());
    see?.();
  }
};

describe('the two lights', () => {
  it('come, stay close and go', () => {
    const m = new LightsMotion();
    run(m, 1, false, goal);
    expect(m.shown).toBe(0);
    run(m, 1.2, true, goal);
    expect(m.shown).toBe(1);
    run(m, 60, true, goal, () => {
      expect(Math.hypot(m.star.x, m.star.z)).toBeLessThan(1);
      expect(Math.hypot(m.sister.x, m.sister.z)).toBeLessThan(1.3);
      expect(Math.abs(m.star.swing)).toBeLessThan(0.5);
      expect(m.sister.y).toBeGreaterThan(0.6);
      expect(m.sister.y).toBeLessThan(1.9);
    });
    run(m, 1.2, false, goal);
    expect(m.shown).toBe(0);
  });

  it('never fly across her face while she looks into the picture', () => {
    const m = new LightsMotion();
    run(m, 2, true, goal);
    run(m, 60, true, goal, () => {
      // Seen from the camera at home (2.35 m up, 4.8 m back): where does she stand against Ella's face?
      const { x, y, z } = m.sister;
      const k = 4.8 / (4.8 - z);
      const seenX = x * k, seenY = 2.35 + (y - 2.35) * k;
      const covers = z > 0.1 && Math.hypot(seenX, (seenY - 1.16) * 0.9) < 0.13;
      expect(covers, `${x.toFixed(2)} ${y.toFixed(2)} ${z.toFixed(2)}`).toBe(false);
      expect(Math.abs(m.star.x)).toBeGreaterThan(0.3);
    });
  });

  it('keep up with her at a run, on a slow phone too, and jump with her to another place', () => {
    for (const dt of [1 / 60, 1 / 12]) {
      const m = new LightsMotion();
      let x = 0;
      run(m, 2, true, goal);
      run(m, 5, true, () => goal({ x: (x += 3.2 * dt), facingX: 1, facingZ: 0 }), () => {
        expect(Number.isFinite(m.sister.x + m.sister.y + m.star.x + m.star.swing)).toBe(true);
      }, dt);
      expect(m.star.x - x).toBeGreaterThan(0);
      expect(Math.abs(m.sister.x - x)).toBeLessThan(1.1);
      m.step(dt, true, goal({ x: 40, z: 7 }));
      expect(Math.hypot(m.star.x - 40, m.star.z - 7)).toBeLessThan(1.2);
      expect(Math.hypot(m.sister.x - 40, m.sister.z - 7)).toBeLessThan(1.2);
    }
  });

  it('hang on her side of every wall, wherever she stands in the house', () => {
    for (const floor of ['first', 'upper'] as const) {
      let spots = 0;
      for (let x = 0.5; x < 12; x += 0.45) for (let z = 0.5; z < 9.4; z += 0.45) {
        if (!isFreeSpot(x, z, floor)) continue;
        spots++;
        for (const [facingX, facingZ] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
          const m = new LightsMotion();
          const g = goal({ x, z, facingX, facingZ, free: (ax, az, bx, bz) => !wallBetween(ax, az, bx, bz, floor) });
          m.step(1 / 60, true, g);
          expect(wallBetween(x, z, m.star.x, m.star.z, floor), `${floor} ${x} ${z}`).toBe(false);
        }
      }
      expect(spots).toBeGreaterThan(60);
    }
  });

  it('rest at her hood when somebody talks to her, and look at things when she stands still', () => {
    const m = new LightsMotion();
    run(m, 3, true, () => goal({ quiet: true }));
    expect(m.sister.mode).toBe('hood');
    expect(Math.hypot(m.sister.x, m.sister.z)).toBeLessThan(0.4);
    const seen = new Set<string>();
    run(m, 40, true, () => goal({ near: [0.8, 0.7, 0.4] }), () => seen.add(m.sister.mode));
    expect([...seen].sort()).toEqual(['circle', 'hood', 'star', 'thing']);
  });

  it('cost three draws and one material, and nothing at all when they are not there', () => {
    const l = new TwoLights();
    expect(l.triangles).toBeLessThan(1500);
    expect(l.meshes).toHaveLength(3);
    expect(new Set(l.meshes.map((m) => m.material)).size).toBe(1);
    l.sync(1 / 60, false, goal());
    expect(l.meshes.some((m) => m.visible)).toBe(false);
    for (let i = 0; i < 90; i++) l.sync(1 / 60, true, goal());
    expect(l.meshes.every((m) => m.visible)).toBe(true);
    for (const m of l.meshes) for (const v of m.geometry.getAttribute('position').array) expect(Number.isFinite(v)).toBe(true);
    expect(l.motion.sparks.length).toBe(LIGHTS.sparks * 4);
    l.dispose();
  });
});

it('uses a separate light rig per project, including a zero-spark trail and independent sizes', () => {
  const s = structuredClone(LIGHTS);
  s.star.size = 1.25;
  s.sister.size = 0.75;
  s.sparks = 0;
  s.come = 0.5;
  s.round[0][1] = 0.5;
  const lights = new TwoLights(s);
  try {
    s.star.size = 1;
    s.sparks = 20;
    for (let i = 0; i < 16; i++) lights.sync(0.1, true, goal());
    expect(lights.motion.sister.mode).toBe('hood');
    expect(lights.motion.sparks.length).toBe(0);
    const [air, star, pearl] = lights.meshes;
    expect(star.scale.x).toBeCloseTo(1.25);
    expect(pearl.scale.x).toBeCloseTo(0.75);
    expect(air.geometry.getAttribute('position').count).toBe(8);
    expect(new LightsMotion().sparks.length).toBe(88);
    expect(LIGHTS.star.size).toBe(1);
    for (let i = 0; i < 6; i++) lights.sync(0.1, false, goal());
    expect(lights.meshes.every((m) => !m.visible)).toBe(true);
  } finally {
    lights.dispose();
  }
});
