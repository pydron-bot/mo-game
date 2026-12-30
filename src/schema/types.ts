/**
 * Pure Studio-compatible document schema for Mơ (`mo-game/src/schema/`).
 * ZERO DOM, Three.js, or Node imports — imported identically by the game runtime,
 * Vitest rules tests, and Fresnel Studio editors.
 *
 * Follows `fresnel-manifest-v1` conventions (`docs/roadmap/studio-project.md`):
 * documents live in `game/` as readable sorted-key JSON files referenced by ID (`ref:<kind>:<id>`).
 */
import type { EnemyKind, GiftId, RoomKind, RoomProp, WeaponId } from '../rules/types';

export const MO_SCHEMA_VERSION = 1 as const;

export const MO_DOC_KINDS = {
  level: 'mo-level',
  piece: 'mo-piece',
  enemy: 'mo-enemy',
  weapon: 'mo-weapon',
  gift: 'mo-gift',
  words: 'mo-words',
} as const;

export type MoDocKind = (typeof MO_DOC_KINDS)[keyof typeof MO_DOC_KINDS];

export type AnchorSlot =
  | 'north_center'
  | 'nw_corner'
  | 'ne_corner'
  | 'sw_corner'
  | 'se_corner'
  | 'west_mid'
  | 'east_mid'
  | 'south_center'
  | 'nw_inner'
  | 'ne_inner';

/** Canonical color semantics (owner update: pink & blue are Ella's; vermilion + gold = danger). */
export const MO_PALETTE = {
  groundBlack: '#0c0806',
  ellaPink: '#e56c9c',
  ellaPinkDeep: '#b24572',
  ellaBlue: '#4a92d8',
  ellaBlueDeep: '#275382',
  goldLight: '#f4c44e',
  goldSoft: '#f6d887',
  dangerVermilion: '#c93322',
  dangerEdge: '#f4c44e',
  eggshell: '#f2ead8',
  muted: '#b8ac96',
} as const;

export const MO_DOC_LIMITS = {
  minLightTelegraphSec: 0.45,
  minHeavyTelegraphSec: 0.80,
  minGapMeters: 2.5,
  minRoomHalfW: 8,
  maxRoomHalfW: 30,
  minRoomHalfH: 6,
  maxRoomHalfH: 20,
  minEnemyHp: 1,
  maxEnemyHp: 20_000,
  minWaveEnemies: 1,
  maxWaveEnemies: 10,
  maxChorusSec: 8,
  minPieceCount: 0,
  maxPieceCount: 10,
} as const;

export interface LevelMoodColors {
  background: string;
  fog: string;
  ambient: string;
  key: string;
  rim: string;
}

export interface LevelDoc {
  version: typeof MO_SCHEMA_VERSION;
  id: RoomKind;
  label: string;
  subtitle: string;
  fight: boolean;
  halfW: number;
  halfH: number;
  pieceCountMin: number;
  pieceCountMax: number;
  /** Document IDs or logical piece IDs drawn from `RoomPieceDoc`. */
  pieceIds: string[];
  /** Room-entry spawn offset relative to center. */
  startX: number;
  startZ: number;
  /** Optional wave override table (`EnemyKind[][]`). */
  waves: EnemyKind[][];
  stage?: import('../rules/staging').Staging;
  weatherStrength?: number;
  wind?: number;
  weather: 'clear' | 'rain' | 'steam' | 'chalk';
  mood: LevelMoodColors;
  musicId: string;
  /** Optional for projects saved before per-level cue editing. */
  musicCues?: import('../rules/song').WorldTrack;
  introLine: string;
}

export interface PieceObstacleSpec {
  x: number;
  z: number;
  hw: number;
  hh: number;
  kind: 'block' | 'desk' | 'steam' | 'fire' | 'awning';
  hp?: number;
}

export interface RoomPieceDoc {
  version: typeof MO_SCHEMA_VERSION;
  id: string;
  label: string;
  rooms: RoomKind[];
  slots: AnchorSlot[];
  obstacles: PieceObstacleSpec[];
  props: RoomProp[];
  pickup?: {
    kind: 'health' | 'memory';
    dx: number;
    dz: number;
    note: string;
  };
}

