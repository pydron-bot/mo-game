import { LIGHTS } from '../src/people/lights/motion';
import { familyKind, type FamilyDoc } from '../src/studio/family';
import { expect, it } from 'vitest';
import { ProjectStore, MemoryProjectBackend } from 'fresnel-engine/experimental';
import { moKinds, putGame, archive, importGame, saveDoc } from '../src/studio/project';
import { compileCampaign, checkCampaignRooms } from '../src/studio/ship';
import { createDefaultMoBundle, type EnemyDoc, type LevelDoc } from '../src/schema';
import { assembleRoomFromPieces } from '../src/rules/pieces';
import { SeededRng } from '../src/rules/rng';
import { MoSim } from '../src/rules/sim';
import { campaign, campaignLayout } from '../src/campaign';

it('takes authored pieces, waves, lines, family, score cues and combat changes through a real ZIP', async () => {
  const store = new ProjectStore(new MemoryProjectBackend(), { kinds: moKinds });
  const p = await store.create('Release');
  await putGame(p);
  const raw = await compileCampaign(p);
  expect(raw.opening?.length).toBe(4);
  expect(raw.family?.length).toBeGreaterThan(0);
  expect(raw.lights).toEqual(campaign?.lights);
  const docs = Object.entries(p.manifest.documents);
  const familyId = docs.find(([,d])=>d.kind===familyKind)![0];
  const family = await p.read<FamilyDoc>(familyId);
  const lights = structuredClone(LIGHTS);
  lights.sister.ring = 0.62;
  lights.star.size = 1.25;
  lights.sparks = 0;
  await saveDoc(p, familyId, {...family,lights});
  await expect(saveDoc(p, familyId, {...family,lights:{...lights,sparks:200}})).rejects.toThrow(/Sparks/);
  async function find(kind: string, key: string) {
    for (const [id, entry] of docs)
      if (entry.kind === kind && (await p.read<{ id: string }>(id)).id === key) return id;
    throw Error(key);
  }
  const levelId = await find('mo-level', 'water_puppet_stage');
  const enemyId = await find('mo-enemy', 'whisper');
  const level = await p.read<LevelDoc>(levelId);
  const enemy = await p.read<EnemyDoc>(enemyId);
  await saveDoc(p, levelId, {
    ...level,
    pieceIds: ['timber_jetty'],
    pieceCountMin: 1,
    pieceCountMax: 1,
    startX: 1.125,
    waves: [['whisper', 'whisper']],
    musicCues: { ...level.musicCues, bpm: 105 },
  });
  await saveDoc(p, enemyId, { ...enemy, hp: enemy.hp + 3 });
  const copy = await importGame(store, (await archive(p)).blob);
  const result = await compileCampaign(copy);
  expect(result.lights).toEqual(lights);
  expect(result.tuning.whisperHp).toBe(enemy.hp + 3);
  expect(result.waves).toContain('water_puppet_stage');
  const layout = campaignLayout('water_puppet_stage', result.data)!;
  const sim = new MoSim(4, result.tuning, { roomOrder: ['water_puppet_stage'], layout });
  expect(sim.state.pieceIds).toEqual(['timber_jetty']);
  expect(sim.state.px).toBe(1.125);
  expect(sim.state.enemies).toHaveLength(2);
  expect(sim.song.clock.bpm).toBe(105);
});

it('rejects broken room combinations and blocked starts', () => {
  const data = createDefaultMoBundle();
  const pond = data.levels[0];
  pond.pieceIds = ['not-a-piece'];
  pond.pieceCountMin = 1;
  expect(() => checkCampaignRooms(data, 1)).toThrow(/cannot use/);
  pond.pieceIds = ['timber_jetty'];
  pond.startX = pond.halfW;
  expect(() => checkCampaignRooms(data, 1)).toThrow(/Blocked start/);
});

it('replays placed obstacles and visible props with the same seed in the actual campaign', () => {
  if (!campaign) return;
  for (const level of campaign.data.levels) {
    const sim = new MoSim(91, {}, { roomOrder: [level.id], fixedOrder: true });
    const room = assembleRoomFromPieces(level.id, new SeededRng(91), { level, pieces: campaign.data.pieces });
    expect(sim.state.pieceIds).toEqual(room.pieceIds);
    expect(sim.state.props).toEqual(room.props);
    expect(sim.state.obstacles).toEqual(room.obstacles);
    expect(sim.state.px).toBe(level.startX);
    expect(sim.state.pz).toBe(level.startZ);
  }
});
