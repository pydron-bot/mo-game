import { it, expect } from 'vitest';
import { accentAt, accents, actions, durations } from '../src/people/child/score';
import { seconds } from '../src/people/moves';

it('keeps the existing move clocks and labels each visual accent at 60 Hz', () => {
  for (const [name, time] of Object.entries(seconds)) expect(durations[name as keyof typeof seconds]).toBe(time);
  for (const name of actions) {
    let end = 0;
    for (const a of accents[name] ?? []) {
      expect(a.first).toBeGreaterThanOrEqual(end);
      expect(a.end).toBeLessThanOrEqual(Math.ceil(durations[name] * 60));
      expect([2, 3]).toContain(a.end - a.first);
      for (let i = a.first; i < a.end; i++) expect(accentAt(name, i / 60)).toBe(a);
      expect(accentAt(name, a.end / 60)).toBeUndefined();
      end = a.end;
    }
  }
  for (const name of ['hatChorus', 'staffChorus'] as const) {
    expect(accents[name]?.map((a) => a.end)).toEqual([30, 60, 90, 120, 150, 180, 210, 240]);
  }
});

import { sample } from '../src/people/child/choreography';

it('samples all the poses at 60 Hz, including clamping the first and last frame', () => {
  for (const name of actions) {
    const max = durations[name];
    expect(sample(name, -0.5)).toEqual(sample(name, 0));
    expect(sample(name, max + 1)).toEqual(sample(name, max));
    for (let i = 0; i <= max * 60; i++) {
      expect(
        Object.values(sample(name, i / 60))
          .flat()
          .every(Number.isFinite),
        name,
      ).toBe(true);
    }
  }
});
it('winds through two full turns and keeps a different hand open in each chorus', () => {
  for (const name of ['staffChorus', 'hatChorus'] as const) {
    expect(sample(name, 4).turn - sample(name, 0).turn).toBeCloseTo(720);
    expect(sample(name, 0.5).open).toBe(name === 'hatChorus' ? 1 : 0);
    for (let i = 1; i < 8; i++) {
      const a = sample(name, i * 0.5 - 1e-6),
        b = sample(name, i * 0.5);
      for (const k of ['turn', 'twist', 'pitch', 'yaw', 'brim', 'open'] as const)
        expect(a[k]).toBeCloseTo(b[k], 2);
    }
  }
  expect(sample('hitLeft', 0.1).tilt).toBe(-sample('hitRight', 0.1).tilt);
});

import * as T from 'three/webgpu';
import { createChild } from '../src/people/child/model';
import { performer } from '../src/people/child/perform';

it('holds planted ankles through gathered strikes in a rotated arena', () => {
  const actor = createChild('dream');
  const { pose } = performer(actor);
  actor.group.rotation.y = 1.31;
  actor.group.position.set(4, 0.4, -2);
  try {
    for (const move of [
      'ready',
      'notice',
      'left',
      'right',
      'charge',
      'sweep',
      'fore',
      'throw',
      'catch',
    ] as const) {
      let max = 0;
      for (let i = 0; i < 31; i++) {
        pose(move, (durations[move] * i) / 30);
        for (const s of [1, -1]) {
          const point = actor.group.worldToLocal(
            actor.bones[s === 1 ? 'footL' : 'footR'].getWorldPosition(new T.Vector3()),
          );
          const step = ['left', 'right', 'fore', 'throw'].includes(move);
          const t = i / 30;
          if (
            step &&
            ((s === 1 && t > 0.04 && t < (move === 'throw' ? 0.31 : 0.42)) ||
              (s === -1 && t > (move === 'throw' ? 0.38 : 0.54) && t < 0.97))
          ) {
            expect(point.y).toBeGreaterThanOrEqual(0.054 - 1e-5);
            continue;
          }
          const advance = step ? (s === 1 && t > 0.04 ? 0.11 : s === -1 && t >= 0.97 ? 0.063 : 0) : 0;
          max = Math.max(max, point.distanceTo(new T.Vector3(s * 0.104, 0.054, s * 0.063 + advance)));
        }
      }
      console.log(move, max);
      expect.soft(max, move).toBeLessThan(0.001);
    }
  } finally {
    actor.dispose();
  }
});
it('plays all tracks in succession with moving cloth and no invalid transforms', () => {
  const actor = createChild('dream');
  const { pose } = performer(actor);
  try {
    for (const move of actions) {
      for (let frame = 0; frame < durations[move] * 60; frame++) {
        pose(move, frame / 60, 1 / 60);
        actor.group.updateMatrixWorld(true);
        expect(
          actor.skeleton.bones.every((j) => j.matrixWorld.elements.every(Number.isFinite)),
          move,
        ).toBe(true);
        expect(
          actor.motion.sim.panels.every((panel) => panel.pos.every(Number.isFinite)),
          move,
        ).toBe(true);
      }
    }
  } finally {
    actor.dispose();
  }
});

it('keeps both ends of the bamboo above the floor throughout the standing moves', () => {
  const actor = createChild('dream');
  actor.group.position.set(2, 1, 6);
  actor.group.rotation.y = -2.1;
  const { pose } = performer(actor);
  try {
    for (const move of actions) {
      let lowest = Infinity;
      for (let i = 0; i <= 30; i++) {
        pose(move, (durations[move] * i) / 30);
        if (actor.bones.staff.scale.y < 0.01) continue;
        for (const y of [-actor.shaft!.butt, actor.shaft!.tip]) {
          const point = actor.group.worldToLocal(actor.bones.staff.localToWorld(new T.Vector3(0, y, 0)));
          lowest = Math.min(lowest, point.y);
        }
      }
      expect.soft(lowest, move).toBeGreaterThan(0.0179);
    }
  } finally {
    actor.dispose();
  }
});
