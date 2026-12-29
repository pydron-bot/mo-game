import { seconds } from '../moves';

export const durations = {
  ...seconds,
  start: 0.32,
  stop: 0.36,
  pivot: 0.48,
  hitBack: 0.48,
  hitLeft: 0.48,
  hitRight: 0.48,
  notice: 1.4,
  hatChorus: 4,
  staffChorus: 4,
};
export type Action = keyof typeof durations;
export const actions = Object.keys(durations) as Action[];
export interface Accent {
  /** Frame numbers on a 60 Hz clock. End is exclusive. */
  first: number;
  end: number;
  kind: 'strike' | 'receive' | 'release' | 'catch' | 'land';
}
const cue = (first: number, kind: Accent['kind'] = 'strike', length = 3): Accent => ({
  first,
  end: first + length,
  kind,
});
const chorus = (kind: 'hat' | 'staff') =>
  Array.from({ length: 8 }, (_, i) =>
    cue(30 * (i + 1) - 3, kind === 'staff' ? 'strike' : i % 2 ? 'catch' : 'release'),
  );
/** Visual accents only. The rules clock still owns damage and projectiles. */
export const accents: Partial<Record<Action, Accent[]>> = {
  left: [cue(5)],
  right: [cue(5)],
  spin: [cue(7)],
  sweep: [cue(5)],
  fore: [cue(4)],
  throw: [cue(7, 'release', 2)],
  catch: [cue(4, 'catch', 2)],
  dash: [cue(10, 'land')],
  hit: [cue(0, 'receive')],
  hitBack: [cue(0, 'receive')],
  hitLeft: [cue(0, 'receive')],
  hitRight: [cue(0, 'receive')],
  beaten: [cue(0, 'receive'), cue(88, 'land')],
  hatChorus: chorus('hat'),
  staffChorus: chorus('staff'),
};
export function accentAt(move: Action, seconds: number) {
  const frame = Math.floor(seconds * 60 + 1e-8);
  return accents[move]?.find((a) => frame >= a.first && frame < a.end);
}
