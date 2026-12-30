/**
 * Pure validation & clamping helpers for Mơ Studio documents (`mo-game/src/schema/validate.ts`).
 * Enforces safety & fairness invariants (e.g., light telegraph >= 0.45 s, heavy >= 0.80 s)
 * without silently loosening limits.
 */
import {
  MO_DOC_LIMITS,
  type EnemyDoc,
  type GiftDoc,
  type LevelDoc,
  type MoProjectBundle,
  type RoomPieceDoc,
  type WeaponDoc,
  type WordsDoc,
} from './types';

import { stageProblem } from '../rules/staging';
import { validTrack } from '../rules/song';

export interface DocIssue {
  doc: string;
  field: string;
  message: string;
}

const isHex = (s: string) => /^#[0-9a-fA-F]{6}$/.test(s);

export function validateLevelDoc(doc: LevelDoc): DocIssue[] {
  const out: DocIssue[] = [];
  const tag = `level:${doc.id}`;
  const issue = stageProblem(doc);
  if (issue) out.push({doc:tag,field:'stage',message:issue});
  if (!['clear','rain','steam','chalk'].includes(doc.weather)) out.push({doc:tag,field:'weather',message:'Choose clear, rain, steam or chalk.'});
  for (const [field, min, max] of [['weatherStrength',0,1],['wind',-3,3]] as const) {
    const v = doc[field];
    if (v !== undefined && (!Number.isFinite(v) || v < min || v > max))
      out.push({doc:tag,field,message:'Choose a value from '+min+' to '+max+'.'});
  }
  if (doc.musicCues !== undefined && !validTrack(doc.musicCues))
    out.push({ doc: tag, field: 'musicCues', message: 'Expected tempo, key and four 16-step cue lanes' });
  if (doc.halfW < MO_DOC_LIMITS.minRoomHalfW || doc.halfW > MO_DOC_LIMITS.maxRoomHalfW) {
    out.push({ doc: tag, field: 'halfW', message: `must be within ${MO_DOC_LIMITS.minRoomHalfW}..${MO_DOC_LIMITS.maxRoomHalfW}` });
  }
  if (doc.halfH < MO_DOC_LIMITS.minRoomHalfH || doc.halfH > MO_DOC_LIMITS.maxRoomHalfH) {
    out.push({ doc: tag, field: 'halfH', message: `must be within ${MO_DOC_LIMITS.minRoomHalfH}..${MO_DOC_LIMITS.maxRoomHalfH}` });
  }
  if (doc.pieceCountMin < 0 || doc.pieceCountMax < doc.pieceCountMin || doc.pieceCountMax > MO_DOC_LIMITS.maxPieceCount) {
    out.push({ doc: tag, field: 'pieceCount', message: 'invalid piece count range' });
  }
  for (let i = 0; i < doc.waves.length; i++) {
    const w = doc.waves[i];
    if (w.length < MO_DOC_LIMITS.minWaveEnemies || w.length > MO_DOC_LIMITS.maxWaveEnemies) {
      out.push({ doc: tag, field: `waves[${i}]`, message: `wave size must be 1..${MO_DOC_LIMITS.maxWaveEnemies}` });
    }
  }
  for (const [k, v] of Object.entries(doc.mood)) {
    if (!isHex(v)) out.push({ doc: tag, field: `mood.${k}`, message: `invalid hex color "${v}"` });
  }
  return out;
}

export function validateRoomPieceDoc(doc: RoomPieceDoc): DocIssue[] {
  const out: DocIssue[] = [];
  const tag = `piece:${doc.id}`;
  if (!doc.id || !doc.label) out.push({ doc: tag, field: 'id', message: 'id and label required' });
  if (!doc.rooms.length) out.push({ doc: tag, field: 'rooms', message: 'at least one room required' });
  if (!doc.slots.length) out.push({ doc: tag, field: 'slots', message: 'at least one slot required' });
  for (let i = 0; i < doc.obstacles.length; i++) {
    const o = doc.obstacles[i];
    if (o.hw <= 0 || o.hh <= 0) out.push({ doc: tag, field: `obstacles[${i}]`, message: 'half extents must be > 0' });
  }
  return out;
}

