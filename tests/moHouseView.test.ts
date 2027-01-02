import { describe, expect, it } from 'vitest';
import { HOUSE_DATA } from '../src/house/data';
import { nextView, turnedStep } from '../src/house/geometry';
import { roomAhead, wallGivesWay, wallHidesHer } from '../src/house/renderer';

const room = [[0, 0], [4, 0], [4, 3], [0, 3]] as const;
const way = (degrees: number) => [Math.sin((degrees * Math.PI) / 180), Math.cos((degrees * Math.PI) / 180)] as const;
const wall = (from: readonly [number, number], to: readonly [number, number], outer = false) => ({ from, to, outer });

describe('the view at home, turned around her', () => {
  it('walks where the stick points on the screen', () => {
    const close = (a: readonly number[], b: readonly number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 6));
    close(turnedStep(1, 0, 0), [1, 0]);
    close(turnedStep(0, 1, 0), [0, 1]);
    for (let d = -360; d <= 360; d += 15) {
      const [dx, dz] = way(d);
      // Towards the camera, and to the right of it, whatever the view is.
      close(turnedStep(0, 1, (d * Math.PI) / 180), [dx, dz]);
      close(turnedStep(1, 0, (d * Math.PI) / 180), [dz, -dx]);
    }
  });

  it('turns by even steps and never stays where it is', () => {
    const eighth = Math.PI / 4;
    let yaw = 0;
    for (let i = 1; i <= 8; i++) expect((yaw = nextView(yaw, 1))).toBeCloseTo(i * eighth, 6);
    for (let i = 7; i >= -8; i--) expect((yaw = nextView(yaw, -1))).toBeCloseTo(i * eighth, 6);
    expect(nextView(0.3 * eighth, 1)).toBeCloseTo(eighth, 6);
    expect(nextView(0.3 * eighth, -1)).toBeCloseTo(0, 6);
  });

  it('knows how far her room goes in any direction', () => {
    expect(roomAhead(room, 1, 1, 0, 1)).toBeCloseTo(2, 6);
    expect(roomAhead(room, 1, 1, 0, -1)).toBeCloseTo(1, 6);
    expect(roomAhead(room, 1, 1, 1, 0)).toBeCloseTo(3, 6);
    expect(roomAhead(room, 1, 1, ...way(45))).toBeCloseTo(2 * Math.SQRT2, 6);
  });

  it('opens what stands between her and the camera, and nothing behind her', () => {
    const front = wall([0, 3], [4, 3]), back = wall([0, 0], [4, 0], true), right = wall([4, 0], [4, 3], true);
    const opens = (w: ReturnType<typeof wall>, d: number) => wallGivesWay(w, 2, 1.5, ...way(d), roomAhead(room, 2, 1.5, ...way(d)));
    expect([front, back, right].map((w) => opens(w, 0))).toEqual([true, false, false]);
    expect([front, back, right].map((w) => opens(w, 45))).toEqual([true, false, true]);
    expect([front, back, right].map((w) => opens(w, 90))).toEqual([false, false, true]);
    expect([front, back, right].map((w) => opens(w, 180))).toEqual([false, true, false]);
  });

  it('leaves no wall of the house between her and the camera, from any side', () => {
    const inside = [[9.2, 3.2], [2.4, 2.4], [7.1, 7.2], [3, 9]] as const;
    for (const [x, z] of inside) {
      for (let d = 0; d < 360; d += 5) {
        const [dx, dz] = way(d);
        const cx = x + dx * 4.8, cz = z + dz * 4.8;
        for (const w of HOUSE_DATA.first.walls) {
          const [ax, az] = w.from, [bx, bz] = w.to;
          const side = (px: number, pz: number) => (bx - ax) * (pz - az) - (bz - az) * (px - ax);
          const cross = (px: number, pz: number) => (cx - x) * (pz - z) - (cz - z) * (px - x);
          if (side(x, z) * side(cx, cz) >= 0 || cross(ax, az) * cross(bx, bz) >= 0) continue;
          expect(wallGivesWay({ from: w.from as [number, number], to: w.to as [number, number], outer: true }, x, z, dx, dz, 9), `${x},${z} at ${d}`).toBe(true);
        }
      }
    }
  });

  it('leaves the garage its door while she stands on the front walk', () => {
    const front = { from: [0, 12.19] as [number, number], to: [6.3, 12.19] as [number, number] };
    // On the walk, beside the garage: the camera looks past it. Right behind it: it goes down.
    expect(wallHidesHer(front, 7.4, 11.6, 0, 1)).toBe(false);
    expect(wallHidesHer(front, 6.6, 10.6, 0, 1)).toBe(true);
    // In front of it nothing stands between, and far off at its back the camera is on her side.
    expect(wallHidesHer(front, 3.1, 13, 0, 1)).toBe(false);
    expect(wallHidesHer(front, 3.1, 14, 0, -1)).toBe(true);
  });
});
