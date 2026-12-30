import type { LightSettings } from '../people/lights/motion';
import { checkLights } from './light-controls';
import { HOUSE_DATA, HOUSE_INTERACTIVES, type HouseFloorId } from '../house/data';
import {
  HOUSE_PEOPLE,
  findNearestPerson,
  peopleDiscs,
  peopleOn,
  PERSON_NAME,
  TALK_REACH,
  talkView,
  type HousePersonRow,
  type HouseMove,
} from '../house/family';
import {
  findNearestInteractive,
  isFreeSpot,
  nearestFreeSpot,
  placePeople,
  updateStairFloor,
} from '../house/geometry';
import { findNearestTouchRow, HOUSE_TOUCH_ROWS } from '../house/interactions';
import { roomAt } from '../house/paint';
import type { MoProjectBundle } from '../schema';
import type { ProjectDocumentKind } from 'fresnel-engine/experimental';

export const familyKind = 'mo-family';
export type FamilyDoc = { version: 1; rows: HousePersonRow[]; lights?: LightSettings };
const specific: Record<HousePersonRow['who'], HouseMove[]> = {
  mom: ['mug'],
  dad: ['neck'],
  nana: ['stir', 'hips'],
  paps: ['sign'],
};
export const seated: HouseMove[] = ['sit', 'color', 'type'];
export function movesFor(p: HousePersonRow): HouseMove[] {
  if (p.seat !== undefined) {
    if ((p.who === 'mom' || p.who === 'dad') && p.room === 'table') return ['sit', 'type'];
    return p.who === 'paps' ? ['sit','color'] : ['sit'];
  }
  return ['breathe', 'laugh', ...specific[p.who]];
}
export const familyDocument: ProjectDocumentKind = {
  kind: familyKind,
  label: 'Family',
  folder: 'game',
  extension: familyKind + '.json',
  check(value) {
    checkFamily(value as FamilyDoc);
  },
};

type Spot = { floor: HouseFloorId; x: number; z: number };
type Visit = { spot: Spot; near: number; item?: string; touch?: string };
const staticCells = new Map<string, Visit>();
const cache = new Map<string, Map<string, Spot>>();
let emptyCount = 0;

// Same 10 cm walk, stair transitions and interaction priority as moHouseFamily.
// Cache only fixed objects across different layouts. All live collisions are restored before returning.
function walk() {
  const start = nearestFreeSpot(9.2, 3.6, 'first');
  const open: Spot[] = [{ floor: 'first', x: Math.round(start.x * 10) * 0.1, z: Math.round(start.z * 10) * 0.1 }];
  const seen = new Set<string>(),
    checked = new Set<string>();
  const places: Visit[] = [];
  while (open.length) {
    const at = open.pop()!;
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const i = Math.round(at.x * 10) + dx,
        j = Math.round(at.z * 10) + dz;
      const x = i * 0.1,
        z = j * 0.1;
      const before = at.floor + '/' + i + '/' + j;
      if (checked.has(before)) continue;
      checked.add(before);
      if (!isFreeSpot(x, z, at.floor)) continue;
      const floor = updateStairFloor(x, z, at.floor).floor;
      const key = floor + '/' + i + '/' + j;
      if (seen.has(key)) continue;
      seen.add(key);
      let cell = staticCells.get(key);
      if (!cell) {
        const item = findNearestInteractive(x, z, floor);
        const touch = findNearestTouchRow(x, z, floor, () => false);
        const near = Math.min(
          item ? Math.hypot(item.x - x, item.z - z) : Infinity,
          touch ? Math.hypot(touch.spot[0] - x, touch.spot[1] - z) : Infinity,
        );
        cell = { spot: { floor, x, z }, near, item: item?.id, touch: touch?.id };
        staticCells.set(key, cell);
      }
      places.push(cell);
      open.push(cell.spot);
    }
  }
  return places;
}

