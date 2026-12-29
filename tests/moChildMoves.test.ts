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
