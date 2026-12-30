import * as T from 'three/webgpu';
import { expect, it } from 'vitest';
import { createFamily, type Person } from '../src/people/family/model';
import { joints } from '../src/people/child/skeleton';

const people: Person[] = ['grandma', 'dad'];
for (const who of people)
  it.each([false, true])('poses ' + who + ' on the common rig, close=%s', (close) => {
    const m = createFamily(who, close);
    try {
      expect(m.skeleton.bones.map((b) => b.name)).toEqual(joints);
      expect(m.stats.triangles + m.stats.outlineTriangles).toBeLessThanOrEqual(close ? 30000 : 12000);
      expect(m.stats.draws).toBeLessThanOrEqual(6);
      expect(m.body.morphTargetInfluences).toBe(m.portrait.morphTargetInfluences);
      expect(m.portrait.geometry.morphAttributes.position).toHaveLength(5);
      for (const [name, seconds] of Object.entries(m.moves)) {
        for (let i = 0; i < seconds * 60; i++) {
          m.pose(name, i / 60);
          if (m.skeleton.bones.some((b) => !b.matrixWorld.elements.every(Number.isFinite)))
            throw Error(name + ' ' + i);
        }
      }
      if (who === 'dad') {
        m.pose('neck', 1.75);
        expect(
          m.bones.handR
            .getWorldPosition(new T.Vector3())
            .distanceTo(m.bones.neck.getWorldPosition(new T.Vector3())),
        ).toBeLessThan(0.16);
        expect(m.portrait.geometry.userData.parts).toContain('frames');
      }
      if (who === 'grandma') {
        m.pose('fold', 1);
        const wrist = (side: 'L' | 'R') => m.bones[`hand${side}`].getWorldPosition(new T.Vector3());
        expect(wrist('L').distanceTo(wrist('R'))).toBeLessThan(0.13);
        const target = new T.Vector3(-0.455, 1.065, 0.086);
        m.pose('cheek', 1.75, 0.45, target);
        expect(wrist('R').distanceTo(target)).toBeLessThan(0.03);
        expect(m.portrait.geometry.userData.parts).toContain('frames');
      }
    } finally {
      m.dispose();
    }
  });
