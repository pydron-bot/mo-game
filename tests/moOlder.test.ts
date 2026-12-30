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
