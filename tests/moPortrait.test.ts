import { expect, it } from 'vitest';
import * as T from 'three/webgpu';
import { createChild } from '../src/people/child/model';
import { joints } from '../src/people/child/skeleton';

it('keeps the shirt print clear of the white gutter, including the side of the pocket', () => {
  const c = createChild('hoodie', true);
  try {
    const { color, uv } = c.body.geometry.attributes;
    let printed = 0;
    for (let i = 0; i < uv.count; i++) {
      if (color.getX(i) !== 1 || color.getY(i) !== 1 || color.getZ(i) !== 1) continue;
      printed++;
      expect(Math.min(uv.getX(i), uv.getY(i))).toBeGreaterThan(8 / 256);
    }
    expect(printed).toBeGreaterThan(100);
  } finally {
    c.dispose();
  }
});
it.each([false, true])(
  'builds a continuous soft face and keeps the gaze in front of the eyes (close %s)',
  (close) => {
    const c = createChild('hoodie', close);
    try {
      const { position, normal, skinIndex, color } = c.portrait.geometry.attributes;
      expect(c.portrait.skeleton).toBe(c.body.skeleton);
      expect(c.portrait.material.userData.fresnelStylized).toBeUndefined();
      const p = new T.Vector3();
      const spot = new T.Color(0xc77752);
      const freckles = [new Set<string>(), new Set<string>()];
      for (let i = 0; i < position.count; i++) {
        if (
          i < c.portrait.geometry.userData.skull &&
          Math.abs(p.fromBufferAttribute(normal, i).length() - 1) > 1e-5
        )
          throw Error('Bad normal');
        if (Math.abs(color.getX(i) - spot.r) < 1e-6 && Math.abs(color.getY(i) - spot.g) < 1e-6) {
          // All meridians share the same centre at radius zero.
          if (c.portrait.geometry.attributes.uv.getY(i) === 1)
            freckles[Number(position.getX(i) > 0)].add([position.getX(i), position.getY(i)].join(','));
        }
      }
      for (const cheek of freckles) expect(cheek.size).toBe(close ? 4 : 0);
      for (const horizontal of [-1, 0, 1]) {
        c.detail({ horizontal });
        c.group.updateMatrixWorld(true);
        for (const side of ['L', 'R'] as const) {
          const id = joints.indexOf(side === 'L' ? 'gazeL' : 'gazeR');
          const ray = new T.Raycaster(
            new T.Vector3((side === 'L' ? 0.0535 : -0.0535) + 0.003 * horizontal, 1.091, 0.35),
            new T.Vector3(0, 0, -1),
          );
          const hit = ray.intersectObject(c.portrait, false)[0];
          expect(hit?.face).toBeDefined();
          expect(skinIndex.getX(hit.face!.a)).toBe(id);
        }
      }
    } finally {
      c.dispose();
    }
  },
);
