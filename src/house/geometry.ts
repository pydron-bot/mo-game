/**
 * Pure measured wall collision, floor/stair elevation, scooter lap tracker, and
 * nearest-object picker derived strictly from `docs/house.json` (`src/house/geometry.ts`).
 * ZERO DOM, Three.js, or Node imports.
 */
import { HOUSE_DATA, HOUSE_INTERACTIVES, type HouseFloorId, type HouseInteractive, type HouseOpening, type HouseWall } from './data';
import { roomAt } from './paint';
import { HEDGES, PORCH, YARD, YARD_SOLIDS, yardName, type Gate } from './yardPlan';

export interface SolidSeg {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  halfThick: number;
  locked?: boolean;
  /** A railing: it stops her, but she can see and reach over it. */
  low?: boolean;
  /** A door that can open (`openGate`). While it is open it stops nobody. */
  gate?: Gate;
}

/** A door is closed when it leads out of the house or into a space that has no room, like the one under the stairs. */
export function isClosedDoor(floor: HouseFloorId, w: HouseWall, o: HouseOpening): boolean {
  if (o.kind !== 'door' && o.kind !== 'glassdoor') return false;
  const dx = w.to[0] - w.from[0], dz = w.to[1] - w.from[1];
  const len = Math.hypot(dx, dz);
  const mid = (o.from + o.to) * 0.5 / len;
  const x = w.from[0] + dx * mid, z = w.from[1] + dz * mid;
  const rooms = HOUSE_DATA[floor].rooms;
  return !roomAt(rooms, x - (dz / len) * 0.3, z + (dx / len) * 0.3) || !roomAt(rooms, x + (dz / len) * 0.3, z - (dx / len) * 0.3);
}

/**
 * Extract solid collision segments from `docs/house.json`.
 * Note: `open`, `door`, and `slidingdoor` are walkable gaps, unless the door is closed (`isClosedDoor`);
 * `lockeddoor` (storage room!), `window`, `sidelight`, `rail`, and `garagedoor` stay SOLID.
 */
export function buildFloorColliders(floor: HouseFloorId): SolidSeg[] {
  const data = HOUSE_DATA[floor];
  const halfThick = HOUSE_DATA.wall * 0.55;
  const segs: SolidSeg[] = [];

  for (const w of data.walls) {
    const [px, pz] = w.from;
    const [qx, qz] = w.to;
    const dx = qx - px;
    const dz = qz - pz;
    const len = Math.hypot(dx, dz);
    if (len < 0.01) continue;
    const ux = dx / len;
    const uz = dz / len;

    const solidOpenings = (o: HouseOpening) =>
      o.kind === 'lockeddoor' ||
      o.kind === 'window' ||
      o.kind === 'sidelight' ||
      o.kind === 'rail' ||
      o.kind === 'garagedoor' ||
      isClosedDoor(floor, w, o);

    const gateOf = (o: HouseOpening): Gate | undefined =>
      o.kind === 'garagedoor' ? 'garage' : o.kind === 'door' && w.openings.some((n) => n.kind === 'sidelight') ? 'front' : undefined;

    const pushSeg = (s: number, e: number, locked = false, low = false, gate?: Gate) => {
      if (e - s < 0.03) return;
      segs.push({
        ax: px + ux * s,
        az: pz + uz * s,
        bx: px + ux * e,
        bz: pz + uz * e,
        halfThick,
        locked,
        low,
        gate,
      });
    };

    const sorted = [...w.openings].sort((a, b) => a.from - b.from);
    let cursor = 0;
    for (const o of sorted) {
      pushSeg(cursor, o.from);
      if (solidOpenings(o)) pushSeg(o.from, o.to, o.kind === 'lockeddoor', o.kind === 'rail', gateOf(o));
      cursor = Math.max(cursor, o.to);
    }
    pushSeg(cursor, len);
  }

  // Railings around stair openings keep Ella from walking off the mezzanine drop.
  if (data.railings) {
    for (const r of data.railings) {
      segs.push({ ax: r.from[0], az: r.from[1], bx: r.to[0], bz: r.to[1], halfThick: 0.05, low: true });
    }
  }
  return segs;
}

