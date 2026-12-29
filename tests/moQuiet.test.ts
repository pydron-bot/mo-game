import { it, expect } from 'vitest';
import * as T from 'three/webgpu';
import { createChild } from '../src/people/child/model';
import { performer } from '../src/people/child/perform';
import { closeActions, moments, type Moment } from '../src/people/child/quiet';

it('repeats all the small actions after a seek and releases their props', () => {
  const actor = createChild('hoodie', true);
  const { pose } = performer(actor),
    quiet = closeActions(actor);
  try {
    for (const key of Object.keys(moments) as Moment[]) {
      const frames = [0.5, 0.95, 0, 0.5].map((t) => {
        quiet.reset();
        pose(['sketch', 'tapBack', 'listen'].includes(key) ? 'table' : 'pocket', 1.45);
        quiet.pose(key, t * moments[key]);
        actor.group.updateMatrixWorld(true);
        return actor.skeleton.bones.flatMap((j) => j.matrixWorld.elements);
      });
      expect(frames[0].every(Number.isFinite)).toBe(true);
      expect(frames[0]).toEqual(frames[3]);
      expect(frames[1]).not.toEqual(frames[2]);
    }
    pose('table', 1.45);
    const contact = [0, 0.25, 0.5].map((t) => {
      quiet.pose('tapBack', t);
      return actor.bones.indexR.localToWorld(new T.Vector3(0.009, -0.038, 0.007)).y;
    });
    expect(contact[2]).toBeCloseTo(contact[0]);
    expect(contact[1] - contact[0]).toBeGreaterThan(0.014);
    quiet.reset();
    expect(quiet.stage.visible).toBe(false);
    expect(actor.bones.chest.position.y).toBe(0.137);
  } finally {
    quiet.dispose();
    actor.dispose();
  }
});
