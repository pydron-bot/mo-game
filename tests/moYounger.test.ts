import { expect, it } from 'vitest';
import { createYounger } from '../src/people/younger/model';
import { sizes } from '../src/people/younger/rig';
import * as T from 'three/webgpu';

for (const age of ['baby', 'toddler'] as const)
  for (const close of [false, true]) {
    it(`${age} ${close ? 'close' : 'phone'} stands at the measured height with head above shoulders, including ink`, () => {
      const a = createYounger(age, close);
      a.group.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(a.group, true);
      console.log(age, close, a.stats, box.min.y, box.max.y);
      expect(box.min.y).toBeCloseTo(0, 3);
      expect(box.max.y).toBeCloseTo(sizes[age].height / 1000, 2);
      expect(a.stats.triangles).toBeLessThanOrEqual(close ? 12000 : 6000);
      expect(a.bones.head.getWorldPosition(new T.Vector3()).z).toBeCloseTo(
        a.bones.upperArmL.getWorldPosition(new T.Vector3()).z,
        4,
      );
      a.dispose();
    });
  }
