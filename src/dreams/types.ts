/**
 * Pure data schema for Mơ's story dreams (Job 266).
 * ZERO Three.js imports: safe for unit tests, Studio authoring, and saves.
 */

export type DreamStepKind = 'film' | 'walk' | 'listen' | 'sort' | 'join' | 'draw' | 'fold' | 'say';

/** Progressive gentle help: looks there at 20 s, gold line at 45 s, offer to complete at 90 s. */
export type DreamHintStage = 'none' | 'look' | 'gold_line' | 'offer_help';

export const HINT_LOOK_SEC = 20;
export const HINT_GOLD_LINE_SEC = 45;
export const HINT_OFFER_HELP_SEC = 90;

export interface DreamStepBase {
  readonly id: string;
  readonly kind: DreamStepKind;
  readonly title: string;
  /** Short poetic line shown for still films or step entry (English default). */
  readonly line?: string;
}

export interface FilmStep extends DreamStepBase {
  readonly kind: 'film';
  readonly caption: string;
  /** Suggested hold time before the round button pulses (seconds). */
  readonly holdSec: number;
  /** Optional scene backdrop tint hex (e.g. '#10203a'). */
  readonly backdropHex?: string;
  /** If true, the player's drawn puppet hops into this still film. */
  readonly showPuppet?: boolean;
}

export interface WalkStep extends DreamStepBase {
  readonly kind: 'walk';
  readonly targetX: number;
  readonly targetZ: number;
  readonly radius: number;
}

export interface LilyLeafDef {
  readonly id: number;
  readonly x: number;
  readonly z: number;
  readonly radius: number;
  /** Musical frequency (Hz) on the pond's pentatonic scale. */
  readonly noteHz: number;
}

export interface ListenStep extends DreamStepBase {
  readonly kind: 'listen';
  readonly leaves: readonly LilyLeafDef[];
  /** Ordered sequence of right leaf IDs matching the spoon rhythm `tap · tap · · tap`. */
  readonly sequence: readonly number[];
  /** Beat offsets in the loop (e.g. `[0, 1, 3]` for `tap · tap · · tap`). */
  readonly rhythmBeats: readonly number[];
  readonly tempoBpm: number;
}

export interface SortStep extends DreamStepBase {
  readonly kind: 'sort';
  readonly bins: readonly string[];
  readonly items: readonly { readonly id: string; readonly bin: string }[];
}

export interface MoonPieceDef {
  readonly id: number;
  readonly startX: number;
  readonly startZ: number;
  readonly startAngle: number;
  readonly targetX: number;
  readonly targetZ: number;
  readonly targetAngle: number;
}

export interface JoinStep extends DreamStepBase {
  readonly kind: 'join';
  readonly pieces: readonly MoonPieceDef[];
  readonly snapDistance: number;
  readonly snapAngleRad: number;
  /** Distance within which a dragged piece gently turns itself toward its true angle so one finger is enough. */
  readonly autoAlignDistance: number;
}

export interface DrawStep extends DreamStepBase {
  readonly kind: 'draw';
  readonly prompt: string;
  readonly saveToFridge: boolean;
}

export interface FoldStep extends DreamStepBase {
  readonly kind: 'fold';
  readonly foldCount: number;
}

export interface SayStep extends DreamStepBase {
  readonly kind: 'say';
  readonly line: string;
}

export type DreamStep =
  | FilmStep
  | WalkStep
  | ListenStep
  | SortStep
  | JoinStep
  | DrawStep
  | FoldStep
  | SayStep;

export interface DreamDocument {
  readonly version: 1;
  readonly id: string;
  readonly title: string;
  readonly steps: readonly DreamStep[];
}

export interface DrawingPoint {
  readonly x: number;
  readonly y: number;
}

export interface FridgeDrawingV1 {
  readonly version: 1;
  readonly id: string;
  readonly dreamId: string;
  readonly strokes: readonly (readonly DrawingPoint[])[];
  readonly createdAt: string;
}

export interface DreamSaveV1 {
  readonly version: 1;
  readonly dreamId: string;
  readonly stepIndex: number;
  readonly completedStepIds: readonly string[];
  readonly savedAt: string;
}
