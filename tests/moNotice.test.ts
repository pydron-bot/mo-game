/**
 * Beat, weapon chorus & Ella's *Để ý* ("to notice") verification (Job 209).
 */
import { describe, expect, it } from 'vitest';
import { MO_BEAT_SEC, MO_INTRO_TAP_BEATS, MO_ON_BEAT_BONUS, sampleBeat } from '../src/rules/beat';
import { SeededRng } from '../src/rules/rng';
import { MO_DT, MoSim } from '../src/rules/sim';
import { EMPTY_INPUT, type InputState } from '../src/rules/types';

function makeRunnerBot(seed: number, useNotice: boolean) {
  const rng = new SeededRng(seed);
  const queue: Array<{
    px: number;
    pz: number;
    enemies: Array<{ id: number; x: number; z: number; state: string; telegraph?: { x: number; z: number; radius: number; length: number } }>;
  }> = [];
  const delayTicks = 16; // realistic 0.27 s human reaction time!
  let holdDashTicks = 0;
  let noticeCooldownTicks = 0;

  return (sim: MoSim): InputState => {
    const s = sim.state;
    const inp: InputState = { ...EMPTY_INPUT };
    if (s.phase === 'gift_choice') { inp.chooseIndex = rng.int(0, s.giftChoices.length - 1); return inp; }
    if (s.phase === 'door_choice') { inp.chooseIndex = 0; return inp; }
    if (s.phase !== 'playing') return inp;

    queue.push({
      px: s.px,
      pz: s.pz,
      enemies: s.enemies.map((e) => ({
        id: e.id,
        x: e.x,
        z: e.z,
        state: e.state,
        telegraph: e.telegraph ? { x: e.telegraph.x, z: e.telegraph.z, radius: e.telegraph.radius, length: e.telegraph.length } : undefined,
      })),
    });
    const obs = queue.length > delayTicks ? queue.shift()! : queue[0];
    if (!obs.enemies.length) return inp;

    const offer = obs.enemies.find((e) => e.state === 'offer_hand');
    if (offer) {
      const dx = offer.x - obs.px;
      const dz = offer.z - obs.pz;
      const d = Math.hypot(dx, dz) || 1;
      inp.moveX = dx / d;
      inp.moveZ = dz / d;
      inp.interactPressed = d < 2.2;
      return inp;
    }

    if (noticeCooldownTicks > 0) noticeCooldownTicks--;
    const nearest = [...obs.enemies].sort((a, b) => Math.hypot(a.x - obs.px, a.z - obs.pz) - Math.hypot(b.x - obs.px, b.z - obs.pz))[0];
    const dx = nearest.x - obs.px;
    const dz = nearest.z - obs.pz;
    const dist = Math.hypot(dx, dz) || 1;
    inp.aimX = dx / dist;
    inp.aimZ = dz / dist;

    // Always respect late incoming blows first (never freeze inside a blow that's about to land!)
    for (const e of obs.enemies) {
      if (!e.telegraph) continue;
      const td = Math.hypot(obs.px - e.telegraph.x, obs.pz - e.telegraph.z);
      const inZone = td < Math.max(e.telegraph.radius, e.telegraph.length) + 1.25;
      if (inZone && holdDashTicks <= 0 && rng.next() < 0.35) {
        inp.moveX = (obs.px - e.telegraph.x) / (td || 1);
        inp.moveZ = (obs.pz - e.telegraph.z) / (td || 1);
        inp.dashPressed = true;
        holdDashTicks = 16;
        return inp;
      }
    }
    if (holdDashTicks > 0) {
      holdDashTicks--;
      return inp;
    }

    // Careful player pauses safely when 1+ non-telegraphing enemies enter reach,
    // slowing the dream to 0.5x and stepping straight in with a sweeping 2.0x swing!
    if (useNotice && s.noticeActive) {
      if (dist <= sim.tuning.staffRange + 0.1) {
        noticeCooldownTicks = 45;
        inp.attackPressed = true;
        return inp;
      }
      inp.moveX = dx / dist;
      inp.moveZ = dz / dist;
      return inp;
    }
    const anyLateThreat = obs.enemies.some((e) => e.telegraph);
    if (useNotice && !anyLateThreat && s.noticeCharge >= 0.65 && noticeCooldownTicks <= 0 && dist > 2.6 && dist < 5.0) {
      return inp;
    }

    if (s.giftMeter >= sim.tuning.giftMeterMax && dist < 4.5) {
      inp.giftPressed = true;
      return inp;
    }
    if (dist > 2.2) {
      inp.moveX = dx / dist;
      inp.moveZ = dz / dist;
    }
    if (dist < 2.8 && s.tick % 22 === 0) {
      inp.attackPressed = true;
    } else if (!s.hatOut && s.hatCooldown <= 0 && dist < 6.8 && s.tick % 44 === 0) {
      inp.throwPressed = true;
    }
    return inp;
  };
}

