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

it('keeps the upward glance within the measured tilt as the eyes follow the speaker', () => {
  const child = createChild('hoodie', true);
  const quiet = closeActions(child),
    player = performer(child);
  try {
    for (const move of ['notice', 'laugh', 'look', 'talk'] as const) {
      for (let frame = 0; frame <= 60; frame++) {
        const phase = frame / 60;
        if (move === 'notice' || move === 'laugh') player.pose(move, phase * (move === 'notice' ? 1.4 : 1.6));
        else {
          player.pose('pocket', 1.45);
          quiet.pose(move, phase * moments[move]);
        }
        const { head, neck, gazeL, gazeR } = child.bones;
        expect(neck.rotation.x).toBeCloseTo(0);
        expect(head.rotation.x).toBeGreaterThanOrEqual(-0.2);
        expect(head.rotation.x).toBeLessThan(0);
        expect(Math.abs(head.rotation.z)).toBeGreaterThanOrEqual(0.18);
        expect(Math.abs(head.rotation.z)).toBeLessThanOrEqual(0.27);
        expect(gazeL.rotation.x).toBeLessThan(-0.02);
        expect(gazeR.rotation.x).toBeCloseTo(gazeL.rotation.x);
      }
    }
  } finally {
    quiet.dispose();
    child.dispose();
  }
});
