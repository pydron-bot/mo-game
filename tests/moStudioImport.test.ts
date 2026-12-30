import { it, expect } from 'vitest';
import { MemoryProjectBackend, ProjectStore } from 'fresnel-engine/experimental';
import { moKinds, putGame, saveDoc, archive, importGame } from '../src/studio/project';
import { MO_DOC_KINDS } from '../src/schema';

it('opens a previous export beside the newer local project with independent history', async () => {
  const store = new ProjectStore(new MemoryProjectBackend(), { kinds: moKinds });
  const original = await store.create('Test');
  await putGame(original);
  const id = Object.keys(original.manifest.documents).find(
    (id) => original.manifest.documents[id].kind === MO_DOC_KINDS.enemy,
  )!;
  const doc = await original.read<{ hp: number }>(id);
  const file = await archive(original);
  await saveDoc(original, id, { ...doc, hp: doc.hp + 1 });
  const copy = await importGame(store, file.blob);
  expect(copy.manifest.id).not.toBe(original.manifest.id);
  expect(await copy.read(id)).toEqual(doc);
  const { project } = await store.open(original.manifest.id);
  expect(await project.read(id)).toEqual({ ...doc, hp: doc.hp + 1 });
  await project.undo();
  expect(await project.read(id)).toEqual(doc);
  await expect(importGame(store, new Blob(['invalid']))).rejects.toThrow();
  expect(await store.list()).toHaveLength(2);
});
