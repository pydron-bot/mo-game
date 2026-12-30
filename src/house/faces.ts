/**
 * Pure orientation helpers for `docs/house.json` furniture `faces` field and
 * window-side camera swings when Ella inspects a back-facing object (fridge magnets, TVs, plant table).
 * ZERO DOM, Three.js, or Node imports.
 */
import { HOUSE_DATA, type HouseFloorId, type HouseThing } from './data';

export type FaceSide = 'front' | 'back' | 'left' | 'right';

export interface FaceDir {
  side: FaceSide;
  dx: number;
  dz: number;
  /** Y rotation that turns a local `+Z` front face toward `side`. */
  yaw: number;
}

const FACE_TABLE: Record<FaceSide, FaceDir> = {
  front: { side: 'front', dx: 0, dz: 1, yaw: 0 },
  back: { side: 'back', dx: 0, dz: -1, yaw: Math.PI },
  left: { side: 'left', dx: -1, dz: 0, yaw: -Math.PI / 2 },
  right: { side: 'right', dx: 1, dz: 0, yaw: Math.PI / 2 },
};

export function normalizeFaces(faces?: string | string[]): FaceSide[] {
  if (!faces) return [];
  const raw = Array.isArray(faces) ? faces : [faces];
  const out: FaceSide[] = [];
  for (const s of raw) {
    const k = s.trim().toLowerCase();
    if (k === 'front' || k === 'back' || k === 'left' || k === 'right') out.push(k);
  }
  return out;
}

export function faceDir(side: FaceSide): FaceDir {
  return FACE_TABLE[side];
}

export interface HouseCameraFocus {
  id: string;
  floor: HouseFloorId;
  lookX: number;
  lookY: number;
  lookZ: number;
  camX: number;
  camY: number;
  camZ: number;
  /** Where Ella steps aside while inspecting so she never blocks the fridge letters or TV screen! */
  ellaX: number;
  ellaZ: number;
  face: FaceSide;
}

/**
 * Window-side camera swings for items whose `faces` points away from the default south camera
 * (`kitchen_fridge`, `living_tv`, `plant table`). Zero pieces are ever rotated toward the camera!
 */
export const HOUSE_BACK_FOCUS: Record<string, HouseCameraFocus> = {
  kitchen_fridge: {
    id: 'kitchen_fridge',
    floor: 'first',
    lookX: 9.90,
    lookY: 0.94,
    lookZ: 4.19,
    camX: 10.74,
    camY: 1.38,
    camZ: 2.18,
    ellaX: 9.10,
    ellaZ: 3.60,
    face: 'back',
  },
  living_tv: {
    id: 'living_tv',
    floor: 'first',
    lookX: 2.558,
    lookY: 1.48,
    lookZ: 4.02,
    camX: 2.558,
    camY: 1.76,
    camZ: 1.58,
    ellaX: 1.18,
    ellaZ: 3.0,
    face: 'back',
  },
  plant_table: {
    id: 'plant_table',
    floor: 'first',
    lookX: 7.938,
    lookY: 0.72,
    lookZ: 3.88,
    camX: 7.938,
    camY: 1.85,
    camZ: 1.95,
    ellaX: 7.05,
    ellaZ: 3.35,
    face: 'back',
  },
  /** The corner with the red chair stands against the front wall, so one sees it from the hall. */
  tree_upperhall: {
    id: 'tree_upperhall',
    floor: 'upper',
    lookX: 5.12,
    lookY: 1.16,
    lookZ: 5.0,
    camX: 6.02,
    camY: 1.62,
    camZ: 2.96,
    ellaX: 5.86,
    ellaZ: 4.12,
    face: 'back',
  },
  /** Side-angle peek inside laundry room so the spinning front-loader drum is never viewed edge-on! */
  laundry_washer: {
    id: 'laundry_washer',
    floor: 'first',
    lookX: 0.98,
    lookY: 0.48,
    lookZ: 4.70,
    camX: 1.78,
    camY: 0.90,
    camZ: 5.26,
    ellaX: 1.44,
    ellaZ: 4.30,
    face: 'right',
  },
};

export function findHouseThing(floor: HouseFloorId, name: string): HouseThing | undefined {
  return HOUSE_DATA[floor].things.find((t) => t.name === name);
}

export function getHouseCameraFocus(itemId: string | null | undefined): HouseCameraFocus | null {
  if (!itemId) return null;
  return HOUSE_BACK_FOCUS[itemId] ?? null;
}
