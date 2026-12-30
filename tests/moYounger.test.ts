import { expect, it } from 'vitest';
import { createYounger } from '../src/people/younger/model';
import { sizes, sides } from '../src/people/younger/rig';
import * as T from 'three/webgpu';

for (const age of ['baby', 'toddler'] as const)
  for (const close of [false, true]) {
    it(`${age} ${close ? 'close' : 'phone'} has a head no wider than drawn, widest at the cheeks, with a round chin`, () => {
      const a = createYounger(age, close),
        p = a.head.geometry.attributes.position,
        at = (from: number, to: number) => {
          let w = 0;
          for (let i = 0; i < p.count; i++) {
            const h = p.getY(i) * 1000 - sizes[age].head;
            if (h >= from && h <= to) w = Math.max(w, 2000 * Math.abs(p.getX(i)));
          }
          return w;
        };
      let top = -9,
        low = 9;
      for (let i = 0; i < p.count; i++) (top = Math.max(top, p.getY(i))), (low = Math.min(low, p.getY(i)));
      // Measured on the drawing: a little higher than wide, cheeks full down to the mouth, a round chin.
      const share = at(-140, 140) / 1000 / (top - low);
      expect(share).toBeLessThan(age === 'baby' ? 0.89 : 0.8);
      expect(share).toBeGreaterThan(age === 'baby' ? 0.83 : 0.74);
      expect(at(-90, -58)).toBeGreaterThan(at(-30, 10) * 0.92);
      expect(at(-118, -108)).toBeLessThan(at(-30, 10) * 0.75);
      a.dispose();
    });
    it(`${age} ${close ? 'close' : 'phone'} stands at the measured height with head above shoulders, including ink`, () => {
      const a = createYounger(age, close);
      a.group.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(a.group, true);
      console.log(age, close, a.stats, box.min.y, box.max.y);
      expect(box.min.y).toBeCloseTo(0, 3);
      expect(box.max.y).toBeCloseTo(sizes[age].height / 1000, 2);
      expect(a.stats.triangles).toBeLessThanOrEqual(close ? 20000 : 9000);
      expect(a.bones.head.getWorldPosition(new T.Vector3()).z).toBeCloseTo(
        a.bones.upperArmL.getWorldPosition(new T.Vector3()).z,
        4,
      );
      a.dispose();
    });
  }

import { carry, carers } from '../src/people/younger/hold';
import { pose, moves, type Move } from '../src/people/younger/movement';
import { createFamily } from '../src/people/family/model';

for (const age of ['baby', 'toddler'] as const)
  for (const close of [false, true]) {
    it(`${age} clips stay grounded, loop and tolerate seeks (${close ? 'close' : 'phone'})`, () => {
      const a = createYounger(age, close);
      for (const [name, duration] of Object.entries(moves[age])) {
        const move = name as Move;
        const sample = (time: number) => {
          pose(a, move, time);
          return Object.values(a.bones).flatMap((b) => b.matrixWorld.toArray());
        };
        const first = sample(0);
        for (let i = 1; i <= 12; i++) {
          const values = sample((i * duration) / 12);
          expect(values.every(Number.isFinite)).toBe(true);
          if (move !== 'held') {
            const box = new T.Box3().setFromObject(a.group, true);
            expect(Math.abs(box.min.y), name + ' floor').toBeLessThan(0.004);
          }
          if (move === 'steps' || move === 'squat') {
            const feet = [a.bones.footL, a.bones.footR];
            expect(Math.min(...feet.map((f) => f.getWorldPosition(new T.Vector3()).y))).toBeCloseTo(0.053, 4);
            for (const foot of feet)
              expect(foot.getWorldQuaternion(new T.Quaternion()).angleTo(new T.Quaternion())).toBeLessThan(
                0.0001,
              );
          }
          if (move === 'draw') {
            expect(a.pencil.visible).toBe(true);
            expect(
              a.pencil
                .localToWorld(new T.Vector3(0, 0.06, 0))
                .distanceTo(a.bones.handR.getWorldPosition(new T.Vector3())),
            ).toBeLessThan(0.032);
          }
          if (i === 12)
            expect(Math.max(...values.map((v, j) => Math.abs(v - first[j]))), move).toBeLessThan(0.00001);
        }
        const later = sample(duration * 0.62);
        pose(a, 'rest', 0);
        expect(sample(duration * 0.62)).toEqual(later);
        if (move === 'clap') {
          sample(duration / 2);
          expect(
            a.bones.handR
              .getWorldPosition(new T.Vector3())
              .distanceTo(a.bones.handL.getWorldPosition(new T.Vector3())),
          ).toBeCloseTo(0.046, 3);
        }
        if (move === 'squat' || move === 'draw') {
          sample(duration / 2);
          const down = new T.Vector3(0, -1, 0).applyQuaternion(
            a.bones.mane.getWorldQuaternion(new T.Quaternion()),
          );
          expect(down.y).toBeLessThan(-0.99);
        }
      }
      a.dispose();
    });
  }

