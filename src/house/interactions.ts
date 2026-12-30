/**
 * Data-driven in-room house touch interactions (`src/house/interactions.ts`, Job 226 Batch 1).
 *
 * Pure TypeScript (ZERO DOM, Three.js, or Node imports) so Studio can edit rows directly.
 * First eight interactive things:
 *   1. Television on/off (`tv_living`)
 *   2. Every lamp & string lights (`lamp_living`, `lamp_string`, `lamp_parents`, `lamp_ella`)
 *   3. Bathroom tap + steam + finger-drawn mirror (`tap_hallbath`, `mirror_hallbath`)
 *   4. Washing machine turning (`washer_laundry`)
 *   5. Fridge opens, light inside, takes a snack (`fridge_kitchen`)
 *   6. Snack truck bell, shutter & headlights (`truck_living`)
 *   7. Fish swim to her finger (`fish_living`)
 *   8. Ella's bed: climbs up & sits (`bed_ella`)
 *
 * The home altar and nativity are strictly excluded — they are looked at quietly, never played with.
 */
import type { HouseFloorId } from './data';

export type TouchSoundId =
  | 'tv_click'
  | 'lamp_click'
  | 'water_tap'
  | 'washer_hum'
  | 'fridge_open'
  | 'truck_bell'
  | 'fish_splash'
  | 'bed_sit';

export interface TouchBox {
  min: [number, number];
  max: [number, number];
  base: number;
  top: number;
}

export interface TouchActionRow {
  id: string;
  floor: HouseFloorId;
  room: string;
  thing: string;
  label: string;
  /** Reachable standing spot verified by `moHouseTouch.test.ts` (`isFreeSpot` + `moveInHouse`). */
  spot: [number, number];
  /** World point Ella looks/reaches toward when pressed. */
  lookAt: [number, number, number];
  /** Exact soft-outline highlight box on the thing itself. */
  box: TouchBox;
  move: 'look' | 'talk';
  sound: TouchSoundId;
  changes: string;
  remembers: string;
  thirdTimeNote?: string;
}

