/**
 * Data-driven in-room house touch interactions (`src/house/interactions.ts`, Job 226 Batches 1 + 2).
 *
 * Pure TypeScript (ZERO DOM, Three.js, or Node imports) so Studio can edit rows directly.
 * Batch 1 (first 8): TV, lamps & string lights, bathroom tap + steam + finger-drawn mirror,
 *   washing machine, kitchen fridge, snack truck, fish tanks, Ella's bed.
 * Batch 2: curtains, drawers & cupboards, plush friends (hug -> toss -> put back), books,
 *   stockings, tree bulbs that ring, pot lid, spinning office chairs, toilet lids, shoe rack,
 *   and the three-wheeled scooter across the ground floor (plus swinging interior doors in touchRig).
 *
 * The home altar and nativity are strictly excluded — they are looked at quietly, never played with.
 */
import type { HouseFloorId } from './data';
import type { Interaction } from '../people/child/interactions';

export type TouchSoundId =
  | 'tv_click'
  | 'lamp_click'
  | 'water_tap'
  | 'washer_hum'
  | 'fridge_open'
  | 'truck_bell'
  | 'fish_splash'
  | 'bed_sit'
  | 'door_swing'
  | 'curtain_swish'
  | 'drawer_slide'
  | 'plush_squeak'
  | 'book_flip'
  | 'stocking_bell'
  | 'tree_chime'
  | 'pot_clink'
  | 'chair_spin'
  | 'toilet_lid'
  | 'shoe_tap'
  | 'scooter_roll'
  | 'garage_door'
  | 'phone_pick'
  | 'snow_pat'
  | 'doorbell'
  | 'spoon_knock'
  | 'cane'
  | 'fanfare'
  | 'hop';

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
  /** Legacy short gesture fallback. */
  move: 'look' | 'talk';
  /** Studio hand/reach move (`src/people/child/interactions.ts`) driving her palm/finger to `lookAt`. */
  handMove: Interaction;
  sound: TouchSoundId;
  pitchMul?: number;
  changes: string;
  remembers: string;
  thirdTimeNote?: string;
}

