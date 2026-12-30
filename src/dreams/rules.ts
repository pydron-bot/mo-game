/**
 * Pure runtime state & rules for the dream player (Job 266).
 * Handles step progression, 20 s / 45 s / 90 s progressive hints, offer-to-help completion,
 * restarts, deep-link step jumps (`?dream=pond&step=2`), and versioned save snapshots.
 */
import {
  HINT_GOLD_LINE_SEC,
  HINT_LOOK_SEC,
  HINT_OFFER_HELP_SEC,
  type DreamDocument,
  type DreamHintStage,
  type DreamSaveV1,
  type DreamStep,
} from './types';

export type DreamHintTiming = 'normal' | 'sooner' | 'off';

export interface DreamPlayerState {
  readonly dreamId: string;
  stepIndex: number;
  idleSec: number;
  hintStage: DreamHintStage;
  hintTiming: DreamHintTiming;
  completedStepIds: string[];
  finished: boolean;
  /** How many times the player accepted the gentle 90 s help offer. */
  helpedCount: number;
}

export function hintStageForIdle(idleSec: number, timing: DreamHintTiming = 'normal'): DreamHintStage {
  if (timing === 'off') return 'none';
  const k = timing === 'sooner' ? 0.4 : 1;
  if (idleSec >= HINT_OFFER_HELP_SEC * k) return 'offer_help';
  if (idleSec >= HINT_GOLD_LINE_SEC * k) return 'gold_line';
  if (idleSec >= HINT_LOOK_SEC * k) return 'look';
  return 'none';
}

export function createDreamPlayerState(
  doc: DreamDocument,
  startStepIndex = 0,
  hintTiming: DreamHintTiming = 'normal',
): DreamPlayerState {
  const clamped = Math.max(0, Math.min(doc.steps.length - 1, Math.floor(startStepIndex)));
  return {
    dreamId: doc.id,
    stepIndex: clamped,
    idleSec: 0,
    hintStage: 'none',
    hintTiming,
    completedStepIds: [],
    finished: false,
    helpedCount: 0,
  };
}

export function currentDreamStep(doc: DreamDocument, state: DreamPlayerState): DreamStep {
  return doc.steps[Math.max(0, Math.min(doc.steps.length - 1, state.stepIndex))];
}

/** Advance idle timer and promote hint stage automatically (never punishes or resets). */
export function tickDreamPlayer(state: DreamPlayerState, dt: number): DreamHintStage {
  if (state.finished || !(dt > 0) || state.hintTiming === 'off') return state.hintStage;
  state.idleSec += dt;
  const stage = hintStageForIdle(state.idleSec, state.hintTiming);
  if (stageRank(stage) > stageRank(state.hintStage)) {
    state.hintStage = stage;
  }
  return state.hintStage;
}

function stageRank(stage: DreamHintStage): number {
  return stage === 'none' ? 0 : stage === 'look' ? 1 : stage === 'gold_line' ? 2 : 3;
}

/** Reset idle timer on meaningful player action while preserving already-shown guidance if requested. */
export function markDreamActivity(state: DreamPlayerState, resetHints = false): void {
  state.idleSec = 0;
  if (resetHints) state.hintStage = 'none';
}

/** Manual small hint button: steps immediately to the next gentle hint stage. */
export function requestNextHint(state: DreamPlayerState): DreamHintStage {
  if (state.hintStage === 'none') {
    state.hintStage = 'look';
    state.idleSec = Math.max(state.idleSec, HINT_LOOK_SEC);
  } else if (state.hintStage === 'look') {
    state.hintStage = 'gold_line';
    state.idleSec = Math.max(state.idleSec, HINT_GOLD_LINE_SEC);
  } else {
    state.hintStage = 'offer_help';
    state.idleSec = Math.max(state.idleSec, HINT_OFFER_HELP_SEC);
  }
  return state.hintStage;
}

/** Mark the active step complete and move cleanly to the next step (or finish the dream). */
export function completeCurrentStep(doc: DreamDocument, state: DreamPlayerState): boolean {
  if (state.finished) return true;
  const step = currentDreamStep(doc, state);
  if (!state.completedStepIds.includes(step.id)) {
    state.completedStepIds.push(step.id);
  }
  state.idleSec = 0;
  state.hintStage = 'none';
  if (state.stepIndex + 1 >= doc.steps.length) {
    state.finished = true;
    return true;
  }
  state.stepIndex += 1;
  return false;
}

/** Player accepts the 90 s "offer to do it for her" button. */
export function acceptOfferHelp(doc: DreamDocument, state: DreamPlayerState): boolean {
  state.helpedCount += 1;
  return completeCurrentStep(doc, state);
}

/** Restart the dream from step 0 (e.g. from the notebook). */
export function restartDream(doc: DreamDocument): DreamPlayerState {
  return createDreamPlayerState(doc, 0);
}

/** Jump directly to a step (e.g. `?dream=pond&step=2`). */
export function jumpToDreamStep(doc: DreamDocument, state: DreamPlayerState, index: number): void {
  const clamped = Math.max(0, Math.min(doc.steps.length - 1, Math.floor(index)));
  state.stepIndex = clamped;
  state.idleSec = 0;
  state.hintStage = 'none';
  state.finished = false;
}

export function serializeDreamSave(state: DreamPlayerState, nowIso = new Date().toISOString()): string {
  const payload: DreamSaveV1 = {
    version: 1,
    dreamId: state.dreamId,
    stepIndex: state.stepIndex,
    completedStepIds: [...state.completedStepIds],
    savedAt: nowIso,
  };
  return JSON.stringify(payload);
}

export function parseDreamSave(raw: string | null | undefined, doc: DreamDocument): DreamSaveV1 | null {
  if (!raw) return null;
  try {
    const obj = JSON.parse(raw) as Partial<DreamSaveV1>;
    if (!obj || obj.version !== 1 || obj.dreamId !== doc.id) return null;
    if (typeof obj.stepIndex !== 'number' || !Number.isFinite(obj.stepIndex)) return null;
    const clamped = Math.max(0, Math.min(doc.steps.length - 1, Math.floor(obj.stepIndex)));
    const completed = Array.isArray(obj.completedStepIds)
      ? obj.completedStepIds.filter((id): id is string => typeof id === 'string')
      : [];
    return {
      version: 1,
      dreamId: doc.id,
      stepIndex: clamped,
      completedStepIds: completed,
      savedAt: typeof obj.savedAt === 'string' ? obj.savedAt : '',
    };
  } catch {
    return null;
  }
}

export function dreamSaveKey(dreamId: string): string {
  return `mo.dreamSave.v1.${dreamId}`;
}