export const FIRST_COLLIDERS: SolidSeg[] = [
  ...buildFloorColliders('first'),
  ...HEDGES.map(([a, b]) => ({ ax: a[0], az: a[1], bx: b[0], bz: b[1], halfThick: 0.25, low: true })),
];
export const UPPER_COLLIDERS = buildFloorColliders('upper');

export interface SolidBox { x0: number; z0: number; x1: number; z1: number }
export interface SolidDisc { x: number; z: number; r: number }

/** Ella's half width. The gaps between the furniture are real ones, so she must not be wider than she looks. */
export const ELLA_RADIUS = 0.2;

/** Everything that stands on the floor. Rugs lie flat, and wall cabinets and screens hang over her head. */
export function buildFloorBoxes(floor: HouseFloorId): SolidBox[] {
  return HOUSE_DATA[floor].things
    .filter((t) => t.base < 1 && t.top > 0.1)
    .map((t) => t.solid ?? t)
    .map(({ min, max }) => ({ x0: min[0], z0: min[1], x1: max[0], z1: max[1] }));
}

/** Christmas trees: she may brush the tips of the lowest branches, never the inside. */
export function buildFloorDiscs(floor: HouseFloorId): SolidDisc[] {
  return HOUSE_DATA[floor].trees.map((t) => ({
    x: t.at[0], z: t.at[1], r: t.radius ?? (t.room === 'stairs' ? 0.24 : Math.min(0.4, t.height * 0.17)),
  }));
}

/** What a camera at the height of her head can't look over: fridges, shelves, wall cabinets, big trees. */
const buildTall = (floor: HouseFloorId): SolidBox[] => [
  ...HOUSE_DATA[floor].things.filter((t) => t.top > 1.2 && t.base < 1.5).map(({ min, max }) => ({ x0: min[0], z0: min[1], x1: max[0], z1: max[1] })),
  ...HOUSE_DATA[floor].trees.filter((t) => t.height > 1.3).map((t) => {
    const r = t.radius ?? Math.min(0.5, t.height * 0.2);
    return { x0: t.at[0] - r, z0: t.at[1] - r, x1: t.at[0] + r, z1: t.at[1] + r };
  }),
];
const TALL = { first: buildTall('first'), upper: buildTall('upper') };

/** Whether tall furniture stands on the line from a to b. */
export function tallBetween(ax: number, az: number, bx: number, bz: number, floor: HouseFloorId): boolean {
  const dx = bx - ax, dz = bz - az;
  return TALL[floor].some((b) => {
    let from = 0, to = 1;
    for (const [p, d, lo, hi] of [[ax, dx, b.x0, b.x1], [az, dz, b.z0, b.z1]] as const) {
      if (Math.abs(d) < 1e-6) {
        if (p < lo || p > hi) return false;
        continue;
      }
      const s = (lo - p) / d, e = (hi - p) / d;
      from = Math.max(from, Math.min(s, e));
      to = Math.min(to, Math.max(s, e));
    }
    return from < to;
  });
}

const BOXES = { first: buildFloorBoxes('first'), upper: buildFloorBoxes('upper') };
const DISCS = { first: [...buildFloorDiscs('first'), ...YARD_SOLIDS], upper: buildFloorDiscs('upper') };
/** On the first floor the walls keep her in. Beyond the open doors lies the yard. */
const BOUNDS = {
  first: { minX: YARD.minX, maxX: YARD.maxX, minZ: 0.25, maxZ: YARD.maxZ },
  upper: { minX: 0.25, maxX: 11.98, minZ: 0.25, maxZ: 9.5 },
} as const;

const gates: Record<Gate, boolean> = { front: false, garage: false };
export const gateIsOpen = (gate: Gate) => gates[gate];
export function openGate(gate: Gate, open: boolean) {
  gates[gate] = open;
}

/** The family at home stands in the way like furniture. `family.ts` puts them here for each day. */
let people: Record<HouseFloorId, SolidDisc[]> = { first: [], upper: [] };
export function placePeople(at: Record<HouseFloorId, SolidDisc[]>) {
  const previous = people;
  people = at;
  return previous;
}