export interface EnemyDoc {
  version: typeof MO_SCHEMA_VERSION;
  id: EnemyKind;
  label: string;
  vietnameseName?: string;
  hp: number;
  reviveHp: number;
  speed: number;
  radius: number;
  attackRange: number;
  telegraphSec: number;
  heavy: boolean;
  damage: number;
  cooldownSec: number;
  /** Secondary telegraph for Mirror Girl (heavy slam). */
  heavyTelegraphSec?: number;
  modelRef: string;
  aiStyle: 'swarm_scatter' | 'sweep_mark' | 'grid_stamp' | 'mirror_dance';
}

export interface WeaponChorusSpec {
  durationSec: number;
  beats: number;
  damagePerBeat: number;
  radius: number;
  cameraSweep: boolean;
}

export interface WeaponDoc {
  version: typeof MO_SCHEMA_VERSION;
  id: WeaponId;
  label: string;
  vietnameseName: string;
  swingDurationSec: number;
  comboWindowSec: number;
  range: number;
  arcRad: number;
  damage: [number, number, number];
  sweepRange: number;
  sweepDamage: number;
  knockback: number;
  speed: number;
  cooldownSec: number;
  /** Colors used when Ella draws the weapon out of light (gold line -> leaf fill). */
  lineColor: string;
  glowColor: string;
  fillColor: string;
  chorus: WeaponChorusSpec;
}

export interface GiftDoc {
  version: typeof MO_SCHEMA_VERSION;
  id: GiftId;
  from: string;
  name: string;
  short: string;
  params: Record<string, number>;
}

/** Vietnamese tone categories (for Job 215 drawing & đàn bầu glide). */
export type ViTone = 'ngang' | 'huyen' | 'sac' | 'hoi' | 'nga' | 'nang';

export interface LearnWordDoc {
  id: string;
  vi: string;
  en: string;
  tone: ViTone;
  /** Simplified pitch/stroke path `[x01, y01]` (y=0 low, y=1 high) for tone drawing & đàn bầu glide. */
  contour: Array<[number, number]>;
  foundAt: string;
  neededAt: string;
  /** Days until the word gently returns in home/dream dialogue. */
  returnDays: number[];
  pictureHint: string;
  draft: boolean;
}

/**
 * Each spoken/written line stores complete Vietnamese text plus per-part English meanings
 * gated by `learnWord` (unknown words show as gaps until learned, then fill everywhere).
 */
export interface DialoguePart {
  vi: string;
  en: string;
  /** If set, player only sees `en` once this word ID has been learned (otherwise shown as a gap). */
  learnWord?: string;
}

export interface DialogueLineDoc {
  id: string;
  speaker: string;
  vi: string;
  parts: DialoguePart[];
  /** Draft lines must be reviewed by a fluent Vietnamese-American reader before release. */
  draft: boolean;
  noteForReader: string;
}

export interface WordsDoc {
  version: typeof MO_SCHEMA_VERSION;
  /** Single centralized hero name so renaming stays a one-line document edit. */
  heroName: string;
  heroAge: number;
  /** Height target in meters (8-year-old Ella ≈ 1.28 m). */
  heroHeightMeters: number;
  /** Kept unchanged until owner decides whether Ella also has a Vietnamese name. */
  rollCallNameStages: string[];
  /** Simple UI labels (large letters, child-friendly). */
  ui: Record<string, string>;
  /** Words to learn naturally in home & dream (Job 215). */
  learnWords: LearnWordDoc[];
  /** Story & family lines using per-part gap-filling format. */
  lines: DialogueLineDoc[];
}

export interface MoProjectBundle {
  levels: LevelDoc[];
  pieces: RoomPieceDoc[];
  enemies: EnemyDoc[];
  weapons: WeaponDoc[];
  gifts: GiftDoc[];
  words: WordsDoc;
}
