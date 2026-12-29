/**
 * Pure Job 215 Vietnamese learning engine (`src/words/engine.ts`):
 *  - 6 Vietnamese tones with generous stroke recognizer (`recognizeTone`)
 *  - Fridge letter + separate accent magnet spelling (`checkMagnetSpell`)
 *  - Word doors (`canOpenWordDoor`)
 *  - Spaced return schedule (`wordsDueForDay`)
 *  - Picture dictionary metadata derived from `game/UI/words.mo-words.json`
 * ZERO DOM, Three.js, or Node imports.
 */
import { DEFAULT_WORDS } from '../schema/defaults';
import type { LearnWordDoc, ViTone } from '../schema/types';

export interface ToneInfo {
  id: ViTone;
  mark: string;
  label: string;
  hint: string;
  /** Normalized `[x01, y01]` guide curve (`y = 0` low, `y = 1` high). */
  guide: Array<[number, number]>;
  /** Frequency contour multipliers for đàn bầu glide (~220..440 Hz). */
  pitchRatio: number[];
}

export const VI_TONES: readonly ToneInfo[] = [
  { id: 'ngang', mark: '—', label: 'ngang (level)', hint: 'Flat and calm', guide: [[0.15, 0.52], [0.85, 0.52]], pitchRatio: [1.0, 1.0, 1.0] },
  { id: 'huyen', mark: '`', label: 'huyền (falling)', hint: 'Drift gently down', guide: [[0.15, 0.68], [0.85, 0.30]], pitchRatio: [1.05, 0.88, 0.72] },
  { id: 'sac', mark: '´', label: 'sắc (rising)', hint: 'Lift brightly up', guide: [[0.15, 0.38], [0.85, 0.85]], pitchRatio: [0.95, 1.25, 1.52] },
  { id: 'hoi', mark: '̉', label: 'hỏi (dipping)', hint: 'Dip low, curl up', guide: [[0.18, 0.62], [0.50, 0.20], [0.84, 0.52]], pitchRatio: [0.98, 0.66, 0.92] },
  { id: 'nga', mark: '~', label: 'ngã (broken rising)', hint: 'Wave up with a catch', guide: [[0.14, 0.45], [0.40, 0.72], [0.60, 0.38], [0.86, 0.88]], pitchRatio: [0.95, 1.18, 0.86, 1.58] },
  { id: 'nang', mark: '.', label: 'nặng (heavy drop)', hint: 'Short drop low', guide: [[0.38, 0.55], [0.52, 0.20]], pitchRatio: [0.88, 0.56] },
] as const;

export const TONE_BY_ID: Record<ViTone, ToneInfo> = Object.fromEntries(VI_TONES.map((t) => [t.id, t])) as Record<ViTone, ToneInfo>;

/**
 * Generously recognize a drawn tone stroke (finger, mouse, or stick).
 * Designed for an 8-year-old — never punishes shaky lines!
 */
