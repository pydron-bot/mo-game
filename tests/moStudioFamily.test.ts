import { campaign } from '../src/campaign';
import { LIGHTS } from '../src/people/lights/motion';
import { lightGroups, checkLights } from '../src/studio/light-controls';
import { HOUSE_DATA } from '../src/house/data';
import { findNearestTouchRow } from '../src/house/interactions';
import { it, expect } from 'vitest';
import { MemoryProjectBackend, ProjectStore } from 'fresnel-engine/experimental';
import { HOUSE_PEOPLE, findNearestPerson } from '../src/house/family';
import { placePeople, isFreeSpot, findNearestInteractive } from '../src/house/geometry';
import { DEFAULT_WORDS } from '../src/schema/defaults';
import { MO_DOC_KINDS } from '../src/schema';
import { approaches, checkFamily, familyKind, type FamilyDoc } from '../src/studio/family';
import { moKinds, putGame, saveDoc, archive, importGame } from '../src/studio/project';
const copy = (): FamilyDoc => ({ version: 1, rows: structuredClone([...HOUSE_PEOPLE]) });
it('finds a playable conversation for each visit and restores the live household', () => {
  const { rows } = copy();
  const old = placePeople({ first: [{ x: rows[0].at[0], z: rows[0].at[1], r: 0.2 }], upper: [] });
  try {
    checkFamily({ version: 1, rows }, DEFAULT_WORDS);
    expect(isFreeSpot(...rows[0].at, 'first')).toBe(false);
    for (const p of rows) {
      const { x, z, floor } = approaches(p.day, rows).get(p.who)!;
      const item = findNearestInteractive(x, z, floor),
        touch = findNearestTouchRow(x, z, floor, () => false);
      const near = Math.min(
        item ? Math.hypot(item.x - x, item.z - z) : Infinity,
        touch ? Math.hypot(touch.spot[0] - x, touch.spot[1] - z) : Infinity,
      );
      const a = p.at[0] - x,
        b = p.at[1] - z,
        d = Math.hypot(a, b);
      expect(findNearestPerson(x, z, floor, p.day, near, a / d, b / d, rows)).toBe(p);
    }
  } finally {
    placePeople(old);
  }
});
it('refuses duplicate visits, mismatched words, walls, overlap and unusable layouts', () => {
  const doc = copy(),
    p = doc.rows[0];
  expect(() => checkFamily({ ...doc, rows: [...doc.rows, p] })).toThrow(/one visit/);
  p.move = 'neck';
  expect(() => checkFamily(doc)).toThrow(/move/);
  p.move = 'mug';
  p.lines[0].move = 'sign';
  expect(() => checkFamily(doc)).toThrow(/gesture/);
  delete p.lines[0].move;
  p.lines[0].learn = 'nuoc';
  expect(() => checkFamily(doc, DEFAULT_WORDS)).toThrow(/Vietnamese/);
  delete p.lines[0].learn;
  p.at = [-1, -1];
  expect(() => checkFamily(doc)).toThrow(/inside/);
  p.at = doc.rows[1].at;
  p.room = doc.rows[1].room;
  expect(() => checkFamily(doc)).toThrow(/space|room/);
  const blocked = copy();
  const { min, max } = HOUSE_DATA.first.stairs.upper;
  blocked.rows[0].brings = { x: (min[0] + max[0]) / 2, z: (min[1] + max[1]) / 2, r: 1 };
  expect(() => checkFamily(blocked)).toThrow(/blocks|cannot/);
});
it('checks word changes too, retains edits in archives and keeps rejected changes out of history', async () => {
  const store = new ProjectStore(new MemoryProjectBackend(), { kinds: moKinds });
  const p = await store.create('Mơ');
  await putGame(p);
  const id = (kind: string) =>
    Object.keys(p.manifest.documents).find((k) => p.manifest.documents[k].kind === kind)!;
  const doc = copy();
  doc.rows[0].again.text = 'Still here?';
  doc.lights = structuredClone(LIGHTS);
  doc.lights.round[1][1] = 2;
  doc.lights.sparks = 0;
  doc.lights.star.size = 1.2;
  doc.lights.sister.ring = 0.74;
  await saveDoc(p, id(familyKind), doc);
  const reopened = await importGame(store, (await archive(p)).blob);
  expect(await reopened.read(id(familyKind))).toEqual(doc);
  const words = structuredClone(DEFAULT_WORDS);
  words.learnWords.find((w) => w.id === 'nuoc')!.vi = 'changed';
  await expect(saveDoc(p, id(MO_DOC_KINDS.words), words)).rejects.toThrow(/Vietnamese/);
  doc.rows[0].lines = [];
  await expect(saveDoc(p, id(familyKind), doc)).rejects.toThrow(/Ella/);
  await p.undo();
  expect((await p.read<FamilyDoc>(id(familyKind))).lights).toEqual(campaign?.lights);
  expect((await p.read<FamilyDoc>(id(familyKind))).rows).toEqual(HOUSE_PEOPLE);
});

it('validates every light slider and keeps the sequence and phone spark budget fixed', () => {
  const doc = copy();
  for (const [, controls] of lightGroups)
    for (const c of controls) {
      const settings = structuredClone(LIGHTS);
      for (const value of [c.min, c.max]) {
        c.set(settings, value);
        expect(c.get(settings)).toBe(value);
        checkLights(settings);
      }
      for (const value of [c.min - c.step, c.max + c.step, NaN, Infinity]) {
        c.set(settings, value);
        expect(() => checkLights(settings)).toThrow();
      }
    }
  const lights = structuredClone(LIGHTS);
  expect(() => checkFamily({ ...doc, lights: { ...lights, sparks: 1.5 } })).toThrow(/Sparks/);
  lights.round[0][0] = 'hood';
  expect(() => checkFamily({ ...doc, lights })).toThrow(/sequence/);
  lights.round.pop();
  expect(() => checkFamily({ ...doc, lights })).toThrow(/sequence/);
});
