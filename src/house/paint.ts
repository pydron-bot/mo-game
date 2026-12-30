import type { HouseFloorData } from './data';

type Room = HouseFloorData['rooms'][number];

/** The room a point of the plan lies in, or null outside the house and inside a wall. */
export function roomAt(rooms: readonly Room[], x: number, z: number): Room | null {
  for (const r of rooms) {
    let inside = false;
    const o = r.outline;
    for (let i = 0, j = o.length - 1; i < o.length; j = i++) {
      const [ax, az] = o[i], [bx, bz] = o[j];
      if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
    }
    if (inside) return r;
  }
  return null;
}

export interface PaintedStretch {
  from: number;
  to: number;
  /** Color on the side the wall's normal points to, and on the other side. */
  front: string;
  back: string;
}

/**
 * Splits a stretch of wall wherever the room beside it changes, and says which color each side has.
 * One wall often borders several rooms, so its two faces cannot share one color.
 */
export function paintStretch(
  rooms: readonly Room[],
  from: readonly [number, number],
  to: readonly [number, number],
  start: number,
  end: number,
  outdoors: string,
): PaintedStretch[] {
  const len = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const ux = (to[0] - from[0]) / len, uz = (to[1] - from[1]) / len;
  // A box turned by `-atan2(uz, ux)` has its +z face looking along (-uz, ux).
  const nx = -uz, nz = ux;
  const cuts = new Set<number>([start, end]);
  for (const r of rooms) {
    for (const [x, z] of r.outline) {
      const off = (x - from[0]) * nx + (z - from[1]) * nz;
      const at = (x - from[0]) * ux + (z - from[1]) * uz;
      if (Math.abs(off) < 0.3 && at > start + 0.02 && at < end - 0.02) cuts.add(at);
    }
  }
  const color = (at: number, side: number) => {
    for (const reach of [0.12, 0.2, 0.3]) {
      const room = roomAt(rooms, from[0] + ux * at + nx * reach * side, from[1] + uz * at + nz * reach * side);
      if (room) return room.walls;
    }
    return outdoors;
  };
  const sorted = [...cuts].sort((a, b) => a - b);
  const out: PaintedStretch[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const middle = (sorted[i - 1] + sorted[i]) * 0.5;
    const front = color(middle, 1), back = color(middle, -1), last = out[out.length - 1];
    if (last && last.front === front && last.back === back) last.to = sorted[i];
    else out.push({ from: sorted[i - 1], to: sorted[i], front, back });
  }
  return out;
}
