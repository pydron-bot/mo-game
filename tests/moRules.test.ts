import { describe, expect, it } from 'vitest';
import { MoSim, MO_DT } from '../src/rules/sim';
import { MO_GIFTS, hasWaveHatSynergy } from '../src/rules/gifts';
import { DEFAULT_MO_TUNING } from '../src/rules/tuning';
import { EMPTY_INPUT } from '../src/rules/types';
import { SeededRng } from '../src/rules/rng';
import { makeHumanBot } from './helpers/moBots';

describe('Mơ pure-TS rules (Job 206 b)', () => {
  it('replays whole nights identically from the same seed and input tape', () => {
    const s1 = new MoSim(1337, {}, { sleepWell: false });
    const s2 = new MoSim(1337, {}, { sleepWell: false });
    const b1 = makeHumanBot(13, 0.85, new SeededRng(99));
    const b2 = makeHumanBot(13, 0.85, new SeededRng(99));
    for (let i = 0; i < 60 * 60; i++) {
      s1.step(b1(s1), MO_DT);
      s2.step(b2(s2), MO_DT);
    }
    expect(s1.stateHash()).toBe(s2.stateHash());
  });

  it('keeps a player who does nothing in room 1 alive for at least 20 s', () => {
    let minAlive = Infinity;
    for (let s = 1; s <= 12; s++) {
      const sim = new MoSim(s * 31 + 7, {}, { sleepWell: false });
      for (let i = 0; i < 60 * 120; i++) {
        sim.step(EMPTY_INPUT, MO_DT);
        if (sim.state.phase === 'woke_lost') break;
      }
      minAlive = Math.min(minAlive, sim.state.time);
    }
    console.log(`[206b] does-nothing minAlive=${minAlive.toFixed(1)}s`);
    expect(minAlive).toBeGreaterThanOrEqual(20);
  });

  it('responds to attack next tick, cancels any attack with dash, and never strikes in first 2 s', () => {
    const sim = new MoSim(7);
    sim.state.enemies = [sim.state.enemies[0]];
    const e = sim.state.enemies[0];
    e.x = sim.state.px;
    e.z = sim.state.pz - 1.4;
    const hpBefore = e.hp;

    sim.step({ attackPressed: true });
    expect(sim.state.attackTimer).toBeGreaterThan(0);
    expect(e.hp).toBeLessThan(hpBefore);

    sim.step({ dashPressed: true, moveX: 1, moveZ: 0 });
    expect(sim.state.dashTimer).toBeGreaterThan(0);
    expect(sim.state.attackTimer).toBe(0);
    expect(sim.state.hitstopTimer).toBe(0);

    const graceSim = new MoSim(12);
    graceSim.state.enemies[0].x = graceSim.state.px;
    graceSim.state.enemies[0].z = graceSim.state.pz - 1.2;
    graceSim.state.enemies[0].cooldown = 0;
    for (let i = 0; i < 119; i++) {
      graceSim.step({});
      expect(graceSim.state.enemies[0].state).not.toBe('windup');
    }
  });

  it('keeps telegraph floors even if someone tunes them too low', () => {
    const sim = new MoSim(42, {
      whisperTelegraphSec: 0.1,
      rollCallTelegraphSec: 0.2,
      perfectTelegraphSec: 0.2,
      mirrorLightTelegraphSec: 0.1,
      mirrorHeavyTelegraphSec: 0.2,
    });
    sim.state.roomEntryTimer = 0;
    sim.state.enemies = [
      { ...sim.state.enemies[0], kind: 'whisper', x: 0, z: 3.4, cooldown: 0 },
      { ...sim.state.enemies[0], id: 901, kind: 'roll_call', x: 1, z: 3.4, cooldown: 0 },
      { ...sim.state.enemies[0], id: 902, kind: 'perfect_score', x: -1, z: 3.4, cooldown: 0 },
    ];
    sim.step({});
    const w = sim.state.enemies.find((x) => x.kind === 'whisper')!;
    const r = sim.state.enemies.find((x) => x.kind === 'roll_call')!;
    const windups = sim.state.enemies.filter((x) => x.state === 'windup');
    expect(windups.length).toBeLessThanOrEqual(2);
    expect(w.telegraph!.duration).toBeGreaterThanOrEqual(0.45);
    expect(r.telegraph!.duration).toBeGreaterThanOrEqual(0.8);
  });

  it('revives Perfect Score once at 2 HP, strips/restores Roll Call name, and honours knowThatName', () => {
    const sim = new MoSim(5);
    sim.state.pendingWaves = [];
    sim.state.enemies = [{
      id: 500, kind: 'perfect_score', x: 0, z: 3.2, vx: 0, vz: 0, facingX: 0, facingZ: 1,
      radius: 0.72, hp: 8, maxHp: 195, revived: false, slowTimer: 0, hitFlash: 0,
      state: 'chase', stateTimer: 0, cooldown: 5, phase: 1, moveIndex: 0, vulnerableTimer: 0,
    }];
    sim.step({ attackPressed: true });
    expect(sim.state.enemies).toHaveLength(1);
    expect(sim.state.enemies[0].revived).toBe(true);
    expect(sim.state.enemies[0].hp).toBe(DEFAULT_MO_TUNING.perfectReviveHp);

    for (let i = 0; i < 20; i++) sim.step({});
    sim.step({ attackPressed: true });
    expect(sim.state.enemies).toHaveLength(0);

    const rcSim = new MoSim(8);
    rcSim.state.pendingWaves = [];
    rcSim.state.enemies = [{
      id: 600, kind: 'roll_call', x: 0, z: 3.4, vx: 0, vz: 0, facingX: 0, facingZ: 1,
      radius: 0.56, hp: 8, maxHp: 175, revived: false, slowTimer: 0, hitFlash: 0,
      state: 'windup', stateTimer: 0, cooldown: 5,
      telegraph: { kind: 'arc', x: 0, z: 3.4, dirX: 0, dirZ: 1, radius: 3.6, length: 3.6, arcRad: 1.5, heavy: true, elapsed: 0.91, duration: 0.92, sourceId: 600 },
      phase: 1, moveIndex: 0, vulnerableTimer: 0,
    }];
    rcSim.step({});
    expect(rcSim.state.nameStage).toBe(1);
    rcSim.step({ attackPressed: true });
    for (let i = 0; i < 6; i++) rcSim.step({});
    expect(rcSim.state.enemies).toHaveLength(0);
    expect(rcSim.state.nameStage).toBe(0);

    rcSim.state.gifts.push('knowThatName');
    rcSim.state.hurtInvuln = 0;
    rcSim.state.pendingWaves = [];
    rcSim.state.enemies = [{
      id: 601, kind: 'roll_call', x: 0, z: 3.4, vx: 0, vz: 0, facingX: 0, facingZ: 1,
      radius: 0.56, hp: 175, maxHp: 175, revived: false, slowTimer: 0, hitFlash: 0,
      state: 'windup', stateTimer: 0, cooldown: 5,
      telegraph: { kind: 'arc', x: 0, z: 3.4, dirX: 0, dirZ: 1, radius: 3.6, length: 3.6, arcRad: 1.5, heavy: true, elapsed: 0.91, duration: 0.92, sourceId: 601 },
      phase: 1, moveIndex: 0, vulnerableTimer: 0,
    }];
    rcSim.step({});
    expect(rcSim.state.nameStage).toBe(0);
  });

  it('defines all 14 family/tale gifts, hit counts, mechanics, and boss ending beat', () => {
    expect(MO_GIFTS).toHaveLength(14);
    expect(hasWaveHatSynergy(['risingWater', 'turtleClaw'])).toBe(true);
    expect(MO_GIFTS.find((g) => g.id === 'someoneBesideMe')?.short).toBe('?');

    expect(Math.ceil(DEFAULT_MO_TUNING.whisperHp / DEFAULT_MO_TUNING.staffDamage1)).toBeGreaterThanOrEqual(2);
    expect(Math.ceil(DEFAULT_MO_TUNING.whisperHp / DEFAULT_MO_TUNING.staffDamage1)).toBeLessThanOrEqual(3);
    expect(Math.ceil(DEFAULT_MO_TUNING.rollCallHp / DEFAULT_MO_TUNING.staffDamage1)).toBeGreaterThanOrEqual(8);
    expect(Math.ceil(DEFAULT_MO_TUNING.rollCallHp / DEFAULT_MO_TUNING.staffDamage1)).toBeLessThanOrEqual(10);
    expect(Math.ceil(DEFAULT_MO_TUNING.perfectHp / DEFAULT_MO_TUNING.staffDamage1)).toBeGreaterThanOrEqual(8);
    expect(Math.ceil(DEFAULT_MO_TUNING.perfectHp / DEFAULT_MO_TUNING.staffDamage1)).toBeLessThanOrEqual(10);

    const bSim = new MoSim(9);
    bSim.state.gifts.push('beautiful');
    bSim.state.hp = 32;
    bSim.state.nameStage = 2;
    bSim.state.hurtInvuln = 0;
    bSim.state.enemies = [{ ...bSim.state.enemies[0], kind: 'whisper', x: 0, z: 2.0, state: 'windup', telegraph: { kind: 'line', x: 0, z: 2.0, dirX: 0, dirZ: 1, radius: 0.72, length: 2.95, arcRad: 0, heavy: false, elapsed: 0.57, duration: 0.58, sourceId: 1 } }];
    bSim.step({});
    expect(bSim.state.beautifulUsedRoom).toBe(true);
    expect(bSim.state.whisperScatterTimer).toBeCloseTo(4.0, 1);
    expect(bSim.state.nameStage).toBe(0);

    const oSim = new MoSim(10);
    oSim.state.gifts.push('someoneBesideMe');
    oSim.state.facingX = 0;
    oSim.state.facingZ = -1;
    oSim.state.hurtInvuln = 0;
    oSim.state.enemies = [{ ...oSim.state.enemies[0], kind: 'roll_call', x: 0, z: 6.2, state: 'windup', telegraph: { kind: 'arc', x: 0, z: 6.2, dirX: 0, dirZ: -1, radius: 3.6, length: 3.6, arcRad: 1.5, heavy: true, elapsed: 0.91, duration: 0.92, sourceId: 1 } }];
    const hpStart = oSim.state.hp;
    oSim.step({});
    expect(oSim.state.someoneBesideMeUsed).toBe(true);
    expect(oSim.state.hp).toBe(hpStart);

    const nSim = new MoSim(11);
    nSim.state.gifts.push('spaghettiNight');
    nSim.state.hp = 60;
    nSim.state.enemies = [];
    nSim.state.pendingWaves = [];
    nSim.step({});
    expect(nSim.state.hp).toBe(60 + 28 + 12);
    expect(nSim.state.spaghettiSlowNext).toBe(3);

    const fSim = new MoSim(12);
    fSim.state.gifts.push('fore');
    fSim.state.pendingWaves = [];
    fSim.state.enemies = [
      { ...fSim.state.enemies[0], id: 700, kind: 'whisper', x: 0, z: 1.8, hp: 200, maxHp: 200 },
      { ...fSim.state.enemies[0], id: 701, kind: 'roll_call', x: 0, z: -0.2, hp: 300, maxHp: 300 },
    ];
    for (let i = 0; i < 30; i++) fSim.step({ attackHeld: true });
    fSim.step({ attackHeld: false });
    expect(fSim.state.enemies[0].arcTimer).toBeGreaterThan(0);
    for (let i = 0; i < 34; i++) fSim.step({});
    expect(fSim.state.enemies.find((e) => e.id === 701)!.hp).toBeLessThan(300);

    const cSim = new MoSim(13);
    cSim.state.gifts.push('colorWithMe');
    cSim.step({ dashPressed: true, moveX: 1, moveZ: 0 });
    for (let i = 0; i < 25; i++) cSim.step({});
    cSim.step({ dashPressed: true, moveX: 0, moveZ: -1 });
    expect(cSim.state.crayonLines).toHaveLength(2);
    expect(cSim.state.crayonLines[0].colorIndex).toBe(0);
    expect(cSim.state.crayonLines[1].colorIndex).toBe(1);

    const mSim = new MoSim(14);
    mSim.state.currentRoom = 'mirror_stage';
    mSim.state.enemies = [{ ...mSim.state.enemies[0], kind: 'mirror_girl', x: mSim.state.px, z: mSim.state.pz - 1.0, phase: 3, state: 'offer_hand' }];
    mSim.step({ interactPressed: true });
    expect(mSim.state.bossEndingTimer).toBeGreaterThan(1.5);
    expect(mSim.state.phase).toBe('playing');
    expect(mSim.state.roomMessage).toBe("You're beautiful.");
    for (let i = 0; i < 125; i++) mSim.step({});
    expect(mSim.state.phase).toBe('woke_won');
  });
});
