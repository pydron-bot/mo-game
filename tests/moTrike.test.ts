import { expect, it } from 'vitest';
import * as T from 'three/webgpu';
import { createChild } from '../src/people/child/model';
import { createRide, rides } from '../src/people/child/ride';
import { performer } from '../src/people/child/perform';
import { durations } from '../src/people/child/score';

it('keeps both front tyres level through both banks and steers into the turn', () => {
  const actor = createChild('hoodie');
  actor.group.position.set(-7, 0.55, 1);
  actor.group.rotation.y = 2;
  const rig = createRide(actor);
  const center = (mesh: T.Mesh) => actor.group.worldToLocal(mesh.getWorldPosition(new T.Vector3()));
  try {
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      rig.pose('lean', t * rides.lean, 3 * t);
      const left = center(rig.front),
        right = center(rig.otherFront);
      expect(left.distanceTo(right)).toBeCloseTo(0.24, 6);
      expect(left.y).toBeCloseTo(0.064, 6);
      expect(right.y).toBeCloseTo(0.064, 6);
      expect(rig.otherFront.rotation.x).toBeCloseTo((3 * t) / 0.064, 6);
      if (i === 10 || i === 30) {
        expect(Math.abs(rig.scooter.rotation.z)).toBeGreaterThan(0.19);
        expect((right.z - left.z) * rig.scooter.rotation.z).toBeGreaterThan(0.002);
      }
    }
    rig.pose('jump', 0.49 * rides.jump, 4);
    expect(center(rig.front).y).toBeGreaterThan(0.4);
    expect(center(rig.otherFront).y).toBeCloseTo(center(rig.front).y, 6);
  } finally {
    rig.dispose();
    actor.dispose();
  }
});

it('plants the heel on the fender and pushes it down over the rear wheel', () => {
  const actor = createChild('hoodie');
  const rig = createRide(actor);
  try {
    let prior = Infinity;
    for (let i = 45; i <= 75; i++) {
      rig.pose('brake', (i * rides.brake) / 100, 1.4);
      const heel = actor.bones.footR.localToWorld(new T.Vector3(0, -0.055, 0));
      const contact = rig.brakePad.localToWorld(new T.Vector3(0, 0.009, -0.11));
      expect(heel.distanceTo(contact)).toBeLessThan(0.002);
      expect(contact.y).toBeLessThan(prior);
      prior = contact.y;
    }
    expect(prior).toBeGreaterThan(0.128);
    expect(prior).toBeLessThan(0.15);
  } finally {
    rig.dispose();
    actor.dispose();
  }
});

it('holds both ends below the chin when she notices', () => {
  const actor = createChild('dream');
  const { pose } = performer(actor);
  try {
    for (let frame = 0; frame < 60 * durations.notice; frame++) {
      pose('notice', frame / 60);
      const chin = actor.bones.mouth.getWorldPosition(new T.Vector3()).y - 0.04;
      for (const end of [-actor.shaft!.butt, actor.shaft!.tip]) {
        const y = actor.bones.staff.localToWorld(new T.Vector3(0, end, 0)).y;
        expect(y).toBeLessThan(chin);
      }
    }
  } finally {
    actor.dispose();
  }
});
