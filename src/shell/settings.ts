/**
 * Pure shell settings, versioned save schema (v2), and 3-day waking text (`src/shell/settings.ts`).
 * ZERO DOM, Three.js, or Node imports.
 */
import type { MoSaveData } from '../rules/types';
import { DEFAULT_MO_TUNING } from '../rules/tuning';
import type { ViHelpMode } from './words';

export type PictureTierSetting = 'auto' | 'phone' | 'medium' | 'high' | 'ultra';
export type ShakeSetting = 'full' | 'less' | 'none';
export type ButtonSideSetting = 'right' | 'left';

export interface MoSettings {
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  muted: boolean;
  pictureTier: PictureTierSetting;
  shake: ShakeSetting;
  viHelp: ViHelpMode;
  fullVietnamese: boolean;
  calm: boolean;
  largeText: boolean;
  buttonScale: number; // 0.8..1.3
  buttonSide: ButtonSideSetting;
  vibrate: boolean;
  autoAim: boolean;
  sleepWell: boolean;
  braveMode: boolean;
}

export const DEFAULT_MO_SETTINGS: MoSettings = {
  musicVolume: 0.72,
  sfxVolume: 0.92,
  muted: false,
  pictureTier: 'auto',
  shake: 'full',
  viHelp: 'normal',
  fullVietnamese: false,
  calm: false,
  largeText: false,
  buttonScale: 1.0,
  buttonSide: 'right',
  vibrate: true,
  autoAim: false,
  sleepWell: true,
  braveMode: false,
};

export interface MoShellSave extends MoSaveData {
  day: 1 | 2 | 3;
  storySeen: boolean;
  tutorialDone: boolean;
  bestRoomStep: number;
  learnedWords: string[];
  memoriesSeen: string[];
  winterChecked: string[];
  chosenToy: string;
  hatPaintDataUrl: string;
  bestScooterLap: number;
  lastWakeSource: string;
  settings: MoSettings;
  [key: string]: unknown;
}

export const DEFAULT_SHELL_SAVE: MoShellSave = {
  version: 1, // SaveStore tracks outer version 2; keeps MoSaveData field intact.
  losses: 0,
  wins: 0,
  seed: 0,
  roomStep: 0,
  roomOrder: [],
  hp: DEFAULT_MO_TUNING.playerMaxHp,
  weapon: 'staff',
  gifts: [],
  day: 1,
  storySeen: false,
  tutorialDone: false,
  bestRoomStep: 0,
  learnedWords: ['dep'], // Ella knows "beautiful" from the very first moment!
  memoriesSeen: [],
  winterChecked: [],
  chosenToy: '',
  hatPaintDataUrl: '',
  bestScooterLap: 0,
  lastWakeSource: '',
  settings: { ...DEFAULT_MO_SETTINGS },
};

/** Upgrade a v1 `mo_night` save cleanly to v2 without losing wins, losses, or run progress. */
export function migrateMoSave(raw: Record<string, unknown>, fromVersion: number): Partial<MoShellSave> | null {
  if (fromVersion < 1) return null;
  const losses = typeof raw.losses === 'number' ? raw.losses : 0;
  const wins = typeof raw.wins === 'number' ? raw.wins : 0;
  const dayNum = (((losses % 3) + 1) as 1 | 2 | 3);
  return {
    losses,
    wins,
    seed: typeof raw.seed === 'number' ? raw.seed : 0,
    roomStep: typeof raw.roomStep === 'number' ? raw.roomStep : 0,
    roomOrder: Array.isArray(raw.roomOrder) ? (raw.roomOrder as MoShellSave['roomOrder']) : [],
    hp: typeof raw.hp === 'number' ? raw.hp : DEFAULT_MO_TUNING.playerMaxHp,
    weapon: raw.weapon === 'hat' ? 'hat' : 'staff',
    gifts: Array.isArray(raw.gifts) ? (raw.gifts as MoShellSave['gifts']) : [],
    day: dayNum,
    learnedWords: ['dep'],
    settings: { ...DEFAULT_MO_SETTINGS },
  };
}

export const GIFT_KEY_CODES = ['KeyL', 'KeyG'] as const;

export const DAY_CYCLE_RESET_TEXT = 'The dream starts over. Ella remembers more than it thinks.';

/** True when either L or G (or ragdoll/gift alias) triggers Chorus/Gift. Evaluates all keys so none stay latched. */
export function isGiftKeyPressed(consumeEdge: (code: string) => boolean, aliasPressed = false): boolean {
  let triggered = false;
  for (const code of GIFT_KEY_CODES) {
    if (consumeEdge(code)) triggered = true;
  }
  return triggered || aliasPressed;
}

export function advanceDayAfterLoss(day: 1 | 2 | 3): 1 | 2 | 3 {
  return day === 1 ? 2 : day === 2 ? 3 : 1;
}

export function shouldShowCycleResetCard(prevDay: 1 | 2 | 3, nextDay: 1 | 2 | 3): boolean {
  return prevDay === 3 && nextDay === 1;
}

/** Ends an active dream without recording a loss, returning Ella safely to the house. */
export function resetDreamForWakeUp(save: MoShellSave): MoShellSave {
  return {
    ...save,
    roomStep: 0,
    roomOrder: [],
    hp: DEFAULT_MO_TUNING.playerMaxHp,
    weapon: 'staff',
    gifts: [],
  };
}

export function dayHeaderText(day: 1 | 2 | 3): string {
  const left = 4 - day;
  return left === 1 ? `Day ${day} · 1 day before Christmas` : `Day ${day} · ${left} days before Christmas`;
}

export function wakeStoryBySource(source: string, day: 1 | 2 | 3, sleepWell: boolean): { title: string; body: string; keptStrength: string } {
  const morningLead =
    day === 1
      ? 'Rain on the window, rice cooker clicking downstairs.'
      : day === 2
        ? 'Cool pale light past the tinsel. The kettle whistles once.'
        : 'Christmas Eve morning. Pine needles smell warm in the hall.';
  const trace =
    source === 'roll_call'
      ? 'A crumpled attendance slip sits under the bedpost — her name still written right.'
      : source === 'perfect_score'
        ? 'A red ink mark fades on the edge of the notebook.'
        : source === 'mirror_girl'
          ? 'Her reflection blinks half a beat late, then smiles back.'
          : source === 'motorbike'
            ? 'Far headlights sweep across the bedroom ceiling.'
            : 'Paper whispers flutter out through the open window.';
  const keptStrength = sleepWell
    ? 'Kept strength: Sleep well softens the next night.'
    : 'Kept strength: You remember the beat of the pot.';
  return {
    title: day === 3 ? 'Christmas Eve morning' : 'Waking up',
    body: `${morningLead} ${trace}`,
    keptStrength,
  };
}
