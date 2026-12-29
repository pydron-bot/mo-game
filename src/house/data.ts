/**
 * Measured two-floor house data loader (`src/house/data.ts`, Job 214).
 * Reads `docs/house.json` DIRECTLY — never traced by eye, never duplicated coordinates!
 * ZERO DOM, Three.js, or Node imports.
 */
import rawHouse from '../../docs/house.json';
import { HERO_NAME } from '../shell/words';

export type HouseFloorId = 'first' | 'upper';

export interface HouseOpening {
  kind: 'window' | 'door' | 'open' | 'glassdoor' | 'sidelight' | 'garagedoor' | 'rail' | 'slidingdoor' | 'lockeddoor';
  from: number;
  to: number;
}

export interface HouseWall {
  from: [number, number];
  to: [number, number];
  openings: HouseOpening[];
}

export interface HouseRoom {
  id: string;
  name: string;
  floor: string;
  outline: Array<[number, number]>;
  walls: string;
  accent: { side: string; color: string } | null;
}

export interface HouseThing {
  room: string;
  name: string;
  min: [number, number];
  max: [number, number];
  base: number;
  top: number;
  color: string;
  /** The side with the doors, screen, seat or opening. Two values: one half each way. */
  faces?: string | string[];
}

export interface HouseTree {
  room: string;
  name: string;
  at: [number, number];
  height: number;
  color: string;
}

export interface HouseStairs {
  width: number;
  lower: { min: [number, number]; max: [number, number]; up: string; steps: number };
  landing: { min: [number, number]; max: [number, number]; height: number };
  upper: { min: [number, number]; max: [number, number]; up: string; steps: number };
}

export interface HouseFloorData {
  rooms: HouseRoom[];
  walls: HouseWall[];
  railings?: Array<{ from: [number, number]; to: [number, number] }>;
  things: HouseThing[];
  trees: HouseTree[];
  stairs: HouseStairs;
}

export interface HouseJson {
  about: string;
  story: number;
  ceiling: number;
  wall: number;
  outerWall: number;
  doorHeight: number;
  first: HouseFloorData;
  upper: HouseFloorData;
  outside: {
    porch: { min: [number, number]; max: [number, number] };
    driveway: { min: [number, number]; max: [number, number] };
    frontTree: { at: [number, number]; ring: number; height: number };
    herbs: { min: [number, number]; max: [number, number]; height: number };
    backTrees: string;
    backSteps: string;
    frontWindows: string;
  };
}

export const HOUSE_DATA = rawHouse as unknown as HouseJson;

export type HouseActionKind =
  | 'inspect'
  | 'memory'
  | 'fridge'
  | 'winter_list'
  | 'mirror_tones'
  | 'hat_paint'
  | 'toy_pick'
  | 'putt'
  | 'karaoke'
  | 'bed'
  | 'word_door'
  | 'notebook';

export interface HouseInteractive {
  id: string;
  floor: HouseFloorId;
  room: string;
  label: string;
  x: number;
  z: number;
  kind: HouseActionKind;
  /** Test lines per day (1..3); Grandma is NEVER in the house — only reminded via memory objects! */
  dayLines: [string, string, string];
  afterDreamLine: string;
  learnWord?: string;
  memoryId?: string;
  wordDoorId?: string;
}

