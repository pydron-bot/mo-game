/**
 * The front yard, measured on from `outside` in `docs/house.json`: what stops her there and what there is to do.
 * Plain data, no DOM, Three.js or Node imports. Studio edits the house, not the yard, so these rows have a list of
 * their own.
 */
import type { TouchActionRow } from './interactions';

/** Doors of the house that open. All others are always open or always shut. */
export type Gate = 'front' | 'garage';

/** As far as she may go: the yard, the sidewalk, and not the street. */
export const YARD = { minX: -3.4, maxX: 14.4, maxZ: 19.35 } as const;

export const PORCH = { min: [6.35, 9.8], max: [8.45, 11.3], height: 0.1 } as const;
export const DRIVEWAY = { min: [0.45, 12.27], max: [5.75, 18] } as const;
export const SIDEWALK = { min: [-17, 18], max: [29.5, 19.5] } as const;

/** Low hedges at both sides of the house: nobody gets round the back. `from`, `to`. */
export const HEDGES: ReadonlyArray<readonly [readonly [number, number], readonly [number, number]]> = [
  [[-3.6, 12.2], [0.02, 12.2]],
  [[12.24, 9.8], [14.6, 9.8]],
  [[-3.6, 12.2], [-3.6, 17.9]],
  [[14.6, 9.8], [14.6, 17.9]],
];

export const SNOWMAN_AT = [8.3, 15.1] as const;
export const MAILBOX_AT = [6.5, 17.45] as const;
export const YARD_LAMP_AT = [12.9, 17.5] as const;
/** Candy canes along the way. Ridden past, each one sings a little higher. */
export const CANES: ReadonlyArray<readonly [number, number]> = [
  [0.1, 13.6], [6.1, 13.9], [0.1, 15.4], [6.1, 15.8], [0.1, 17.2], [9.4, 17.6], [11.6, 17.6],
];

export interface RoundSolid { x: number; z: number; r: number }
export const YARD_SOLIDS: readonly RoundSolid[] = [
  { x: 10.4, z: 12.9, r: 0.34 },
  { x: SNOWMAN_AT[0], z: SNOWMAN_AT[1], r: 0.42 },
  { x: MAILBOX_AT[0], z: MAILBOX_AT[1], r: 0.1 },
  { x: YARD_LAMP_AT[0], z: YARD_LAMP_AT[1], r: 0.1 },
  ...CANES.map(([x, z]) => ({ x, z, r: 0.05 })),
];

const row = (r: Omit<TouchActionRow, 'floor' | 'move' | 'remembers'>): TouchActionRow => ({ floor: 'first', move: 'look', remembers: r.id, ...r });

/** Things that came later than the house: the two doors, the phone, the sofa, and the yard. `_out` is the same door from outside. */
export const EXTRA_ROWS: readonly TouchActionRow[] = [
  row({
    id: 'front_door', room: 'hall', thing: 'red front door', label: 'Front door', spot: [7.36, 9.3], lookAt: [7.5, 1, 9.73],
    box: { min: [6.9, 9.66], max: [7.82, 9.8], base: 0.02, top: 2.03 }, handMove: 'push', sound: 'door_swing',
    changes: 'Opens and closes the front door',
  }),
  row({
    id: 'garage_door', room: 'garage', thing: 'garage door', label: 'Garage door', spot: [3.08, 11.8], lookAt: [3.1, 1.2, 12.19],
    box: { min: [0.76, 12.12], max: [5.61, 12.26], base: 0, top: 2.1 }, handMove: 'push', sound: 'garage_door',
    changes: 'Rolls the garage door up and down',
  }),
  row({
    id: 'front_door_out', room: 'porch', thing: 'red front door', label: 'Front door', spot: [7.36, 10.16], lookAt: [7.5, 1, 9.73],
    box: { min: [6.9, 9.66], max: [7.82, 9.8], base: 0.02, top: 2.03 }, handMove: 'push', sound: 'door_swing',
    changes: 'Opens and closes the front door',
  }),
  row({
    id: 'garage_door_out', room: 'yard', thing: 'garage door', label: 'Garage door', spot: [3.1, 12.75], lookAt: [3.1, 1.2, 12.19],
    box: { min: [0.76, 12.12], max: [5.61, 12.26], base: 0, top: 2.1 }, handMove: 'push', sound: 'garage_door',
    changes: 'Rolls the garage door up and down',
  }),
  row({
    id: 'sofa_jump', room: 'living', thing: 'sofa', label: 'Jump on the sofa', spot: [1.34, 1.12], lookAt: [2.25, 0.6, 0.6],
    box: { min: [1.5, 0.3], max: [3.1, 0.83], base: 0.1, top: 0.47 }, handMove: 'push', sound: 'hop',
    changes: 'Jumps on the sofa, higher and higher',
  }),
  row({
    id: 'phone_kitchen', room: 'kitchen', thing: 'telephone', label: 'Telephone', spot: [10.16, 2.76], lookAt: [10.16, 0.98, 2.3],
    box: { min: [10.06, 2.2], max: [10.26, 2.4], base: 0.95, top: 1.06 }, handMove: 'pickup', sound: 'phone_pick',
    changes: 'Calls Nana and Paps, or Grandma, and they come to visit',
  }),
  row({
    id: 'snowman', room: 'yard', thing: 'snowman', label: 'Snowman', spot: [8.3, 15.8], lookAt: [8.3, 0.8, 15.1],
    box: { min: [7.88, 14.68], max: [8.72, 15.52], base: 0, top: 1.45 }, handMove: 'push', sound: 'snow_pat',
    changes: 'Rolls the snowman together, piece by piece',
  }),
  row({
    id: 'mailbox', room: 'yard', thing: 'mailbox', label: 'Mailbox', spot: [6.5, 17], lookAt: [6.5, 1.05, 17.45],
    box: { min: [6.36, 17.2], max: [6.64, 17.7], base: 0.85, top: 1.25 }, handMove: 'pull', sound: 'drawer_slide',
    changes: 'Looks for mail',
  }),
  row({
    id: 'front_tree', room: 'yard', thing: 'tree in the yard', label: 'Shake the tree', spot: [10.4, 13.5], lookAt: [10.4, 1.1, 12.9],
    box: { min: [10.16, 12.66], max: [10.64, 13.14], base: 0, top: 1.7 }, handMove: 'push', sound: 'snow_pat',
    changes: 'Shakes the snow out of the branches',
  }),
];

export const EXTRA_ROW_BY_ID: Record<string, TouchActionRow> = Object.fromEntries(EXTRA_ROWS.map((r) => [r.id, r]));

/** Names for the sign in the corner. */
export function yardName(x: number, z: number): string | null {
  const within = (b: { min: readonly number[]; max: readonly number[] }) => x >= b.min[0] && x <= b.max[0] && z >= b.min[1] && z <= b.max[1];
  if (z < (x < 6.28 ? 12.19 : 9.74)) return null;
  if (within(PORCH)) return 'Front porch';
  if (within(DRIVEWAY)) return 'Driveway';
  return z > SIDEWALK.min[1] ? 'Sidewalk' : 'Front yard';
}

export const isOutside = (x: number, z: number) => yardName(x, z) !== null;