/** Push the nearest point `(cx, cz)` of a solid away until `reach` lies between it and `p`. Returns the overlap. */
function pushOut(p: { x: number; z: number }, cx: number, cz: number, reach: number): number {
  const dx = p.x - cx, dz = p.z - cz;
  const dist = Math.hypot(dx, dz);
  if (dist >= reach) return 0;
  if (dist > 1e-5) {
    p.x += (dx / dist) * (reach - dist);
    p.z += (dz / dist) * (reach - dist);
  } else p.z += reach;
  return reach - dist;
}

/** One round over all solids of a floor. Returns the deepest overlap that it found. */
function pushRound(p: { x: number; z: number }, floor: HouseFloorId, radius: number, forFamily = false): number {
  let deepest = 0;
  for (const b of BOXES[floor]) {
    const cx = Math.max(b.x0, Math.min(b.x1, p.x));
    const cz = Math.max(b.z0, Math.min(b.z1, p.z));
    if (cx !== p.x || cz !== p.z) {
      deepest = Math.max(deepest, pushOut(p, cx, cz, radius));
      continue;
    }
    // Her middle is inside: out through the nearest side.
    const out = [p.x - b.x0, b.x1 - p.x, p.z - b.z0, b.z1 - p.z];
    const side = out.indexOf(Math.min(...out));
    if (side === 0) p.x = b.x0 - radius;
    else if (side === 1) p.x = b.x1 + radius;
    else if (side === 2) p.z = b.z0 - radius;
    else p.z = b.z1 + radius;
    deepest = Math.max(deepest, out[side] + radius);
  }
  for (const d of DISCS[floor]) deepest = Math.max(deepest, pushOut(p, d.x, d.z, d.r + radius));
  if (!forFamily) for (const d of people[floor]) deepest = Math.max(deepest, pushOut(p, d.x, d.z, d.r + radius));
  for (const s of floor === 'first' ? FIRST_COLLIDERS : UPPER_COLLIDERS) {
    // The family opens the front door by itself.
    if (s.gate && (gates[s.gate] || (forFamily && s.gate === 'front'))) continue;
    const abx = s.bx - s.ax, abz = s.bz - s.az;
    const len2 = abx * abx + abz * abz;
    const t = len2 > 1e-8 ? Math.max(0, Math.min(1, ((p.x - s.ax) * abx + (p.z - s.az) * abz) / len2)) : 0;
    deepest = Math.max(deepest, pushOut(p, s.ax + abx * t, s.az + abz * t, radius + s.halfThick));
  }
  return deepest;
}

/** Move a point out of walls, furniture and trees. In a gap that is too narrow for her, a little overlap can remain. */
export function resolveHousePosition(
  x: number,
  z: number,
  floor: HouseFloorId,
  radius = ELLA_RADIUS,
): { x: number; z: number } {
  const p = { x, z };
  for (let pass = 0; pass < 6 && pushRound(p, floor, radius) > 1e-4; pass++);
  // Keep locked storage room sealed even against large frame-spikes.
  if (floor === 'upper' && p.x > 4.55 && p.x < 7.98 && p.z < 3.22 + radius + 0.06) p.z = 3.22 + radius + 0.06;
  const b = BOUNDS[floor];
  p.x = Math.max(b.minX, Math.min(b.maxX, p.x));
  p.z = Math.max(b.minZ, Math.min(b.maxZ, p.z));
  return p;
}

/** Whether she can stand here without touching anything. */
export function isFreeSpot(x: number, z: number, floor: HouseFloorId, radius = ELLA_RADIUS): boolean {
  const b = BOUNDS[floor];
  if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return false;
  return pushRound({ x, z }, floor, radius) < 0.004;
}

/** The same for one of the family: through the front door, past the others, and never over the stairs. */
export function isFamilySpot(x: number, z: number, floor: HouseFloorId, radius = ELLA_RADIUS): boolean {
  const b = BOUNDS[floor], st = HOUSE_DATA.first.stairs;
  if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return false;
  if ([st.lower, st.landing, st.upper].some((s) => inBox(x, z, s.min, s.max, 0.1))) return false;
  return pushRound({ x, z }, floor, radius, true) < 0.004;
}

