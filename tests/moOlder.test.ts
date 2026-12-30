import { it, expect } from 'vitest';
import * as T from 'three/webgpu';
import { study, years, moods } from '../src/people/older/model';
import { faces } from '../src/people/older/portrait';
import { joints } from '../src/people/child/skeleton';

for (const who of ['ella', 'mom', 'dad'] as const)
  for (const year of years) {
    it.each([false, true])(who + ' when Ella is ' + year + ', close=%s', (close) => {
      const a = study(who, year, close);
      try {
        expect(a.head.skeleton.bones.map((b) => b.name)).toEqual(joints);
        expect(a.triangles).toBeLessThanOrEqual(close ? 30000 : 12000);
        expect(a.triangles).toBeGreaterThan(5000);
        const skull = new T.Box3(),
          ear = new T.Box3(),
          hair = new T.Box3(),
          p = new T.Vector3();
        for (const mesh of [a.head, a.body]) {
          const { position } = mesh.geometry.attributes;
          for (let i = 0; i < position.count; i++) {
            const part = mesh.geometry.userData.parts[i];
            p.fromBufferAttribute(position, i);
            if (part === 'skull') skull.expandByPoint(p);
            if ((part === 'hair' || part === 'tuft') && p.y > 1.39) hair.expandByPoint(p);
            if (part.startsWith('ear')) ear.expandByPoint(p);
          }
        }
        const h = hair.max.y - skull.min.y;
        const width = skull.max.x - skull.min.x;
        const depth = skull.max.z - hair.min.z;
        console.log(
          who,
          year,
          close,
          a.triangles,
          ...[skull.min.y, h, width, depth, width / h, depth / h].map((n) => n.toFixed(4)),
        );
        expect(Math.abs(skull.getCenter(p).x)).toBeLessThan(0.006);
        expect(h).toBeGreaterThan(0.26);
        expect(depth / h).toBeGreaterThan(0.81);
        expect(depth / h).toBeLessThan(1.08);
        expect(ear.max.x).toBeGreaterThan(0.092);
        if (who === 'ella') {
          expect(width).toBeCloseTo(faces[year].widths[1] * 0.002, 4);
          expect(hair.max.y * a.group.scale.y).toBeCloseTo(year === 15 ? 1.57 : 1.6, 2);
          expect(h).toBeCloseTo(faces[year].height / 1000, 2);
        }
        if (who === 'dad') expect(a.head.geometry.userData.parts).toContain('frames');
        for (const [move, duration] of Object.entries(a.moves)) {
          for (let frame = 0; frame < 12; frame++) {
            a.pose(move, (duration * frame) / 12, moods[frame % 3]);
            if (!a.head.skeleton.bones.every((b) => b.matrixWorld.elements.every(Number.isFinite)))
              throw Error(move);
          }
        }
        a.pose('stand', 0);
        expect(a.bones.head.getWorldQuaternion(new T.Quaternion()).angleTo(new T.Quaternion())).toBeLessThan(
          0.001,
        );
        expect(() => a.pose('other', 0)).toThrow();
        expect(() => a.pose('stand', NaN)).toThrow();
      } finally {
        a.dispose();
      }
    });
  }

it.each([false, true])('matches the agreed clothing widths and profile depth, close=%s', (close) => {
  for (const year of years) {
    const actor = study('ella', year, close);
    try {
      const shoulders = new T.Box3(),
        sleeve = new T.Box3(),
        waves = new T.Box3(),
        ends = new T.Box3(),
        nose: number[] = [],
        skull = new T.Box3();
      const p = new T.Vector3();
      for (const mesh of [actor.body, actor.head]) {
        const { position } = mesh.geometry.attributes;
        for (let i = 0; i < position.count; i++) {
          p.fromBufferAttribute(position, i);
          const part = mesh.geometry.userData.parts[i];
          if (part === 'sleeve') {
            if (Math.abs(p.y - 1.199) < 0.001) shoulders.expandByPoint(p);
            if (p.x > 0 && Math.abs(p.y - 1.1) < 0.001) sleeve.expandByPoint(p);
          }
          if (part === 'hair' && p.y > 1.296 && p.y < 1.395) waves.expandByPoint(p);
          if (part === 'hair' && p.y < 1.26 && p.y > 1.09) ends.expandByPoint(p);
          if (part === 'skull' && Math.abs(p.x) < 0.0001 && p.z > 0.126) nose.push(p.y);
          if (part === 'skull' || (part === 'hair' && p.y > 1.39)) skull.expandByPoint(p);
        }
      }
      const check = (box: T.Box3, axis: 'x' | 'z', min: number, max: number) => {
        const mm = box.getSize(p)[axis] * 1000 * actor.group.scale.y;
        expect(mm).toBeGreaterThanOrEqual(min);
        expect(mm).toBeLessThanOrEqual(max);
        return Math.round(mm);
      };
      // The short cut ends at the neck. The longer cuts reach their
      // widest point below the jaw and curl back in at the ends.
      if (year === 32) expect(ends.isEmpty()).toBe(true);
      else expect(ends.getSize(p).x).toBeGreaterThan(waves.getSize(p).x + 0.045);
      expect(nose.length).toBeGreaterThanOrEqual(3);
      console.log(
        year,
        'shoulders, sleeve, profile and jaw hair (mm)',
        check(shoulders, 'x', 330, 350),
        check(sleeve, 'x', 85, 95),
        check(skull, 'z', 270, 285),
        check(waves, 'x', year === 32 ? 340 : 300, year === 32 ? 380 : 340),
      );
    } finally {
      actor.dispose();
    }
  }
});
