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
