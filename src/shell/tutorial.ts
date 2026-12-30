/**
 * Pure one-at-a-time Level 1 learning tracker (`src/shell/tutorial.ts`, Job 210).
 * ZERO DOM, Three.js, or Node imports.
 *
 * Each step appears when first useful, shows the active device's REAL button
 * (`touch`, `keyboard`, or `gamepad`), and vanishes the instant the player does it.
 */
import type { MoState } from '../rules/types';

export type InputDeviceKind = 'touch' | 'keyboard' | 'gamepad';

export type TutorialStepId =
  | 'move'
  | 'attack'
  | 'dash'
  | 'charge'
  | 'hat'
  | 'gift'
  | 'notice';

export const TUTORIAL_ORDER: readonly TutorialStepId[] = [
  'move',
  'attack',
  'dash',
  'charge',
  'hat',
  'gift',
  'notice',
] as const;

export interface TutorialPrompt {
  id: TutorialStepId;
  action: string;
  control: string;
}

const LABELS: Record<TutorialStepId, Record<InputDeviceKind, [string, string]>> = {
  move: {
    touch: ['Move', 'Drag left thumb'],
    keyboard: ['Move', 'WASD'],
    gamepad: ['Move', 'L-Stick'],
  },
  attack: {
    touch: ['Strike', 'Tap HIT'],
    keyboard: ['Strike', 'J / Click'],
    gamepad: ['Strike', 'A'],
  },
  dash: {
    touch: ['Step aside', 'Tap DASH'],
    keyboard: ['Step aside', 'Space'],
    gamepad: ['Step aside', 'B'],
  },
  charge: {
    touch: ['Strong sweep', 'Hold HIT'],
    keyboard: ['Strong sweep', 'Hold J / LMB'],
    gamepad: ['Strong sweep', 'Hold A'],
  },
  hat: {
    touch: ['Throw & catch hat', 'Tap HAT'],
    keyboard: ['Throw & catch hat', 'K / RMB / E'],
    gamepad: ['Throw & catch hat', 'Y'],
  },
  gift: {
    touch: ['Play Chorus', 'Tap GIFT when full'],
    keyboard: ['Play Chorus', 'G / L / F when full'],
    gamepad: ['Play Chorus', 'LT when full'],
  },
  notice: {
    touch: ['Stand still & notice', 'Let go of the stick'],
    keyboard: ['Stand still & notice', 'Stop moving'],
    gamepad: ['Stand still & notice', 'Release L-Stick'],
  },
};

export class TutorialTracker {
  private completed = new Set<TutorialStepId>();
  private skipped = false;
  private moveAccum = 0;

  constructor(alreadyDone = false) {
    this.skipped = alreadyDone;
  }

  get isDone(): boolean {
    return this.skipped || this.completed.size >= TUTORIAL_ORDER.length;
  }

  get completedCount(): number {
    return this.completed.size;
  }

  skip(): void {
    this.skipped = true;
  }

  reset(): void {
    this.completed.clear();
    this.skipped = false;
    this.moveAccum = 0;
  }

  observe(s: MoState, dt: number): void {
    if (this.isDone || s.phase !== 'playing') return;

    // Complete steps naturally by doing them (even out of order — zero frustrating gates!).
    const speed = Math.hypot(s.pvx, s.pvz);
    if (speed > 0.6) {
      this.moveAccum += dt;
      if (this.moveAccum >= 0.35) this.completed.add('move');
    }
    if (s.attackTimer > 0) this.completed.add('attack');
    if (s.dashTimer > 0) this.completed.add('dash');
    if (s.chargeTime >= 0.32 || s.lastComboLabel.includes('Ba')) this.completed.add('charge');
    if (s.hatOut || s.lastCatchTimer > 0) this.completed.add('hat');
    if (s.chorusTimer > 0) this.completed.add('gift');
    if (s.noticeActive) this.completed.add('notice');
  }

  /** Return the single next useful prompt, or null when done / outside Level 1. */
  current(s: MoState, device: InputDeviceKind): TutorialPrompt | null {
    if (this.isDone || s.phase !== 'playing' || s.roomStep > 0) return null;
    // Wait until a threat is winding up or already noticed once before surfacing `notice`
    for (const id of TUTORIAL_ORDER) {
      if (this.completed.has(id)) continue;
      if (id === 'gift' && s.giftMeter < 90) {
        // Defer gift prompt until Chorus ring is nearly ready so prompts appear when useful!
        if (!this.completed.has('notice') && s.enemies.length > 0) {
          const [action, control] = LABELS.notice[device];
          return { id: 'notice', action, control };
        }
        continue;
      }
      if (id === 'notice' && s.enemies.length === 0) continue;
      const [action, control] = LABELS[id][device];
      return { id, action, control };
    }
    return null;
  }
}
