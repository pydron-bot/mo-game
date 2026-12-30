import type { GameProject } from 'fresnel-engine/experimental';
import type { MusicDef } from 'fresnel-engine';
import { type Campaign } from '../campaign';
import {
  DEFAULT_LEVELS,
  DEFAULT_ENEMIES,
  DEFAULT_GIFTS,
  DEFAULT_WEAPONS,
  MO_DOC_KINDS,
  type MoProjectBundle,
} from '../schema';
import { assembleRoomFromPieces, validateRoomLayout } from '../rules/pieces';
import { SeededRng } from '../rules/rng';
import { projectTuning } from './preview';
import { stageProblem } from '../rules/staging';
import { readRoute } from './route';
import { gameData } from './project';
import { familyKind, type FamilyDoc } from './family';
import { storyKind } from './scenes';
import type { StoryBeatDef } from '../shell/story';

function order<T extends { id: string }>(entries: T[], source: readonly T[], name: string) {
  const byId = new Map(entries.map((row) => [row.id, row]));
  if (entries.length !== source.length) throw Error('Expected the complete ' + name + ' collection');
  return source.map((original) => {
    const row = byId.get(original.id);
    if (!row) throw Error('Missing ' + name + ' ' + original.id);
    return row;
  });
}

// The live campaign has its own balance curve. Apply only explicitly changed fields.
function tuningFor(data: MoProjectBundle) {
  const baseline = { ...data, enemies: DEFAULT_ENEMIES, weapons: DEFAULT_WEAPONS, gifts: DEFAULT_GIFTS };
  const result: Campaign['tuning'] = {};
  function apply(kind = '', id = '') {
    const before = projectTuning(baseline, kind, id);
    const after = projectTuning(data, kind, id);
    for (const key of Object.keys(after) as (keyof typeof after)[]) {
      if (after[key] === before[key]) continue;
      if (!Number.isFinite(after[key])) throw Error('Non-numeric tuning value ' + key);
      if (result[key] !== undefined && result[key] !== after[key])
        throw Error('Conflicting campaign tuning for ' + key);
      Object.assign(result, { [key]: after[key] });
    }
  }
  apply();
  for (const w of data.weapons) apply(MO_DOC_KINDS.weapon, w.id);
  for (const g of data.gifts) apply(MO_DOC_KINDS.gift, g.id);
  return result;
}

/** Validate the actual generator, including its mirrored anchors and combat clearances. */
export function checkCampaignRooms(data: MoProjectBundle, seeds = 32) {
  for (const level of data.levels) {
    const original = DEFAULT_LEVELS.find((row) => row.id === level.id);
    if (!original || original.fight !== level.fight) throw Error('Unknown room role ' + level.id);
    if (
      !Number.isInteger(level.pieceCountMin) ||
      !Number.isInteger(level.pieceCountMax) ||
      level.pieceCountMin > level.pieceIds.length ||
      new Set(level.pieceIds).size !== level.pieceIds.length
    )
      throw Error('Impossible piece list for ' + level.id);
    if (!level.fight || level.id === 'mirror_stage') {
      const issue = stageProblem(level);
      if (issue) throw Error(level.id + ' · ' + issue);
      if (
        level.pieceIds.length ||
        level.pieceCountMax ||
        JSON.stringify(level.waves) !== JSON.stringify(original.waves)
      )
        throw Error('The fixed encounter in ' + level.id + ' cannot take pieces or new waves');
      continue;
    }
    if (level.waves.some((w) => w.includes('mirror_girl'))) throw Error('Mirror Girl needs her own stage');
    for (let seed = 1; seed <= seeds; seed++) {
      const room = assembleRoomFromPieces(level.id, new SeededRng(seed), { level, pieces: data.pieces });
      const result = validateRoomLayout(room);
      if (!result.ok) throw Error(level.id + ' seed ' + seed + ' — ' + result.reasons.join(', '));
      if (room.pieceIds.length < level.pieceCountMin)
        throw Error(level.id + ' cannot fit the requested pieces at seed ' + seed);
      if (
        Math.abs(level.startX) > room.halfW - 0.5 ||
        Math.abs(level.startZ) > room.halfH - 0.5 ||
        room.obstacles.some(
          (o) => Math.abs(o.x - level.startX) < o.hw + 0.5 && Math.abs(o.z - level.startZ) < o.hh + 0.5,
        )
      )
        throw Error('Blocked start in ' + level.id + ' at seed ' + seed);
    }
  }
}

export async function compileCampaign(project: GameProject): Promise<Campaign> {
  const data = await gameData(project);
  data.levels = order(data.levels, DEFAULT_LEVELS, 'level');
  data.enemies = order(data.enemies, DEFAULT_ENEMIES, 'enemy');
  data.weapons = order(data.weapons, DEFAULT_WEAPONS, 'weapon');
  data.gifts = order(data.gifts, DEFAULT_GIFTS, 'gift');
  checkCampaignRooms(data);
  const scenes: StoryBeatDef[] = [];
  const scores: MusicDef[] = [];
  let family: FamilyDoc | undefined;
  const documents = Object.entries(project.manifest.documents).sort((a, b) =>
    a[1].name.localeCompare(b[1].name, 'en'),
  );
  for (const [id, entry] of documents) {
    if (entry.kind === storyKind) scenes.push(await project.read<StoryBeatDef>(id));
    else if (entry.kind === familyKind) family = await project.read<FamilyDoc>(id);
    else if (entry.kind === 'music') {
      const score = await project.read<MusicDef>(id);
      if (!score.id || scores.some((other) => other.id === score.id)) throw Error('Missing or duplicate music ID');
      scores.push(score);
    }
  }
  if (scenes.length && scenes.map((s) => s.kind).join() !== 'table,phone,memory,bed')
    throw Error('Expected the table, phone, memory and bed scenes in order');
  return {
    format: 1,
    route: await readRoute(project),
    data,
    family: family?.rows,
    lights: family?.lights,
    opening: scenes.length ? scenes : undefined,
    scores,
    tuning: tuningFor(data),
    waves: data.levels
      .filter((level, i) => JSON.stringify(level.waves) !== JSON.stringify(DEFAULT_LEVELS[i].waves))
      .map((l) => l.id),
  };
}