export const HOUSE_TOUCH_ROWS: readonly TouchActionRow[] = [
  // ---- Batch 1 ----
  {
    id: 'tv_living',
    floor: 'first', room: 'living', thing: 'television', label: 'TV',
    spot: [2.62, 3.06], lookAt: [2.56, 1.50, 4.02],
    box: { min: [1.96, 4.00], max: [3.16, 4.12], base: 1.22, top: 2.04 },
    move: 'look', handMove: 'press', sound: 'tv_click',
    changes: 'Toggles screen between live cartoon and dark off glass',
    remembers: 'tvOn', thirdTimeNote: 'The geckos hop extra high and wave back.',
  },
  {
    id: 'lamp_living',
    floor: 'first', room: 'living', thing: 'lamp left', label: 'Living lamps',
    spot: [1.32, 1.05], lookAt: [1.76, 1.06, -0.17],
    box: { min: [1.62, -0.30], max: [3.26, -0.04], base: 0.74, top: 1.38 },
    move: 'look', handMove: 'press', sound: 'lamp_click',
    changes: 'Toggles both living-room lamps and warm floor pools',
    remembers: 'lamps.living', thirdTimeNote: 'Warm and golden.',
  },
  {
    id: 'lamp_string',
    floor: 'first', room: 'table', thing: 'string lights', label: 'String lights',
    spot: [5.68, 0.92], lookAt: [6.40, 1.45, 0.08],
    box: { min: [5.95, 0.02], max: [7.85, 0.16], base: 1.72, top: 2.08 },
    move: 'look', handMove: 'reachHigh', sound: 'lamp_click',
    changes: 'Toggles window string lights (3rd press starts gentle twinkle)',
    remembers: 'stringLights', thirdTimeNote: 'Twinkle pattern on!',
  },
  {
    id: 'lamp_parents',
    floor: 'upper', room: 'parents', thing: 'nightstand left', label: 'Bedside lamps',
    spot: [1.05, 0.85], lookAt: [1.11, 0.82, 0.33],
    box: { min: [0.90, 0.12], max: [1.32, 0.54], base: 0.58, top: 0.96 },
    move: 'look', handMove: 'press', sound: 'lamp_click',
    changes: 'Toggles both parents bedside lamps and warm pools',
    remembers: 'lamps.parents',
  },
  {
    id: 'lamp_ella',
    floor: 'upper', room: 'ella', thing: 'nightstand', label: 'Nightstand lamp',
    spot: [11.35, 2.38], lookAt: [11.91, 0.84, 2.36],
    box: { min: [11.70, 2.14], max: [12.12, 2.58], base: 0.58, top: 0.98 },
    move: 'look', handMove: 'press', sound: 'lamp_click',
    changes: 'Toggles Ella bedside lamp and warm pool',
    remembers: 'lamps.ella',
  },
  {
    id: 'tap_hallbath',
    floor: 'upper', room: 'hallbath', thing: 'sink cabinet', label: 'Tap',
    spot: [10.48, 4.92], lookAt: [10.04, 0.92, 4.18],
    box: { min: [9.50, 3.88], max: [10.58, 4.52], base: 0.0, top: 1.02 },
    move: 'look', handMove: 'press', sound: 'water_tap',
    changes: 'Turns faucet stream on/off and fills bathroom mirror with soft steam',
    remembers: 'tapOn', thirdTimeNote: 'Warm steam swirls across the mirror.',
  },
  {
    id: 'mirror_hallbath',
    floor: 'upper', room: 'hallbath', thing: 'steamed mirror', label: 'Draw on mirror',
    spot: [9.62, 4.92], lookAt: [10.04, 1.32, 3.92],
    box: { min: [9.58, 3.82], max: [10.50, 3.98], base: 1.06, top: 1.82 },
    move: 'look', handMove: 'trace', sound: 'water_tap',
    changes: 'Lets Ella draw with a finger directly on the fogged mirror',
    remembers: 'mirrorSteam',
  },
  {
    id: 'washer_laundry',
    floor: 'first', room: 'laundry', thing: 'washing machine', label: 'Washer',
    spot: [1.38, 4.82], lookAt: [1.01, 0.56, 4.70],
    box: { min: [0.24, 4.30], max: [1.04, 5.10], base: 0.0, top: 1.02 },
    move: 'look', handMove: 'press', sound: 'washer_hum',
    changes: 'Spins drum clothes & soapy bubbles inside round glass door with gentle hum',
    remembers: 'washerSpin', thirdTimeNote: 'Fast spin — the pink sock zooms by!',
  },
  {
    id: 'fridge_kitchen',
    floor: 'first', room: 'kitchen', thing: 'fridge', label: 'Fridge',
    spot: [10.02, 3.65], lookAt: [10.02, 1.12, 4.19],
    box: { min: [9.60, 4.16], max: [10.45, 4.94], base: 0.0, top: 1.82 },
    move: 'look', handMove: 'pull', sound: 'fridge_open',
    changes: 'Swings fridge door open, illuminates warm interior, takes a snack',
    remembers: 'fridgeOpen', thirdTimeNote: 'She grabs a sweet mandarin!',
  },
  {
    id: 'truck_living',
    floor: 'first', room: 'living', thing: 'pink snack truck', label: 'Snack truck',
    spot: [5.58, 1.52], lookAt: [5.24, 1.02, 1.48],
    box: { min: [4.08, 0.88], max: [5.30, 2.10], base: 0.0, top: 1.66 },
    move: 'talk', handMove: 'press', sound: 'truck_bell',
    changes: 'Rings counter bell, lifts serving shutter & switches headlights on/off',
    remembers: 'truckOpen', thirdTimeNote: 'Ding-ding! Headlights blink hello.',
  },
  {
    id: 'fish_living',
    floor: 'first', room: 'living', thing: 'two fish tanks, one above the other', label: 'Fish tanks',
    spot: [5.62, 0.96], lookAt: [5.28, 1.00, 0.52],
    box: { min: [4.75, 0.12], max: [5.82, 0.56], base: 0.0, top: 1.28 },
    move: 'look', handMove: 'trace', sound: 'fish_splash',
    changes: 'All six fish dart right up to the front glass toward Ella',
    remembers: 'fishCalled', thirdTimeNote: 'They swim a tiny loop together!',
  },
  {
    id: 'bed_ella',
    floor: 'upper', room: 'ella', thing: 'bed', label: 'Sit on bed',
    spot: [9.75, 1.40], lookAt: [10.42, 0.55, 1.40],
    box: { min: [10.10, 0.70], max: [12.00, 2.08], base: 0.0, top: 0.78 },
    move: 'look', handMove: 'bed', sound: 'bed_sit',
    changes: 'First press climbs up & sits on the pink quilt; second press starts the dream',
    remembers: 'sittingOnBed', thirdTimeNote: 'Cozy quilt. Move to hop down, E to dream.',
  },

  // ---- Batch 2: curtains ----
  {
    id: 'curtain_table',
    floor: 'first', room: 'table', thing: 'sliding door curtains', label: 'Curtains',
    spot: [6.02, 1.25], lookAt: [6.22, 1.18, 0.16],
    box: { min: [5.86, 0.04], max: [6.56, 0.24], base: 0.05, top: 2.16 },
    move: 'look', handMove: 'pull', sound: 'curtain_swish',
    changes: 'Draws the white sliding-door curtains open and closed',
    remembers: 'curtains.table', thirdTimeNote: 'The bow sways gently in the draft.',
  },
  {
    id: 'curtain_ella',
    floor: 'upper', room: 'ella', thing: 'gray ruffled curtains', label: 'Curtains',
    spot: [9.48, 0.56], lookAt: [9.48, 1.24, 0.18],
    box: { min: [8.86, 0.04], max: [10.12, 0.24], base: 0.52, top: 2.14 },
    move: 'look', handMove: 'pull', sound: 'curtain_swish',
    changes: 'Slides Ella’s gray ruffled window curtains apart and back',
    remembers: 'curtains.ella',
  },

  // ---- Batch 2: drawers & cupboards ----
  {
    id: 'drawer_parents',
    floor: 'upper', room: 'parents', thing: 'chest of drawers', label: 'Drawers',
    spot: [0.86, 1.26], lookAt: [0.45, 0.78, 1.26],
    box: { min: [0.06, 0.86], max: [0.47, 1.66], base: 0.0, top: 1.17 },
    move: 'look', handMove: 'pull', sound: 'drawer_slide',
    changes: 'Slides the top wooden drawer open and shut',
    remembers: 'drawers.parents', thirdTimeNote: 'Neatly folded lavender scarves inside.',
  },
  {
    id: 'drawer_ella',
    floor: 'upper', room: 'ella', thing: 'white dresser', label: 'Dresser',
    spot: [9.58, 1.24], lookAt: [9.19, 0.74, 1.24],
    box: { min: [8.79, 0.62], max: [9.21, 1.85], base: 0.0, top: 0.97 },
    move: 'look', handMove: 'pull', sound: 'drawer_slide',
    changes: 'Opens and closes Ella’s dresser drawer',
    remembers: 'drawers.ella', thirdTimeNote: 'Pink ribbons stacked neatly inside.',
  },
  {
    id: 'drawer_guest',
    floor: 'upper', room: 'guest', thing: 'small black drawers', label: 'Drawers',
    spot: [9.22, 6.92], lookAt: [8.82, 0.62, 6.92],
    box: { min: [8.46, 6.64], max: [8.84, 7.20], base: 0.0, top: 0.77 },
    move: 'look', handMove: 'pull', sound: 'drawer_slide',
    changes: 'Slides the guest-room drawer out and back',
    remembers: 'drawers.guest',
  },
  {
    id: 'cupboard_laundry',
    floor: 'first', room: 'laundry', thing: 'wall cabinets', label: 'Cupboard',
    spot: [1.38, 5.10], lookAt: [0.56, 1.56, 5.10],
    box: { min: [0.20, 4.23], max: [0.58, 5.96], base: 1.43, top: 2.12 },
    move: 'look', handMove: 'reachHigh', sound: 'drawer_slide',
    changes: 'Opens and shuts the laundry cupboard door',
    remembers: 'drawers.laundry',
  },

  // ---- Batch 2: plush friends (hug -> toss -> put back) ----
  {
    id: 'plush_dumpling',
    floor: 'first', room: 'living', thing: 'rainbow dumpling', label: 'Dumpling',
    spot: [3.56, 2.92], lookAt: [3.56, 0.80, 1.98],
    box: { min: [3.25, 1.63], max: [3.95, 2.32], base: 0.43, top: 1.17 },
    move: 'talk', handMove: 'hug', sound: 'plush_squeak', pitchMul: 1.0,
    changes: 'Cycles: hug -> toss gently onto the rug -> put back on the sofa',
    remembers: 'plush.dumpling', thirdTimeNote: 'Right back on the sofa, cozy and fluffy!',
  },
  {
    id: 'plush_ginger',
    floor: 'first', room: 'kitchen', thing: 'gingerbread bear in a red hat', label: 'Ginger bear',
    spot: [8.06, 2.34], lookAt: [8.58, 0.56, 2.33],
    box: { min: [8.45, 2.16], max: [8.76, 2.50], base: 0.0, top: 0.72 },
    move: 'talk', handMove: 'hug', sound: 'plush_squeak', pitchMul: 1.22,
    changes: 'Cycles: hug -> toss playfully -> put back beside the island',
    remembers: 'plush.ginger', thirdTimeNote: 'Hat straight again!',
  },
  {
    id: 'plush_ella',
    floor: 'upper', room: 'ella', thing: 'mountain of stuffed animals', label: 'Plush pile',
    spot: [9.96, 0.38], lookAt: [11.55, 0.62, 0.44],
    box: { min: [11.24, 0.12], max: [12.12, 0.70], base: 0.0, top: 0.92 },
    move: 'talk', handMove: 'hug', sound: 'plush_squeak', pitchMul: 1.38,
    changes: 'Cycles: hug -> toss a plush onto the floor -> tuck back in the pile',
    remembers: 'plush.ella', thirdTimeNote: 'All tucked back together!',
  },

  // ---- Batch 2: books & stockings ----
  {
    id: 'books_living',
    floor: 'first', room: 'living', thing: 'white bookshelf', label: 'Books',
    spot: [1.06, 1.12], lookAt: [0.46, 0.78, 0.80],
    box: { min: [0.12, 0.47], max: [0.49, 1.13], base: 0.0, top: 1.12 },
    move: 'look', handMove: 'pull', sound: 'book_flip',
    changes: 'Slides a bright picture book out and tucks it back',
    remembers: 'books.living', thirdTimeNote: 'The pages flutter softly.',
  },
  {
    id: 'books_upperhall',
    floor: 'upper', room: 'upperhall', thing: 'white corner shelf with books', label: 'Books',
    spot: [8.30, 3.12], lookAt: [8.30, 0.86, 2.70],
    box: { min: [8.05, 2.34], max: [8.56, 2.85], base: 0.0, top: 1.18 },
    move: 'look', handMove: 'reach', sound: 'book_flip',
    changes: 'Pulls out a storybook on the hall shelf and slides it back',
    remembers: 'books.upperhall',
  },
  {
    id: 'stockings_living',
    floor: 'first', room: 'living', thing: 'mantel stockings', label: 'Stockings',
    spot: [1.06, 2.10], lookAt: [0.42, 1.18, 2.10],
    box: { min: [0.16, 1.22], max: [0.54, 2.98], base: 0.90, top: 1.38 },
    move: 'look', handMove: 'reach', sound: 'stocking_bell', pitchMul: 1.0,
    changes: 'Swings all six stockings in a wave with tiny bells',
    remembers: 'stockingCount', thirdTimeNote: 'A whole little sleigh-bell ripple!',
  },

  // ---- Batch 2: bulbs that ring on the Christmas trees (pentatonic notes!) ----
  {
    id: 'tree_living_pink',
    floor: 'first', room: 'living', thing: 'white tree with a pink glow', label: 'Ring bulbs',
    spot: [1.28, 3.45], lookAt: [0.64, 1.18, 3.57],
    box: { min: [0.22, 3.15], max: [1.06, 3.99], base: 0.0, top: 2.12 },
    move: 'look', handMove: 'reach', sound: 'tree_chime', pitchMul: 1.0,
    changes: 'Rings the ornaments and ripples warm light across the tree',
    remembers: 'treeRings.living',
  },
  {
    id: 'tree_kitchen',
    floor: 'first', room: 'kitchen', thing: 'slim white tree', label: 'Ring bulbs',
    spot: [8.30, 1.10], lookAt: [8.29, 1.12, 0.42],
    box: { min: [7.94, 0.06], max: [8.64, 0.76], base: 0.0, top: 1.92 },
    move: 'look', handMove: 'reach', sound: 'tree_chime', pitchMul: 1.125,
    changes: 'Chimes the kitchen tree baubles with a soft shimmer',
    remembers: 'treeRings.kitchen',
  },
  {
    id: 'tree_backhall',
    floor: 'first', room: 'backhall', thing: 'snowy silver tree', label: 'Ring bulbs',
    spot: [6.62, 6.32], lookAt: [6.50, 1.15, 5.72],
    box: { min: [6.22, 5.44], max: [6.78, 6.00], base: 0.0, top: 1.92 },
    move: 'look', handMove: 'reach', sound: 'tree_chime', pitchMul: 1.25,
    changes: 'Chimes the snowy silver tree baubles',
    remembers: 'treeRings.backhall',
  },
  {
    id: 'tree_dining',
    floor: 'first', room: 'dining', thing: 'the big family tree', label: 'Ring bulbs',
    spot: [9.68, 8.95], lookAt: [10.31, 1.25, 9.18],
    box: { min: [9.82, 8.69], max: [10.80, 9.67], base: 0.0, top: 2.32 },
    move: 'look', handMove: 'reachHigh', sound: 'tree_chime', pitchMul: 1.5,
    changes: 'Chimes the big family tree ornaments in a gentle chord',
    remembers: 'treeRings.dining',
  },
  {
    id: 'tree_parents',
    floor: 'upper', room: 'parents', thing: 'green tree with a star', label: 'Ring bulbs',
    spot: [0.68, 0.80], lookAt: [0.32, 1.08, 0.44],
    box: { min: [0.04, 0.14], max: [0.64, 0.74], base: 0.0, top: 1.82 },
    move: 'look', handMove: 'reach', sound: 'tree_chime', pitchMul: 1.667,
    changes: 'Chimes the ornaments on the parents’ tree',
    remembers: 'treeRings.parents',
  },
  {
    id: 'tree_ella',
    floor: 'upper', room: 'ella', thing: 'slim pink tree', label: 'Ring bulbs',
    spot: [9.56, 0.78], lookAt: [9.05, 1.08, 0.32],
    box: { min: [8.74, 0.04], max: [9.38, 0.64], base: 0.0, top: 1.72 },
    move: 'look', handMove: 'reach', sound: 'tree_chime', pitchMul: 2.0,
    changes: 'Chimes Ella’s pink tree baubles softly',
    remembers: 'treeRings.ella',
  },
  {
    id: 'tree_upperhall',
    floor: 'upper', room: 'upperhall', thing: 'small white tree', label: 'Ring bulbs',
    spot: [5.62, 4.38], lookAt: [5.09, 1.10, 5.09],
    box: { min: [4.88, 4.88], max: [5.30, 5.30], base: 0.0, top: 1.76 },
    move: 'look', handMove: 'reach', sound: 'tree_chime', pitchMul: 1.6,
    changes: 'Chimes the small white tree beside the red chair',
    remembers: 'treeRings.upperhall',
  },
  {
    id: 'tree_guest',
    floor: 'upper', room: 'guest', thing: 'a dress form as a tree, gold and pink', label: 'Ring bulbs',
    spot: [9.38, 8.70], lookAt: [8.69, 1.04, 8.86],
    box: { min: [8.38, 8.54], max: [9.00, 9.18], base: 0.0, top: 1.62 },
    move: 'look', handMove: 'reach', sound: 'tree_chime', pitchMul: 1.333,
    changes: 'Chimes the gold-and-pink guest tree',
    remembers: 'treeRings.guest',
  },

  // ---- Batch 2: pot lid, spinning office chairs, toilet lids, shoe rack, scooter ----
  {
    id: 'pot_kitchen',
    floor: 'first', room: 'kitchen', thing: 'stove', label: 'Pot lid',
    spot: [10.98, 2.30], lookAt: [11.78, 1.04, 2.30],
    box: { min: [11.46, 1.90], max: [12.14, 2.70], base: 0.85, top: 1.18 },
    move: 'look', handMove: 'lift', sound: 'pot_clink',
    changes: 'Lifts the soup pot lid with a puff of warm broth steam',
    remembers: 'potLidOpen', thirdTimeNote: 'Smells just like Grandma’s broth!',
  },
  {
    id: 'chair_table_l',
    floor: 'first', room: 'table', thing: 'office chair', label: 'Spin chair',
    spot: [5.62, 0.82], lookAt: [6.15, 0.72, 0.79],
    box: { min: [5.96, 0.58], max: [6.34, 1.00], base: 0.0, top: 1.12 },
    move: 'look', handMove: 'push', sound: 'chair_spin',
    changes: 'Gives Dad’s office chair a smooth playful spin',
    remembers: 'chairSpins.left', thirdTimeNote: 'Wheee — double spin!',
  },
  {
    id: 'chair_table_r',
    floor: 'first', room: 'table', thing: 'office chair', label: 'Spin chair',
    spot: [8.00, 1.24], lookAt: [7.71, 0.72, 0.79],
    box: { min: [7.52, 0.58], max: [7.90, 1.00], base: 0.0, top: 1.12 },
    move: 'look', handMove: 'push', sound: 'chair_spin',
    changes: 'Gives the office chair a smooth swivel spin',
    remembers: 'chairSpins.right', thirdTimeNote: 'Double spin!',
  },
  {
    id: 'toilet_down',
    floor: 'first', room: 'bathroom', thing: 'toilet', label: 'Toilet lid',
    spot: [3.38, 5.62], lookAt: [3.92, 0.56, 5.63],
    box: { min: [3.76, 5.40], max: [4.14, 5.87], base: 0.0, top: 0.78 },
    move: 'look', handMove: 'pull', sound: 'toilet_lid',
    changes: 'Flips the toilet lid open and closed',
    remembers: 'toiletLids.down',
  },
  {
    id: 'toilet_up',
    floor: 'upper', room: 'toilet', thing: 'toilet', label: 'Toilet lid',
    spot: [3.64, 4.80], lookAt: [4.18, 0.56, 4.80],
    box: { min: [4.02, 4.53], max: [4.43, 5.07], base: 0.0, top: 0.78 },
    move: 'look', handMove: 'pull', sound: 'toilet_lid',
    changes: 'Flips the toilet lid open and closed',
    remembers: 'toiletLids.up',
  },
  {
    id: 'toilet_hallbath',
    floor: 'upper', room: 'hallbath', thing: 'toilet', label: 'Toilet lid',
    spot: [10.98, 4.96], lookAt: [10.99, 0.56, 4.24],
    box: { min: [10.74, 3.88], max: [11.24, 4.59], base: 0.0, top: 0.78 },
    move: 'look', handMove: 'pull', sound: 'toilet_lid',
    changes: 'Flips the hall bathroom toilet lid open and closed',
    remembers: 'toiletLids.hallbath',
  },
  {
    id: 'shoes_laundry',
    floor: 'first', room: 'laundry', thing: 'shoe rack and coats', label: 'Shoe rack',
    spot: [1.52, 4.86], lookAt: [1.52, 0.34, 4.38],
    box: { min: [1.12, 4.20], max: [1.92, 4.48], base: 0.0, top: 0.92 },
    move: 'look', handMove: 'crouch', sound: 'shoe_tap',
    changes: 'Lines up the little shoes neatly on the rack',
    remembers: 'shoesTidy', thirdTimeNote: 'One sneaker hops crooked again!',
  },
  {
    id: 'scooter_first',
    floor: 'first', room: 'hall', thing: 'three-wheeled scooter', label: 'Scooter',
    spot: [7.36, 8.65], lookAt: [7.36, 0.68, 8.50],
    box: { min: [7.06, 8.25], max: [7.66, 8.85], base: 0.0, top: 0.86 },
    move: 'look', handMove: 'scooter', sound: 'scooter_roll',
    changes: 'Hops onto the blue-and-rose scooter to glide across the ground floor (E to hop off)',
    remembers: 'ridingScooter', thirdTimeNote: 'Zip! Mind the Christmas trees.',
  },
];

