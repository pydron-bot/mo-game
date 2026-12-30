import { afterAll, describe, expect, it } from 'vitest';
import { HOUSE_DATA, HOUSE_INTERACTIVES } from '../src/house/data';
import {
  HOUSE_PEOPLE, HouseTalk, TALK_REACH, findNearestPerson, movePeopleIn, peopleOn, talkView, type HouseDay,
} from '../src/house/family';
import { findNearestInteractive, isFreeSpot, moveInHouse, nearestFreeSpot, placePeople, updateStairFloor } from '../src/house/geometry';
import { findNearestTouchRow, HOUSE_TOUCH_ROWS } from '../src/house/interactions';
import { roomAt } from '../src/house/paint';
import { DEFAULT_WORDS } from '../src/schema/defaults';

const STEP = 0.1;
afterAll(() => placePeople({ first: [], upper: [] }));

/** All places she can walk to with the family of this day at home. */
function walk() {
  const start = nearestFreeSpot(9.2, 3.6, 'first');
  const seen = new Set<string>();
  const out: Array<{ floor: 'first' | 'upper'; x: number; z: number }> = [];
  const open = [{ floor: 'first' as 'first' | 'upper', x: Math.round(start.x / STEP) * STEP, z: Math.round(start.z / STEP) * STEP }];
  while (open.length) {
    const at = open.pop()!;
    for (const [dx, dz] of [[STEP, 0], [-STEP, 0], [0, STEP], [0, -STEP]]) {
      const x = Math.round((at.x + dx) / STEP) * STEP, z = Math.round((at.z + dz) / STEP) * STEP;
      if (!isFreeSpot(x, z, at.floor)) continue;
      const floor = updateStairFloor(x, z, at.floor).floor;
      const k = `${floor}:${Math.round(x / STEP)}:${Math.round(z / STEP)}`;
      if (seen.has(k)) continue;
      seen.add(k);
      out.push({ floor, x, z });
      open.push({ floor, x, z });
    }
  }
  return out;
}

describe('the family at home', () => {
  it('puts everyone in the room of the row, once a day, and never Grandma', () => {
    for (const p of HOUSE_PEOPLE) {
      expect(roomAt(HOUSE_DATA[p.floor].rooms, p.at[0], p.at[1])?.id, `${p.who} day ${p.day}`).toBe(p.room);
    }
    for (const day of [1, 2, 3]) {
      const who = peopleOn(day).map((p) => p.who);
      expect(new Set(who).size).toBe(who.length);
      expect(who).toEqual(expect.arrayContaining(['mom', 'dad']));
    }
    expect(JSON.stringify(HOUSE_PEOPLE.map((p) => p.who))).not.toContain('grandma');
  });

  it.each([1, 2, 3] as HouseDay[])('leaves everything within reach on day %i, people and things', (day) => {
    movePeopleIn(0);
    for (const p of peopleOn(day)) {
      if (p.seat === undefined) expect(isFreeSpot(p.at[0], p.at[1], p.floor, 0.17), `${p.who} stands free`).toBe(true);
    }
    const before = walk().length;
    movePeopleIn(day);
    const places = walk();
    expect(places.length).toBeGreaterThan(before * 0.93);
    const people = new Set<string>(), things = new Set<string>(), rows = new Set<string>();
    for (const { x, z, floor } of places) {
      const item = findNearestInteractive(x, z, floor);
      const row = findNearestTouchRow(x, z, floor, () => false);
      const near = Math.min(
        row ? Math.hypot(row.spot[0] - x, row.spot[1] - z) : Infinity,
        item ? Math.hypot(item.x - x, item.z - z) : Infinity,
      );
      // Turned toward somebody she reaches them. Turned toward nobody she still reaches every thing.
      for (const p of peopleOn(day)) {
        const d = Math.hypot(p.at[0] - x, p.at[1] - z);
        const met = findNearestPerson(x, z, floor, day, near, (p.at[0] - x) / d, (p.at[1] - z) / d);
        if (met) people.add(met.who);
      }
      if (findNearestPerson(x, z, floor, day, near)) continue;
      if (item) things.add(item.id);
      if (row) rows.add(row.id);
    }
    expect([...people].sort()).toEqual(peopleOn(day).map((p) => p.who).sort());
    expect(HOUSE_INTERACTIVES.filter((it) => !things.has(it.id)).map((it) => it.id)).toEqual([]);
    expect(HOUSE_TOUCH_ROWS.filter((r) => !rows.has(r.id)).map((r) => r.id)).toEqual([]);
  });

  it('lets nobody be walked through', () => {
    for (const p of HOUSE_PEOPLE) {
      if (p.seat !== undefined) continue;
      movePeopleIn(p.day);
      for (let a = 0; a < 8; a++) {
        const ux = Math.cos((a * Math.PI) / 4), uz = Math.sin((a * Math.PI) / 4);
        let at = { x: p.at[0] + ux * 0.6, z: p.at[1] + uz * 0.6 };
        if (!isFreeSpot(at.x, at.z, p.floor)) continue;
        for (let i = 0; i < 30; i++) at = moveInHouse(at.x, at.z, -ux * 0.1, -uz * 0.1, p.floor);
        expect(Math.hypot(at.x - p.at[0], at.z - p.at[1])).toBeGreaterThan(0.38);
      }
    }
  });

  it('teaches only words of the dictionary, in short lines', () => {
    const words = new Map(DEFAULT_WORDS.learnWords.map((w) => [w.id, w.vi]));
    for (const p of HOUSE_PEOPLE) {
      for (const l of [...p.lines, p.again]) {
        expect(l.text.length, l.text).toBeLessThanOrEqual(92);
        expect(l.text.split('*').length % 2, l.text).toBe(1);
        if (l.learn) expect(l.text.toLowerCase()).toContain(words.get(l.learn));
      }
      // Ella has something to say in every first talk.
      expect(p.lines.some((l) => l.who === 'ella')).toBe(true);
    }
  });

  it('goes through a talk line by line, and has something else to say the second time', () => {
    const talk = new HouseTalk();
    const mom = HOUSE_PEOPLE[0];
    expect(talk.start(mom)).toBe(mom.lines[0]);
    for (let i = 1; i < mom.lines.length; i++) expect(talk.next()).toBe(mom.lines[i]);
    expect(talk.last).toBe(true);
    expect(talk.next()).toBeNull();
    expect(talk.person).toBeNull();
    expect(talk.start(mom)).toBe(mom.again);
    // Walking away in the middle does not count as heard.
    const dad = HOUSE_PEOPLE[1];
    talk.start(dad);
    talk.stop();
    expect(talk.start(dad)).toBe(dad.lines[0]);
  });

  it('looks at a talk from the front of the house and shows both', () => {
    for (const p of HOUSE_PEOPLE) {
      for (let a = 0; a < 12; a++) {
        const x = p.at[0] + Math.cos((a * Math.PI) / 6), z = p.at[1] + Math.sin((a * Math.PI) / 6);
        const v = talkView(p, x, z, 1.8);
        expect(v.camera[2] - v.look[2]).toBeGreaterThan(0.44);
        const far = Math.hypot(v.camera[0] - v.look[0], v.camera[2] - v.look[2]);
        expect(far).toBeLessThan(2.56);
        expect(far).toBeGreaterThan(1.6);
      }
    }
    expect(TALK_REACH).toBeGreaterThan(1);
  });
});
