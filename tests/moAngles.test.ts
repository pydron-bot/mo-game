import { expect, it } from 'vitest';
import * as T from 'three/webgpu';
import { createChild } from '../src/people/child/model';
import { weightsFor } from '../src/people/child/correctives';

it('blends continuously through both asymmetric profiles and returns to the bind shape above and behind', () => {
  const zero = [0, 0, 0, 0, 0],
    v = new T.Vector3();
  expect(weightsFor(v.set(0, 1, 0))).toEqual(zero);
  expect(weightsFor(v.set(0, 0.4, 0.9).normalize())).toEqual(zero);
  expect(weightsFor(v.set(0, 0, -1))).toEqual(zero);
  expect(weightsFor(v.set(-1, 0, 0))).toEqual([0, 1, 0, 0, 0]);
  expect(weightsFor(v.set(1, 0, 0))).toEqual([0, 0, 1, 0, 0]);
  let worst = 0;
  for (const y of [-0.22, 0, 0.15]) {
    let previous = zero;
    for (let i = -360; i <= 360; i++) {
      const t = (i * Math.PI) / 360;
      const next = weightsFor(v.set(Math.sin(t), y, Math.cos(t)).normalize());
      if (next.some((x) => !(x >= 0 && x <= 1)) || next.reduce((n, w) => n + w, 0) > 1.000001)
        throw Error('invalid blend');
      next.forEach((x, k) => (worst = Math.max(worst, Math.abs(x - previous[k]))));
      previous = next;
    }
  }
  expect(worst).toBeLessThan(0.06);
});
it.each([false, true])('drives skin, hair and shell together in head space, close=%s', (close) => {
  const actor = createChild('hoodie', close);
  try {
    const camera = new T.OrthographicCamera();
    camera.position.z = 3;
    const edge = actor.group.getObjectByName('Ink') as T.SkinnedMesh;
    for (const m of [actor.body, actor.portrait, edge]) {
      expect(m.morphTargetInfluences).toBe(actor.body.morphTargetInfluences);
      expect(m.geometry.morphAttributes.position).toHaveLength(5);
      for (const a of m.geometry.morphAttributes.position!) {
        expect(a.count).toBe(m.geometry.attributes.position.count);
        expect(a.array.every((x) => Number.isFinite(x) && Math.abs(x) < 0.35)).toBe(true);
      }
    }
    expect(edge.geometry.morphAttributes.normal).toHaveLength(5);
    const buffers = actor.body.geometry.morphAttributes.position;
    actor.group.rotation.y = Math.PI / 2;
    actor.group.updateMatrixWorld(true);
    expect(actor.faceCamera!(camera)[1]).toBeCloseTo(1);
    actor.bones.head.rotation.y = -Math.PI / 2;
    actor.group.updateMatrixWorld(true);
    expect(actor.faceCamera!(camera)[0]).toBeCloseTo(1);
    const high = new T.PerspectiveCamera();
    high.position.set(0, 4, 3);
    high.updateMatrixWorld();
    expect(actor.faceCamera!(high).every((x) => x === 0)).toBe(true);
    expect(actor.body.geometry.morphAttributes.position).toBe(buffers);
    expect(actor.stats.triangles + actor.stats.outlineTriangles).toBeLessThanOrEqual(close ? 30000 : 15000);
  } finally {
    actor.dispose();
  }
});