describe('Beat, Chorus & Để ý ("to notice")', () => {
  it('starts with Ella tapping alone for 4 beats before instruments join and bonuses on-beat hits', () => {
    expect(sampleBeat(0.2).fingersOnly).toBe(true);
    expect(sampleBeat(MO_BEAT_SEC * MO_INTRO_TAP_BEATS - 0.05).fingersOnly).toBe(true);
    expect(sampleBeat(MO_BEAT_SEC * MO_INTRO_TAP_BEATS + 0.05).fingersOnly).toBe(false);
    expect(sampleBeat(MO_BEAT_SEC * 2).onBeat).toBe(true);
    expect(sampleBeat(MO_BEAT_SEC * 2.5).onBeat).toBe(false);
    expect(MO_ON_BEAT_BONUS).toBeGreaterThan(1.0);

    // Chorus lasts 4 s and fires 8 beats while staying steerable.
    const sim = new MoSim(42);
    sim.state.giftMeter = sim.tuning.giftMeterMax;
    sim.step({ giftPressed: true, moveX: 1 }, MO_DT);
    expect(sim.state.chorusTimer).toBeGreaterThan(3.9);
    const startX = sim.state.px;
    let chorusBeats = 0;
    for (let i = 0; i < 260; i++) {
      sim.step({ moveX: 0.8 }, MO_DT);
      chorusBeats += sim.state.events.filter((e) => e.kind === 'chorus_beat').length;
    }
    expect(chorusBeats).toBeGreaterThanOrEqual(7); // beat 0 emitted on start + beats 1..7
    expect(sim.state.px).toBeGreaterThan(startX + 2.0); // player steered freely!
    expect(sim.state.chorusTimer).toBe(0);
  });

  it('activates Để ý after ~0.35 s stillness, slows dream 0.5x, cancels on move, and buffs next hit', () => {
    const sim = new MoSim(7);
    const e = sim.state.enemies[0];
    e.x = sim.state.px;
    e.z = sim.state.pz - 3.2;

    // Stand still for 0.40 s
    for (let i = 0; i < 26; i++) sim.step({}, MO_DT);
    expect(sim.state.noticeActive).toBe(true);
    expect(sim.state.noticeWeakTargetId).toBe(e.id);
    expect(e.noticed).toBe(true);
    expect(sim.state.noticedKinds).toContain(e.kind);

    // Dream world slows to 0.5x while Để ý runs
    const t0 = sim.state.songTime;
    sim.step({}, MO_DT);
    expect(sim.state.songTime - t0).toBeCloseTo(MO_DT * 0.5, 4);

    // Moving immediately ends Để ý while keeping the strong-hit bonus ready!
    sim.step({ moveZ: -1 }, MO_DT);
    expect(sim.state.noticeActive).toBe(false);
    expect(sim.state.noticeReadyHitTimer).toBeGreaterThan(0.5);

    const hpBefore = e.hp;
    e.x = sim.state.px;
    e.z = sim.state.pz - 1.5;
    sim.step({ attackPressed: true }, MO_DT);
    expect(hpBefore - e.hp).toBeGreaterThanOrEqual(sim.tuning.staffDamage1 * 2.9);
  });

  it('lets a player who uses Để ý finish clearly better than one who ignores it', () => {
    let dmgNoNotice = 0;
    let dmgWithNotice = 0;
    let killsNoNotice = 0;
    let killsWithNotice = 0;
    let winsNoNotice = 0;
    let winsWithNotice = 0;
    const seeds = [11, 23, 37, 53, 71, 89, 101, 131];
    let timeNoNotice = 0;
    let timeWithNotice = 0;

    for (const seed of seeds) {
      const a = new MoSim(seed);
      const botA = makeRunnerBot(seed, false);
      for (let t = 0; t < 60 * 600 && a.state.phase !== 'woke_won' && a.state.phase !== 'woke_lost'; t++) {
        a.step(botA(a), MO_DT);
      }
      dmgNoNotice += a.state.totalDamageTaken;
      killsNoNotice += a.state.totalKills;
      timeNoNotice += a.state.time;
      if (a.state.phase === 'woke_won') winsNoNotice++;

      const b = new MoSim(seed);
      const botB = makeRunnerBot(seed, true);
      for (let t = 0; t < 60 * 600 && b.state.phase !== 'woke_won' && b.state.phase !== 'woke_lost'; t++) {
        b.step(botB(b), MO_DT);
      }
      dmgWithNotice += b.state.totalDamageTaken;
      killsWithNotice += b.state.totalKills;
      timeWithNotice += b.state.time;
      if (b.state.phase === 'woke_won') winsWithNotice++;
    }

    const dmgPerKillNo = dmgNoNotice / Math.max(1, killsNoNotice);
    const dmgPerKillWith = dmgWithNotice / Math.max(1, killsWithNotice);
    console.log('Để ý full-night check:', {
      winsNoNotice, winsWithNotice,
      dmgNoNotice, dmgWithNotice,
      killsNoNotice, killsWithNotice,
      dmgPerKillNo: Number(dmgPerKillNo.toFixed(3)),
      dmgPerKillWith: Number(dmgPerKillWith.toFixed(3)),
      timeNoNotice: Math.round(timeNoNotice),
      timeWithNotice: Math.round(timeWithNotice),
    });
    expect(killsNoNotice).toBeGreaterThan(0);
    expect(killsWithNotice).toBeGreaterThan(0);
    // Careful player using Để ý must win at least as often AND take less damage per enemy beaten!
    expect(winsWithNotice).toBeGreaterThanOrEqual(winsNoNotice);
    expect(dmgPerKillWith).toBeLessThan(dmgPerKillNo);
  }, 120000);
});
