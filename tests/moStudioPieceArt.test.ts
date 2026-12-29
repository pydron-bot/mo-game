import { it, expect } from 'vitest';
import {
  effects,
  ProjectStore,
  MemoryProjectBackend,
  type MaterialPresetDocument,
} from 'fresnel-engine/experimental';
import { moKinds, putGame, archive, importGame, gameData } from '../src/studio/project';
import { attach, attached } from '../src/studio/piece-art';
it('round trips effect and surface separately and undoes removal', async () => {
  const store = new ProjectStore(new MemoryProjectBackend(), { kinds: moKinds });
  const p = await store.create('Art');
  await putGame(p);
  const before = await gameData(p);
  const [first, second] = before.pieces;
  const material: MaterialPresetDocument = {
    format: 'fresnel-material-v1',
    id: 'Stone',
    surface: { color: '#ffffff', metalness: 0, roughness: 0.6 },
  };
  await attach(p, 'mo-effect', first.id, effects.CAMPFIRE_EFFECT);
  await attach(p, 'material', first.id, material);
  expect(await attached(p, 'mo-effect', second.id)).toBeUndefined();
  await expect(
    attach(p, 'mo-effect', first.id, { ...effects.CAMPFIRE_EFFECT, version: 0 } as unknown as effects.EffectFile),
  ).rejects.toThrow();
  const copy = await importGame(store, (await archive(p)).blob);
  expect(await attached(copy, 'mo-effect', first.id)).toEqual(effects.CAMPFIRE_EFFECT);
  expect(await attached(copy, 'material', first.id)).toEqual(material);
  await attach(p, 'mo-effect', first.id, null);
  expect(await attached(p, 'mo-effect', first.id)).toBeUndefined();
  await p.undo();
  expect(await attached(p, 'mo-effect', first.id)).toEqual(effects.CAMPFIRE_EFFECT);
  expect(await gameData(p)).toEqual(before);
});
