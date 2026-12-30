import { it, expect } from 'vitest';
import { MemoryProjectBackend, ProjectStore } from 'fresnel-engine/experimental';
import { createDefaultMoBundle, MO_DOC_KINDS } from '../src/schema';
import { moKinds, putGame, gameData, saveDoc, archive, importGame } from '../src/studio/project';

const store = () => new ProjectStore(new MemoryProjectBackend(), { kinds: moKinds });
async function seed() {
  const p = await store().create('Mơ');
  await putGame(p);
  return p;
}
it('opens the six game kinds through the standard project archive without losing unrelated documents', async () => {
  const p = await seed();
  await p.commit('Scene', async (d) => {
    await d.add('scene', 'Door', { version: 1, nodes: [] });
  });
  const data = await gameData(p);
  const expected = createDefaultMoBundle();
  for (const table of ['levels', 'pieces', 'gifts', 'enemies', 'weapons'] as const)
    expect(data[table]).toEqual(expect.arrayContaining<unknown>(expected[table]));
  expect(data.words).toEqual(expected.words);
  const file = await archive(p);
  const q = await importGame(store(), file.blob);
  expect(Object.values(q.manifest.documents).some((d) => d.kind === 'scene')).toBe(true);
  expect((await gameData(q)).words).toEqual(expected.words);
  console.log(file.blob.size, Object.keys(q.manifest.documents).length);
});
it('keeps invalid enemy edits out of the undo history and restores a good edit', async () => {
  const p = await seed();
  const id = Object.keys(p.manifest.documents).find((id) => p.manifest.documents[id].kind === MO_DOC_KINDS.enemy)!;
  const before = await p.read<Record<string, unknown>>(id);
  await saveDoc(p, id, { ...before, hp: 10 });
  await expect(saveDoc(p, id, { ...before, telegraphSec: 0 })).rejects.toThrow();
  expect(await p.read(id)).toMatchObject({ hp: 10 });
  await p.undo();
  expect(await p.read(id)).toEqual(before);
  await p.redo();
  expect(await p.read(id)).toMatchObject({ hp: 10 });
});
