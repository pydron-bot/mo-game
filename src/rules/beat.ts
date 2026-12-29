/**
 * Pure deterministic fight beat & song structure (`mo-game/src/rules/beat.ts`).
 * - Starts with Ella's fingers tapping alone for the first 4 beats before instruments join.
 * - 108 BPM (~0.5556 s/beat, 4 beats/bar): enemies gently align wind-ups to the pulse.
 * - Hitting within +/- 0.13 s of a beat earns a small bonus & brighter drum sound (missing costs nothing).
 */
export const MO_BPM = 108;
export const MO_BEAT_SEC = 60 / MO_BPM; // ~0.5556 s
export const MO_INTRO_TAP_BEATS = 4; // fingers tap alone before instruments enter!
export const MO_ON_BEAT_WINDOW_SEC = 0.135;
export const MO_ON_BEAT_BONUS = 1.15;

export interface BeatSample {
  /** Total beats elapsed since start of room/song. */
  beat: number;
  /** Integer beat index (`0, 1, 2, ...`). */
  index: number;
  /** Beat inside the 4-beat bar (`0..3`). */
  inBar: number;
  /** Fractional position within the current beat (`0..1`). */
  phase: number;
  /** `1.0` on the beat, decays sharply toward `0.0` for ground pulse rendering. */
  pulse: number;
  /** True while Ella's fingers tap alone before the first instrument enters. */
  fingersOnly: boolean;
  /** True when the player is within the generous on-beat strike window. */
  onBeat: boolean;
}

export function sampleBeat(songTimeSec: number): BeatSample {
  const safe = Math.max(0, songTimeSec);
  const beat = safe / MO_BEAT_SEC;
  const index = Math.floor(beat);
  const phase = beat - index;
  const distToNearest = Math.min(phase, 1 - phase) * MO_BEAT_SEC;
  return {
    beat,
    index,
    inBar: index % 4,
    phase,
    pulse: Math.exp(-phase * 5.2),
    fingersOnly: index < MO_INTRO_TAP_BEATS,
    onBeat: distToNearest <= MO_ON_BEAT_WINDOW_SEC,
  };
}

/**
 * Compute gentle delay adjustment so an enemy wind-up tends to land on the beat,
 * while never violating the minimum telegraph rules (`>= 0.45 s` light, `>= 0.80 s` heavy).
 */
export function beatAlignedDuration(baseDuration: number, songTimeSec: number, heavy: boolean): number {
  const minDur = heavy ? 0.8 : 0.45;
  const landBeat = (songTimeSec + baseDuration) / MO_BEAT_SEC;
  const snapped = Math.round(landBeat) * MO_BEAT_SEC - songTimeSec;
  // Blend softly: snap if within +/- 0.14 s of baseDuration so pacing stays natural & responsive!
  const delta = snapped - baseDuration;
  const chosen = Math.abs(delta) <= 0.14 ? snapped : baseDuration;
  return Math.max(minDur, chosen);
}

/** Counting cue shown subtly on combo swings / chorus (`Một · Hai · Ba!`). */
export function comboCountLabel(step: number): string {
  return step === 0 ? 'Một' : step === 1 ? 'Hai' : 'Ba!';
}