// The game camera adapts to the two people. Prefer a mark that keeps both
// faces clear of tall furniture and inside the frame in either orientation.
function framing(p: HousePersonRow, spot: Spot, rows: HousePersonRow[]) {
  let penalty = 0;
  for (const aspect of [0.5, 1.6]) {
    const {
      camera: [cx, cy, cz],
      look: [mx, , mz],
    } = talkView(p, spot.x, spot.z, aspect, rows);
    const ux = mx - cx,
      uz = mz - cz;
    for (const [x, z, y] of [
      [spot.x, spot.z, 0.93],
      [...p.at, p.seat === undefined ? 1.5 : 1.1],
    ]) {
      const dx = x - cx,
        dz = z - cz;
      const depth = dx * ux + dz * uz;
      const lateral = Math.abs(dx * uz - dz * ux);
      // 42 degree vertical field of view and head clearance.
      penalty += Math.max(0, (lateral + 0.24 * Math.hypot(ux, uz)) / Math.max(0.01, depth) - 0.38 * aspect) * 18;
      for (const thing of HOUSE_DATA[spot.floor].things) {
        if (thing.top < Math.min(y, cy) || thing.base > Math.max(y, cy)) continue;
        const tx = (thing.min[0] + thing.max[0]) / 2 - cx,
          tz = (thing.min[1] + thing.max[1]) / 2 - cz;
        const t = (tx * dx + tz * dz) / (dx * dx + dz * dz);
        if (t <= 0 || t >= 1) continue;
        const height = cy + (y - cy) * t;
        if (height < thing.base || height > thing.top) continue;
        const pad = 0.12;
        if (
          Math.abs(tx - dx * t) < (thing.max[0] - thing.min[0]) / 2 + pad &&
          Math.abs(tz - dz * t) < (thing.max[1] - thing.min[1]) / 2 + pad
        )
          penalty += 3;
      }
    }
  }
  return penalty;
}

export function approaches(day: number, all: HousePersonRow[]) {
  const rows = peopleOn(day, all);
  const key = JSON.stringify(rows.map((p) => [p.who, p.floor, p.at, p.seat, p.brings, p.yaw]));
  const hit = cache.get(key);
  if (hit) return hit;
  const old = placePeople({ first: [], upper: [] });
  try {
    for (const p of rows) {
      if (p.seat === undefined && !isFreeSpot(...p.at, p.floor, 0.17))
        throw Error(PERSON_NAME[p.who] + ' needs clear floor space');
      if (
        rows.some((q) => q !== p && q.floor === p.floor && Math.hypot(p.at[0] - q.at[0], p.at[1] - q.at[1]) < 0.4)
      )
        throw Error('Leave room between people');
    }
    emptyCount ||= walk().length;
    placePeople({ first: peopleDiscs(day, 'first', rows), upper: peopleDiscs(day, 'upper', rows) });
    const places = walk();
    if (places.length <= emptyCount * 0.93) throw Error('Day ' + day + ' blocks too much of the house');
    const items = new Set<string>(),
      touches = new Set<string>(),
      visits = new Map<string, Spot>(),
      candidates = new Map<string, { spot: Spot; score: number; person: HousePersonRow }>();
    for (const { spot, near, item, touch } of places) {
      const { x, z, floor } = spot;
      for (const p of rows) {
        if (p.floor !== floor) continue;
        const dx = p.at[0] - x,
          dz = p.at[1] - z,
          d = Math.hypot(dx, dz);
        if (!d || d > TALK_REACH) continue;
        const met = findNearestPerson(x, z, floor, day, near, dx / d, dz / d, rows);
        if (met !== p) continue;
        // Prefer a shoulder-to-shoulder view, in front of seated actors.
        const a = met.at[0] - x,
          b = met.at[1] - z;
        const score =
          Math.abs(d - 0.86) +
          Math.abs(b) * 0.35 +
          (met.busy || met.seat !== undefined ? 0.68 : 0.1) * (a * Math.sin(met.yaw) + b * Math.cos(met.yaw));
        const sector = met.who + '/' + Math.round((Math.atan2(a, b) * 4) / Math.PI);
        if (score < (candidates.get(sector)?.score ?? Infinity))
          candidates.set(sector, { spot, score, person: met });
      }
      if ((item || touch) && !findNearestPerson(x, z, floor, day, near, 0, 0, rows)) {
        if (item) items.add(item);
        if (touch) touches.add(touch);
      }
    }
    const scores = new Map<string, number>();
    for (const { person, spot, score } of candidates.values()) {
      const cost = score + framing(person, spot, rows);
      if (cost < (scores.get(person.who) ?? Infinity)) {
        scores.set(person.who, cost);
        visits.set(person.who, spot);
      }
    }
    for (const p of rows)
      if (!visits.has(p.who)) throw Error('Ella cannot reach ' + PERSON_NAME[p.who] + ' on day ' + day);
    const blocked =
      HOUSE_INTERACTIVES.find((t) => !items.has(t.id)) ?? HOUSE_TOUCH_ROWS.find((t) => !touches.has(t.id));
    if (blocked) throw Error('Day ' + day + ' blocks ' + blocked.id);
    if (cache.size >= 18) cache.delete(cache.keys().next().value!);
    cache.set(key, visits);
    return visits;
  } finally {
    placePeople(old);
  }
}