/**
 * Walk by `(dx, dz)`. She slides along what stands in the way, and a step that would end inside something is not
 * taken, so she can neither be squeezed through a narrow gap nor jump over a wall on a slow frame.
 */
export function moveInHouse(x: number, z: number, dx: number, dz: number, floor: HouseFloorId): { x: number; z: number } {
  const steps = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.06));
  // Somebody who squeezes past her already touches her. They neither push her nor hold her fast.
  const all = people, touches = (d: SolidDisc) => Math.hypot(d.x - x, d.z - z) < d.r + ELLA_RADIUS - 0.004;
  if (all[floor].some(touches)) people = { ...all, [floor]: all[floor].filter((d) => !touches(d)) };
  let at = { x, z };
  for (let i = 0; i < steps; i++) {
    const next = resolveHousePosition(at.x + dx / steps, at.z + dz / steps, floor);
    // Free, but on the other side of a wall, is no step.
    if (!isFreeSpot(next.x, next.z, floor) || wallBetween(at.x, at.z, next.x, next.z, floor)) break;
    at = next;
  }
  people = all;
  return at;
}

/** The free spot nearest to a point, for starting places that lie on a bed or behind a table. */
export function nearestFreeSpot(x: number, z: number, floor: HouseFloorId): { x: number; z: number } {
  for (let r = 0; r < 2.5; r += 0.05) {
    const n = Math.max(1, Math.round(r * 40));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.PI / 2;
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (isFreeSpot(px, pz, floor) && !wallBetween(x, z, px, pz, floor)) return { x: px, z: pz };
    }
  }
  return resolveHousePosition(x, z, floor);
}

/** Whether a wall or a closed door stands between two points. */
export function wallBetween(ax: number, az: number, bx: number, bz: number, floor: HouseFloorId): boolean {
  const side = (px: number, pz: number, qx: number, qz: number, x: number, z: number) => (qx - px) * (z - pz) - (qz - pz) * (x - px);
  for (const s of floor === 'first' ? FIRST_COLLIDERS : UPPER_COLLIDERS) {
    if (s.low || (s.gate && gates[s.gate])) continue;
    if (side(ax, az, bx, bz, s.ax, s.az) * side(ax, az, bx, bz, s.bx, s.bz) < 0
      && side(s.ax, s.az, s.bx, s.bz, ax, az) * side(s.ax, s.az, s.bx, s.bz, bx, bz) < 0) return true;
  }
  return false;
}

/** Check whether Ella is inside an AABB `[min[0], min[1]] .. [max[0], max[1]]`. */
function inBox(x: number, z: number, min: [number, number], max: [number, number], pad = 0): boolean {
  return x >= min[0] - pad && x <= max[0] + pad && z >= min[1] - pad && z <= max[1] + pad;
}

/**
 * Compute world elevation and auto floor transitions along the measured L-shaped stairs.
 */
export function updateStairFloor(
  x: number,
  z: number,
  currentFloor: HouseFloorId,
): { floor: HouseFloorId; y: number } {
  const st = HOUSE_DATA.first.stairs;
  const S = HOUSE_DATA.story;
  const landH = st.landing.height;

  if (inBox(x, z, st.lower.min, st.lower.max, 0.08)) {
    const t = Math.max(0, Math.min(1, (st.lower.max[1] - z) / (st.lower.max[1] - st.lower.min[1])));
    return { floor: 'first', y: t * landH };
  }
  if (inBox(x, z, st.landing.min, st.landing.max) && x > st.upper.max[0]) return { floor: 'first', y: landH };
  if (inBox(x, z, st.upper.min, st.upper.max, 0.08)) {
    const t = Math.max(0, Math.min(1, (st.upper.max[0] - x) / (st.upper.max[0] - st.upper.min[0])));
    // The picture changes floors in the middle of the short flight, a little later on the way there than back.
    const floor = t > (currentFloor === 'upper' ? 0.3 : 0.5) ? 'upper' : 'first';
    const y = landH + (S - landH) * t;
    return { floor, y: floor === 'upper' ? y - S : y };
  }
  if (currentFloor === 'first' && inBox(x, z, [...PORCH.min], [...PORCH.max], 0.12)) {
    // Up the edge of the porch in one small step.
    const edge = Math.min(x - PORCH.min[0], PORCH.max[0] - x, PORCH.max[1] - z) + 0.12;
    return { floor: 'first', y: PORCH.height * Math.max(0, Math.min(1, edge / 0.16)) };
  }
  return { floor: currentFloor, y: 0 };
}