export const TOUCH_ROW_BY_ID: Record<string, TouchActionRow> = Object.fromEntries(
  HOUSE_TOUCH_ROWS.map((r) => [r.id, r]),
);

export const FRIDGE_SNACKS = ['a mandarin', 'cold milk', 'a sweet rice bite'] as const;

export type PlushStage = 'home' | 'hug' | 'tossed';

export interface HouseTouchState {
  // Batch 1
  tvOn: boolean;
  lamps: { living: boolean; parents: boolean; ella: boolean };
  stringMode: 'on' | 'off' | 'twinkle';
  tapOn: boolean;
  steamLevel: number;
  washerMode: 'off' | 'normal' | 'fast';
  fridgeOpen: boolean;
  /** She opened it herself, so the camera looks in. Not when one of the family did. */
  looksInFridge: boolean;
  looksInWasher: boolean;
  fridgeSnackIdx: number;
  truckOpen: boolean;
  fishTargetX: number;
  fishCallTimer: number;
  fishSwirlTimer: number;
  sittingOnBed: boolean;
  // Batch 2
  curtains: { table: boolean; ella: boolean };
  drawers: { parents: boolean; ella: boolean; guest: boolean; laundry: boolean };
  plush: { dumpling: PlushStage; ginger: PlushStage; ella: PlushStage };
  plushTimer: Record<string, number>;
  booksOut: { living: boolean; upperhall: boolean };
  stockingWave: number;
  treeTimers: Record<string, number>;
  potLidOpen: boolean;
  chairSpin: { left: number; right: number };
  chairVel: { left: number; right: number };
  toiletOpen: { down: boolean; up: boolean; hallbath: boolean };
  shoesTidy: boolean;
  ridingScooter: boolean;
  /** x, z and the way it looks (radians about the height). */
  scooterParked: [number, number, number];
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
    looksInFridge: true,
    looksInWasher: true,
    fridgeSnackIdx: 0,
    truckOpen: false,
    fishTargetX: 0,
    fishCallTimer: 0,
    fishSwirlTimer: 0,
    sittingOnBed: false,
    curtains: { table: false, ella: false },
    drawers: { parents: false, ella: false, guest: false, laundry: false },
    plush: { dumpling: 'home', ginger: 'home', ella: 'home' },
    plushTimer: {},
    booksOut: { living: false, upperhall: false },
    stockingWave: 0,
    treeTimers: {},
    potLidOpen: false,
    chairSpin: { left: 0, right: 0 },
    chairVel: { left: 0, right: 0 },
    toiletOpen: { down: false, up: false, hallbath: false },
    shoesTidy: true,
    ridingScooter: false,
    scooterParked: [7.36, 8.65, 0],
    counts: {},
  };
}

