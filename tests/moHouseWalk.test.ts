import { describe, expect, it } from 'vitest';
import { HOUSE_DATA, HOUSE_INTERACTIVES, type HouseFloorId } from '../src/house/data';
import {
  ELLA_RADIUS, buildFloorBoxes, findNearestInteractive, isClosedDoor, isFreeSpot, moveInHouse, nearestFreeSpot, updateStairFloor,
} from '../src/house/geometry';
import { roomAt } from '../src/house/paint';

const STEP = 0.05;
const key = (f: HouseFloorId, x: number, z: number) => `${f}:${Math.round(x / STEP)}:${Math.round(z / STEP)}`;

/** Every place that Ella can walk to from the kitchen, over the stairs too. */
function walkEverywhere() {
  const start = nearestFreeSpot(9.2, 3.2, 'first');
  const seen = new Map<string, { floor: HouseFloorId; x: number; z: number }>();
  const open = [{ floor: 'first' as HouseFloorId, ...start }];
  while (open.length) {
    const at = open.pop()!;
    for (const [dx, dz] of [[STEP, 0], [-STEP, 0], [0, STEP], [0, -STEP]]) {
      const x = Math.round((at.x + dx) / STEP) * STEP, z = Math.round((at.z + dz) / STEP) * STEP;
      if (!isFreeSpot(x, z, at.floor)) continue;
      const floor = updateStairFloor(x, z, at.floor).floor;
      const k = key(floor, x, z);
      if (seen.has(k)) continue;
      seen.set(k, { floor, x, z });
      open.push({ floor, x, z });
    }
  }
  return [...seen.values()];
}
const places = walkEverywhere();

describe('walking through the house', () => {
  it('stops at every piece that stands on the floor', () => {
    for (const floor of ['first', 'upper'] as const) {
      for (const b of buildFloorBoxes(floor)) {
        const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
        for (let a = 0; a < 8; a++) {
          const ux = Math.cos((a * Math.PI) / 4), uz = Math.sin((a * Math.PI) / 4);
          const from = { x: cx + ux * 1.6, z: cz + uz * 1.6 };
          if (!isFreeSpot(from.x, from.z, floor)) continue;
          // A slow frame must not carry her through either.
          for (const stride of [0.04, 0.6]) {
            let at = from;
            for (let i = 0; i < 80; i++) at = moveInHouse(at.x, at.z, -ux * stride, -uz * stride, floor);
            const gap = Math.hypot(Math.max(b.x0 - at.x, 0, at.x - b.x1), Math.max(b.z0 - at.z, 0, at.z - b.z1));
            expect(gap).toBeGreaterThan(ELLA_RADIUS - 0.01);
          }
        }
      }
    }
  });

  it('leads to every room but the locked one', () => {
    const found = new Set(places.map((p) => `${p.floor}:${roomAt(HOUSE_DATA[p.floor].rooms, p.x, p.z)?.id}`));
    const missing = (['first', 'upper'] as const).flatMap((f) =>
      HOUSE_DATA[f].rooms.filter((r) => r.floor !== 'void' && r.floor !== 'closet' && !found.has(`${f}:${r.id}`)).map((r) => `${f}:${r.id}`));
    expect(missing).toEqual([]);
    expect(found.has('upper:storage')).toBe(false);
  });

  it('never leaves the house or stands in the air', () => {
    for (const p of places) {
      if (p.floor !== 'upper') continue;
      expect(roomAt(HOUSE_DATA.upper.rooms, p.x, p.z)?.floor).not.toBe('void');
    }
    expect(places.every((p) => p.z > 0.1 && p.z < 12.1 && p.x > 0.1 && p.x < 12.1)).toBe(true);
  });

  it('brings her to everything she can touch', () => {
    const missing = HOUSE_INTERACTIVES.filter(
      (it) => !places.some((p) => p.floor === it.floor && findNearestInteractive(p.x, p.z, p.floor)?.id === it.id),
    ).map((it) => it.id);
    expect(missing).toEqual([]);
  });

  it('starts next to the bed, not on it', () => {
    const at = nearestFreeSpot(10.1, 2.2, 'upper');
    expect(isFreeSpot(at.x, at.z, 'upper')).toBe(true);
    expect(roomAt(HOUSE_DATA.upper.rooms, at.x, at.z)?.id).toBe('ella');
  });

  it('keeps the front door, the yard door and the space under the stairs closed', () => {
    const closed = (['first', 'upper'] as const).flatMap((f) =>
      HOUSE_DATA[f].walls.flatMap((w) => w.openings.filter((o) => isClosedDoor(f, w, o)).map((o) => `${f}:${o.kind}`)));
    expect(closed.sort()).toEqual(['first:door', 'first:door', 'first:glassdoor']);
  });

  it('climbs the stairs without a jump', () => {
    const st = HOUSE_DATA.first.stairs, S = HOUSE_DATA.story;
    let floor: HouseFloorId = 'first';
    const path: Array<[number, number]> = [];
    for (let z = st.lower.max[1]; z > 4.9; z -= 0.04) path.push([7.75, z]);
    for (let x = 7.75; x > st.upper.min[0] - 0.2; x -= 0.04) path.push([x, 4.9]);
    for (const way of [path, [...path].reverse()]) {
      let last: number | null = null;
      for (const [x, z] of way) {
        const at = updateStairFloor(x, z, floor);
        floor = at.floor;
        const height = at.y + (floor === 'upper' ? S : 0);
        if (last !== null) expect(Math.abs(height - last)).toBeLessThan(0.06);
        last = height;
      }
      expect(floor).toBe(way === path ? 'upper' : 'first');
    }
  });
});
