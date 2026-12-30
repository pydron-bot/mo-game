import { it, expect } from 'vitest';
import { createDefaultMoBundle, MO_DOC_KINDS as kinds } from '../src/schema';
import { previewGame } from '../src/studio/preview';
import { MemoryProjectBackend, ProjectStore } from 'fresnel-engine/experimental';
import { EMPTY_INPUT } from '../src/rules/types';
import { MO_DT } from '../src/rules/sim';
import { ROOM_DEFS } from '../src/rules/rooms';
import { archive, gameData, importGame, moKinds, putGame } from '../src/studio/project';

it('rehearses every shipped room and piece from the reopened game archive', async () => {
  const store = new ProjectStore(new MemoryProjectBackend(), { kinds: moKinds });
  const project = await store.create('Mơ');
  await putGame(project);
  const data = await gameData(await importGame(store, (await archive(project)).blob));
  expect(data.levels.map((l) => l.id).sort()).toEqual(Object.keys(ROOM_DEFS).sort());
  for (const level of data.levels) {
    const sim = previewGame(data, kinds.level, level.id);
    expect(sim.state.currentRoom).toBe(level.id);
    expect([sim.state.px, sim.state.pz]).toEqual([level.startX, level.startZ]);
    for (let i = 0; i < 60; i++) sim.step(EMPTY_INPUT, MO_DT);
    expect(Number.isFinite(sim.state.px + sim.state.pz)).toBe(true);
    expect(sim.state.currentRoom).toBe(level.id);
  }
  for (const piece of data.pieces) {
    const sim = previewGame(data, kinds.piece, piece.id);
    expect(sim.state.pieceIds).toEqual([piece.id]);
    expect(sim.state.obstacles).toEqual(piece.obstacles);
    expect(sim.state.props).toEqual(piece.props);
  }
});

it('tests the edited gift independently of the simulation defaults', () => {
  const data = createDefaultMoBundle();
  const drum = data.gifts.find((g) => g.id === 'warDrum')!;
  drum.params.bonus = 1.7;
  const player = previewGame(data, kinds.gift, drum.id);
  expect(player.tuning.warDrumBonus).toBe(1.7);
  expect(player.state.gifts).toContain(drum.id);
  expect(previewGame(data, kinds.gift, 'shell').state.shellReady).toBe(true);
  expect(previewGame(data, kinds.gift, 'shell').tuning.warDrumBonus).not.toBe(1.7);
});
it('previews the selected weapon chorus and the pickup in a single piece', () => {
  const data = createDefaultMoBundle();
  const weapon = data.weapons[0];
  weapon.chorus.durationSec = 3;
  weapon.chorus.beats = 6;
  const sim = previewGame(data, kinds.weapon, weapon.id);
  expect(sim.tuning.chorusDurationSec).toBe(3);
  expect(sim.tuning.chorusBeats).toBe(6);
  expect(sim.state.weapon).toBe(weapon.id);
  const piece = data.pieces[0];
  piece.pickup = { kind: 'health', dx: 1, dz: 2, note: 'test' };
  expect(previewGame(data, kinds.piece, piece.id).state.pickups).toMatchObject([
    { kind: 'health', x: 1, z: 2, note: 'test', collected: false },
  ]);
});
it('uses both the opening wave and reserve waves without mutating the level', () => {
  const data = createDefaultMoBundle();
  const level = data.levels.find((d) => d.id === 'water_puppet_stage')!;
  level.waves = [['roll_call', 'perfect_score'], ['whisper']];
  const sim = previewGame(data, kinds.level, level.id);
  expect(sim.state.enemies.map((e) => e.kind)).toEqual(level.waves[0]);
  expect(sim.state.pendingWaves.shift()).toEqual(['whisper']);
  expect(level.waves).toHaveLength(2);
});
