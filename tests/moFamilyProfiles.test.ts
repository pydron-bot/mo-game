import { expect, it } from 'vitest';
import { createFamily } from '../src/people/family/model';
import type { Profile } from '../src/people/family/head';

const measured: Profile[] = ['paps', 'nana', 'dad', 'grandma'];
for (const who of measured)
  it.each([false, true])('checks both side shapes of ' + who + ', close=%s', (close) => {
    const actor = createFamily(who, close);
    try {
      const g = actor.portrait.geometry;
      expect(g.userData.profile).toBe(who);
      expect(actor.body.geometry.userData.profile).toBe(who);
      for (const view of [1, 2]) {
        const p = g.attributes.position,
          delta = g.morphAttributes.position![view];
        let brow = 0,
          eye = 0,
          rim = 0,
          nose = 0,
          chin = 0;
        for (let i = 0; i < p.count; i++) {
          const name = g.userData.parts[i],
            y = p.getY(i) + delta.getY(i),
            z = p.getZ(i) + delta.getZ(i);
          if (name === 'frames') rim = Math.max(rim, z);
          if (name.startsWith('eye')) eye = Math.max(eye, z);
          if (name !== 'skull') continue;
          if (y > 1.49 && y < 1.54) brow = Math.max(brow, z);
          if (y > 1.416 && y < 1.468) nose = Math.max(nose, z);
          if (y < 1.384) chin = Math.max(chin, z);
        }
        expect(brow).toBeGreaterThan(eye + 0.004);
        expect(nose).toBeGreaterThan(rim + 0.004);
        expect(rim).toBeGreaterThan(eye);
        expect(chin).toBeGreaterThan(0.12);
        expect(nose - chin).toBeLessThan(0.043);
      }
    } finally {
      actor.dispose();
    }
  });
