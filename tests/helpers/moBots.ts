/**
 * Shared deterministic human-reaction bots for parallel Mơ simulation tests.
 */
import { MoSim, MO_DT } from '../../src/rules/sim';
import { SeededRng } from '../../src/rules/rng';
import { EMPTY_INPUT, type InputState, type TelegraphShape } from '../../src/rules/types';

interface SnapEnemy {
  id: number;
  x: number;
  z: number;
  state: string;
  telegraph?: TelegraphShape;
}
interface Observation {
  px: number;
  pz: number;
  enemies: SnapEnemy[];
  lanes: Array<{ x: number; z: number; halfLen: number; halfWidth: number }>;
  hatOut: boolean;
  giftReady: boolean;
}

export function makeHumanBot(delayTicks: number, dodgeRate: number, rng: SeededRng, holdTicksAfterDash = 28) {
  const ringLen = Math.max(1, delayTicks + 1);
  const queue: Observation[] = Array.from({ length: ringLen }, () => ({
    px: 0,
    pz: 0,
    enemies: [],
    lanes: [],
    hatOut: false,
    giftReady: false,
  }));
  let qWrite = 0;
  let qCount = 0;
  const decided = new Map<number, boolean>();
  let holdDashClearTicks = 0;
  let lastMoveKey = '';
  let moveAltTick = 0;

  return (sim: MoSim): InputState => {
    const s = sim.state;
    const inp: InputState = { ...EMPTY_INPUT };

    if (s.phase === 'gift_choice') {
      inp.chooseIndex = rng.int(0, Math.max(0, s.giftChoices.length - 1));
      return inp;
    }
    if (s.phase === 'door_choice') {
      inp.chooseIndex = rng.int(0, Math.max(0, s.doorChoices.length - 1));
      return inp;
    }
    if (s.phase !== 'playing') return inp;

    // Reuse ring-buffer slots so 1,800 simulated nights do not churn hundreds of millions of heap objects.
    const slot = queue[qWrite];
    slot.px = s.px;
    slot.pz = s.pz;
    slot.hatOut = s.hatOut;
    slot.giftReady = s.giftMeter >= sim.tuning.giftMeterMax;
    slot.enemies.length = s.enemies.length;
    for (let i = 0; i < s.enemies.length; i++) {
      const e = s.enemies[i];
      let dst = slot.enemies[i];
      if (!dst) {
        dst = { id: 0, x: 0, z: 0, state: '', telegraph: undefined };
        slot.enemies[i] = dst;
      }
      dst.id = e.id;
      dst.x = e.x;
      dst.z = e.z;
      dst.state = e.state;
      if (e.telegraph) {
        if (!dst.telegraph) dst.telegraph = { ...e.telegraph };
        else Object.assign(dst.telegraph, e.telegraph);
      } else {
        dst.telegraph = undefined;
      }
    }
    slot.lanes.length = s.lanes.length;
    for (let i = 0; i < s.lanes.length; i++) {
      const l = s.lanes[i];
      let dstL = slot.lanes[i];
      if (!dstL) {
        dstL = { x: 0, z: 0, halfLen: 0, halfWidth: 0 };
        slot.lanes[i] = dstL;
      }
      dstL.x = l.x; dstL.z = l.z; dstL.halfLen = l.halfLen; dstL.halfWidth = l.halfWidth;
    }
    qWrite = (qWrite + 1) % ringLen;
    if (qCount < ringLen) qCount++;
    const obs = qCount < ringLen ? queue[0] : queue[qWrite];

    let offer: SnapEnemy | undefined;
    for (let i = 0; i < obs.enemies.length; i++) {
      if (obs.enemies[i].state === 'offer_hand') { offer = obs.enemies[i]; break; }
    }
    if (offer) {
      const dx = offer.x - obs.px;
      const dz = offer.z - obs.pz;
      const d = Math.sqrt(dx * dx + dz * dz) || 1;
      inp.moveX = dx / d;
      inp.moveZ = dz / d;
      inp.interactPressed = d < 2.2;
      return inp;
    }

    if (!obs.enemies.length) return inp;

    const timeBucket = Math.round(s.time / 1.5);
    for (let i = 0; i < obs.enemies.length; i++) {
      const e = obs.enemies[i];
      if (!e.telegraph) continue;
      const tg = e.telegraph;
      const key = (e.id * 4096) + (timeBucket & 4095);
      let dodge = decided.get(key);
      if (dodge === undefined) {
        dodge = rng.next() < dodgeRate;
        decided.set(key, dodge);
      }
      if (dodge) {
        const ddx = obs.px - tg.x;
        const ddz = obs.pz - tg.z;
        const d = Math.sqrt(ddx * ddx + ddz * ddz);
        const dangerR = Math.max(tg.radius, tg.length * 0.75) + 1.25;
        if (d < dangerR && holdDashClearTicks <= 0) {
          const td = d || 1;
          inp.moveX = ddx / td;
          inp.moveZ = ddz / td;
          inp.dashPressed = true;
          holdDashClearTicks = holdTicksAfterDash;
          return inp;
        }
      }
    }

    if (holdDashClearTicks > 0) {
      holdDashClearTicks--;
      const nearest = obs.enemies[0];
      const dx = obs.px - nearest.x;
      const dz = obs.pz - nearest.z;
      const d = Math.hypot(dx, dz) || 1;
      inp.moveX = (dx / d) * 0.65;
      inp.moveZ = (dz / d) * 0.65;
      return inp;
    }

    for (const lane of obs.lanes) {
      if (Math.abs(obs.pz - lane.z) < lane.halfWidth + 1.4 && Math.abs(obs.px - lane.x) < lane.halfLen + 3.4) {
        inp.moveZ = obs.pz >= lane.z ? 1 : -1;
        return inp;
      }
    }

    let target = obs.enemies[0];
    let bestD2 = Infinity;
    for (let i = 0; i < obs.enemies.length; i++) {
      const e = obs.enemies[i];
      const ex = e.x - obs.px;
      const ez = e.z - obs.pz;
      const d2 = ex * ex + ez * ez;
      if (d2 < bestD2) {
        bestD2 = d2;
        target = e;
      }
    }

    const dx = target.x - obs.px;
    const dz = target.z - obs.pz;
    const dist = Math.sqrt(bestD2) || 1;
    inp.aimX = dx / dist;
    inp.aimZ = dz / dist;

    if (dist > 2.2) {
      inp.moveX = dx / dist;
      inp.moveZ = dz / dist;
      if (Math.abs(dx) > 3.0 && Math.abs(obs.pz + 2.8) < 1.2) {
        inp.moveZ = obs.pz >= -2.8 ? 0.9 : -0.9;
      } else if (Math.abs(dz) > 3.0 && Math.abs(dx) < 1.8) {
        inp.moveX = 0.85;
      }
    } else if (target.state !== 'windup') {
      inp.moveX = (dx / dist) * 0.25;
      inp.moveZ = (dz / dist) * 0.25;
    }

    if (obs.giftReady && dist < 4.5 && s.tick % 24 === 0) {
      inp.giftPressed = true;
    } else if (dist < 2.8 && s.tick % 22 === 0) {
      const choice = ['swing', 'throw', 'charge'][moveAltTick % 3];
      if (choice === 'throw' && !obs.hatOut && s.hatCooldown <= 0) {
        inp.throwPressed = true;
      } else {
        inp.attackPressed = true;
      }
      if (choice !== lastMoveKey) {
        lastMoveKey = choice;
        moveAltTick++;
      }
    } else if (dist >= 3.2 && dist < 6.8 && !obs.hatOut && s.tick % 46 === 0) {
      inp.throwPressed = true;
    }
    return inp;
  };
}