export function validateEnemyDoc(doc: EnemyDoc): DocIssue[] {
  const out: DocIssue[] = [];
  const tag = `enemy:${doc.id}`;
  if (doc.hp < MO_DOC_LIMITS.minEnemyHp || doc.hp > MO_DOC_LIMITS.maxEnemyHp) {
    out.push({ doc: tag, field: 'hp', message: `must be within ${MO_DOC_LIMITS.minEnemyHp}..${MO_DOC_LIMITS.maxEnemyHp}` });
  }
  const minWarn = doc.heavy ? MO_DOC_LIMITS.minHeavyTelegraphSec : MO_DOC_LIMITS.minLightTelegraphSec;
  if (doc.telegraphSec < minWarn) {
    out.push({ doc: tag, field: 'telegraphSec', message: `must be >= ${minWarn} s for ${doc.heavy ? 'heavy' : 'light'} moves` });
  }
  if (doc.heavyTelegraphSec !== undefined && doc.heavyTelegraphSec < MO_DOC_LIMITS.minHeavyTelegraphSec) {
    out.push({ doc: tag, field: 'heavyTelegraphSec', message: `must be >= ${MO_DOC_LIMITS.minHeavyTelegraphSec} s` });
  }
  if (doc.speed <= 0 || doc.radius <= 0) {
    out.push({ doc: tag, field: 'speed', message: 'speed and radius must be > 0' });
  }
  return out;
}

export function validateWeaponDoc(doc: WeaponDoc): DocIssue[] {
  const out: DocIssue[] = [];
  const tag = `weapon:${doc.id}`;
  if (doc.swingDurationSec <= 0 || doc.range <= 0) {
    out.push({ doc: tag, field: 'timing', message: 'swingDurationSec and range must be > 0' });
  }
  if (doc.chorus.durationSec <= 0 || doc.chorus.durationSec > MO_DOC_LIMITS.maxChorusSec) {
    out.push({ doc: tag, field: 'chorus.durationSec', message: `must be within (0, ${MO_DOC_LIMITS.maxChorusSec}]` });
  }
  if (!isHex(doc.lineColor) || !isHex(doc.glowColor) || !isHex(doc.fillColor)) {
    out.push({ doc: tag, field: 'colors', message: 'weapon draw colors must be 6-digit hex' });
  }
  return out;
}

export function validateGiftDoc(doc: GiftDoc): DocIssue[] {
  const out: DocIssue[] = [];
  const tag = `gift:${doc.id}`;
  if (!doc.from || !doc.name || !doc.short) {
    out.push({ doc: tag, field: 'text', message: 'from, name, and short text required' });
  }
  return out;
}

export function validateWordsDoc(doc: WordsDoc): DocIssue[] {
  const out: DocIssue[] = [];
  const tag = 'words:main';
  if (!doc.heroName.trim()) out.push({ doc: tag, field: 'heroName', message: 'heroName required' });
  if (doc.heroHeightMeters < 1.0 || doc.heroHeightMeters > 1.8) {
    out.push({ doc: tag, field: 'heroHeightMeters', message: 'heroHeightMeters out of range (1.0..1.8)' });
  }
  if (!doc.rollCallNameStages.length) {
    out.push({ doc: tag, field: 'rollCallNameStages', message: 'at least one Roll Call name stage required' });
  }
  const wordIds = new Set(doc.learnWords.map((w) => w.id));
  if (wordIds.size !== doc.learnWords.length) {
    out.push({ doc: tag, field: 'learnWords', message: 'duplicate learnWord ids' });
  }
  for (const w of doc.learnWords) {
    if (w.contour.length < 2) out.push({ doc: tag, field: `learnWords.${w.id}`, message: 'contour needs >= 2 points' });
  }
  for (const line of doc.lines) {
    if (!line.parts.length) out.push({ doc: tag, field: `lines.${line.id}`, message: 'line needs >= 1 part' });
    for (const part of line.parts) {
      if (part.learnWord && !wordIds.has(part.learnWord)) {
        out.push({ doc: tag, field: `lines.${line.id}`, message: `unknown learnWord "${part.learnWord}"` });
      }
    }
  }
  return out;
}

export function validateMoBundle(bundle: MoProjectBundle): DocIssue[] {
  const issues: DocIssue[] = [];
  const pieceIds = new Set(bundle.pieces.map((p) => p.id));
  for (const lv of bundle.levels) {
    issues.push(...validateLevelDoc(lv));
    for (const pid of lv.pieceIds) {
      if (!pieceIds.has(pid)) {
        issues.push({ doc: `level:${lv.id}`, field: 'pieceIds', message: `missing piece "${pid}"` });
      }
    }
  }
  for (const pc of bundle.pieces) issues.push(...validateRoomPieceDoc(pc));
  for (const en of bundle.enemies) issues.push(...validateEnemyDoc(en));
  for (const wp of bundle.weapons) issues.push(...validateWeaponDoc(wp));
  for (const gf of bundle.gifts) issues.push(...validateGiftDoc(gf));
  issues.push(...validateWordsDoc(bundle.words));
  return issues;
}
