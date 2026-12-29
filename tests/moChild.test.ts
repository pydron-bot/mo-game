import { expect, it } from 'vitest';
import { isHumanoidRig } from 'fresnel-engine/characters';
import * as T from 'three/webgpu';
import { createChild, type Outfit } from '../src/people/child/model';
import { joints } from '../src/people/child/skeleton';

const outfits: Outfit[] = ['dream', 'pajamas', 'hoodie', 'green', 'plaid', 'santa'];
it.each(outfits)('binds only the chosen %s outfit, with the same joints at both distances', (outfit) => {
  for (const close of [false, true]) {
    const child = createChild(outfit, close);
    try {
      expect(isHumanoidRig(child.group)).toBe(true);
      expect(child.skeleton.bones.map((b) => b.name)).toEqual([...joints]);
      const bounds = new T.Box3(),
        point = new T.Vector3();
      const { position, skinIndex, skinWeight } = child.body.geometry.attributes;
      for (let i = 0; i < position.count; i++) {
        if (
          skinIndex.getX(i) >= joints.length ||
          skinIndex.getY(i) >= joints.length ||
          Math.abs(skinWeight.getX(i) + skinWeight.getY(i) - 1) > 1e-5
        )
          throw new Error('Unbound vertex ' + i);
        bounds.expandByPoint(child.body.applyBoneTransform(i, point.fromBufferAttribute(position, i)));
      }
      expect(bounds.min.y).toBeCloseTo(0, 2);
      expect(bounds.max.y).toBeCloseTo(1.28, 2);
      const { triangles, outlineTriangles, draws } = child.stats;
      expect(triangles + outlineTriangles).toBeLessThanOrEqual(close ? 30000 : 15000);
      expect(draws).toEqual(child.group.children.filter((o) => (o as T.Mesh).isMesh).length);
      const stick = child.group.getObjectByName('Hat and staff');
      expect(Boolean(stick)).toBe(outfit === 'dream');
      if (stick) expect(new T.Box3().setFromObject(stick, true).max.y).toBeGreaterThan(bounds.max.y);
      console.log({ outfit, close, triangles, outlineTriangles, draws });
    } finally {
      child.dispose();
    }
  }
});
it.each(outfits)('moves %s cloth with the character, freezes at hitstop and resets after a teleport', (outfit) => {
  const child = createChild(outfit);
  try {
    const { motion, group, bones } = child;
    group.rotation.y = 0.6;
    group.position.set(2, 1, -3);
    motion.reset();
    const rest = bones.tip.getWorldPosition(new T.Vector3());
    for (let k = 0; k < 26; k++) {
      group.position.x += 0.006;
      bones.thighR.rotation.x = -0.65 * Math.sin((k / 26) * Math.PI);
      motion.step(1 / 60, -1, 0, 0.35);
    }
    group.updateMatrixWorld(true);
    expect(
      bones.tip.getWorldPosition(new T.Vector3()).distanceTo(rest.add(new T.Vector3(0.156, 0, 0))),
    ).toBeGreaterThan(0.0001);
    const snapshot = motion.sim.panels.map((p) => p.pos.slice());
    motion.step(1 / 60, 45, 0, 0, 0);
    expect(motion.sim.panels.map((p) => p.pos)).toEqual(snapshot);
    group.position.x = 35;
    motion.reset();
    group.updateMatrixWorld(true);
    for (const mesh of motion.cloth) {
      const box = new T.Box3().setFromObject(mesh, true);
      expect(box.min.x).toBeGreaterThan(34.5);
      expect(box.max.x).toBeLessThan(35.5);
      expect(mesh.geometry.attributes.normal.array.every(Number.isFinite)).toBe(true);
    }
    expect(motion.sim.minClearance()).toBeGreaterThanOrEqual(-0.0001);
  } finally {
    child.dispose();
  }
});

it('keeps both palms on a bowl after translating and turning the scene', () => {
  const girl = createChild('hoodie', true);
  const stage = new T.Group(),
    bowl = new T.Group();
  stage.add(girl.group, bowl);
  stage.position.set(-3, 1, 4);
  stage.rotation.y = 1.4;
  bowl.position.set(0, 0.789, 0.278);
  bowl.rotation.y = 0.08;
  try {
    for (const offset of [0, 0.018, -0.026]) {
      bowl.position.x = offset;
      girl.stand();
      girl.detail({ grip: 0.95 });
      girl.holdBowl(bowl);
      for (const s of [-1, 1]) {
        const palm = girl.bones[s === 1 ? 'handL' : 'handR'].localToWorld(
          new T.Vector3(-s * 0.022, -0.045, 0.004),
        );
        const target = bowl.localToWorld(new T.Vector3(0.101 * s, 0, 0));
        expect(palm.distanceTo(target)).toBeLessThan(0.001);
      }
    }
  } finally {
    girl.dispose();
  }
});
it('lands the right index finger on a beat and resets every facial channel', () => {
  const girl = createChild('pajamas', true),
    b = girl.bones;
  try {
    const y = b.brows.position.y;
    girl.detail({ grip: 1, beat: 1.78, horizontal: 1, vertical: 0.45, blink: 1, liftBrow: 1, openMouth: 0.86 });
    expect(b.indexR.rotation.z).toBeCloseTo(-0.14, 5);
    expect(b.gazeR.rotation.y).toBeGreaterThan(0);
    expect(b.eyes.scale.y).toBeLessThan(0.1);
    expect(b.brows.position.y).toBeGreaterThan(y);
    girl.detail({ grip: 1, beat: 2 });
    expect(b.indexR.rotation.z).toBeCloseTo(0.48, 5);
    girl.stand();
    expect(b.brows.position.y).toBe(y);
    expect(b.eyes.scale.y).toBe(1);
    expect(b.mouth.scale.y).toBe(1);
    expect(b.indexR.rotation.z).toBe(0);
    expect(b.gazeL.rotation.y).toBe(0);
  } finally {
    girl.dispose();
  }
});

it('brings the visible finger pad to the rim once per beat without entering the soup', () => {
  const child = createChild('hoodie', true),
    bowl = new T.Group();
  try {
    const { body, bones } = child;
    const id = body.skeleton.bones.indexOf(bones.indexR);
    const attr = body.geometry.attributes.skinIndex;
    const pad = Array.from({ length: attr.count }, (_, i) => i).filter(
      (i) => attr.getX(i) === id && body.geometry.attributes.position.getY(i) < 0.48,
    );
    expect(pad.length).toBeGreaterThan(0);
    for (let k = 0; k <= 150; k++) {
      const beat = k / 37.5;
      const pulse = Math.sin(beat * Math.PI * 0.5);
      bowl.position.set(0.013 * pulse, 0.793 + 0.01 * Math.cos(beat * Math.PI * 0.5), 0.275 + 0.009 * pulse);
      bowl.rotation.y = pulse * 0.042;
      child.detail({ grip: 0.9, beat });
      child.holdBowl(bowl);
      child.motion.step(1 / 60);
      child.group.updateMatrixWorld(true);
      const gap = Math.min(
        ...pad.map((i) => {
          const p = bowl.worldToLocal(body.localToWorld(body.getVertexPosition(i, new T.Vector3())));
          return Math.hypot(p.x, p.z) - (0.106 + (p.y - 0.023) * 0.2);
        }),
      );
      if (k === 0 || k === 29) console.log({ beat, gap });
      expect(gap).toBeGreaterThan(-0.001);
      if (k % 75 === 0) expect(gap).toBeLessThan(0.001);
      if (k % 75 === 29) expect(gap).toBeGreaterThan(0.012);
    }
  } finally {
    child.dispose();
  }
});
