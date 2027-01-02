import { campaign } from '../campaign';
import {openingTake, type Take} from '../acting/take';
/**
 * Pure playable story beats & close-up Christmas memory state (`src/shell/story.ts`).
 * Per `docs/plan.md` "Christmas at Grandma's" & `origin/wip/tether-notes` (`a57d4ea9`):
 *   - Grandma lives far away: Ella meets her in short close-up memories of last Christmas, and when she visits (`house/routines.ts`).
 *   - No room to walk around: tight close-up of Grandma & Ella, Mom/Dad near & soft,
 *     pre-blurred warm home background with round lamp spots.
 *   - The air-vent knock is GONE; Grandma's spoon-on-pot rhythm IS the beat of Level 1!
 */
import { MO_BPM } from '../rules/beat';
import { HERO_NAME } from './words';

export type StoryBeatKind = 'table' | 'phone' | 'memory' | 'bed';

export interface StoryBeatDef {
  id: string;
  kind: StoryBeatKind;
  take?:Take;
  caption: string;
  subline: string;
  /** Optional Vietnamese line ID resolved via `resolveMemoryLine` (gap-filling!). */
  lineId?: string;
  /** If true, player taps back Grandma's spoon-on-pot rhythm before advancing. */
  rhythm?: boolean;
  /** Optional reply text shown once player completes the interaction. */
  ellaReply?: string;
  memoryId?: string;
}

export const OPENING_STORY_BEATS: readonly StoryBeatDef[] = campaign?.opening ?? [
  {
    id: 'table',
    kind: 'table',
    take:openingTake('table'),
    caption: 'Three days before Christmas.',
    subline: `Evening at the table. Mom’s screen still glows. Beside it, a spelling test: 98. On the phone, someone asks about another kid: “And the other two?”`,
  },
  {
    id: 'phone',
    kind: 'phone',
    take:openingTake('phone'),
    caption: 'Grandma lives far away.',
    subline: `A small warm picture on a crackly telephone. ${HERO_NAME} waves. Then she remembers the smell from the pot last Christmas.`,
  },
  {
    id: 'memory_pot',
    kind: 'memory',
    take:openingTake('memory'),
    memoryId: 'christmas_pot_1',
    caption: 'Last Christmas, Grandma’s kitchen.',
    subline: 'Grandma taps her spoon on the pot. Tap the rhythm back — then hear what she says.',
    lineId: 'grandma_beautiful',
    rhythm: true,
    ellaReply: `${HERO_NAME} says “okay” — and wishes she had more words.`,
  },
  {
    id: 'bed',
    kind: 'bed',
    take:openingTake('bed'),
    caption: 'Bedtime.',
    subline: 'Rain on the window. The leaf hat on the bedpost. One thin gold line runs over the blanket.',
  },
] as const;

export const MEMORY_BY_ID: Record<string, StoryBeatDef> = Object.fromEntries(
  OPENING_STORY_BEATS.filter((b) => b.memoryId).map((b) => [b.memoryId!, b]),
);

/**
 * Spoon-on-pot rhythm echo (`tap · tap · · tap`, matching Level 1's 108 BPM pulse).
 * Generous timing for an 8-year-old: missing never fails or punishes — every 3 taps completes!
 */
export class SpoonRhythmTracker {
  readonly bpm = MO_BPM;
  readonly beatSec = 60 / MO_BPM;
  readonly targetTaps = 3;
  taps = 0;
  lastTapFlash = 0;
  elapsed = 0;
  demoPulse = 0;

  get completed(): boolean {
    return this.taps >= this.targetTaps;
  }

  reset(): void {
    this.taps = 0;
    this.lastTapFlash = 0;
    this.elapsed = 0;
    this.demoPulse = 0;
  }

  step(dt: number): boolean {
    this.elapsed += dt;
    this.lastTapFlash = Math.max(0, this.lastTapFlash - dt * 3.0);
    // Pattern: beats 0, 1, (rest 2), 3 across a 4-beat bar.
    const barBeats = (this.elapsed / this.beatSec) % 4;
    const prev = ((this.elapsed - dt) / this.beatSec) % 4;
    const crossed =
      (prev < 0 && barBeats >= 0) ||
      (prev > 3.5 && barBeats < 0.5) ||
      (prev < 1 && barBeats >= 1) ||
      (prev < 3 && barBeats >= 3);
    const local = barBeats % 1;
    this.demoPulse = Math.floor(barBeats) === 2 ? 0 : Math.max(0, 1 - local * 3.8);
    return crossed && Math.floor(barBeats) !== 2;
  }

  tap(): { accepted: boolean; done: boolean } {
    this.lastTapFlash = 1.0;
    if (this.taps < this.targetTaps) this.taps++;
    return { accepted: true, done: this.completed };
  }
}
