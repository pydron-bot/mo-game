import { expect, it } from 'vitest';
import * as T from 'three/webgpu';
import { createRide, rides, type Ride } from '../src/people/child/ride';
import { createChild } from '../src/people/child/model';

it('rides in a translated and turned scene, gripping the bar and keeping one shoe on the deck', () => {
  const child = createChild('hoodie');
  child.group.position.set(2, 0.4, -1);
  child.group.rotation.y = 1.4;
  const rig = createRide(child);
  try {
    for (const key of Object.keys(rides) as Ride[]) {
      let grip = 0,
        shoe = 0;
      for (let i = 0; i <= 40; i++) {
        const secs = (rides[key] * i) / 40;
        rig.pose(key, secs, secs * 3);
        child.motion.step(1 / 60);
        const ankle = rig.scooter.worldToLocal(child.bones.footL.getWorldPosition(new T.Vector3()));
        const palm = rig.scooter.worldToLocal(child.bones.handL.localToWorld(new T.Vector3(0, -0.047, 0)));
        shoe = Math.max(shoe, ankle.distanceTo(new T.Vector3(0.025, 0.147, 0.042)));
        grip = Math.max(grip, palm.distanceTo(new T.Vector3(0.15, 0.79, 0.273)));
        expect(rig.front.rotation.x).toBeCloseTo((secs * 3) / 0.064);
        expect(rig.rear.rotation.x).toBe(rig.front.rotation.x);
      }
      console.log({ key, grip, shoe });
      expect.soft(grip, key).toBeLessThan(0.002);
      expect.soft(shoe, key).toBeLessThan(0.002);
    }
  } finally {
    rig.dispose();
    child.dispose();
  }
});
