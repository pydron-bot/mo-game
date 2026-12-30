import { describe, expect, it } from 'vitest';
import { MoSim } from '../src/rules/sim';
import { DEMO_ROOM_ORDER, buildDemoOrderWithAlternatives, isDemoRoomOrder } from '../src/rules/rooms';
import { SeededRng } from '../src/rules/rng';
import { worldTrack } from '../src/rules/song';
import { STEAM_DENSE_THRESHOLD, isInDenseSteam, steamDensityAt } from '../src/rules/roomIdeas';

function enterAltRoom(room: 'morning_market' | 'giant_kitchen', step = 1) {
  const sim = new MoSim(250, {}, { roomOrder: DEMO_ROOM_ORDER, fixedOrder: true });
  sim.state.roomStep = step;
  sim.state.enemies = [];
  sim.state.pendingWaves = [];
  sim.state.phase = 'door_choice';
  sim.state.doorChoices = [room];
  sim.choose(0);
  sim.state.roomEntryTimer = 0;
  return sim;
}

describe('Job 250 · 4 AM Market and Giant Kitchen', () => {
  it('keeps DEMO_ROOM_ORDER unchanged while offering Market & Kitchen as opt-in alternatives', () => {
    expect(DEMO_ROOM_ORDER).not.toContain('morning_market');
    expect(DEMO_ROOM_ORDER).not.toContain('giant_kitchen');
    expect(isDemoRoomOrder(DEMO_ROOM_ORDER)).toBe(true);
    expect(buildDemoOrderWithAlternatives(new SeededRng(1))).toEqual([...DEMO_ROOM_ORDER]);

    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const order = buildDemoOrderWithAlternatives(new SeededRng(seed), true);
      expect(['lantern_street', 'morning_market']).toContain(order[1]);
      expect(['classroom', 'giant_kitchen']).toContain(order[2]);
      expect(order[0]).toBe('water_puppet_stage');
      expect(order[3]).toBe('chapel');
      expect(order[5]).toBe('mirror_stage');
      seen.add(`${order[1]}|${order[2]}`);
    }
    expect(seen.size).toBeGreaterThanOrEqual(3);
  });

  it('gives both rooms distinct music tempos and keys', () => {
    const pond = worldTrack('pond');
    const market = worldTrack('market');
    const kitchen = worldTrack('kitchen');
    expect(market.bpm).toBe(116);
    expect(market.tonic).toBe(4);
    expect(kitchen.bpm).toBe(94);
    expect(kitchen.tonic).toBe(7);
    expect(market.bpm).not.toBe(pond.bpm);
    expect(kitchen.bpm).not.toBe(pond.bpm);
  });

  it('Morning Market guarantees awnings, drops them to stun troubles, and uses market enemy moves', () => {
    const sim = enterAltRoom('morning_market', 1);
    const awnings = sim.state.obstacles.filter((o) => o.kind === 'awning');
    expect(awnings.length).toBeGreaterThanOrEqual(3);
    expect(sim.song.track.bpm).toBe(116);

    const a = awnings[0];
    sim.state.px = a.x;
    sim.state.pz = a.z + 0.6;
    sim.state.enemies = [
      {
        id: sim.state.nextEntityId++, kind: 'roll_call', x: a.x + 0.2, z: a.z, vx: 0, vz: 0,
        facingX: 0, facingZ: 1, radius: 0.56, hp: 90, maxHp: 90, revived: false,
        slowTimer: 0, hitFlash: 0, state: 'chase', stateTimer: 0, cooldown: 0,
        phase: 1, moveIndex: 0, vulnerableTimer: 0,
      },
      {
        id: sim.state.nextEntityId++, kind: 'whisper', x: a.x + 3.0, z: a.z, vx: 0, vz: 0,
        facingX: -1, facingZ: 0, radius: 0.38, hp: 24, maxHp: 24, revived: false,
        slowTimer: 0, hitFlash: 0, state: 'chase', stateTimer: 0, cooldown: 2,
        phase: 1, moveIndex: 0, vulnerableTimer: 0,
      },
    ];
    // Vendor's Calling Arc triggers pull + wider arc (2.35 rad).
    sim.step({ moveX: 0, moveZ: 0 }, 1 / 60);
    const rc = sim.state.enemies[0];
    expect(rc.telegraph?.kind).toBe('arc');
    expect(rc.telegraph?.arcRad).toBeCloseTo(2.35, 2);

    // Strike the awning pole: emits awning_drop, damages & stuns Roll Call underneath!
    sim.state.px = a.x;
    sim.state.pz = a.z + 0.6;
    sim.step({ attackPressed: true }, 1 / 60);
    expect(a.fallen).toBe(true);
    expect(rc.hp).toBeLessThan(90);
    expect(rc.state).toBe('recover');
    expect(rc.stateTimer).toBeGreaterThanOrEqual(1.2);
    expect(sim.state.events.some((e) => e.kind === 'awning_drop')).toBe(true);
  });

  it('Giant Kitchen guarantees breathing steam banks, slows inside thick steam, and uses kitchen moves', () => {
    const sim = enterAltRoom('giant_kitchen', 2);
    const steams = sim.state.obstacles.filter((o) => o.kind === 'steam');
    expect(steams.length).toBeGreaterThanOrEqual(3);
    expect(sim.song.track.bpm).toBe(94);

    // Find a moment where steam bank 0 is dense vs clear.
    let denseTime = 0;
    let clearTime = 0;
    for (let t = 0; t < 12; t += 0.2) {
      if (steamDensityAt(0, t) >= STEAM_DENSE_THRESHOLD && denseTime === 0) denseTime = t;
      if (steamDensityAt(0, t) < 0.15 && clearTime === 0) clearTime = t;
    }
    expect(isInDenseSteam(sim.state.obstacles, steams[0].x, steams[0].z, denseTime)).toBe(true);
    expect(isInDenseSteam(sim.state.obstacles, steams[0].x, steams[0].z, clearTime)).toBe(false);

    // Giant Spoon Sweep: roll_call uses a heavy circle telegraph in Giant Kitchen.
    sim.state.px = steams[0].x;
    sim.state.pz = steams[0].z;
    sim.state.time = denseTime;
    sim.state.enemies = [
      {
        id: sim.state.nextEntityId++, kind: 'roll_call', x: steams[0].x + 1.2, z: steams[0].z, vx: 0, vz: 0,
        facingX: -1, facingZ: 0, radius: 0.56, hp: 90, maxHp: 90, revived: false,
        slowTimer: 0, hitFlash: 0, state: 'chase', stateTimer: 0, cooldown: 0,
        phase: 1, moveIndex: 0, vulnerableTimer: 0,
      },
      {
        id: sim.state.nextEntityId++, kind: 'whisper', x: steams[0].x - 1.2, z: steams[0].z, vx: 0, vz: 0,
        facingX: 1, facingZ: 0, radius: 0.38, hp: 24, maxHp: 24, revived: false,
        slowTimer: 0, hitFlash: 0, state: 'chase', stateTimer: 0, cooldown: 0,
        phase: 1, moveIndex: 0, vulnerableTimer: 0,
      },
    ];
    sim.step({ moveX: 1, moveZ: 0 }, 1 / 60);
    const rc = sim.state.enemies[0];
    const wh = sim.state.enemies[1];
    expect(rc.telegraph?.kind).toBe('circle');
    expect(wh.telegraph?.kind).toBe('line');
    expect(wh.telegraph?.length).toBeCloseTo(3.6, 2);
    // Player speed inside thick steam is slower than normal run speed.
    expect(Math.hypot(sim.state.pvx, sim.state.pvz)).toBeLessThan(sim.tuning.playerSpeed * 0.85);
  });
});
