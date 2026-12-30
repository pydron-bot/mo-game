/**
 * Dream 1: The Moon Pond (Job 267 — pure data & pure puzzle rules, zero Three.js).
 *
 * Steps:
 *   0. `opening` (film): held still frame + single line of text (placeholder for Studio Job 113 film).
 *   1. `leaves`  (listen + walk): 6 humming lily leaves, spoon rhythm `tap · tap · · tap`, wobble + frog glare on wrong leaf, never resets.
 *   2. `moon`    (join): 5 floating gold-veined moon shards; auto-turns when near so one finger is enough; each snap lights 20% of the pond.
 *   3. `puppet`  (draw): any drawing is right, even one dot; kept for the refrigerator at home.
 *   4. `ending`  (film): held still frame featuring the drawn puppet hopping in the water + closing line.
 */
import type {
  DreamDocument,
  DrawingPoint,
  FridgeDrawingV1,
  JoinStep,
  ListenStep,
} from './types';

export const FRIDGE_DRAWINGS_KEY = 'mo.fridgeDrawings.v1';

export const MOON_POND_DREAM: DreamDocument = {
  version: 1,
  id: 'pond',
  title: 'The Moon Pond',
  steps: [
    {
      id: 'opening',
      kind: 'film',
      title: 'The Moon Pond',
      caption: 'The pond kept pieces of the moon.',
      holdSec: 2.0,
      backdropHex: '#0d192b',
    },
    {
      id: 'leaves',
      kind: 'listen',
      title: 'The Leaves',
      line: 'Listen to the spoon: tap · tap · · tap.',
      rhythmBeats: [0, 1, 3],
      tempoBpm: 92,
      leaves: [
        { id: 0, x: -2.4, z: 1.5, radius: 0.72, noteHz: 523.25 }, // C5 (wrong)
        { id: 1, x: -1.3, z: 0.7, radius: 0.76, noteHz: 587.33 }, // D5 (step 1)
        { id: 2, x: 0.2, z: 1.3, radius: 0.70, noteHz: 659.25 },  // E5 (wrong)
        { id: 3, x: 0.3, z: -0.2, radius: 0.78, noteHz: 783.99 }, // G5 (step 2)
        { id: 4, x: 1.9, z: 0.6, radius: 0.70, noteHz: 880.0 },   // A5 (wrong)
        { id: 5, x: 1.5, z: -1.2, radius: 0.80, noteHz: 1046.5 }, // C6 (step 3)
      ],
      sequence: [1, 3, 5],
    },
    {
      id: 'moon',
      kind: 'join',
      title: 'The Moon',
      line: 'Bring the five pieces together.',
      snapDistance: 0.48,
      snapAngleRad: 0.38,
      autoAlignDistance: 0.95,
      pieces: [
        { id: 0, startX: -2.2, startZ: 0.9, startAngle: 0.55, targetX: 0.0, targetZ: -0.9, targetAngle: 0 },
        { id: 1, startX: 2.1, startZ: 0.8, startAngle: -0.62, targetX: 0.78, targetZ: -0.28, targetAngle: 0 },
        { id: 2, startX: -1.6, startZ: -1.4, startAngle: 0.78, targetX: 0.48, targetZ: 0.62, targetAngle: 0 },
        { id: 3, startX: 1.9, startZ: -1.5, startAngle: -0.45, targetX: -0.48, targetZ: 0.62, targetAngle: 0 },
        { id: 4, startX: 0.1, startZ: 1.8, startAngle: 0.88, targetX: -0.78, targetZ: -0.28, targetAngle: 0 },
      ],
    },
    {
      id: 'puppet',
      kind: 'draw',
      title: 'The Puppet',
      prompt: 'Draw a friend for the pond.',
      saveToFridge: true,
    },
    {
      id: 'ending',
      kind: 'film',
      title: 'Back to Sleep',
      caption: 'The moon sits whole on the water.',
      holdSec: 2.0,
      backdropHex: '#152c4a',
      showPuppet: true,
    },
  ],
};

// ---- Pure rules: Step 1 — Lily Leaves ----

export interface LeafPuzzleState {
  progress: number;
  currentLeafId: number | null;
  ellaX: number;
  ellaZ: number;
  dipLeafId: number | null;
  dipTimer: number;
  wobbleTimer: number;
  frogOffendedTimer: number;
  done: boolean;
  /** Beat index currently humming (`0..3`) for visual glow synced to the music clock. */
  humBeat: number;
}

