import { campaign, type LevelLayout } from '../campaign';
/**
 * The 8 dream rooms of Mơ (5 chosen per night from the seed) + the Mirror Girl boss room.
 * Uses pure-data piece assembly (`./pieces.ts`) for Job 207 a so the pond is `44 × 28 m` (4–6 of 10 pieces)
 * and gray fight rooms are `40 × 26 m` (2–3 pieces each). Pure TypeScript.
 */
import { assembleRoomFromPieces, type AssembledRoom } from './pieces';
import type { SeededRng } from './rng';
import type { RoomKind } from './types';

export interface RoomDef {
  readonly id: RoomKind;
  readonly label: string;
  readonly subtitle: string;
  readonly fight: boolean;
}

export const ALL_NIGHT_ROOMS: readonly RoomKind[] = [
  'water_puppet_stage',
  'lantern_street',
  'giant_kitchen',
  'classroom',
  'motorbike_river',
  'morning_market',
  'chapel',
  'laughing_pavilion',
] as const;

/** Fixed demo sequence per docs/demo.md: five levels with the Chapel rest between 3 and 4. */
export const DEMO_ROOM_ORDER: readonly RoomKind[] = [
  'water_puppet_stage',
  'lantern_street',
  'classroom',
  'chapel',
  'motorbike_river',
  'mirror_stage',
] as const;

/**
 * Alternative rooms offered per demo slot so two runs can differ once approved.
 * Kept OFF in `DEMO_ROOM_ORDER` until the owner reviews the Market & Giant Kitchen frame strips.
 */
export const ALTERNATIVE_DEMO_SLOTS: Readonly<Partial<Record<number, readonly RoomKind[]>>> = {
  1: ['lantern_street', 'morning_market'],
  2: ['classroom', 'giant_kitchen'],
};

/**
 * Build a demo run order with optional Market / Giant Kitchen slot swaps so two seeds differ.
 * `enabled` defaults to `false` so live runs remain on `DEMO_ROOM_ORDER` until approved.
 */
export function buildDemoOrderWithAlternatives(rng: SeededRng, enabled = false): RoomKind[] {
  const order: RoomKind[] = [...DEMO_ROOM_ORDER];
  if (!enabled) return order;
  for (const [slotStr, choices] of Object.entries(ALTERNATIVE_DEMO_SLOTS)) {
    const slot = Number(slotStr);
    if (choices && choices.length > 1) {
      order[slot] = choices[rng.int(0, choices.length - 1)];
    }
  }
  return order;
}

/** Guard against resuming into empty/non-demo rooms (e.g. morning_market or giant_kitchen). */
export function isDemoRoomOrder(order: readonly RoomKind[] | undefined): order is readonly RoomKind[] {
  return Array.isArray(order) && order.length > 0 && order.every((r) => DEMO_ROOM_ORDER.includes(r));
}

/** What the corner of the screen says. The chapel is a rest, so it is not counted as a level. */
export function roomTag(order: readonly RoomKind[], step: number, currentRoom?: RoomKind): string {
  const room = currentRoom ?? order[step];
  if (room === 'chapel') return 'A quiet moment';
  const levels = order.filter((r) => r !== 'chapel');
  const passed = order.slice(0, step + 1).filter((r) => r !== 'chapel').length;
  return `Level ${Math.max(1, Math.min(levels.length, passed))}/${levels.length}`;
}

export const ROOM_DEFS: Record<RoomKind, RoomDef> = {
  water_puppet_stage: { id: 'water_puppet_stage', label: 'Water Puppet Stage', subtitle: 'Moon pond · water fires', fight: true },
  lantern_street: { id: 'lantern_street', label: 'Lantern Street', subtitle: 'Christmas Eve · paper stars', fight: true },
  giant_kitchen: { id: 'giant_kitchen', label: 'Giant Kitchen', subtitle: 'Steam hides the floor', fight: true },
  classroom: { id: 'classroom', label: 'Endless Classroom', subtitle: 'Rows of desks', fight: true },
  motorbike_river: { id: 'motorbike_river', label: 'Motorbike River', subtitle: 'Time the headlights', fight: true },
  morning_market: { id: 'morning_market', label: '4 AM Market', subtitle: 'Cut the awnings down', fight: true },
  chapel: { id: 'chapel', label: 'The Chapel', subtitle: 'Quiet · candles and a bell', fight: false },
  laughing_pavilion: { id: 'laughing_pavilion', label: 'Laughing Pavilion', subtitle: 'Calm · Chú Tễu trades', fight: false },
  mirror_stage: { id: 'mirror_stage', label: 'The Mirror', subtitle: 'Con Nhà Người Ta', fight: true },
};

for (const level of campaign?.data.levels ?? []) {
  ROOM_DEFS[level.id] = { ...ROOM_DEFS[level.id], label: level.label, subtitle: level.subtitle };
}

/** Select 5 distinct rooms from the 8 (safe teaching room first; >= 3 fight rooms; mirror_stage at end). */
export function generateRoomOrder(rng: SeededRng): RoomKind[] {
  const openerPool = rng.shuffle<RoomKind>(['water_puppet_stage', 'lantern_street', 'classroom']);
  const first = openerPool[0];
  const restFight = rng.shuffle(ALL_NIGHT_ROOMS.filter((id) => ROOM_DEFS[id].fight && id !== first));
  const calmPool = rng.shuffle(ALL_NIGHT_ROOMS.filter((id) => !ROOM_DEFS[id].fight));
  const chosen: RoomKind[] = [first, restFight[0]];
  if (rng.next() < 0.75) {
    chosen.push(calmPool[0], restFight[1], restFight[2]);
  } else {
    chosen.push(restFight[1], calmPool[0], restFight[2]);
  }
  chosen.push('mirror_stage');
  return chosen;
}

export function buildRoomLayout(kind: RoomKind, rng: SeededRng, layout?: LevelLayout): AssembledRoom {
  return assembleRoomFromPieces(kind, rng, layout);
}