export const HOUSE_TOUCH_ROWS: readonly TouchActionRow[] = [
  // 1. Television on and off (living room)
  {
    id: 'tv_living',
    floor: 'first',
    room: 'living',
    thing: 'television',
    label: 'TV',
    spot: [2.56, 3.30],
    lookAt: [2.56, 1.62, 4.05],
    box: { min: [1.96, 4.00], max: [3.16, 4.12], base: 1.22, top: 2.04 },
    move: 'look',
    sound: 'tv_click',
    changes: 'Toggles screen between live cartoon and dark off glass',
    remembers: 'tvOn',
    thirdTimeNote: 'The geckos hop extra high and wave back.',
  },

  // 2. Every lamp and the string lights (zero new dynamic lights — vertex color + glow pools!)
  {
    id: 'lamp_living',
    floor: 'first',
    room: 'living',
    thing: 'lamp left',
    label: 'Living lamps',
    spot: [1.32, 1.05],
    lookAt: [2.44, 1.15, -0.17],
    box: { min: [1.62, -0.30], max: [3.26, -0.04], base: 0.74, top: 1.38 },
    move: 'look',
    sound: 'lamp_click',
    changes: 'Toggles both living-room lamps and warm floor pools',
    remembers: 'lamps.living',
    thirdTimeNote: 'Warm and golden.',
  },
  {
    id: 'lamp_string',
    floor: 'first',
    room: 'table',
    thing: 'string lights',
    label: 'String lights',
    spot: [5.68, 0.92],
    lookAt: [6.85, 1.92, 0.08],
    box: { min: [5.95, 0.02], max: [7.85, 0.16], base: 1.72, top: 2.08 },
    move: 'look',
    sound: 'lamp_click',
    changes: 'Toggles window string lights (3rd press starts gentle twinkle)',
    remembers: 'stringLights',
    thirdTimeNote: 'Twinkle pattern on!',
  },
  {
    id: 'lamp_parents',
    floor: 'upper',
    room: 'parents',
    thing: 'nightstand left',
    label: 'Bedside lamps',
    spot: [1.05, 0.85],
    lookAt: [1.11, 0.86, 0.33],
    box: { min: [0.90, 0.12], max: [1.32, 0.54], base: 0.58, top: 0.96 },
    move: 'look',
    sound: 'lamp_click',
    changes: 'Toggles both parents bedside lamps and warm pools',
    remembers: 'lamps.parents',
  },
  {
    id: 'lamp_ella',
    floor: 'upper',
    room: 'ella',
    thing: 'nightstand',
    label: 'Nightstand lamp',
    spot: [11.35, 2.38],
    lookAt: [11.91, 0.86, 2.36],
    box: { min: [11.70, 2.14], max: [12.12, 2.58], base: 0.58, top: 0.98 },
    move: 'look',
    sound: 'lamp_click',
    changes: 'Toggles Ella bedside lamp and warm pool',
    remembers: 'lamps.ella',
  },

  // 3. Tap and steam in the bathroom + finger drawing on steamed mirror
  {
    id: 'tap_hallbath',
    floor: 'upper',
    room: 'hallbath',
    thing: 'sink cabinet',
    label: 'Tap',
    spot: [10.48, 4.92],
    lookAt: [10.04, 0.92, 4.12],
    box: { min: [9.50, 3.88], max: [10.58, 4.52], base: 0.0, top: 1.02 },
    move: 'look',
    sound: 'water_tap',
    changes: 'Turns faucet stream on/off and fills bathroom mirror with soft steam',
    remembers: 'tapOn',
    thirdTimeNote: 'Warm steam swirls across the mirror.',
  },
  {
    id: 'mirror_hallbath',
    floor: 'upper',
    room: 'hallbath',
    thing: 'steamed mirror',
    label: 'Draw on mirror',
    spot: [9.62, 4.92],
    lookAt: [10.04, 1.44, 3.90],
    box: { min: [9.58, 3.82], max: [10.50, 3.98], base: 1.06, top: 1.82 },
    move: 'look',
    sound: 'water_tap',
    changes: 'Lets Ella draw with a finger directly on the fogged mirror',
    remembers: 'mirrorSteam',
  },

  // 4. Washing machine turning
  {
    id: 'washer_laundry',
    floor: 'first',
    room: 'laundry',
    thing: 'washing machine',
    label: 'Washer',
    spot: [1.38, 4.82],
    lookAt: [0.98, 0.56, 4.70],
    box: { min: [0.24, 4.30], max: [1.04, 5.10], base: 0.0, top: 1.02 },
    move: 'look',
    sound: 'washer_hum',
    changes: 'Spins drum clothes & soapy bubbles inside round glass door with gentle hum',
    remembers: 'washerSpin',
    thirdTimeNote: 'Fast spin — the pink sock zooms by!',
  },

  // 5. Fridge opens, light inside, takes a snack
  {
    id: 'fridge_kitchen',
    floor: 'first',
    room: 'kitchen',
    thing: 'fridge',
    label: 'Fridge',
    spot: [10.02, 3.65],
    lookAt: [10.02, 1.15, 4.22],
    box: { min: [9.60, 4.16], max: [10.45, 4.94], base: 0.0, top: 1.82 },
    move: 'look',
    sound: 'fridge_open',
    changes: 'Swings fridge door open, illuminates warm interior, takes a snack',
    remembers: 'fridgeOpen',
    thirdTimeNote: 'She grabs a sweet mandarin!',
  },

  // 6. Snack truck bell, shutter & lights
  {
    id: 'truck_living',
    floor: 'first',
    room: 'living',
    thing: 'pink snack truck',
    label: 'Snack truck',
    spot: [5.58, 1.52],
    lookAt: [5.18, 1.02, 1.48],
    box: { min: [4.08, 0.88], max: [5.30, 2.10], base: 0.0, top: 1.66 },
    move: 'talk',
    sound: 'truck_bell',
    changes: 'Rings counter bell, lifts serving shutter & switches headlights on/off',
    remembers: 'truckOpen',
    thirdTimeNote: 'Ding-ding! Headlights blink hello.',
  },

  // 7. Fish come to her finger
  {
    id: 'fish_living',
    floor: 'first',
    room: 'living',
    thing: 'two fish tanks, one above the other',
    label: 'Fish tanks',
    spot: [5.62, 0.96],
    lookAt: [5.28, 1.00, 0.34],
    box: { min: [4.75, 0.12], max: [5.82, 0.56], base: 0.0, top: 1.34 },
    move: 'look',
    sound: 'fish_splash',
    changes: 'All six fish dart right up to the front glass toward Ella',
    remembers: 'fishCalled',
    thirdTimeNote: 'They swim a tiny loop together!',
  },

  // 8. Ella's bed: climbs up and sits
  {
    id: 'bed_ella',
    floor: 'upper',
    room: 'ella',
    thing: 'bed',
    label: 'Sit on bed',
    spot: [9.75, 1.40],
    lookAt: [10.80, 0.55, 1.40],
    box: { min: [10.10, 0.70], max: [12.00, 2.08], base: 0.0, top: 0.78 },
    move: 'look',
    sound: 'bed_sit',
    changes: 'First press climbs up & sits on the pink quilt; second press starts the dream',
    remembers: 'sittingOnBed',
    thirdTimeNote: 'Cozy quilt. Move to hop down, E to dream.',
  },
];

