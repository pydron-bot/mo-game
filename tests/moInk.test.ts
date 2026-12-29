import { it, expect } from 'vitest';
import { Vector3, SkinnedMesh } from 'three/webgpu';
import { Pattern, type InkPatch } from '../src/people/child/pattern';
import { makeShell, oriented, inkWidth } from '../src/people/child/ink';
import { createChild } from '../src/people/child/model';

it('orients disconnected inside-out and outside-out locks separately, even off center', () => {
  const pattern = new Pattern(false);
  pattern.ink = 'hair';
  for (const sign of [-1, 1])
    pattern.surface(
      12,
      3,
      'head',
      0xffffff,
      (u, v) => {
        const a = u * Math.PI * 2 * sign;
        const radius = v === 0 || v === 1 ? 0.1 : 8;
        return [47 * sign + radius * Math.cos(a), 1000 + 32 * v, 60 + radius * Math.sin(a)];
      },
      true,
    );
  const geo = pattern.geometry();
  const p = geo.attributes.position;
  const patches = geo.userData.patches as InkPatch[];
  expect(patches).toHaveLength(2);
  for (const patch of patches) {
    const n = oriented(geo, patch);
    for (let i = 12; i < 36; i++) {
      const v = new Vector3().fromBufferAttribute(p, patch.base + i);
      v.set(v.x - (patch.base ? 0.047 : -0.047), 0, v.z - 0.06);
      expect(v.normalize().dot(n[i])).toBeGreaterThan(0.8);
    }
  }
  const shell = makeShell([geo], 72);
  expect(shell.index!.count / 3).toBeLessThanOrEqual(72);
  expect(shell.attributes.position.count).toBeLessThan(p.count);
  expect((inkWidth * 960) / 0.394).toBeCloseTo(9);
  shell.dispose();
  geo.dispose();
});
it.each([false, true])('binds one budgeted ink shell from the face to the shoes, close=%s', (close) => {
  const c = createChild('dream', close);
  try {
    const mesh = c.group.getObjectByName('Ink') as SkinnedMesh;
    expect(mesh.skeleton).toBe(c.skeleton);
    const g = mesh.geometry;
    const p = g.attributes.position;
    let nose = 0,
      heel = 0,
      bow = 0;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i);
      if (y > 1.04 && y < 1.086 && Math.abs(x) < 0.04 && z > 0.1 && g.attributes.inkWidth.getX(i) < 0.4) nose++;
      if (y < 0.03) heel++;
      if (y > 1.14 && x < -0.085) bow++;
      expect(Number.isFinite(g.attributes.normal.getZ(i))).toBe(true);
    }
    expect(nose).toBeGreaterThan(0);
    expect(heel).toBeGreaterThan(0);
    expect(bow).toBeGreaterThan(0);
    expect(c.stats.outlineTriangles).toBe(g.index!.count / 3);
    expect(c.stats.triangles + c.stats.outlineTriangles).toBeLessThanOrEqual(close ? 30000 : 15000);
  } finally {
    c.dispose();
  }
});