/** Find the single nearest interactive object within touch radius (`1.65 m`). */
export function findNearestInteractive(
  x: number,
  z: number,
  floor: HouseFloorId,
  maxDist = 1.65,
): HouseInteractive | null {
  let best: HouseInteractive | null = null;
  let bestD = maxDist;
  for (const item of HOUSE_INTERACTIVES) {
    if (item.floor !== floor) continue;
    const d = Math.hypot(item.x - x, item.z - z);
    // Nothing calls her through a wall.
    if (d <= bestD && !wallBetween(x, z, item.x, item.z, floor)) {
      bestD = d;
      best = item;
    }
  }
  return best;
}

/** Simple point-in-polygon check for room labels. */
export function roomAtPoint(x: number, z: number, floor: HouseFloorId): string {
  const rooms = HOUSE_DATA[floor].rooms;
  for (const r of rooms) {
    if (r.floor === 'void') continue;
    const poly = r.outline;
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0], zi = poly[i][1];
      const xj = poly[j][0], zj = poly[j][1];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-9) + xi) inside = !inside;
    }
    if (inside) return r.name || r.id;
  }
  const st = HOUSE_DATA.first.stairs;
  if ([st.lower, st.landing, st.upper].some((s) => inBox(x, z, s.min, s.max, 0.08))) return 'Stairs';
  if (floor === 'first' && z < 0.1) return 'Backyard';
  const yard = floor === 'first' ? yardName(x, z) : null;
  if (yard) return yard;
  return floor === 'first' ? 'First floor' : 'Upstairs';
}

/**
 * Scooter lap tracker around the central staircase ring:
 * `hall -> dining -> kitchen -> table -> living -> hall` (`docs/house.md`).
 */
const LAP_CHECKPOINTS = ['Hall', 'Dining room', 'Kitchen', 'Family table', 'Living room'] as const;

export class ScooterLapTracker {
  active = false;
  elapsed = 0;
  bestSec: number | null = null;
  private visited = new Set<string>();

  observe(roomName: string, dt: number): { finished: boolean; timeSec: number } {
    if (roomName === 'Hall' && this.visited.size >= 4) {
      const timeSec = this.elapsed;
      if (this.bestSec === null || timeSec < this.bestSec) this.bestSec = timeSec;
      this.active = false;
      this.visited.clear();
      this.elapsed = 0;
      return { finished: true, timeSec };
    }
    if (LAP_CHECKPOINTS.includes(roomName as (typeof LAP_CHECKPOINTS)[number])) {
      if (!this.active && roomName === 'Dining room') {
        this.active = true;
        this.elapsed = 0;
        this.visited.clear();
        this.visited.add('Hall');
      }
      if (this.active) this.visited.add(roomName);
    }
    if (this.active) this.elapsed += dt;
    return { finished: false, timeSec: this.elapsed };
  }
}

export function isStorageRoomBlocked(x: number, z: number): boolean {
  // Confirm storage room (4.58..7.94, 0.12..3.17) on upper floor stays sealed behind `lockeddoor`.
  return x > 4.65 && x < 7.85 && z > 0.2 && z < 3.1 && resolveHousePosition(x, 3.3, 'upper').z > 3.22;
}

/** A step on the screen (right, and towards the camera) as a step through the house, with the view turned by `yaw`. */
export function turnedStep(right: number, near: number, yaw: number): [number, number] {
  const s = Math.sin(yaw), c = Math.cos(yaw);
  return [right * c + near * s, near * c - right * s];
}

/** The next of the eight even views, to the left (-1) or the right (1). */
export function nextView(yaw: number, way: -1 | 1): number {
  const eighth = Math.PI / 4;
  const at = yaw / eighth;
  return (way > 0 ? Math.floor(at + 1.02) : Math.ceil(at - 1.02)) * eighth;
}