export const TOUCH_ROW_BY_ID: Record<string, TouchActionRow> = Object.fromEntries(
  HOUSE_TOUCH_ROWS.map((r) => [r.id, r]),
);

export const FRIDGE_SNACKS = ['a mandarin', 'cold milk', 'a sweet rice bite'] as const;

export interface HouseTouchState {
  tvOn: boolean;
  lamps: { living: boolean; parents: boolean; ella: boolean };
  stringMode: 'on' | 'off' | 'twinkle';
  tapOn: boolean;
  steamLevel: number; // 0..1
  washerMode: 'off' | 'normal' | 'fast';
  fridgeOpen: boolean;
  fridgeSnackIdx: number;
  truckOpen: boolean;
  fishTargetX: number; // -1..+1 tank local X
  fishCallTimer: number;
  fishSwirlTimer: number;
  sittingOnBed: boolean;
  counts: Record<string, number>;
}

export function createInitialTouchState(): HouseTouchState {
  return {
    tvOn: true,
    lamps: { living: true, parents: true, ella: true },
    stringMode: 'on',
    tapOn: false,
    steamLevel: 0,
    washerMode: 'off',
    fridgeOpen: false,
    fridgeSnackIdx: 0,
    truckOpen: false,
    fishTargetX: 0,
    fishCallTimer: 0,
    fishSwirlTimer: 0,
    sittingOnBed: false,
    counts: {},
  };
}

export interface TouchTriggerResult {
  handled: boolean;
  sound?: TouchSoundId;
  toast?: string;
  startDream?: boolean;
  openMirrorDraw?: boolean;
  count: number;
}

