import { expect, it } from 'vitest';
import { ProjectStore, MemoryProjectBackend } from 'fresnel-engine/experimental';
import { moKinds, putGame, archive, importGame } from '../src/studio/project';
import { compileCampaign } from '../src/studio/ship';
import { readRoute, saveRoute, checkRoute } from '../src/studio/route';
import { DEMO_ROOM_ORDER, matchesNight, roomTag, NIGHT_ORDER } from '../src/rules/rooms';
import type { RoomKind } from '../src/rules/types';

const custom: RoomKind[] = [
  'classroom',
  'giant_kitchen',
  'laughing_pavilion',
  'lantern_street',
  'morning_market',
  'mirror_stage',
];
it('ships the route through save, undo, redo, and project ZIP', async () => {
  const store = new ProjectStore(new MemoryProjectBackend(), { kinds: moKinds });
  const p = await store.create('Night');
  await putGame(p);
  expect(await readRoute(p)).toEqual(NIGHT_ORDER);
  await saveRoute(p, custom);
  await p.undo();
  expect(await readRoute(p)).toEqual(NIGHT_ORDER);
  await p.redo();
  const back = await importGame(store, (await archive(p)).blob);
  expect((await compileCampaign(back)).route).toEqual(custom);
  expect(matchesNight(DEMO_ROOM_ORDER, custom)).toBe(false);
  expect(matchesNight(custom, custom)).toBe(true);
  expect(roomTag(custom, 2)).toBe('A quiet moment');
  expect(roomTag(custom, 5)).toBe('Level 5/5');
});
it('protects the opener, quiet stop and finale', () => {
  expect(() => checkRoute(custom.slice(1))).toThrow();
  for (const [at, room] of [
    [0, 'motorbike_river'],
    [1, 'chapel'],
    [2, 'motorbike_river'],
    [4, 'classroom'],
    [5, 'water_puppet_stage'],
  ] as const) {
    const bad = custom.slice();
    bad[at] = room;
    expect(() => checkRoute(bad)).toThrow();
  }
});