export function checkFamily(doc: FamilyDoc, words?: MoProjectBundle['words']) {
  if (doc?.lights !== undefined) checkLights(doc.lights);
  if (doc?.version !== 1 || !Array.isArray(doc.rows) || doc.rows.length > 12)
    throw Error('Expected a family schedule');
  const seen = new Set<string>();
  for (const p of doc.rows) {
    if (
      !p ||
      !['mom', 'dad', 'nana', 'paps'].includes(p.who) ||
      ![1, 2, 3].includes(p.day) ||
      !['first', 'upper'].includes(p.floor)
    )
      throw Error('Choose a person, day and floor');
    const id = p.day + '/' + p.who;
    if (seen.has(id)) throw Error('Only one visit per day for ' + PERSON_NAME[p.who]);
    seen.add(id);
    const tag = 'Day ' + p.day + ' · ' + PERSON_NAME[p.who] + ' · ';
    if (
      !Array.isArray(p.at) ||
      p.at.length !== 2 ||
      !p.at.every(Number.isFinite) ||
      !Number.isFinite(p.yaw) ||
      !p.room ||
      roomAt(HOUSE_DATA[p.floor].rooms, ...p.at)?.id !== p.room
    )
      throw Error(tag + 'choose a place inside the room');
    if (
      p.brings !== undefined &&
      (!p.brings ||
        ![p.brings.x, p.brings.z, p.brings.r].every(Number.isFinite) ||
        p.brings.r <= 0 ||
        p.brings.r > 1)
    )
      throw Error(tag + 'invalid prop');
    if (p.busy !== undefined && typeof p.busy !== 'boolean') throw Error(tag + 'check busy hands');
    if (
      p.seat !== undefined &&
      !HOUSE_PEOPLE.some(
        (s) =>
          s.seat === p.seat &&
          s.floor === p.floor &&
          s.at[0] === p.at[0] &&
          s.at[1] === p.at[1] &&
          s.yaw === p.yaw,
      )
    )
      throw Error(tag + 'choose a seat from the floor plan');
    const moves = movesFor(p);
    if (
      !moves.includes(p.move) ||
      (p.seat !== undefined && (!Number.isFinite(p.seat) || p.seat < 0.2 || p.seat > 0.7))
    )
      throw Error(tag + 'check move and seat');
    if (!Array.isArray(p.lines) || !p.lines.some((l) => l?.who === 'ella')) throw Error(tag + 'give Ella a line');
    for (const l of [...p.lines, p.again]) {
      if (
        !l ||
        ![p.who, 'ella'].includes(l.who) ||
        typeof l.text !== 'string' ||
        !l.text.trim() ||
        l.text.length > 92 ||
        l.text.split('*').length % 2 !== 1
      )
        throw Error(tag + 'check speaker, paired stars and lines of 1–92 characters');
      if (l.move !== undefined && (l.who === 'ella' || !moves.includes(l.move)))
        throw Error(tag + 'check line gesture');
      if (l.learn !== undefined) {
        const word = words?.learnWords.find((w) => w.id === l.learn);
        if (
          !l.learn ||
          typeof l.learn !== 'string' ||
          (words && (!word || !l.text.toLowerCase().includes(word.vi.toLowerCase())))
        )
          throw Error(tag + 'include the selected Vietnamese word in the line');
      }
    }
  }
  for (const day of [1, 2, 3]) {
    if (!seen.has(day + '/mom') || !seen.has(day + '/dad')) throw Error('Mom and Dad need a place on day ' + day);
    approaches(day, doc.rows);
  }
}
