import { it, expect } from 'vitest';
import { ProjectStore, MemoryProjectBackend } from 'fresnel-engine/experimental';
import { moKinds, putGame, archive, importGame, gameData } from '../src/studio/project';
import { MO_NIGHT_MOOD } from '../src/audio';
import { projectTrack, saveTrack } from '../src/studio/music';

it('round trips a level score and undoes changes without overwriting the original mood', async () => {
  const store = new ProjectStore(new MemoryProjectBackend(), { kinds: moKinds });
  const p = await store.create('Scores');
  await putGame(p);
  const key = (await gameData(p)).levels[0].musicId;
  expect(await projectTrack(p, key)).toBeUndefined();
  await saveTrack(p, structuredClone(MO_NIGHT_MOOD));
  const song = { ...MO_NIGHT_MOOD, pulseRate: 107 };
  await saveTrack(p, song);
  expect(await projectTrack(p, key)).toEqual(song);
  const copy = await importGame(store, (await archive(p)).blob);
  expect(await projectTrack(copy, key)).toEqual(song);
  expect(Object.values(p.manifest.documents).filter((e) => e.kind === 'music')).toHaveLength(1);
  await p.undo();
  expect(await projectTrack(p, key)).toEqual(MO_NIGHT_MOOD);
  await expect(saveTrack(p, { ...song, name: '' })).rejects.toThrow();
  expect(await projectTrack(p, key)).toEqual(MO_NIGHT_MOOD);
});
