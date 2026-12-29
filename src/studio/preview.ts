import { MoSim } from '../rules/sim';
import type { MoTuning } from '../rules/tuning';
import { buildRoomFlowField } from '../rules/pieces';
import type { MoProjectBundle } from '../schema';
import { MO_DOC_KINDS } from '../schema';

export function previewGame(data: MoProjectBundle, kind: string, id: string) {
  const tuning: Partial<MoTuning> = {};
  for (const d of data.enemies) {
    if (d.id === 'roll_call')
      Object.assign(tuning, {
        rollCallHp: d.hp,
        rollCallRange: d.attackRange,
        rollCallSpeed: d.speed,
        rollCallTelegraphSec: d.telegraphSec,
        rollCallCooldown: d.cooldownSec,
        rollCallDamage: d.damage,
      });
    if (d.id === 'whisper')
      Object.assign(tuning, {
        whisperHp: d.hp,
        whisperSpeed: d.speed,
        whisperTelegraphSec: d.telegraphSec,
        whisperCooldown: d.cooldownSec,
        whisperDamage: d.damage,
      });
    if (d.id === 'perfect_score')
      Object.assign(tuning, {
        perfectHp: d.hp,
        perfectReviveHp: d.reviveHp,
        perfectSpeed: d.speed,
        perfectTelegraphSec: d.telegraphSec,
        perfectDamage: d.damage,
        perfectCooldown: d.cooldownSec,
      });
    if (d.id === 'mirror_girl')
      Object.assign(tuning, {
        mirrorHp: d.hp,
        mirrorSpeed: d.speed,
        mirrorLightTelegraphSec: d.telegraphSec,
        mirrorHeavyTelegraphSec: d.heavyTelegraphSec,
        mirrorDamage: d.damage,
      });
  }
  for (const w of data.weapons) {
    if (w.id === 'staff')
      Object.assign(tuning, {
        staffDamage1: w.damage[0],
        staffDamage2: w.damage[1],
        staffDamage3: w.damage[2],
        staffSwingDuration: w.swingDurationSec,
        staffComboWindow: w.comboWindowSec,
        staffRange: w.range,
        staffArcRad: w.arcRad,
        staffSweepRange: w.sweepRange,
        staffSweepDamage: w.sweepDamage,
        staffKnockback: w.knockback,
      });
    if (w.id === 'hat')
      Object.assign(tuning, {
        hatDamage: w.damage[0],
        hatSpeed: w.speed,
        hatMaxDist: w.range,
        hatCooldown: w.cooldownSec,
      });
  }
  const piece = data.pieces.find((d) => kind === MO_DOC_KINDS.piece && d.id === id);
  const enemy = data.enemies.find((d) => kind === MO_DOC_KINDS.enemy && d.id === id);
  const room =
    kind === MO_DOC_KINDS.level
      ? id
      : (piece?.rooms[0] ?? (enemy?.id === 'mirror_girl' ? 'mirror_stage' : 'water_puppet_stage'));
  const level = data.levels.find((d) => d.id === room) ?? data.levels[0];
  const sim = new MoSim(71, tuning, { roomOrder: [level.id], fixedOrder: true });
  const s = sim.state;
  s.roomHalfW = level.halfW;
  s.roomHalfH = level.halfH;
  s.px = level.startX;
  s.pz = level.startZ;
  if (piece) {
    s.obstacles = structuredClone(piece.obstacles);
    s.props = structuredClone(piece.props);
    s.pieceIds = [piece.id];
    s.pickups = [];
    s.pz = Math.min(4.6, level.halfH - 1);
  }
  sim.flowField = buildRoomFlowField(s.roomHalfW, s.roomHalfH, s.obstacles);
  sim.flowField.computeField(s.px, s.pz);
  const wave = enemy ? [enemy.id] : level.waves[0];
  if (wave?.length && s.enemies[0]) {
    const template = s.enemies[0];
    s.enemies = wave.map((name, i) => {
      const d = data.enemies.find((e) => e.id === name);
      if (!d) throw Error('Unknown enemy ' + name);
      const angle = (i * 2 * Math.PI) / wave.length;
      return {
        ...template,
        id: s.nextEntityId++,
        kind: name,
        hp: d.hp,
        maxHp: d.hp,
        radius: d.radius,
        x: Math.sin(angle) * 5,
        z: -Math.cos(angle) * 4,
      };
    });
    s.pendingWaves = enemy ? [] : structuredClone(level.waves.slice(1));
  }
  const weapon = data.weapons.find((w) => kind === MO_DOC_KINDS.weapon && w.id === id);
  if (weapon) s.weapon = weapon.id;
  const gift = data.gifts.find((g) => kind === MO_DOC_KINDS.gift && g.id === id);
  if (gift) {
    s.gifts.push(gift.id);
    s.giftLevels[gift.id] = 1;
    if (gift.id === 'banyanLeaf' && Number.isFinite(gift.params.heal)) sim.tuning.banyanHeal = gift.params.heal;
  }
  return sim;
}
