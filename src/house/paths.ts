/**
 * The way through the house for the family (`src/house/paths.ts`). A grid of 10 cm that is filled in only where
 * somebody looks, a shortest way over it, and that way pulled straight. No DOM, Three.js or Node imports.
 */
import type { HouseFloorId } from './data';
import { gateIsOpen, isFamilySpot } from './geometry';

export type Spot = [number, number];

const CELL = 0.1;
const WIDE = 190;
const DEEP = 200;
const LEFT = -3.5;
/** A little wider than her, so nobody brushes along the furniture. */
const ROOM_FOR_ONE = 0.21;

const known = new Map<string, Uint8Array>();
/** 1 is free, 2 is not, 0 has not been looked at. The open garage door is another house. */
function grid(floor: HouseFloorId): Uint8Array {
  const key = `${floor}:${gateIsOpen('garage')}`;
  let g = known.get(key);
  if (!g) known.set(key, (g = new Uint8Array(WIDE * DEEP)));
  return g;
}
const xOf = (i: number) => LEFT + (i % WIDE) * CELL;
const zOf = (i: number) => Math.floor(i / WIDE) * CELL;
const indexOf = (x: number, z: number) => Math.round(z / CELL) * WIDE + Math.round((x - LEFT) / CELL);

function free(g: Uint8Array, i: number, floor: HouseFloorId): boolean {
  if (i < 0 || i >= g.length) return false;
  if (!g[i]) g[i] = isFamilySpot(xOf(i), zOf(i), floor, ROOM_FOR_ONE) ? 1 : 2;
  return g[i] === 1;
}

/** The free point of the grid nearest to a place, for somebody who gets up from a chair. */
export function standingSpot(at: Readonly<Spot>, floor: HouseFloorId): Spot | null {
  const g = grid(floor), mid = indexOf(at[0], at[1]);
  let best = -1, bestD = Infinity;
  for (let dz = -9; dz <= 9; dz++) {
    for (let dx = -9; dx <= 9; dx++) {
      const i = mid + dz * WIDE + dx;
      const d = Math.hypot(xOf(i) - at[0], zOf(i) - at[1]);
      if (d < bestD && free(g, i, floor)) { best = i; bestD = d; }
    }
  }
  return best < 0 ? null : [xOf(best), zOf(best)];
}

/** How far to stay away from somebody who stands there. */
const BERTH = 0.42;
const blocked = (x: number, z: number, avoid: readonly Spot[]) => avoid.some((p) => Math.hypot(p[0] - x, p[1] - z) < BERTH);

function straight(a: Readonly<Spot>, b: Readonly<Spot>, floor: HouseFloorId, avoid: readonly Spot[]): boolean {
  const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.06);
  for (let i = 1; i < n; i++) {
    const x = a[0] + ((b[0] - a[0]) * i) / n, z = a[1] + ((b[1] - a[1]) * i) / n;
    if (!isFamilySpot(x, z, floor, ROOM_FOR_ONE - 0.01) || blocked(x, z, avoid)) return false;
  }
  return true;
}

const AROUND = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]] as const;

/**
 * From one place to another, as corners to walk to, the last one being `to`. Null when there is no way.
 * `others` stand somewhere on this floor and are walked around, except by somebody who is beside them already.
 */
export function findPath(from: Readonly<Spot>, to: Readonly<Spot>, floor: HouseFloorId, others: readonly Spot[] = []): Spot[] | null {
  const avoid = others.filter((p) => [from, to].every((e) => Math.hypot(p[0] - e[0], p[1] - e[1]) > BERTH + CELL));
  const a = standingSpot(from, floor), b = standingSpot(to, floor);
  if (!a || !b) return null;
  const g = grid(floor), start = indexOf(a[0], a[1]), goal = indexOf(b[0], b[1]);
  const cost = new Map<number, number>([[start, 0]]), came = new Map<number, number>();
  const ahead = (i: number) => Math.hypot(xOf(i) - b[0], zOf(i) - b[1]) / CELL;
  // A heap of [guess, index].
  const heap: Array<[number, number]> = [[ahead(start), start]];
  const put = (v: [number, number]) => {
    let i = heap.push(v) - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (heap[up][0] <= v[0]) break;
      heap[i] = heap[up];
      i = up;
    }
    heap[i] = v;
  };
  const take = () => {
    const top = heap[0], last = heap.pop()!;
    if (heap.length) {
      let i = 0;
      for (;;) {
        let c = i * 2 + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++;
        if (heap[c][0] >= last[0]) break;
        heap[i] = heap[c];
        i = c;
      }
      heap[i] = last;
    }
    return top;
  };
  const done = new Set<number>();
  while (heap.length) {
    const at = take()[1];
    if (at === goal) break;
    if (done.has(at)) continue;
    done.add(at);
    for (const [dx, dz, far] of AROUND) {
      const next = at + dz * WIDE + dx;
      if (!free(g, next, floor) || (avoid.length && blocked(xOf(next), zOf(next), avoid)) || (dx && dz && !(free(g, at + dx, floor) && free(g, at + dz * WIDE, floor)))) continue;
      const c = cost.get(at)! + far;
      if (c >= (cost.get(next) ?? Infinity)) continue;
      cost.set(next, c);
      came.set(next, at);
      put([c + ahead(next), next]);
    }
  }
  if (start !== goal && !came.has(goal)) return null;
  const steps: Spot[] = [];
  for (let i: number | undefined = goal; i !== undefined; i = came.get(i)) steps.push([xOf(i), zOf(i)]);
  steps.reverse();
  // Pull it straight.
  const way: Spot[] = [];
  let at: Spot = a;
  for (let i = 0; i < steps.length - 1;) {
    let far = i + 1;
    for (let k = Math.min(steps.length - 1, i + 60); k > i + 1; k -= 3) if (straight(at, steps[k], floor, avoid)) { far = k; break; }
    way.push(steps[far]);
    at = steps[far];
    i = far;
  }
  const end: Spot = [to[0], to[1]];
  if (isFamilySpot(to[0], to[1], floor, 0.17)) way.push(end);
  return way.length ? way : [b];
}