export function runNight(
  seed: number,
  delaySec: number,
  dodgeRate: number,
  maxSec = 900,
  startingGift?: string,
  holdTicks = 28,
  difficulty: 'normal' | 'brave' = 'normal',
) {
  const sim = new MoSim(seed, {}, { sleepWell: false, losses: 0, wins: 0, difficulty });
  if (startingGift) {
    sim.state.gifts.push(startingGift as never);
    if (startingGift === 'shell') sim.state.shellReady = true;
  }
  const botRng = new SeededRng(seed ^ 0x51a7);
  const bot = makeHumanBot(Math.round(delaySec * 60), dodgeRate, botRng, holdTicks);
  let maxAttackers = 0;
  let minLightWarn = Infinity;
  let minHeavyWarn = Infinity;
  let earliestStrikeSec = Infinity;
  let roomStartSec = 0;
  let lastStep = 0;
  const fightRoomSec: number[] = [];
  let bossSec = 0;
  const bossPhasesSeen = new Set<number>();
  let reachRoom3 = false;

  for (let i = 0; i < maxSec * 60; i++) {
    const inp = bot(sim);
    sim.step(inp, MO_DT);
    const s = sim.state;

    if (s.roomStep !== lastStep) {
      const elapsed = s.time - roomStartSec;
      if (lastStep < 5 && s.roomStep > lastStep && elapsed > 3) fightRoomSec.push(elapsed);
      lastStep = s.roomStep;
      roomStartSec = s.time;
      if (s.roomStep >= 2) reachRoom3 = true;
    }

    let attackers = 0;
    for (const e of s.enemies) {
      if (e.kind === 'mirror_girl') bossPhasesSeen.add(e.phase);
      if (e.state === 'windup' && e.telegraph) {
        attackers++;
        if (s.time - roomStartSec < earliestStrikeSec && s.enemies.length > 0 && s.roomStep === 0) {
          earliestStrikeSec = s.time - roomStartSec;
        }
        if (e.telegraph.heavy) minHeavyWarn = Math.min(minHeavyWarn, e.telegraph.duration);
        else minLightWarn = Math.min(minLightWarn, e.telegraph.duration);
      }
    }
    maxAttackers = Math.max(maxAttackers, attackers);

    if (s.phase === 'woke_won' || s.phase === 'woke_lost') {
      if (s.currentRoom === 'mirror_stage') bossSec = s.time - roomStartSec;
      break;
    }
  }
  return {
    phase: sim.state.phase,
    room: sim.state.currentRoom,
    px: sim.state.px,
    pz: sim.state.pz,
    enemiesLeft: sim.state.enemies.map((e) => `${e.kind}(${e.x.toFixed(1)},${e.z.toFixed(1)},hp=${Math.round(e.hp)})`).join(';'),
    timeSec: sim.state.time,
    kills: sim.state.totalKills,
    roomStep: sim.state.roomStep,
    reachRoom3,
    maxAttackers,
    minLightWarn,
    minHeavyWarn,
    earliestStrikeSec,
    fightRoomSec,
    bossSec,
    bossPhasesSeen: [...bossPhasesSeen].sort(),
    stateHash: sim.stateHash(),
  };
}
