import { describe, expect, it } from 'vitest';
import { MoSim } from '../src/rules/sim';
import { DEMO_ROOM_ORDER } from '../src/rules/rooms';

describe('Job 212 Endless Classroom rules', () => {
  it('enters classroom at step 2 with Perfect Score waves and strictly valid piece layout', () => {
    expect(DEMO_ROOM_ORDER[2]).toBe('classroom');
    const sim = new MoSim(212, {}, { roomOrder: DEMO_ROOM_ORDER, fixedOrder: true });
    sim.state.roomStep = 1;
    sim.state.phase = 'door_choice';
    sim.state.doorChoices = ['classroom'];
    sim.choose(0);

    expect(sim.state.currentRoom).toBe('classroom');
    expect(sim.state.roomHalfW).toBeGreaterThanOrEqual(18);
    expect(sim.state.roomHalfH).toBeGreaterThanOrEqual(12);
    const hasPerfectScore = sim.state.pendingWaves.some((w) => w.includes('perfect_score'));
    expect(hasPerfectScore).toBe(true);
    // Keep room obstacles clean & never zero-size
    for (const o of sim.state.obstacles) {
      expect(o.hw).toBeGreaterThan(0);
      expect(o.hh).toBeGreaterThan(0);
    }
  });
});
