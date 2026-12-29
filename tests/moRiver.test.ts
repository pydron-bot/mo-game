import { describe, expect, it } from 'vitest';
import { MoSim } from '../src/rules/sim';
import { DEMO_ROOM_ORDER } from '../src/rules/rooms';
import {
  createScooterState,
  SCOOTER_JUMP_CLEAR_Y,
  seedRiverTraffic,
  stepRiverTraffic,
  stepScooter,
} from '../src/rules/scooterRiver';

describe('Job 213 Motorbike River kick-scooter rules', () => {
  it('carves with lean, bunny-hops over bikes, widens passing strikes, and parts traffic', () => {
    const sc = createScooterState(true);
    // Accelerate forward (-z), then carve right (+x) -> leans cleanly
    for (let i = 0; i < 20; i++) stepScooter(sc, 0, -1, false, 1 / 60);
    expect(sc.speed).toBeGreaterThan(4.0);
    expect(sc.passStrikeMul).toBeGreaterThan(1.15);

    for (let i = 0; i < 12; i++) stepScooter(sc, 1, -0.6, false, 1 / 60);
    expect(Math.abs(sc.lean)).toBeGreaterThan(0.15);

    // Bunny hop rises above clearance height and returns cleanly to ground
    stepScooter(sc, 0, 0, true, 1 / 60);
    let maxY = 0;
    for (let i = 0; i < 60; i++) {
      stepScooter(sc, 0, 0, false, 1 / 60);
      if (sc.jumpY > maxY) maxY = sc.jumpY;
    }
    expect(maxY).toBeGreaterThan(SCOOTER_JUMP_CLEAR_Y * 2);
    expect(sc.jumpY).toBe(0);

    // Traffic gently parts laterally around Ella and never hits her while airborne
    let id = 1;
    const bikes = seedRiverTraffic('motorbike_river', 20, () => id++);
    expect(bikes.length).toBeGreaterThanOrEqual(6);
    const b0 = bikes[0];
    b0.x = -3.0;
    b0.speed = 6.0;
    for (let i = 0; i < 30; i++) stepRiverTraffic([b0], 0, b0.baseZ, 0, 20, 1 / 60);
    expect(Math.abs(b0.partOffsetZ)).toBeGreaterThan(0.2);

    // Direct airborne pass clears cleanly with null hit
    b0.x = 0;
    b0.z = b0.baseZ;
    b0.partOffsetZ = 0;
    b0.hitCooldown = 0;
    const airHit = stepRiverTraffic([b0], 0, b0.baseZ, SCOOTER_JUMP_CLEAR_Y + 0.25, 20, 1 / 60);
    expect(airHit).toBeNull();

    // End-to-end MoSim entry seeds scooter + parting bikes
    const sim = new MoSim(213, {}, { roomOrder: DEMO_ROOM_ORDER, fixedOrder: true });
    sim.state.roomStep = 3;
    sim.state.phase = 'door_choice';
    sim.state.doorChoices = ['motorbike_river'];
    sim.choose(0);
    expect(sim.state.currentRoom).toBe('motorbike_river');
    expect(sim.state.scooter?.active).toBe(true);
    expect((sim.state.riverBikes ?? []).length).toBeGreaterThanOrEqual(3);
  });
});