// Probe the actual deformed palm against the underside of the baby's clothes.
// A matching wrist target alone cannot tell whether a hand is through a leg.
function supports(adult: ReturnType<typeof createFamily>, baby: ReturnType<typeof createYounger>) {
  const seat = baby.bones.hips.getWorldPosition(new T.Vector3());
  const orient = adult.group.getWorldQuaternion(new T.Quaternion()).invert();
  function vertices(mesh: T.SkinnedMesh) {
    return Array.from({ length: mesh.geometry.attributes.position.count }, (_, i) =>
      mesh
        .getVertexPosition(i, new T.Vector3())
        .applyMatrix4(mesh.matrixWorld)
        .sub(seat)
        .applyQuaternion(orient),
    );
  }
  const body = vertices(baby.body),
    idx = baby.body.geometry.index!.array;
  const hands = vertices(adult.body).filter(
    (v, i) =>
      adult.body.geometry.userData.parts[i] === 'hand' &&
      Math.abs(v.x) < 0.14 &&
      v.y > -0.12 &&
      Math.abs(v.z) < 0.1,
  );
  const gap = [Infinity, Infinity],
    hit = new T.Vector3();
  for (const p of hands) {
    const ray = new T.Ray(new T.Vector3(p.x, -0.22, p.z), new T.Vector3(0, 1, 0));
    for (let j = 0; j < idx.length; j += 3) {
      const a = body[idx[j]],
        b = body[idx[j + 1]],
        c = body[idx[j + 2]];
      if (a.y > 0 && b.y > 0 && c.y > 0) continue;
      if (ray.intersectTriangle(a, b, c, false, hit)) {
        const i = p.x > 0 ? 0 : 1;
        gap[i] = Math.min(gap[i], hit.y - p.y);
      }
    }
  }
  return gap;
}
for (const who of carers)
  for (const close of [false, true]) {
    it(`${who} supports the baby with both palms (${close ? 'close' : 'phone'})`, () => {
      const adult = createFamily(who, close),
        baby = createYounger('baby', close);
      adult.group.position.set(1, 0, -0.25);
      adult.group.rotation.y = 0.61;
      const distances = [];
      for (let i = 0; i < 12; i++) {
        carry(adult, baby, (moves.baby.held * i) / 12);
        distances.push(...supports(adult, baby));
        const shoulder = adult.bones.upperArmL.getWorldPosition(new T.Vector3());
        const head = baby.bones.head.getWorldPosition(new T.Vector3());
        expect(Math.abs(head.y - shoulder.y)).toBeLessThan(0.09);
        for (const side of sides) {
          const hand = adult.bones[`hand${side}`].getWorldPosition(new T.Vector3());
          expect(hand.y).toBeLessThan(baby.bones.hips.getWorldPosition(new T.Vector3()).y);
        }
      }
      console.log(who, close, 'palm gaps (mm)', 1000 * Math.min(...distances), 1000 * Math.max(...distances));
      expect(Math.min(...distances)).toBeGreaterThanOrEqual(0);
      expect(Math.max(...distances)).toBeLessThan(0.003);
      baby.dispose();
      adult.dispose();
    });
  }

// How deep the carer reaches into the baby's head: negative when they are apart.
function overlap(adult: ReturnType<typeof createFamily>, baby: ReturnType<typeof createYounger>) {
  const at = (m: T.SkinnedMesh, i: number) => m.getVertexPosition(i, new T.Vector3()).applyMatrix4(m.matrixWorld);
  const list = (m: T.SkinnedMesh) =>
    Array.from({ length: m.geometry.attributes.position.count }, (_, i) => at(m, i));
  const middle = new T.Box3().setFromPoints(list(baby.head)).getCenter(new T.Vector3());
  const near = [adult.portrait, adult.body].flatMap((m) => list(m as T.SkinnedMesh)).filter((p) => p.distanceTo(middle) < 0.18);
  let deep = -Infinity;
  const hit = new T.Vector3();
  for (const m of [baby.head, baby.locks]) {
    const v = list(m),
      index = m.geometry.index!.array;
    for (const p of near) {
      const away = p.distanceTo(middle),
        ray = new T.Ray(middle, p.clone().sub(middle).normalize());
      for (let j = 0; j < index.length; j += 3)
        if (ray.intersectTriangle(v[index[j]], v[index[j + 1]], v[index[j + 2]], false, hit))
          deep = Math.max(deep, hit.distanceTo(middle) - away);
    }
  }
  return deep;
}
for (const who of carers)
  it(`${who} holds the baby close without their heads meeting`, () => {
    const adult = createFamily(who, false),
      baby = createYounger('baby', false);
    let deep = -Infinity;
    for (let i = 0; i < 4; i++) {
      carry(adult, baby, (moves.baby.held * i) / 4);
      baby.group.updateMatrixWorld(true);
      deep = Math.max(deep, overlap(adult, baby));
    }
    console.log(who, 'reaches into the head by (mm)', 1000 * deep);
    expect(deep).toBeLessThan(-0.004);
    baby.dispose();
    adult.dispose();
  });
