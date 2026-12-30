import type { LevelDoc } from '../schema/types';
import type { RoomKind } from './types';

export type Staging = { x: number; z: number; width: number; depth: number } | { x: number; z: number };
export function defaultStage(kind: RoomKind): Staging | undefined {
  if (kind === 'chapel') return { x: 0, z: -4.4, width: 4, depth: 1.8 };
  if (kind === 'laughing_pavilion') return { x: 0, z: -3.6, width: 2.6, depth: 1.8 };
  if (kind === 'mirror_stage') return { x: 0, z: -3.2 };
}
export function stageProblem(level: LevelDoc) {
  const original = defaultStage(level.id);
  if (!original)
    return level.stage === undefined
      ? undefined
      : 'Stage controls are only for the two rests and the Mirror.';
  const v = level.stage === undefined ? original : level.stage;
  if (!v || ![v.x, v.z, level.halfW, level.halfH, level.startX, level.startZ].every(Number.isFinite))
    return 'Use finite stage and entrance coordinates.';
  const edge = (x: number, z: number, w: number, d: number) =>
    Math.abs(x) + w <= level.halfW && Math.abs(z) + d <= level.halfH;
  if (!edge(level.startX, level.startZ, 0.5, 0.5)) return 'Leave room for Ella at the entrance.';
  if (level.id === 'mirror_stage') {
    if (!edge(v.x, v.z, 1, 1) || Math.hypot(level.startX - v.x, level.startZ - v.z) < 4)
      return 'Keep Mirror Girl inside the stage and four metres from Ella.';
  } else {
    if (
      !('width' in v) ||
      !Number.isFinite(v.width) ||
      !Number.isFinite(v.depth) ||
      v.width < 0.5 ||
      v.depth < 0.5
    )
      return 'Give the centrepiece a width and depth of at least half a metre.';
    if (!edge(v.x, v.z, v.width / 2 + 1, v.depth / 2 + 1))
      return 'Keep a metre clear around the centrepiece.';
    if (Math.abs(level.startX - v.x) < v.width / 2 + 0.6 && Math.abs(level.startZ - v.z) < v.depth / 2 + 0.6)
      return 'Move the centrepiece away from Ella’s entrance.';
  }
}
