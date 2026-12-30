import { describe, expect, it } from 'vitest';
import { DEMO_ROOM_ORDER, isDemoRoomOrder, roomTag } from '../src/rules/rooms';
import { MoSim } from '../src/rules/sim';

describe('the level shown in the corner', () => {
  it('counts five levels and leaves the chapel rest out', () => {
    expect(DEMO_ROOM_ORDER.map((_, step) => roomTag(DEMO_ROOM_ORDER, step))).toEqual([
      'Level 1/5', 'Level 2/5', 'Level 3/5', 'A quiet moment', 'Level 4/5', 'Level 5/5',
    ]);
  });

  it('never lets a demo player enter giant_kitchen or morning_market', () => {
    expect(DEMO_ROOM_ORDER).not.toContain('giant_kitchen');
    expect(DEMO_ROOM_ORDER).not.toContain('morning_market');
    expect(isDemoRoomOrder(DEMO_ROOM_ORDER)).toBe(true);
    expect(isDemoRoomOrder(['water_puppet_stage', 'giant_kitchen'])).toBe(false);
    expect(isDemoRoomOrder(['water_puppet_stage', 'morning_market'])).toBe(false);

    const sim = new MoSim(42, {}, { roomOrder: DEMO_ROOM_ORDER, fixedOrder: true });
    for (let step = 0; step < DEMO_ROOM_ORDER.length - 1; step++) {
      sim.state.enemies = [];
      sim.state.pendingWaves = [];
      sim.step({}, 1 / 60);
      if (sim.state.phase === 'gift_choice') sim.choose(0);
      expect(sim.state.phase).toBe('door_choice');
      for (const ch of sim.state.doorChoices) {
        expect(ch).not.toBe('giant_kitchen');
        expect(ch).not.toBe('morning_market');
      }
      sim.choose(0);
    }
  });
});