/** Pure synchronous state transition fired within < 1 ms of pressing E / tapping! */
export function triggerHouseTouch(state: HouseTouchState, id: string, fingerLocalX = 0): TouchTriggerResult {
  const row = TOUCH_ROW_BY_ID[id];
  if (!row) return { handled: false, count: 0 };
  const count = (state.counts[id] ?? 0) + 1;
  state.counts[id] = count;
  const isThird = count % 3 === 0;

  switch (id) {
    case 'tv_living':
      state.tvOn = !state.tvOn;
      return {
        handled: true,
        sound: 'tv_click',
        toast: state.tvOn ? (isThird && row.thirdTimeNote ? row.thirdTimeNote : 'TV on') : 'TV off',
        count,
      };
    case 'lamp_living':
      state.lamps.living = !state.lamps.living;
      return { handled: true, sound: 'lamp_click', toast: state.lamps.living ? 'Lamps on' : 'Lamps off', count };
    case 'lamp_string':
      if (state.stringMode === 'on') state.stringMode = isThird ? 'twinkle' : 'off';
      else if (state.stringMode === 'off') state.stringMode = 'twinkle';
      else state.stringMode = 'on';
      return {
        handled: true,
        sound: 'lamp_click',
        toast: state.stringMode === 'twinkle' ? (row.thirdTimeNote ?? 'Twinkle!') : state.stringMode === 'on' ? 'String lights on' : 'String lights off',
        count,
      };
    case 'lamp_parents':
      state.lamps.parents = !state.lamps.parents;
      return { handled: true, sound: 'lamp_click', toast: state.lamps.parents ? 'Bedside lamps on' : 'Bedside lamps off', count };
    case 'lamp_ella':
      state.lamps.ella = !state.lamps.ella;
      return { handled: true, sound: 'lamp_click', toast: state.lamps.ella ? 'Lamp on' : 'Lamp off', count };
    case 'tap_hallbath':
      state.tapOn = !state.tapOn;
      if (state.tapOn) state.steamLevel = Math.max(state.steamLevel, 0.35);
      return {
        handled: true,
        sound: 'water_tap',
        toast: state.tapOn ? (isThird && row.thirdTimeNote ? row.thirdTimeNote : 'Tap running — mirror fogging up') : 'Tap off',
        count,
      };
    case 'mirror_hallbath':
      if (state.steamLevel < 0.25) state.steamLevel = 0.72;
      return { handled: true, sound: 'water_tap', openMirrorDraw: true, count };
    case 'washer_laundry':
      if (state.washerMode === 'off') state.washerMode = 'normal';
      else if (state.washerMode === 'normal') state.washerMode = 'fast';
      else state.washerMode = 'off';
      return {
        handled: true,
        sound: 'washer_hum',
        toast: state.washerMode === 'fast' ? (row.thirdTimeNote ?? 'Fast spin!') : state.washerMode === 'normal' ? 'Washer spinning' : 'Washer stopped',
        count,
      };
    case 'fridge_kitchen': {
      state.fridgeOpen = !state.fridgeOpen;
      let toast = 'Fridge closed';
      if (state.fridgeOpen) {
        const snack = FRIDGE_SNACKS[state.fridgeSnackIdx % FRIDGE_SNACKS.length];
        state.fridgeSnackIdx++;
        toast = isThird && row.thirdTimeNote ? row.thirdTimeNote : `Took ${snack}`;
      }
      return { handled: true, sound: 'fridge_open', toast, count };
    }
    case 'truck_living':
      state.truckOpen = !state.truckOpen;
      return {
        handled: true,
        sound: 'truck_bell',
        toast: isThird && row.thirdTimeNote ? row.thirdTimeNote : state.truckOpen ? 'Ding! Shutter up & lights on' : 'Shutter closed',
        count,
      };
    case 'fish_living':
      state.fishTargetX = Math.max(-0.85, Math.min(0.85, fingerLocalX));
      state.fishCallTimer = 4.2;
      if (isThird) state.fishSwirlTimer = 2.6;
      return {
        handled: true,
        sound: 'fish_splash',
        toast: isThird && row.thirdTimeNote ? row.thirdTimeNote : 'Here they come!',
        count,
      };
    case 'bed_ella':
      if (!state.sittingOnBed) {
        state.sittingOnBed = true;
        return {
          handled: true,
          sound: 'bed_sit',
          toast: 'Move to hop down · press E to dream',
          count,
        };
      }
      state.sittingOnBed = false;
      return { handled: true, sound: 'bed_sit', startDream: true, count };
    default:
      return { handled: false, count };
  }
}

export function stepHouseTouchState(state: HouseTouchState, dt: number) {
  if (state.tapOn) {
    state.steamLevel = Math.min(1, state.steamLevel + dt * 0.22);
  } else {
    state.steamLevel = Math.max(0, state.steamLevel - dt * 0.04);
  }
  if (state.fishCallTimer > 0) state.fishCallTimer = Math.max(0, state.fishCallTimer - dt);
  if (state.fishSwirlTimer > 0) state.fishSwirlTimer = Math.max(0, state.fishSwirlTimer - dt);
}

/** Find nearest Batch-1 touch row within `maxDist` (never through a wall!). */
export function findNearestTouchRow(
  x: number,
  z: number,
  floor: HouseFloorId,
  wallBlocked: (ax: number, az: number, bx: number, bz: number, f: HouseFloorId) => boolean,
  maxDist = 1.65,
): TouchActionRow | null {
  let best: TouchActionRow | null = null;
  let bestD = maxDist;
  for (const row of HOUSE_TOUCH_ROWS) {
    if (row.floor !== floor) continue;
    const cx = (row.box.min[0] + row.box.max[0]) * 0.5;
    const cz = (row.box.min[1] + row.box.max[1]) * 0.5;
    const d = Math.min(Math.hypot(row.spot[0] - x, row.spot[1] - z), Math.hypot(cx - x, cz - z));
    if (d <= bestD && !wallBlocked(x, z, row.spot[0], row.spot[1], floor)) {
      bestD = d;
      best = row;
    }
  }
  return best;
}