export interface LeafTapResult {
  readonly correct: boolean;
  readonly completed: boolean;
  readonly noteHz: number;
}

export function createLeafPuzzleState(): LeafPuzzleState {
  return {
    progress: 0,
    currentLeafId: null,
    ellaX: -2.2,
    ellaZ: 2.5,
    dipLeafId: null,
    dipTimer: 0,
    wobbleTimer: 0,
    frogOffendedTimer: 0,
    done: false,
    humBeat: 0,
  };
}

export function expectedLeafId(step: ListenStep, state: LeafPuzzleState): number | null {
  return state.progress < step.sequence.length ? step.sequence[state.progress] : null;
}

/**
 * Tap a lily leaf. Never resets progress: a wrong leaf dips, Ella wobbles with arms out,
 * and the frog looks offended for a gentle moment.
 */
export function tapLeaf(step: ListenStep, state: LeafPuzzleState, leafId: number): LeafTapResult {
  const leaf = step.leaves.find((l) => l.id === leafId);
  if (!leaf) return { correct: false, completed: state.done, noteHz: 0 };
  if (state.done) return { correct: true, completed: true, noteHz: leaf.noteHz };

  const expected = expectedLeafId(step, state);
  if (leaf.id === expected) {
    state.currentLeafId = leaf.id;
    state.ellaX = leaf.x;
    state.ellaZ = leaf.z;
    state.progress += 1;
    state.wobbleTimer = 0;
    state.dipLeafId = null;
    state.dipTimer = 0;
    if (state.progress >= step.sequence.length) {
      state.done = true;
    }
    return { correct: true, completed: state.done, noteHz: leaf.noteHz };
  }

  // Wrong leaf: gentle comic feedback, zero fail/reset.
  state.dipLeafId = leaf.id;
  state.dipTimer = 0.65;
  state.wobbleTimer = 0.78;
  state.frogOffendedTimer = 1.5;
  return { correct: false, completed: false, noteHz: leaf.noteHz * 0.94 };
}

export function tickLeafPuzzle(state: LeafPuzzleState, dt: number): void {
  if (!(dt > 0)) return;
  if (state.dipTimer > 0) {
    state.dipTimer = Math.max(0, state.dipTimer - dt);
    if (state.dipTimer === 0) state.dipLeafId = null;
  }
  state.wobbleTimer = Math.max(0, state.wobbleTimer - dt);
  state.frogOffendedTimer = Math.max(0, state.frogOffendedTimer - dt);
}

// ---- Pure rules: Step 2 — The Five-Piece Moon ----

export interface MoonPieceState {
  readonly id: number;
  x: number;
  z: number;
  angle: number;
  snapped: boolean;
}

export interface MoonPuzzleState {
  readonly pieces: MoonPieceState[];
  litCount: number;
  /** Fraction `0..1` of the pond lit by snapped moon pieces (`litCount / 5`). */
  pondLight: number;
  done: boolean;
}

export function wrapAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function createMoonPuzzleState(step: JoinStep): MoonPuzzleState {
  return {
    pieces: step.pieces.map((p) => ({
      id: p.id,
      x: p.startX,
      z: p.startZ,
      angle: p.startAngle,
      snapped: false,
    })),
    litCount: 0,
    pondLight: 0,
    done: false,
  };
}

function trySnapPiece(step: JoinStep, state: MoonPuzzleState, idx: number, autoTurnDt: number): boolean {
  const def = step.pieces[idx];
  const piece = state.pieces[idx];
  if (piece.snapped) return false;
  const dist = Math.hypot(piece.x - def.targetX, piece.z - def.targetZ);

  // Gentle auto-turn when near so a single finger suffices on phones.
  if (dist <= step.autoAlignDistance && autoTurnDt > 0) {
    const diff = wrapAngle(def.targetAngle - piece.angle);
    piece.angle = wrapAngle(piece.angle + diff * Math.min(1, autoTurnDt * 7.5));
  }

  const angleErr = Math.abs(wrapAngle(piece.angle - def.targetAngle));
  if (dist <= step.snapDistance && angleErr <= step.snapAngleRad) {
    piece.x = def.targetX;
    piece.z = def.targetZ;
    piece.angle = def.targetAngle;
    piece.snapped = true;
    state.litCount = state.pieces.filter((p) => p.snapped).length;
    state.pondLight = state.litCount / Math.max(1, state.pieces.length);
    if (state.litCount === state.pieces.length) state.done = true;
    return true;
  }
  return false;
}