export interface TouchTriggerResult {
  handled: boolean;
  sound?: TouchSoundId;
  pitchMul?: number;
  handMove?: Interaction;
  lookAt?: [number, number, number];
  toast?: string;
  startDream?: boolean;
  openMirrorDraw?: boolean;
  count: number;
}

function cyclePlush(cur: PlushStage): PlushStage {
  if (cur === 'home') return 'hug';
  if (cur === 'hug') return 'tossed';
  return 'home';
}

/** Pure synchronous state transition fired within < 1 ms of pressing E / tapping! */
export function triggerHouseTouch(state: HouseTouchState, id: string, fingerLocalX = 0): TouchTriggerResult {
  const row = TOUCH_ROW_BY_ID[id];
  if (!row) return { handled: false, count: 0 };
  const count = (state.counts[id] ?? 0) + 1;
  state.counts[id] = count;
  const isThird = count % 3 === 0;
  const base = { handled: true, sound: row.sound, pitchMul: row.pitchMul, handMove: row.handMove, lookAt: row.lookAt, count };

  switch (id) {
    // ---- Batch 1 ----
    case 'tv_living':
      state.tvOn = !state.tvOn;
      return { ...base, toast: state.tvOn ? (isThird && row.thirdTimeNote ? row.thirdTimeNote : 'TV on') : 'TV off' };
    case 'lamp_living':
      state.lamps.living = !state.lamps.living;
      return { ...base, toast: state.lamps.living ? 'Lamps on' : 'Lamps off' };
    case 'lamp_string':
      if (state.stringMode === 'on') state.stringMode = isThird ? 'twinkle' : 'off';
      else if (state.stringMode === 'off') state.stringMode = 'twinkle';
      else state.stringMode = 'on';
      return {
        ...base,
        toast: state.stringMode === 'twinkle' ? (row.thirdTimeNote ?? 'Twinkle!') : state.stringMode === 'on' ? 'String lights on' : 'String lights off',
      };
    case 'lamp_parents':
      state.lamps.parents = !state.lamps.parents;
      return { ...base, toast: state.lamps.parents ? 'Bedside lamps on' : 'Bedside lamps off' };
    case 'lamp_ella':
      state.lamps.ella = !state.lamps.ella;
      return { ...base, toast: state.lamps.ella ? 'Lamp on' : 'Lamp off' };
    case 'tap_hallbath':
      state.tapOn = !state.tapOn;
      if (state.tapOn) state.steamLevel = Math.max(state.steamLevel, 0.35);
      return { ...base, toast: state.tapOn ? (isThird && row.thirdTimeNote ? row.thirdTimeNote : 'Tap running — mirror fogging up') : 'Tap off' };
    case 'mirror_hallbath':
      if (state.steamLevel < 0.25) state.steamLevel = 0.72;
      return { ...base, openMirrorDraw: true };
    case 'washer_laundry':
      if (state.washerMode === 'off') state.washerMode = 'normal';
      else if (state.washerMode === 'normal') state.washerMode = 'fast';
      else state.washerMode = 'off';
      return {
        ...base,
        toast: state.washerMode === 'fast' ? (row.thirdTimeNote ?? 'Fast spin!') : state.washerMode === 'normal' ? 'Washer spinning' : 'Washer stopped',
      };
    case 'fridge_kitchen': {
      state.fridgeOpen = !state.fridgeOpen;
      let toast = 'Fridge closed';
      if (state.fridgeOpen) {
        const snack = FRIDGE_SNACKS[state.fridgeSnackIdx % FRIDGE_SNACKS.length];
        state.fridgeSnackIdx++;
        toast = isThird && row.thirdTimeNote ? row.thirdTimeNote : `Took ${snack}`;
      }
      return { ...base, toast };
    }
    case 'truck_living':
      state.truckOpen = !state.truckOpen;
      return { ...base, toast: isThird && row.thirdTimeNote ? row.thirdTimeNote : state.truckOpen ? 'Ding! Shutter up & lights on' : 'Shutter closed' };
    case 'fish_living':
      state.fishTargetX = Math.max(-0.85, Math.min(0.85, fingerLocalX));
      state.fishCallTimer = 4.2;
      if (isThird) state.fishSwirlTimer = 2.6;
      return { ...base, toast: isThird && row.thirdTimeNote ? row.thirdTimeNote : 'Here they come!' };
    case 'bed_ella':
      if (!state.sittingOnBed) {
        state.sittingOnBed = true;
        return { ...base, toast: 'Move to hop down · press E to dream' };
      }
      state.sittingOnBed = false;
      return { ...base, startDream: true };

    // ---- Batch 2 ----
    case 'curtain_table':
      state.curtains.table = !state.curtains.table;
      return { ...base, handMove: state.curtains.table ? 'pull' : 'push', toast: state.curtains.table ? (isThird && row.thirdTimeNote ? row.thirdTimeNote : 'Curtains opened') : 'Curtains closed' };
    case 'curtain_ella':
      state.curtains.ella = !state.curtains.ella;
      return { ...base, handMove: state.curtains.ella ? 'pull' : 'push', toast: state.curtains.ella ? 'Curtains opened' : 'Curtains closed' };
    case 'drawer_parents':
      state.drawers.parents = !state.drawers.parents;
      return { ...base, handMove: state.drawers.parents ? 'pull' : 'push', toast: state.drawers.parents ? (isThird && row.thirdTimeNote ? row.thirdTimeNote : 'Drawer opened') : 'Drawer closed' };
    case 'drawer_ella':
      state.drawers.ella = !state.drawers.ella;
      return { ...base, handMove: state.drawers.ella ? 'pull' : 'push', toast: state.drawers.ella ? (isThird && row.thirdTimeNote ? row.thirdTimeNote : 'Dresser opened') : 'Dresser closed' };
    case 'drawer_guest':
      state.drawers.guest = !state.drawers.guest;
      return { ...base, handMove: state.drawers.guest ? 'pull' : 'push', toast: state.drawers.guest ? 'Drawer opened' : 'Drawer closed' };
    case 'cupboard_laundry':
      state.drawers.laundry = !state.drawers.laundry;
      return { ...base, handMove: state.drawers.laundry ? 'pull' : 'push', toast: state.drawers.laundry ? 'Cupboard opened' : 'Cupboard closed' };
    case 'plush_dumpling':
    case 'plush_ginger':
    case 'plush_ella': {
      const k = id === 'plush_dumpling' ? 'dumpling' : id === 'plush_ginger' ? 'ginger' : 'ella';
      const next = cyclePlush(state.plush[k]);
      state.plush[k] = next;
      state.plushTimer[k] = next === 'hug' ? 1.6 : next === 'tossed' ? 1.0 : 0.6;
      const handMove: Interaction = next === 'hug' ? 'hug' : next === 'tossed' ? 'toss' : 'pickup';
      const toast = next === 'hug' ? 'Big cozy hug!' : next === 'tossed' ? 'Boing! Soft landing.' : (row.thirdTimeNote ?? 'Put back!');
      return { ...base, handMove, toast };
    }
    case 'books_living':
      state.booksOut.living = !state.booksOut.living;
      return { ...base, handMove: state.booksOut.living ? 'pull' : 'push', toast: state.booksOut.living ? (isThird && row.thirdTimeNote ? row.thirdTimeNote : 'Pulled a book') : 'Tucked back' };
    case 'books_upperhall':
      state.booksOut.upperhall = !state.booksOut.upperhall;
      return { ...base, handMove: state.booksOut.upperhall ? 'pull' : 'push', toast: state.booksOut.upperhall ? 'Pulled a storybook' : 'Tucked back' };
    case 'stockings_living':
      state.stockingWave = 2.6;
      return { ...base, toast: isThird && row.thirdTimeNote ? row.thirdTimeNote : 'Jingle!' };
    case 'tree_living_pink':
    case 'tree_kitchen':
    case 'tree_backhall':
    case 'tree_dining':
    case 'tree_parents':
    case 'tree_ella':
    case 'tree_guest':
    case 'tree_upperhall':
      state.treeTimers[id] = 2.8;
      return { ...base, toast: 'Ding-a-ling!' };
    case 'pot_kitchen':
      state.potLidOpen = !state.potLidOpen;
      return { ...base, handMove: state.potLidOpen ? 'lift' : 'push', toast: state.potLidOpen ? (isThird && row.thirdTimeNote ? row.thirdTimeNote : 'Steam rises!') : 'Lid back on' };
    case 'chair_table_l':
      state.chairVel.left = isThird ? 15.0 : 8.5;
      return { ...base, toast: isThird && row.thirdTimeNote ? row.thirdTimeNote : 'Swivel!' };
    case 'chair_table_r':
      state.chairVel.right = isThird ? -15.0 : -8.5;
      return { ...base, toast: isThird && row.thirdTimeNote ? row.thirdTimeNote : 'Swivel!' };
    case 'toilet_down':
      state.toiletOpen.down = !state.toiletOpen.down;
      return { ...base, handMove: state.toiletOpen.down ? 'pull' : 'push', toast: state.toiletOpen.down ? 'Lid up' : 'Lid down' };
    case 'toilet_up':
      state.toiletOpen.up = !state.toiletOpen.up;
      return { ...base, handMove: state.toiletOpen.up ? 'pull' : 'push', toast: state.toiletOpen.up ? 'Lid up' : 'Lid down' };
    case 'toilet_hallbath':
      state.toiletOpen.hallbath = !state.toiletOpen.hallbath;
      return { ...base, handMove: state.toiletOpen.hallbath ? 'pull' : 'push', toast: state.toiletOpen.hallbath ? 'Lid up' : 'Lid down' };
    case 'shoes_laundry':
      state.shoesTidy = !state.shoesTidy;
      return { ...base, toast: state.shoesTidy ? 'Shoes lined up!' : (row.thirdTimeNote ?? 'One sneaker crooked!') };
    case 'scooter_first':
      state.ridingScooter = !state.ridingScooter;
      return { ...base, toast: state.ridingScooter ? (isThird && row.thirdTimeNote ? row.thirdTimeNote : 'Scooter on! Off to the driveway?') : 'Scooter parked' };
    default:
      return { handled: false, count };
  }
}

