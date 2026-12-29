import { expect, it } from 'vitest';
import * as T from 'three/webgpu';
import { createMoGirl } from '../src/people/model';

it.each([false, true])('counts the ink pass and keeps the hat paint separate (close %s)', (close) => {
  const model = createMoGirl(close, true);
  const texture = new T.Texture();
  try {
    for (const night of [true, false, true]) {
      const stats = model.dress(night);
      const visible = model.group.children.filter(
        (o): o is T.SkinnedMesh => o.visible && o instanceof T.SkinnedMesh,
      );
      const triangles = visible.reduce(
        (n, m) => n + Math.min(m.geometry.index!.count, m.geometry.drawRange.count) / 3,
        0,
      );
      expect(stats.draws).toBe(visible.length);
      expect(stats.draws).toBe(night ? 3 : 2);
      expect(stats.outlineTriangles).toBeGreaterThan(0);
      expect(stats.triangles + stats.outlineTriangles).toBe(triangles);
      expect(triangles).toBeLessThanOrEqual(close ? 25000 : 9000);
      expect(new Set(visible.map((m) => m.skeleton)).size).toBe(1);
    }
    const props = model.group.getObjectByName('Bamboo and leaf') as T.SkinnedMesh<
      T.BufferGeometry,
      T.MeshLambertNodeMaterial
    >;
    model.paintHat(texture);
    expect(props.material.map).toBe(texture);
    // A continuous fan with no overlapping or mirrored triangles. Other
    // surfaces use one white texel, so brush strokes cannot bleed onto them.
    const { uv } = props.geometry.attributes;
    const index = props.geometry.index!;
    let area = 0;
    const point = (i: number) => new T.Vector2(uv.getX(index.getX(i)), uv.getY(index.getX(i)));
    for (let i = 0; i < index.count; i += 3) {
      const a = point(i),
        b = point(i + 1),
        c = point(i + 2);
      if (a.lengthSq() === 0) {
        expect(b.lengthSq() + c.lengthSq()).toBe(0);
        continue;
      }
      for (const v of [a, b, c]) expect(v.distanceTo(new T.Vector2(0.5, 0.5))).toBeLessThan(0.461);
      const tri = b.sub(a).cross(c.sub(a)) / 2;
      expect(tri).toBeLessThanOrEqual(0);
      area -= tri;
    }
    expect(area).toBeGreaterThan(0.64);
    expect(area).toBeLessThanOrEqual(Math.PI * 0.46 ** 2);
    model.paintHat(null);
    expect(props.material.map).toBeNull();
  } finally {
    model.dispose();
    texture.dispose();
  }
});
