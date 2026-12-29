import { describe, expect, it } from 'vitest';
import { MoSim } from '../src/rules/sim';
import { DEMO_ROOM_ORDER } from '../src/rules/rooms';
import { createTrap, seedStreetTraps, stepTraps } from '../src/rules/traps';
import type { EnemyState } from '../src/rules/types';

describe('Job 211 Christmas Eve Street traps', () => {
  it('seeds all four homemade traps only on lantern_street and triggers each cleanly', () => {
    expect(seedStreetTraps('water_puppet_stage', () => 1)).toEqual([]);
    let id = 10;
    const traps = seedStreetTraps('lantern_street', () => id++);
    expect(traps.map((t) => t.kind)).toEqual(['marbles', 'light_string', 'paint_bucket', 'sled']);

    const sim = new MoSim(99, {}, { roomOrder: DEMO_ROOM_ORDER, fixedOrder: true });
    // Trigger paint bucket: slows and marks enemy `noticed`!
    const bucket = createTrap(1, 'paint_bucket', 0, 0, 1, 0);
    const enemy: EnemyState = {
      id: 77, kind: 'roll_call' as const, x: 0.4, z: 0, vx: 0, vz: 0, facingX: -1, facingZ: 0,
      radius: 0.5, hp: 100, maxHp: 100, revived: false, slowTimer: 0, hitFlash: 0,
      state: 'windup' as const, stateTimer: 0.5, cooldown: 0, phase: 1 as const, moveIndex: 0, vulnerableTimer: 0,
    };
    const r1 = stepTraps([bucket], [enemy], 1 / 60);
    expect(r1.triggeredIds).toEqual([1]);
    expect(enemy.noticed).toBe(true);
    expect(enemy.slowTimer).toBeGreaterThan(2.0);
    expect(enemy.state).toBe('recover');

    // Trigger sled: slides across lane and knocks enemy backward!
    const sled = createTrap(2, 'sled', 0, 0, 1, 0);
    const e2 = { ...enemy, id: 78, x: 0.5, vx: 0, state: 'chase' as const };
    const r2 = stepTraps([sled], [e2], 1 / 60);
    expect(r2.triggeredIds).toEqual([2]);
    expect(e2.vx).toBeGreaterThan(4.0);
    stepTraps([sled], [e2], 0.25);
    expect(sled.x).toBeGreaterThan(2.0);

    // End-to-end room entry via MoSim: entering lantern_street seeds all 4 homemade traps
    sim.state.phase = 'door_choice';
    sim.state.doorChoices = ['lantern_street'];
    sim.choose(0);
    expect(sim.state.currentRoom).toBe('lantern_street');
    expect((sim.state.traps ?? []).map((t) => t.kind)).toEqual(['marbles', 'light_string', 'paint_bucket', 'sled']);
  });
});
