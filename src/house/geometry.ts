/**
 * Pure measured wall collision, floor/stair elevation, scooter lap tracker, and
 * nearest-object picker derived strictly from `docs/house.json` (`src/house/geometry.ts`).
 * ZERO DOM, Three.js, or Node imports.
 */
import { HOUSE_DATA, HOUSE_INTERACTIVES, type HouseFloorId, type HouseInteractive, type HouseOpening } from './data';

export interface SolidSeg {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  halfThick: number;
  locked?: boolean;
}

/**
 * Extract solid collision segments from `docs/house.json`.
 * Note: `open`, `door`, `glassdoor`, and `slidingdoor` are walkable gaps;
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
      o.kind === 'garagedoor';

    const pushSeg = (s: number, e: number, locked = false) => {
      if (e - s < 0.03) return;
      segs.push({
        ax: px + ux * s,
        az: pz + uz * s,
        bx: px + ux * e,
        bz: pz + uz * e,
        halfThick,
        locked,
      });
    };

    const sorted = [...w.openings].sort((a, b) => a.from - b.from);
    let cursor = 0;
    for (const o of sorted) {
      pushSeg(cursor, o.from);
      if (solidOpenings(o)) pushSeg(o.from, o.to, o.kind === 'lockeddoor');
      cursor = Math.max(cursor, o.to);
    }
    pushSeg(cursor, len);
  }

  // Railings around stair openings keep Ella from walking off the mezzanine drop.
  if (data.railings) {
    for (const r of data.railings) {
      segs.push({ ax: r.from[0], az: r.from[1], bx: r.to[0], bz: r.to[1], halfThick: 0.05 });
    }
  }
  return segs;
}

export const FIRST_COLLIDERS = buildFloorColliders('first');
export const UPPER_COLLIDERS = buildFloorColliders('upper');

/** Resolve circle-vs-segment wall collision cleanly without snagging. */
export function resolveHousePosition(
  x: number,
  z: number,
  floor: HouseFloorId,
  radius = 0.24,
): { x: number; z: number } {
  const segs = floor === 'first' ? FIRST_COLLIDERS : UPPER_COLLIDERS;
  let rx = x;
  let rz = z;
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < segs.length; i++) {
      const s = segs[i];
      const abx = s.bx - s.ax;
      const abz = s.bz - s.az;
      const len2 = abx * abx + abz * abz;
      const t = len2 > 1e-8 ? Math.max(0, Math.min(1, ((rx - s.ax) * abx + (rz - s.az) * abz) / len2)) : 0;
      const cx = s.ax + abx * t;
      const cz = s.az + abz * t;
      const dx = rx - cx;
      const dz = rz - cz;
      const dist = Math.hypot(dx, dz);
      const minD = radius + s.halfThick;
      if (dist < minD) {
        if (dist > 1e-5) {
          const push = (minD - dist) / dist;
          rx += dx * push;
          rz += dz * push;
        } else {
          rz += minD;
        }
      }
    }
  }
  // Keep locked storage room sealed even against large frame-spikes.
  if (floor === 'upper' && rx > 4.55 && rx < 7.98 && rz < 3.22 + radius + 0.06) {
    rz = 3.22 + radius + 0.06;
  }
  // Keep within house + small backyard/front porch bounds (never wandering into void).
  const minX = 0.25;
  const maxX = 11.98;
  const minZ = floor === 'first' ? -0.95 : 0.25;
  const maxZ = floor === 'first' ? 11.9 : 9.5;
  rx = Math.max(minX, Math.min(maxX, rx));
  rz = Math.max(minZ, Math.min(maxZ, rz));
  return { x: rx, z: rz };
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
    const y = t * landH;
    return { floor: currentFloor === 'upper' && t < 0.1 ? 'first' : currentFloor, y: currentFloor === 'upper' ? y - S : y };
  }
  if (inBox(x, z, st.landing.min, st.landing.max, 0.08)) {
    return { floor: currentFloor, y: currentFloor === 'upper' ? landH - S : landH };
  }
  if (inBox(x, z, st.upper.min, st.upper.max, 0.08)) {
    const t = Math.max(0, Math.min(1, (st.upper.max[0] - x) / (st.upper.max[0] - st.upper.min[0])));
    if (t > 0.85) return { floor: 'upper', y: 0 };
    if (t < 0.1 && currentFloor === 'first') return { floor: 'first', y: landH };
    const y = landH + (S - landH) * t;
    return { floor: currentFloor, y: currentFloor === 'upper' ? y - S : y };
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
    if (d <= bestD) {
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
  if (floor === 'first' && z < 0.1) return 'Backyard';
  if (floor === 'first' && z > 9.75) return 'Front porch';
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
