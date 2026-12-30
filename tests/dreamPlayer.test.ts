import { describe, expect, it } from 'vitest';
import {
  MOON_POND_DREAM,
  acceptOfferHelp,
  completeCurrentStep,
  createDreamPlayerState,
  createFridgeDrawingRecord,
  createLeafPuzzleState,
  createMoonPuzzleState,
  currentDreamStep,
  isValidPuppetDrawing,
  jumpToDreamStep,
  moveMoonPiece,
  normalizeStrokesForPuppet,
  parseDreamSave,
  parseFridgeDrawings,
  requestNextHint,
  restartDream,
  rotateMoonPiece,
  serializeDreamSave,
  tapLeaf,
  tickDreamPlayer,
  tickLeafPuzzle,
  type JoinStep,
  type ListenStep,
} from '../src/dreams';

describe('dreamPlayer (Job 266)', () => {
  it('progresses hints at 20 s, 45 s, and 90 s and completes on offer_help', () => {
    const s = createDreamPlayerState(MOON_POND_DREAM, 0);
    expect(s.hintStage).toBe('none');

    expect(tickDreamPlayer(s, 19)).toBe('none');
    expect(tickDreamPlayer(s, 1)).toBe('look');
    expect(tickDreamPlayer(s, 25)).toBe('gold_line');
    expect(tickDreamPlayer(s, 45)).toBe('offer_help');

    acceptOfferHelp(MOON_POND_DREAM, s);
    expect(s.stepIndex).toBe(1);
    expect(s.hintStage).toBe('none');
    expect(s.helpedCount).toBe(1);
    expect(s.completedStepIds).toEqual(['opening']);
  });

  it('supports manual hints, step jumps, restarts, and versioned save round-trips', () => {
    const s = createDreamPlayerState(MOON_POND_DREAM, 2);
    expect(currentDreamStep(MOON_POND_DREAM, s).id).toBe('moon');
    expect(requestNextHint(s)).toBe('look');
    expect(requestNextHint(s)).toBe('gold_line');
    expect(requestNextHint(s)).toBe('offer_help');

    const raw = serializeDreamSave(s, '2026-12-30T21:00:00Z');
    const loaded = parseDreamSave(raw, MOON_POND_DREAM);
    expect(loaded).not.toBeNull();
    expect(loaded!.stepIndex).toBe(2);
    expect(parseDreamSave('{"version":99}', MOON_POND_DREAM)).toBeNull();

    jumpToDreamStep(MOON_POND_DREAM, s, 4);
    expect(currentDreamStep(MOON_POND_DREAM, s).id).toBe('ending');
    expect(completeCurrentStep(MOON_POND_DREAM, s)).toBe(true);
    expect(s.finished).toBe(true);

    const fresh = restartDream(MOON_POND_DREAM);
    expect(fresh.stepIndex).toBe(0);
    expect(fresh.completedStepIds).toEqual([]);
  });

  it('supports sooner and off hint timings per docs/dreams.md', () => {
    const fast = createDreamPlayerState(MOON_POND_DREAM, 0, 'sooner');
    expect(tickDreamPlayer(fast, 8)).toBe('look');
    expect(tickDreamPlayer(fast, 10)).toBe('gold_line');
    expect(tickDreamPlayer(fast, 18)).toBe('offer_help');

    const off = createDreamPlayerState(MOON_POND_DREAM, 0, 'off');
    expect(tickDreamPlayer(off, 120)).toBe('none');
  });
});

describe('Moon Pond rules (Job 267)', () => {
  it('handles lily-leaf spoon rhythm without ever resetting on a wrong leaf', () => {
    const step = MOON_POND_DREAM.steps[1] as ListenStep;
    const leaves = createLeafPuzzleState();

    // First correct leaf
    const r1 = tapLeaf(step, leaves, step.sequence[0]);
    expect(r1.correct).toBe(true);
    expect(leaves.progress).toBe(1);

    // Wrong leaf dips, Ella wobbles, frog glares — progress stays 1!
    const rw = tapLeaf(step, leaves, 0);
    expect(rw.correct).toBe(false);
    expect(leaves.progress).toBe(1);
    expect(leaves.dipLeafId).toBe(0);
    expect(leaves.wobbleTimer).toBeGreaterThan(0);
    expect(leaves.frogOffendedTimer).toBeGreaterThan(0);

    tickLeafPuzzle(leaves, 2);
    expect(leaves.dipLeafId).toBeNull();
    expect(leaves.wobbleTimer).toBe(0);

    expect(tapLeaf(step, leaves, step.sequence[1]).correct).toBe(true);
    const r3 = tapLeaf(step, leaves, step.sequence[2]);
    expect(r3.correct).toBe(true);
    expect(r3.completed).toBe(true);
  });

  it('auto-turns nearby moon pieces so one finger can snap all five and light the pond', () => {
    const step = MOON_POND_DREAM.steps[2] as JoinStep;
    const moon = createMoonPuzzleState(step);

    for (let i = 0; i < step.pieces.length; i++) {
      const def = step.pieces[i];
      // Drag near target with initial wrong angle; repeated small drags auto-turn it smoothly into snap!
      let snapped = false;
      for (let t = 0; t < 20 && !snapped; t++) {
        snapped = moveMoonPiece(step, moon, def.id, def.targetX + 0.05, def.targetZ, 0.1);
      }
      expect(snapped).toBe(true);
      expect(moon.litCount).toBe(i + 1);
      expect(moon.pondLight).toBeCloseTo((i + 1) / 5);
    }
    expect(moon.done).toBe(true);

    // Manual wheel rotation path still works too
    const m2 = createMoonPuzzleState(step);
    const p0 = step.pieces[0];
    moveMoonPiece(step, m2, p0.id, p0.targetX, p0.targetZ, 0);
    expect(rotateMoonPiece(step, m2, p0.id, -p0.startAngle)).toBe(true);
  });

  it('accepts even a single dot drawing and saves it cleanly for the fridge', () => {
    expect(isValidPuppetDrawing([])).toBe(false);
    expect(isValidPuppetDrawing([[{ x: 0.1, y: 0.2 }]])).toBe(true);

    const poly = normalizeStrokesForPuppet([[{ x: 0, y: 0 }]]);
    expect(poly.closed).toBe(true);
    expect(poly.points.length).toBeGreaterThanOrEqual(8);

    const rec = createFridgeDrawingRecord('pond', [[{ x: 0.1, y: 0.2 }]], '2026-12-30T21:00:00Z');
    const parsed = parseFridgeDrawings(JSON.stringify([rec]));
    expect(parsed).toHaveLength(1);
    expect(parsed[0].dreamId).toBe('pond');
  });
});
