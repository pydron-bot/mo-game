import { expect, it } from 'vitest';
import * as T from 'three/webgpu';
import { createMom } from '../src/people/family/model';
import { actions, type Action } from '../src/people/family/movement';
import { joints } from '../src/people/child/skeleton';

it.each([false, true])('fits Mom with five head shapes, close=%s', (close) => {
  const m = createMom(close);
  try {
    console.log(m.stats);
    expect(m.skeleton.bones.map((b) => b.name)).toEqual(joints);
    expect(m.stats.triangles + m.stats.outlineTriangles).toBeLessThanOrEqual(close ? 30000 : 12000);
    expect(m.stats.draws).toBeLessThanOrEqual(6);
    for (const g of [m.body, m.portrait, m.group.getObjectByName('Ink') as T.SkinnedMesh]) {
      expect(g.morphTargetInfluences).toBe(m.body.morphTargetInfluences);
      expect(g.geometry.morphAttributes.position).toHaveLength(5);
      for (const attr of g.geometry.morphAttributes.position!)
        expect(attr.array.every(Number.isFinite)).toBe(true);
    }
    for (const side of [-1, 1]) {
      const cam = new T.OrthographicCamera();
      cam.position.set(side, 0, 0);
      cam.lookAt(0, 0, 0);
      expect(m.faceCamera(cam)[side > 0 ? 2 : 1]).toBeCloseTo(1);
    }
  } finally {
    m.dispose();
  }
});
it('plays the complete motion set on a 60 Hz clock and can seek directly to the cup pose', () => {
  const m = createMom();
  try {
    m.pose('mug', 1.2);
    const original = m.bones.handL.matrixWorld.clone();
    for (const [action, length] of Object.entries(actions)) {
      for (let j = 0; j < Math.round(60 * length); j++) {
        m.pose(action as Action, j / 60);
        if (
          m.cup.visible !== (action === 'mug') ||
          m.skeleton.bones.some((b) => !b.matrixWorld.elements.every(Number.isFinite))
        )
          throw Error(action + ' ' + j);
      }
    }
    m.pose('mug', 1.2);
    expect(m.bones.handL.matrixWorld.elements).toEqual(original.elements);
    for (const b of [m.bones.handL, m.bones.handR]) {
      const d = b.getWorldPosition(new T.Vector3()).distanceTo(m.cup.position);
      expect(d).toBeGreaterThan(0.05);
      expect(d).toBeLessThan(0.13);
    }
  } finally {
    m.dispose();
  }
});

it('drives the waves and folds from wind without changing the bind pose on a seek', () => {
  const m = createMom();
  try {
    const { mane, plait, tip, staff } = m.bones;
    const rest = [mane, plait, tip, staff].map((b) => b.quaternion.clone());
    function play() {
      m.pose('stand', 0);
      m.motion.reset();
      for (let step = 0; step < 40; step++) {
        m.pose('stand', step / 60);
        m.motion.step(1 / 60, 2.5, 1);
      }
      return [mane, plait, tip, staff].map((b, i) => rest[i].angleTo(b.quaternion));
    }
    const angles = play();
    expect(Math.max(...angles.slice(0, 3))).toBeGreaterThan(0.001);
    expect(angles[3]).toBeGreaterThan(0.001);
    expect(Math.max(...angles)).toBeLessThan(0.27);
    expect(play()).toEqual(angles);
    m.pose('sit', 0.5);
    const hem = staff.quaternion.clone();
    m.motion.step(1 / 60, 3, 3);
    expect(staff.quaternion.angleTo(hem)).toBeCloseTo(0);
    m.pose('stand', 0);
    m.motion.reset();
    expect([mane, plait, tip, staff].map((b) => b.quaternion.clone())).toEqual(rest);
  } finally {
    m.dispose();
  }
});

it('repeats the blink after the first loop and closes the mouth again', () => {
  const m = createMom();
  try {
    const { eyes, mouth } = m.bones;
    const blink = 3.45 / (2 * Math.PI);
    const rest = mouth.position.y;
    m.pose('talk', actions.talk * (blink + 2));
    expect(eyes.scale.y).toBeLessThan(0.1);
    expect(mouth.position.y).toBeLessThan(rest);
    m.pose('talk', actions.talk * 3);
    expect(eyes.scale.y).toBe(1);
    expect(mouth.position.y).toBeCloseTo(rest);
    expect(() => m.pose('sit', NaN)).toThrow(RangeError);
  } finally {
    m.dispose();
  }
});

it.each([true, false])(
  'lays the front skirt across both knees, then restores the entire mesh (close=%s)',
  (close) => {
    const m = createMom(close);
    try {
      const geo = m.body.geometry;
      const p = geo.attributes.position,
        before = p.array.slice();
      const ink = (m.group.getObjectByName('Ink') as T.SkinnedMesh).geometry.attributes.position;
      const edge = ink.array.slice();
      m.pose('sit', 0);
      const knees = [false, false];
      for (let j = 0; j < p.count; j++) {
        if (geo.userData.parts[j] !== 'pleats') continue;
        const x = p.getX(j);
        if (Math.abs(Math.abs(x) - 0.085) < 0.036 && p.getZ(j) > 0.361 && p.getY(j) > 0.825)
          knees[x > 0 ? 1 : 0] = true;
        expect(p.getY(j)).toBeGreaterThan(0.675);
      }
      expect(knees).toEqual([true, true]);
      expect(ink.array.some((v, i) => v !== edge[i])).toBe(true);
      m.pose('stand', 0);
      expect(p.array.every((v, i) => v === before[i])).toBe(true);
      expect(ink.array.every((v, i) => v === edge[i])).toBe(true);
    } finally {
      m.dispose();
    }
  },
);

it('keeps both feet planted for the bench and different cushion heights', () => {
  const m = createMom();
  try {
    const b = m.bones;
    const feet = [b.footL, b.footR];
    const ankles = feet.map((foot) => foot.getWorldPosition(new T.Vector3()).y);
    for (const height of [0.415, 0.45, 0.48]) {
      for (const t of [0, 0.625, 1.875]) {
        m.pose('sit', t, height);
        expect(b.thighL.getWorldPosition(new T.Vector3()).y).toBeCloseTo(height + 0.072 * m.group.scale.y, 5);
        feet.forEach((foot, i) => expect(foot.getWorldPosition(new T.Vector3()).y).toBeCloseTo(ankles[i], 5));
      }
    }
    expect(() => m.pose('sit', 0, NaN)).toThrow(RangeError);
  } finally {
    m.dispose();
  }
});
