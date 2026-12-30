import { expect, it } from 'vitest';
import { HOUSE_DATA } from '../src/house/data';
import { paintStretch, roomAt } from '../src/house/paint';

it('finds the room a point lies in', () => {
  expect(roomAt(HOUSE_DATA.upper.rooms, 10.4, 1.5)?.id).toBe('ella');
  expect(roomAt(HOUSE_DATA.first.rooms, -3, 1)).toBeNull();
});

it('paints the inside of every room in the color of the plan, and only there', () => {
  for (const floor of [HOUSE_DATA.first, HOUSE_DATA.upper]) {
    const seen = new Set<string>();
    for (const w of floor.walls) {
      const len = Math.hypot(w.to[0] - w.from[0], w.to[1] - w.from[1]);
      if (len < 0.01) continue;
      const parts = paintStretch(floor.rooms, w.from, w.to, 0, len, '#outside');
      expect(parts[0].from).toBe(0);
      expect(parts[parts.length - 1].to).toBe(len);
      parts.forEach((p, i) => i && expect(p.from).toBe(parts[i - 1].to));
      for (const p of parts) seen.add(p.front).add(p.back);
    }
    for (const r of floor.rooms) if (r.floor !== 'void') expect(seen, r.id).toContain(r.walls);
  }
  const ella = HOUSE_DATA.upper.rooms.find((r) => r.id === 'ella')!;
  // The outside wall behind her window: pink inside, bare outside.
  const back = HOUSE_DATA.upper.walls.find((w) => Math.abs(w.from[1] - w.to[1]) < 0.05 && Math.min(w.from[1], w.to[1]) < 0.2)!;
  const len = Math.hypot(back.to[0] - back.from[0], back.to[1] - back.from[1]);
  const mine = paintStretch(HOUSE_DATA.upper.rooms, back.from, back.to, 0, len, '#outside').filter((p) => p.front === ella.walls || p.back === ella.walls);
  expect(mine).toHaveLength(1);
  expect([mine[0].front, mine[0].back]).toContain('#outside');
});