export function stepHouseTouchState(state: HouseTouchState, dt: number) {
  if (state.tapOn) state.steamLevel = Math.min(1, state.steamLevel + dt * 0.22);
  else state.steamLevel = Math.max(0, state.steamLevel - dt * 0.04);
  if (state.fishCallTimer > 0) state.fishCallTimer = Math.max(0, state.fishCallTimer - dt);
  if (state.fishSwirlTimer > 0) state.fishSwirlTimer = Math.max(0, state.fishSwirlTimer - dt);
  if (state.stockingWave > 0) state.stockingWave = Math.max(0, state.stockingWave - dt);
  for (const k of Object.keys(state.treeTimers)) {
    state.treeTimers[k] = Math.max(0, state.treeTimers[k] - dt);
  }
  for (const k of Object.keys(state.plushTimer)) {
    state.plushTimer[k] = Math.max(0, state.plushTimer[k] - dt);
  }
  for (const side of ['left', 'right'] as const) {
    if (Math.abs(state.chairVel[side]) > 0.02) {
      state.chairSpin[side] += state.chairVel[side] * dt;
      state.chairVel[side] *= Math.max(0, 1 - dt * 1.9);
    } else {
      state.chairVel[side] = 0;
    }
  }
}

/** Find nearest touch row within `maxDist` (never through a wall!). */
export function findNearestTouchRow(
  x: number,
  z: number,
  floor: HouseFloorId,
  wallBlocked: (ax: number, az: number, bx: number, bz: number, f: HouseFloorId) => boolean,
  maxDist = 1.65,
  scooterAt?: readonly number[],
  rows: readonly TouchActionRow[] = HOUSE_TOUCH_ROWS,
): TouchActionRow | null {
  let best: TouchActionRow | null = null;
  let bestD = maxDist;
  for (const row of rows) {
    if (row.floor !== floor) continue;
    const sx = row.id === 'scooter_first' && scooterAt ? scooterAt[0] : row.spot[0];
    const sz = row.id === 'scooter_first' && scooterAt ? scooterAt[1] : row.spot[1];
    const cx = row.id === 'scooter_first' && scooterAt ? scooterAt[0] : (row.box.min[0] + row.box.max[0]) * 0.5;
    const cz = row.id === 'scooter_first' && scooterAt ? scooterAt[1] : (row.box.min[1] + row.box.max[1]) * 0.5;
    const d = Math.min(Math.hypot(sx - x, sz - z), Math.hypot(cx - x, cz - z));
    if (d <= bestD && !wallBlocked(x, z, sx, sz, floor)) {
      bestD = d;
      best = row;
    }
  }
  return best;
}