/** Drag one moon piece to `(x, z)` (clamped to pond water) and check auto-turn + snap. */
export function moveMoonPiece(
  step: JoinStep,
  state: MoonPuzzleState,
  pieceId: number,
  x: number,
  z: number,
  dt = 0.05,
): boolean {
  const idx = state.pieces.findIndex((p) => p.id === pieceId);
  if (idx < 0 || state.pieces[idx].snapped) return false;
  state.pieces[idx].x = Math.max(-3.1, Math.min(3.1, x));
  state.pieces[idx].z = Math.max(-2.1, Math.min(2.1, z));
  return trySnapPiece(step, state, idx, dt);
}

/** Rotate a moon piece with a second finger or mouse wheel, then check snap. */
export function rotateMoonPiece(
  step: JoinStep,
  state: MoonPuzzleState,
  pieceId: number,
  deltaRad: number,
): boolean {
  const idx = state.pieces.findIndex((p) => p.id === pieceId);
  if (idx < 0 || state.pieces[idx].snapped) return false;
  state.pieces[idx].angle = wrapAngle(state.pieces[idx].angle + deltaRad);
  return trySnapPiece(step, state, idx, 0);
}

/** Snap the next unsnapped moon piece immediately (used by 90 s offer-to-help). */
export function snapNextMoonPiece(step: JoinStep, state: MoonPuzzleState): boolean {
  const idx = state.pieces.findIndex((p) => !p.snapped);
  if (idx < 0) return false;
  const def = step.pieces[idx];
  const piece = state.pieces[idx];
  piece.x = def.targetX;
  piece.z = def.targetZ;
  piece.angle = def.targetAngle;
  piece.snapped = true;
  state.litCount = state.pieces.filter((p) => p.snapped).length;
  state.pondLight = state.litCount / Math.max(1, state.pieces.length);
  if (state.litCount === state.pieces.length) state.done = true;
  return true;
}

// ---- Pure rules: Step 3 — Drawn Puppet (any drawing is right, even 1 dot!) ----

export function isValidPuppetDrawing(strokes: readonly (readonly DrawingPoint[])[]): boolean {
  for (const s of strokes) {
    if (s.length >= 1) return true;
  }
  return false;
}

/**
 * Convert raw player strokes (even a single dot!) into a closed normalized polygon array
 * suitable for `fresnel-engine/experimental` `drawings.LivingDrawingPool.spawnFromStroke()`.
 */
export function normalizeStrokesForPuppet(
  strokes: readonly (readonly DrawingPoint[])[],
): { points: DrawingPoint[]; closed: boolean } {
  const merged: DrawingPoint[] = [];
  for (const stroke of strokes) {
    for (const pt of stroke) {
      merged.push({ x: pt.x, y: pt.y });
    }
  }
  if (merged.length === 0) {
    // Fallback gentle pebble shape (never fails, e.g. if offer-to-help completes the step).
    return {
      points: [
        { x: -0.22, y: -0.18 }, { x: 0.22, y: -0.18 },
        { x: 0.28, y: 0.16 }, { x: 0.0, y: 0.30 }, { x: -0.28, y: 0.16 },
      ],
      closed: true,
    };
  }
  if (merged.length < 3) {
    // A single dot or tiny tap becomes a plump little round pebble/drop puppet!
    const c = merged[0];
    const pts: DrawingPoint[] = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      pts.push({ x: c.x + Math.cos(a) * 0.18, y: c.y + Math.sin(a) * 0.18 });
    }
    return { points: pts, closed: true };
  }
  return { points: merged.slice(0, 128), closed: true };
}

export function createFridgeDrawingRecord(
  dreamId: string,
  strokes: readonly (readonly DrawingPoint[])[],
  nowIso = new Date().toISOString(),
): FridgeDrawingV1 {
  return {
    version: 1,
    id: `${dreamId}-${Math.floor(Date.now()).toString(36)}`,
    dreamId,
    strokes: strokes.map((s) => s.map((p) => ({ x: p.x, y: p.y }))),
    createdAt: nowIso,
  };
}

export function parseFridgeDrawings(raw: string | null | undefined): FridgeDrawingV1[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((d): d is FridgeDrawingV1 => d && d.version === 1 && Array.isArray(d.strokes));
  } catch {
    return [];
  }
}
