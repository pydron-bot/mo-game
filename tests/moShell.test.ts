import { describe, expect, it } from 'vitest';
import { DEMO_ROOM_ORDER } from '../src/rules/rooms';
import { MoSim } from '../src/rules/sim';
import { DEFAULT_WORDS } from '../src/schema/defaults';
import {
  DEFAULT_MO_SETTINGS,
  advanceDayAfterLoss,
  dayHeaderText,
  migrateMoSave,
  wakeStoryBySource,
} from '../src/shell/settings';
import { OPENING_STORY_BEATS, SpoonRhythmTracker } from '../src/shell/story';
import { TutorialTracker } from '../src/shell/tutorial';
import { findLineById, resolveMemoryLine, uiText } from '../src/shell/words';

describe('Job 210 shell rules', () => {
  it('follows fixed DEMO_ROOM_ORDER with the Chapel rest between 3 and 4', () => {
    expect(DEMO_ROOM_ORDER).toEqual([
      'water_puppet_stage',
      'lantern_street',
      'classroom',
      'chapel',
      'motorbike_river',
      'mirror_stage',
    ]);
    const sim = new MoSim(42, {}, { roomOrder: DEMO_ROOM_ORDER, fixedOrder: true });
    const visited: string[] = [sim.state.currentRoom];
    for (let i = 0; i < 5; i++) {
      sim.state.enemies = [];
      sim.state.pendingWaves = [];
      sim.step({});
      if (sim.state.phase === 'gift_choice') sim.choose(0);
      expect(sim.state.phase).toBe('door_choice');
      expect(sim.state.doorChoices.length).toBe(1);
      sim.choose(0);
      visited.push(sim.state.currentRoom);
    }
    expect(visited).toEqual([...DEMO_ROOM_ORDER]);
  });

  it('fills Vietnamese line gaps only for learned word IDs and unlocks whole ending sentence', () => {
    const line = findLineById('grandma_beautiful')!;
    const initial = resolveMemoryLine(line, new Set(['dep']), 'normal');
    expect(initial.filledCount).toBe(1);
    expect(initial.totalGated).toBe(3);
    expect(initial.isComplete).toBe(false);
    expect(initial.parts.find((p) => p.learnWord === 'con')?.display).toBe('_____');
    expect(initial.parts.find((p) => p.learnWord === 'dep')?.display).toBe('beautiful');
    expect(initial.parts.find((p) => p.learnWord === 'lam')?.display).toBe('_____');

    const moreMode = resolveMemoryLine(line, new Set(['dep']), 'more');
    expect(moreMode.parts.find((p) => p.learnWord === 'con')?.state).toBe('hint');
    expect(moreMode.parts.find((p) => p.learnWord === 'con')?.display).toBe('you');

    const offMode = resolveMemoryLine(line, new Set(['dep', 'con', 'lam']), 'off');
    expect(offMode.parts.every((p) => p.display === '')).toBe(true);

    const ending = findLineById('grandma_loves_ella')!;
    const partial = resolveMemoryLine(ending, new Set(['dep']), 'normal');
    expect(partial.isComplete).toBe(false);
    const full = resolveMemoryLine(ending, new Set(['ba_grandma', 'thuong', 'con']), 'normal');
    expect(full.isComplete).toBe(true);
    expect(full.parts.map((p) => p.display).join(' ')).toBe('Grandma loves you');
    expect(DEFAULT_WORDS.lines.every((l) => l.draft)).toBe(true);
    expect(uiText('titleDream', true)).toBe('Mơ');
    expect(uiText('titleDream', false)).toBe('Dream');
  });

  it('migrates v1 saves to v2 and runs the 3-day waking arc cleanly', () => {
    const mig = migrateMoSave({ version: 1, losses: 2, wins: 1, seed: 77, roomStep: 3, weapon: 'hat' }, 1)!;
    expect(mig.losses).toBe(2);
    expect(mig.wins).toBe(1);
    expect(mig.weapon).toBe('hat');
    expect(mig.day).toBe(3);
    expect(mig.learnedWords).toEqual(['dep']);
    expect(mig.settings).toEqual(DEFAULT_MO_SETTINGS);

    expect(advanceDayAfterLoss(1)).toBe(2);
    expect(advanceDayAfterLoss(2)).toBe(3);
    expect(advanceDayAfterLoss(3)).toBe(1);
    expect(dayHeaderText(1)).toContain('3 days before Christmas');
    expect(dayHeaderText(3)).toContain('1 day before Christmas');
    expect(wakeStoryBySource('roll_call', 2, true).body).toContain('attendance slip');
  });

  it('tracks one-at-a-time Level 1 learning with real device glyphs', () => {
    const sim = new MoSim(7, {}, { roomOrder: DEMO_ROOM_ORDER, fixedOrder: true });
    const tut = new TutorialTracker(false);
    expect(tut.current(sim.state, 'touch')?.control).toBe('Drag left thumb');
    expect(tut.current(sim.state, 'keyboard')?.control).toBe('WASD');
    expect(tut.current(sim.state, 'gamepad')?.control).toBe('L-Stick');

    sim.state.pvx = 3.0;
    tut.observe(sim.state, 0.5);
    expect(tut.current(sim.state, 'keyboard')?.id).toBe('attack');

    sim.state.attackTimer = 0.1;
    tut.observe(sim.state, 0.02);
    expect(tut.current(sim.state, 'gamepad')?.id).toBe('dash');

    tut.skip();
    expect(tut.current(sim.state, 'keyboard')).toBeNull();
    tut.reset();
    expect(tut.current(sim.state, 'keyboard')?.id).toBe('move');
  });

  it('plays spoon-on-pot rhythm memory at Level 1 BPM without punishing misses', () => {
    expect(OPENING_STORY_BEATS.some((b) => b.kind === 'memory' && b.rhythm)).toBe(true);
    const r = new SpoonRhythmTracker();
    expect(r.bpm).toBe(108);
    expect(r.completed).toBe(false);
    r.step(0.6);
    expect(r.tap().done).toBe(false);
    expect(r.tap().done).toBe(false);
    expect(r.tap().done).toBe(true);
    expect(r.completed).toBe(true);
  });
});