/** 26 cozy interactive objects anchored inside the measured rooms of `docs/house.json`. */
export const HOUSE_INTERACTIVES: readonly HouseInteractive[] = [
  // First floor
  {
    id: 'front_mirrors', floor: 'first', room: 'hall', label: 'Clover mirrors',
    x: 6.55, z: 7.1, kind: 'inspect',
    dayLines: ['Five gold-framed clover mirrors catch the winter hall light.', 'One frame is tilted a hair. She straightens it without thinking.', 'A faint gold gleam flickers half a beat late in the top glass.'],
    afterDreamLine: 'The mirror remembers the song from the pond.',
  },
  {
    id: 'christmas_photo', floor: 'first', room: 'hall', label: 'Last Christmas, a photo',
    x: 6.52, z: 8.05, kind: 'memory', memoryId: 'christmas_pot_1',
    dayLines: ['Grandma and Ella, both blurry, both laughing. Mom took it without looking.', 'Ella knows what the kitchen smelled like that day. She taps the frame: once, twice, then the quick one.', 'One year ago. Ella still had the other tooth.'],
    afterDreamLine: 'The beat of the dream came right out of this picture.',
  },
  {
    id: 'hall_clock', floor: 'first', room: 'backhall', label: 'Curled round clock',
    x: 4.95, z: 4.95, kind: 'inspect',
    dayLines: ['Tick-tock in the quiet back hall beside the bathroom.', 'Its brass minute hand glints in the silver tree light.', 'Almost Christmas Eve.'],
    afterDreamLine: 'In the classroom dream this clock has no hands.',
  },
  {
    id: 'dining_altar', floor: 'first', room: 'dining', label: 'Home altar',
    x: 8.92, z: 9.25, kind: 'inspect',
    dayLines: ['A quiet corner: a crucifix above, Our Lady of La Vang, and Grandpa’s photograph below.', 'A fresh candle glow waits softly beside the frame.', 'Peaceful and still before bed.'],
    afterDreamLine: 'Someone stands beside you in the quiet.',
  },
  {
    id: 'family_tree', floor: 'first', room: 'dining', label: 'Family Christmas tree',
    x: 10.31, z: 8.85, kind: 'inspect',
    dayLines: ['Every ornament has a year. She counted all thirty-four yesterday.', 'One silver bell hangs on a blue thread.', 'The star at the top warms the red wall.'],
    afterDreamLine: 'Gold light starts creeping across the red wall when night falls.',
    learnWord: 'den',
  },
  {
    id: 'dining_cabinet', floor: 'first', room: 'dining', label: 'Glass plate cabinet',
    x: 10.85, z: 5.58, kind: 'inspect',
    dayLines: ['The good plates stacked neatly behind frosted glass.', 'Blue lotus bowls wait for Christmas dinner.', 'A faint chime rings if you walk fast past the shelf.'],
    afterDreamLine: 'Safe and whole, untouched by any dream.',
  },
  {
    id: 'kitchen_fridge', floor: 'first', room: 'kitchen', label: 'Fridge magnets',
    x: 10.0, z: 3.92, kind: 'fridge',
    dayLines: ['Letter magnets — with the Vietnamese accents on magnets of their own! Spell a word.', 'Drawings pinned beside the handle. One new word fills Grandma’s line.', 'Almost enough words for Christmas morning.'],
    afterDreamLine: 'Every word spelled here glows inside the dream.',
  },
  {
    id: 'kitchen_pot', floor: 'first', room: 'kitchen', label: 'Warm soup pot',
    x: 11.15, z: 2.30, kind: 'memory', memoryId: 'christmas_pot_1',
    dayLines: ['The smell of broth rises off the stove — just like Grandma’s kitchen last Christmas.', 'Same warm steam, same gentle rhythm.', 'One more memory before bed.'],
    afterDreamLine: 'Grandma’s spoon is still the beat of Level 1.',
    learnWord: 'nuoc',
  },
  {
    id: 'kitchen_bear', floor: 'first', room: 'kitchen', label: 'Gingerbread bear',
    x: 8.62, z: 2.58, kind: 'inspect',
    dayLines: ['A cheerful gingerbread bear in a red felt hat guards the island.', 'He smells faintly of cinnamon.', 'He’s wearing a tiny extra bow today.'],
    afterDreamLine: 'Still standing guard after the dream.',
  },
  {
    id: 'winter_list_door', floor: 'first', room: 'table', label: 'Winter list (10 items)',
    x: 6.85, z: 3.38, kind: 'winter_list',
    dayLines: ['Ten small Christmas things to tick off before bed.', 'Each checked item carries a tiny kindness into the dream.', 'Almost finished before Christmas!'],
    afterDreamLine: 'Ticked items brighten the street lights at night.',
  },
  {
    id: 'family_table_desk', floor: 'first', room: 'table', label: 'Spelling test (98)',
    x: 6.92, z: 2.15, kind: 'inspect',
    dayLines: ['98 circled in red beside Mom’s glowing laptop screen. She slides a small drawing underneath.', 'Her drawing is still leaning neatly beneath the screen.', 'Dad left a sticky note: “Nice handwriting!”'],
    afterDreamLine: 'The other two points never made her any smaller.',
  },
  {
    id: 'fish_tanks', floor: 'first', room: 'living', label: 'Two fish tanks',
    x: 5.25, z: 0.72, kind: 'inspect',
    dayLines: ['Blue water hums softly. Four tiny fish drift in neat lines.', 'Bubbles tap a calm steady beat against the glass.', 'Warm blue light shines over the floor.'],
    afterDreamLine: 'Reminds her of the quiet moon pond.',
    learnWord: 'xanh',
  },
  {
    id: 'snack_truck', floor: 'first', room: 'living', label: 'Pink snack truck',
    x: 4.65, z: 2.30, kind: 'karaoke',
    dayLines: ['Big enough to sit inside! Tap along to the song on the 108 BPM beat.', 'Karaoke mic plugged in beside the window.', 'A cheerful song before heading upstairs.'],
    afterDreamLine: 'A pink snack truck rolls past the lanterns in Level 2.',
    learnWord: 'hong',
  },
  {
    id: 'living_tv', floor: 'first', room: 'living', label: 'The Geckos on TV',
    x: 2.55, z: 3.55, kind: 'inspect',
    dayLines: ['Two green geckos slip off a mango on screen. She bursts out laughing.', 'Same joke, still funny the fifth time.', 'Paused with a tiny gecko mid-leap.'],
    afterDreamLine: 'Two jokes for every blow.',
  },
  {
    id: 'fireplace_mantel', floor: 'first', room: 'living', label: 'Fireplace & stockings',
    x: 0.96, z: 2.10, kind: 'inspect',
    dayLines: ['Four plain white stockings under a silver-and-gold wreath. No names stitched on.', 'Soft crackling light across the rug.', 'The mantel smells faintly of pine.'],
    afterDreamLine: 'Warm embers still waiting downstairs.',
  },
  {
    id: 'down_bath_soap', floor: 'first', room: 'bathroom', label: 'Rose soap dish',
    x: 2.65, z: 5.75, kind: 'inspect',
    dayLines: ['Fancy rose-shaped guest soap. Nobody dares touch it.', 'Nana actually used one yesterday and everybody gasped.', 'Still smells like roses.'],
    afterDreamLine: 'One soap rose turned up inside the dream pond.',
  },
  {
    id: 'laundry_scooter', floor: 'first', room: 'laundry', label: 'Kick scooter & washer',
    x: 1.38, z: 5.15, kind: 'inspect',
    dayLines: ['Her kick scooter leans beside the garage door. Try a lap round the hall-dining-kitchen ring!', 'When the house gets too loud, sitting by the humming washer makes it calm.', 'Ready for the scooter lap record.'],
    afterDreamLine: 'The garage door opens onto Level 4’s glowing headlights.',
  },
  {
    id: 'backyard_putt', floor: 'first', room: 'table', label: 'Backyard putt & herbs',
    x: 6.2, z: -0.35, kind: 'putt',
    dayLines: ['Paps’ putter and a warm coffee cup on the frosty back steps. Putt into the mug!', 'Frost sparkles along Mom’s herb bed.', 'One more clean putt before evening.'],
    afterDreamLine: 'Fore! Clean wooden tock echoes in the dream.',
  },
  // Upper floor
  {
    id: 'upstairs_chair', floor: 'upper', room: 'upperhall', label: 'Red velvet chair',
    x: 5.15, z: 4.65, kind: 'inspect',
    dayLines: ['Teddy bears tucked neatly along the velvet arm.', 'From here you can peek through the dark railing at the tree below.', 'Quiet spot when the evening gets busy.'],
    afterDreamLine: 'Still cozy after waking up.',
  },
  {
    id: 'word_door_hall', floor: 'upper', room: 'upperhall', label: 'Word note on door',
    x: 8.62, z: 3.10, kind: 'word_door', wordDoorId: 'mo',
    dayLines: ['A note taped outside her room asks for the word “open” (mở).', 'Spell or draw mở to unlatch the little ribbon seal.', 'The ribbon flutters gently when solved.'],
    afterDreamLine: 'Unlocked with her own word!',
    learnWord: 'mo',
  },
  {
    id: 'hallbath_mirror', floor: 'upper', room: 'hallbath', label: 'Steamed bathroom mirror',
    x: 10.05, z: 4.70, kind: 'mirror_tones',
    dayLines: ['Steam fogs the mirror. Draw the six Vietnamese tone strokes with your finger — no score to lose.', 'Practice the falling, rising, and dipping melodies with the đàn bầu.', 'Every stroke glows softly when she remembers it.'],
    afterDreamLine: 'The glowing tone marks follow her into the dream.',
  },
  {
    id: 'ella_bed', floor: 'upper', room: 'ella', label: 'Go to bed (Start dream)',
    x: 10.35, z: 1.45, kind: 'bed',
    dayLines: ['Pink blankets turned down. The leaf hat waits by the pillow — ready to dream.', 'Rain taps gently outside the ruffled curtains.', 'One thin gold line waits beneath the quilt.'],
    afterDreamLine: 'Back to sleep whenever you’re ready.',
  },
  {
    id: 'ella_hat', floor: 'upper', room: 'ella', label: 'Paint the leaf hat',
    x: 10.65, z: 0.72, kind: 'hat_paint',
    dayLines: ['A thick brush and a few bright colors to paint her conical hat.', 'Her own painted pattern rides on the real hat tonight!', 'Touch up the pink and gold rim.'],
    afterDreamLine: 'Painted stripes still shimmer after waking.',
  },
  {
    id: 'ella_toys', floor: 'upper', room: 'ella', label: 'Mountain of plushies',
    x: 11.15, z: 0.85, kind: 'toy_pick',
    dayLines: ['It looks like a pile, yet she knows every single name. Pick one to bring tonight!', 'The chosen plush waits right beside her pillow.', 'Ready for Christmas Eve.'],
    afterDreamLine: 'Your chosen friend stayed close all night.',
    learnWord: 'trau',
  },
  {
    id: 'ella_notebook', floor: 'upper', room: 'ella', label: 'Picture Dictionary',
    x: 9.25, z: 1.25, kind: 'notebook',
    dayLines: ['Every Vietnamese word Ella found, drawn beside its tone melody.', 'Open anytime from the house HUD too.', 'Almost ready to understand Grandma’s whole sentence.'],
    afterDreamLine: 'New words stay ink-bright forever.',
  },
  {
    id: 'parents_photos', floor: 'upper', room: 'parents', label: 'Grandpa photo drawer',
    x: 3.72, z: 1.85, kind: 'inspect',
    dayLines: ['Mom opens the drawer one notch further. She tells a quiet story about Grandpa’s laugh.', 'A warm worn handkerchief sits folded under the sepia card.', 'Someone beside you, always.'],
    afterDreamLine: 'Fills in Someone Beside Me inside the dream.',
    learnWord: 'thuong',
  },
  {
    id: 'guest_wrapping', floor: 'upper', room: 'guest', label: 'Grandma’s gift wrap',
    x: 9.35, z: 7.45, kind: 'inspect',
    dayLines: ['Gold and pink dress-form tree glowing beside wrapping rolls and gift bags.', `A blank card waiting for ${HERO_NAME} to write one more Vietnamese word.`, 'Almost tied with the big pink bow.'],
    afterDreamLine: 'Ready for Christmas morning.',
    learnWord: 'ba_grandma',
  },
];

/** Exact 10-item winter list on the closet door beside the family table (`docs/house.md`). */
export const WINTER_LIST_ITEMS: ReadonlyArray<{ id: string; label: string; reward: string }> = [
  { id: 'cocoa', label: 'Warm mug of cocoa', reward: 'Extra cozy heal' },
  { id: 'star', label: 'Fold a paper star', reward: 'Brighter street light' },
  { id: 'draw', label: 'Slide a drawing under Mom’s screen', reward: 'Gold line shimmer' },
  { id: 'fish', label: 'Feed the four fish', reward: 'Calm ripples' },
  { id: 'stockings', label: 'Straighten all four stockings', reward: 'Even footing' },
  { id: 'soap', label: 'Admire (don’t crush) the rose soap', reward: 'Sweet breeze' },
  { id: 'animals', label: 'Line up the bath animals', reward: 'Sharp noticing' },
  { id: 'slippers', label: 'Push Mom & Dad’s slippers closer', reward: 'Warm heart' },
  { id: 'ribbon', label: 'Pick tomorrow’s hair ribbon', reward: 'Pink ribbon swing' },
  { id: 'word', label: 'Learn one Vietnamese word', reward: 'Closer to Grandma' },
];
