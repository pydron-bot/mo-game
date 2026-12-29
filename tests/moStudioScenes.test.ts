import { expect, it } from 'vitest';
import { ProjectStore, MemoryProjectBackend } from 'fresnel-engine/experimental';
import { MO_DOC_KINDS, type WordsDoc } from '../src/schema';
import type { StoryBeatDef } from '../src/shell/story';
import { moKinds, putGame, saveDoc, archive, importGame } from '../src/studio/project';
import { storyKind } from '../src/studio/scenes';
it('saves a playable rhythm beat and protects its dialogue through a round trip', async () => {
  const store = new ProjectStore(new MemoryProjectBackend(), { kinds: moKinds });
  const p = await store.create('Stories');
  await putGame(p);
  const docs = Object.entries(p.manifest.documents);
  const scenes = docs.filter(([, entry]) => entry.kind === storyKind);
  expect(scenes).toHaveLength(4);
  const id = scenes.find(([, d]) => d.name.includes('memory'))![0];
  const beat = await p.read<StoryBeatDef>(id);
  expect(beat.rhythm).toBe(true);
  await expect(saveDoc(p, id, { ...beat, lineId: 'missing' })).rejects.toThrow('dialogue');
  await saveDoc(p, id, { ...beat, caption: 'New caption' });
  const wordsId = docs.find(([, d]) => d.kind === MO_DOC_KINDS.words)![0];
  const words = await p.read<WordsDoc>(wordsId);
  await expect(
    saveDoc(p, wordsId, { ...words, lines: words.lines.filter((l) => l.id !== beat.lineId) }),
  ).rejects.toThrow('dialogue');
  const copy = await importGame(store, (await archive(p)).blob);
  expect(await copy.read(id)).toEqual({ ...beat, caption: 'New caption' });
});