export function recognizeTone(points: ReadonlyArray<[number, number]>, target: ViTone): { matched: boolean; guessed: ViTone; confidence: number } {
  if (points.length < 2) {
    return { matched: target === 'nang', guessed: 'nang', confidence: target === 'nang' ? 0.8 : 0.1 };
  }
  let xMin = Infinity, xMax = -Infinity, yMin = Infinity, yMax = -Infinity;
  for (const [x, y] of points) {
    if (x < xMin) xMin = x; if (x > xMax) xMax = x;
    if (y < yMin) yMin = y; if (y > yMax) yMax = y;
  }
  const spanX = xMax - xMin;
  const spanY = yMax - yMin;
  // In screen/canvas coords y increases DOWN, so flip so higher = positive `dy`.
  const firstY = points[0][1];
  const lastY = points[points.length - 1][1];
  const rise = firstY - lastY; // > 0 means rising upward!

  // Short tap or tight dot/drop = `nặng`
  if (Math.hypot(spanX, spanY) < 0.14) {
    return { matched: target === 'nang', guessed: 'nang', confidence: 0.88 };
  }
  // Check vertical direction changes (turns) for `hỏi` (dip) and `ngã` (wave)
  let turns = 0;
  let lastSign = 0;
  for (let i = 1; i < points.length; i++) {
    const d = points[i - 1][1] - points[i][1]; // + = going up
    if (Math.abs(d) > 0.03) {
      const s = Math.sign(d);
      if (lastSign !== 0 && s !== lastSign) turns++;
      lastSign = s;
    }
  }
  let minMidY = -Infinity; // highest `points.y` (= lowest on screen)
  for (let i = 1; i < points.length - 1; i++) if (points[i][1] > minMidY) minMidY = points[i][1];
  const dipped = minMidY - Math.max(firstY, lastY) > 0.07;

  let guessed: ViTone;
  if (turns >= 2) guessed = 'nga';
  else if (dipped || (turns === 1 && rise > -0.18 && rise < 0.25)) guessed = 'hoi';
  else if (Math.abs(rise) < 0.14) guessed = 'ngang';
  else if (rise >= 0.14) guessed = 'sac';
  else if (spanX < spanY * 0.65 && rise < -0.14) guessed = 'nang';
  else guessed = 'huyen';

  const matched = guessed === target || (target === 'nang' && guessed === 'huyen') || (target === 'nga' && guessed === 'sac' && turns >= 1);
  return { matched, guessed, confidence: matched ? 0.9 : 0.45 };
}

/** Fridge magnet words — spelled with base letters + separate Vietnamese accent magnets! */
export interface FridgeWordSpec {
  id: string;
  word: string;
  base: string;
  accent: ViTone;
  en: string;
  accentLabel: string;
}

export const FRIDGE_MAGNET_WORDS: readonly FridgeWordSpec[] = [
  { id: 'dep', word: 'đẹp', base: 'đep', accent: 'nang', en: 'beautiful', accentLabel: 'nặng (.)' },
  { id: 'ba_grandma', word: 'bà', base: 'ba', accent: 'huyen', en: 'grandma', accentLabel: 'huyền (`)' },
  { id: 'con', word: 'con', base: 'con', accent: 'ngang', en: 'child / you', accentLabel: 'ngang (—)' },
  { id: 'den', word: 'đèn', base: 'đen', accent: 'huyen', en: 'lamp / light', accentLabel: 'huyền (`)' },
  { id: 'mo', word: 'mở', base: 'mơ', accent: 'hoi', en: 'open', accentLabel: 'hỏi (̉)' },
  { id: 'nuoc', word: 'nước', base: 'nươc', accent: 'sac', en: 'water', accentLabel: 'sắc (´)' },
  { id: 'hong', word: 'hồng', base: 'hông', accent: 'huyen', en: 'pink', accentLabel: 'huyền (`)' },
  { id: 'thuong', word: 'thương', base: 'thương', accent: 'ngang', en: 'love / cherish', accentLabel: 'ngang (—)' },
] as const;

export function checkMagnetSpell(chosenBase: string, chosenAccent: ViTone, target: FridgeWordSpec): boolean {
  return chosenBase.trim().toLowerCase() === target.base && chosenAccent === target.accent;
}

export function canOpenWordDoor(wordId: string, learnedIds: ReadonlySet<string>): boolean {
  return learnedIds.has(wordId);
}

export function wordsDueForDay(day: 1 | 2 | 3, learnedIds: ReadonlySet<string>): LearnWordDoc[] {
  return DEFAULT_WORDS.learnWords.filter((w) => w.returnDays.includes(day) && !learnedIds.has(w.id));
}

export function pictureDictionaryEntries(learnedIds: ReadonlySet<string>): Array<LearnWordDoc & { learned: boolean }> {
  return DEFAULT_WORDS.learnWords.map((w) => ({ ...w, learned: learnedIds.has(w.id) }));
}
