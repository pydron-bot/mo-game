import { afterEach, describe, expect, it } from 'vitest';
import * as THREE from 'three/webgpu';
import { between } from '../src/house/familyView';
import { HouseYard } from '../src/house/yard';
import { roomAt } from '../src/house/paint';
import { HOUSE_DATA, type HouseFloorId } from '../src/house/data';
import { HOUSE_PEOPLE, HouseTalk, peopleOn, talkView } from '../src/house/family';
import { gateIsOpen, isFamilySpot, isFreeSpot, moveInHouse, openGate, placePeople, tallBetween, updateStairFloor, wallBetween } from '../src/house/geometry';
import { HOUSE_TOUCH_ROWS, TOUCH_ROW_BY_ID, findNearestTouchRow } from '../src/house/interactions';
import { HouseLife, type LifeEvent } from '../src/house/life';
import { findPath } from '../src/house/paths';
import { HIDE_LINES, HIDING, MORE_TO_SAY, ROUNDS, VISITS, VISIT_IDS, type LiveId, type Stop } from '../src/house/routines';
import { HIDDEN_DUMPLINGS, HouseFun, SNOWMAN_STEPS } from '../src/house/fun';
import { CANES, EXTRA_ROWS, YARD } from '../src/house/yardPlan';

const STEP = 0.08;
const id = (f: HouseFloorId, x: number, z: number) => `${f}:${Math.round(x / STEP)}:${Math.round(z / STEP)}`;
const walked = new Map<string, Set<string>>();
/** Everywhere she can walk to from the kitchen, with the doors as they are. */
function walkable() {
  const doors = `${gateIsOpen('front')}${gateIsOpen('garage')}`, known = walked.get(doors);
  const seen = known ?? new Set<string>();
  walked.set(doors, seen);
  const open: Array<[HouseFloorId, number, number]> = known ? [] : [['first', 9.2, 3.2]];
  while (open.length) {
    const [f, x, z] = open.pop()!;
    for (const [dx, dz] of [[STEP, 0], [-STEP, 0], [0, STEP], [0, -STEP]]) {
      // She has been there already: the same step again shows nothing new.
      if (seen.has(id(f, x + dx, z + dz))) continue;
      const to = moveInHouse(x, z, dx, dz, f);
      const floor = updateStairFloor(to.x, to.z, f).floor, k = id(floor, to.x, to.z);
      if (seen.has(k)) continue;
      seen.add(k);
      open.push([floor, to.x, to.z]);
    }
  }
  return { near: (f: HouseFloorId, x: number, z: number) => [-2, -1, 0, 1, 2].some((i) => [-2, -1, 0, 1, 2].some((j) => seen.has(id(f, x + i * STEP, z + j * STEP)))) };
}
const nobody = { x: 11.5, z: 9, floor: 'upper' as HouseFloorId, talking: null };
const DAYS = [1, 2, 3] as const;
const allStops = (Object.keys(ROUNDS) as LiveId[]).flatMap((who) => DAYS.flatMap((day) => (ROUNDS[who][day] ?? []).map((s): [string, Stop] => [`${who} ${day} ${s.room} ${s.at}`, s])));

afterEach(() => {
  openGate('front', false);
  openGate('garage', false);
  placePeople({ first: [], upper: [] });
});

describe('the yard', () => {
  it('is shut off until a door is opened, and then she can go everywhere in it', () => {
    const shut = walkable();
    expect(shut.near('first', 8, 16)).toBe(false);
    openGate('garage', true);
    const open = walkable();
    const bad = EXTRA_ROWS.filter((r) => !isFreeSpot(r.spot[0], r.spot[1], 'first') || !open.near('first', r.spot[0], r.spot[1])).map((r) => r.id);
    expect(bad).toEqual([]);
    for (const [x, z] of CANES) expect([0, 1, 2, 3, 4, 5, 6, 7].some((i) => open.near('first', x + Math.cos(i) * 0.6, z + Math.sin(i) * 0.6)), `${x},${z}`).toBe(true);
    // Not into the street, not round the back.
    expect(open.near('first', 6, 21)).toBe(false);
    expect(open.near('first', -2, 8)).toBe(false);
    expect(open.near('first', 13.6, 5)).toBe(false);
    expect(YARD.maxZ).toBeLessThan(19.5);
  });

  it('is reached through the front door as well', () => {
    openGate('front', true);
    expect(walkable().near('first', 7.4, 10.6)).toBe(true);
  });

  it('has every thing in reach from its own spot', () => {
    for (const r of EXTRA_ROWS) expect(findNearestTouchRow(r.spot[0], r.spot[1], 'first', wallBetween, 1.65, undefined, [...HOUSE_TOUCH_ROWS, ...EXTRA_ROWS])?.id, r.id).toBe(r.id);
  });
});

describe('the surprises', () => {
  it('hides five little dumplings on floor that she can reach', () => {
    const open = walkable();
    for (const d of HIDDEN_DUMPLINGS) {
      expect(isFreeSpot(d.at[0], d.at[1], d.floor, 0.12), `${d.at}`).toBe(true);
      expect(open.near(d.floor, d.at[0], d.at[1]), `${d.at}`).toBe(true);
    }
  });

  it('lines the dumplings up behind her', () => {
    const fun = new HouseFun();
    const said: string[] = [];
    for (const d of HIDDEN_DUMPLINGS) {
      for (const r of fun.step(1 / 60, { x: d.at[0], y: 0, z: d.at[1], floor: d.floor, moving: true, outside: false })) said.push(r.sound!);
    }
    expect(fun.found).toBe(5);
    expect(said.at(-1)).toBe('fanfare');
    let x = 2;
    for (let i = 0; i < 300; i++) fun.step(1 / 60, { x: (x += 0.03), y: 0, z: 3, floor: 'first', moving: true, outside: false });
    const back = fun.little.map((d) => x - d.x).sort((a, b) => a - b);
    for (let i = 1; i < 5; i++) expect(back[i] - back[i - 1]).toBeGreaterThan(0.25);
    expect(back[0]).toBeGreaterThan(0.3);
    expect(back[4]).toBeLessThan(4);
  });

  it('lets the candy canes sing higher and higher, and snow after the last one', () => {
    const fun = new HouseFun();
    const pitch: number[] = [];
    for (const [x, z] of CANES) for (const r of fun.step(0.5, { x: x + 0.4, y: 0, z, floor: 'first', moving: true, outside: true })) if (r.sound === 'cane') pitch.push(r.pitch!);
    expect(pitch).toHaveLength(CANES.length);
    expect([...pitch].sort((a, b) => a - b)).toEqual(pitch);
    expect(fun.flurry).toBeGreaterThan(5);
  });

  it('builds the snowman in steps and finds the card once', () => {
    const fun = new HouseFun();
    for (let i = 0; i < SNOWMAN_STEPS + 2; i++) expect(fun.press('snowman').toast).toBeTruthy();
    expect(fun.snowman).toBe(SNOWMAN_STEPS);
    expect(fun.press('mailbox').learn).toBe('thuong');
    expect(fun.press('mailbox').learn).toBeUndefined();
  });

  it('puts her back on the floor after five jumps', () => {
    const fun = new HouseFun();
    fun.press('sofa_jump');
    let top = 0;
    for (let i = 0; i < 60 * 4; i++) {
      fun.step(1 / 60, { x: 2, y: 0, z: 1, floor: 'first', moving: false, outside: false });
      top = Math.max(top, fun.jumpHeight);
    }
    expect(top).toBeGreaterThan(0.75);
    expect(top).toBeLessThan(1.0);
    expect(fun.jumping).toBe(false);
  });
});

describe('the rounds of the family', () => {
  it('only names rooms, things and words that exist', () => {
    for (const [name, s] of allStops) {
      expect(roomAt(HOUSE_DATA[s.floor].rooms, s.at[0], s.at[1])?.id, name).toBe(s.room);
      if (s.uses) {
        expect(TOUCH_ROW_BY_ID[s.uses]?.floor, name).toBe(s.floor);
        expect(s.uses).not.toMatch(/altar|nativity/);
      }
      for (const t of s.says ?? []) expect(t.length, t).toBeLessThanOrEqual(92);
    }
    const lines = [...Object.values(MORE_TO_SAY).flat(2), ...HIDE_LINES, ...VISIT_IDS.flatMap((v) => VISITS[v].people.flatMap((p) => [...p.lines, p.again]))];
    for (const l of lines) {
      expect(l.text.length, l.text).toBeLessThanOrEqual(92);
      expect(l.text.split('*').length % 2, l.text).toBe(1);
    }
  });

  it('has a way from every place to every other on a round', () => {
    const bad: string[] = [];
    for (const who of Object.keys(ROUNDS) as LiveId[]) for (const day of DAYS) {
      const own = HOUSE_PEOPLE.find((p) => p.who === who && p.day === day);
      const stops = [...(own ? [own] : []), ...(ROUNDS[who][day] ?? [])];
      stops.forEach((s, i) => {
        const to = stops[(i + 1) % stops.length];
        if (s.floor !== to.floor) bad.push(`${who} ${day} changes floor`);
        else if (!findPath(s.at, to.at, s.floor)) bad.push(`${who} ${day} ${s.at} > ${to.at}`);
        if (s.seat === undefined && !isFamilySpot(s.at[0], s.at[1], s.floor, 0.15)) bad.push(`${who} ${day} stands in something at ${s.at}`);
      });
    }
    for (const h of HIDING) if (!findPath([9.2, 3.2], h.at, 'first') || !isFamilySpot(h.at[0], h.at[1], 'first', 0.15)) bad.push(`hiding ${h.at}`);
    for (const v of VISIT_IDS) for (const p of VISITS[v].people) if (!findPath([7.36, 10.32], p.at, 'first')) bad.push(`${p.who} cannot come in`);
    expect([...new Set(bad)]).toEqual([]);
  });

  it('keeps them walking through doors and never through walls, for ten minutes of every day', () => {
    for (const day of DAYS) {
      const life = new HouseLife();
      life.setDay(day);
      const rooms = new Map<string, Set<string>>();
      const before = new Map(life.rows.map((r) => [r.who, [...r.at]]));
      for (let i = 0; i < 20 * 600; i++) {
        life.step(1 / 20, nobody);
        for (const r of life.rows) {
          const was = before.get(r.who);
          if (was) {
            expect(Math.hypot(r.at[0] - was[0], r.at[1] - was[1]), `${r.who} jumps`).toBeLessThan(0.12);
            if (r.move === 'walk') expect(wallBetween(was[0], was[1], r.at[0], r.at[1], r.floor), `${r.who} day ${day} at ${r.at}`).toBe(false);
          }
          before.set(r.who, [...r.at]);
          if (!rooms.has(r.who)) rooms.set(r.who, new Set());
          rooms.get(r.who)!.add(r.room);
        }
      }
      for (const [who, set] of rooms) expect(set.size, `${who} on day ${day} saw ${[...set]}`).toBeGreaterThan(1);
    }
  }, 30000);

  it('leaves everyone in place for a schedule that was made in Studio', () => {
    const life = new HouseLife();
    life.setDay(1, HOUSE_PEOPLE, false);
    for (let i = 0; i < 20 * 300; i++) life.step(1 / 20, nobody);
    expect(life.rows.map((r) => r.at)).toEqual(peopleOn(1).map((r) => r.at));
  });

  it('stops for a talk, and for her in the way', () => {
    const life = new HouseLife();
    life.setDay(1);
    const dad = life.rows.find((r) => r.who === 'dad')!;
    let n = 0;
    while (dad.move !== 'walk' && n++ < 20 * 200) life.step(1 / 20, nobody);
    for (let i = 0; i < 20; i++) life.step(1 / 20, nobody);
    const at = [...dad.at];
    for (let i = 0; i < 40; i++) life.step(1 / 20, { ...nobody, floor: 'first', x: at[0] + 1, z: at[1], talking: 'dad' });
    expect(dad.at).toEqual(at);
    for (let i = 0; i < 100; i++) life.step(1 / 20, { ...nobody, floor: 'first', x: dad.at[0] + Math.sin(dad.yaw) * 0.45, z: dad.at[1] + Math.cos(dad.yaw) * 0.45 });
    expect(Math.hypot(dad.at[0] - at[0], dad.at[1] - at[1])).toBeLessThan(0.6);
  });
});

describe('visits', () => {
  const run = (life: HouseLife, seconds: number, at: Parameters<HouseLife['step']>[1] = nobody) => {
    const seen: LifeEvent[] = [];
    for (let i = 0; i < seconds * 20; i++) {
      life.step(1 / 20, at);
      seen.push(...life.events.splice(0));
    }
    return seen;
  };

  it('brings Grandma to the door when she is called, and in when Ella opens', () => {
    const life = new HouseLife();
    life.setDay(1);
    expect(life.rows.some((r) => r.who === 'grandma')).toBe(false);
    expect(life.call('grandma')).toBe(true);
    expect(life.call('nana_paps')).toBe(false);
    expect(run(life, 10).some((e) => e.type === 'ring')).toBe(true);
    const grandma = life.rows.find((r) => r.who === 'grandma')!;
    expect(grandma.at[1]).toBeGreaterThan(9.8);
    life.useFrontDoor();
    expect(gateIsOpen('front')).toBe(true);
    run(life, 25);
    expect(grandma.room).toBe('table');
    expect(grandma.at[1]).toBeLessThan(4);
    expect(gateIsOpen('front')).toBe(false);
    expect(life.canCall('grandma')).toBe(false);
  });

  it('lets somebody else open when she does not come', () => {
    const life = new HouseLife();
    life.setDay(1);
    life.call('nana_paps');
    expect(run(life, 60).some((e) => e.type === 'welcome')).toBe(true);
    expect(life.rows.filter((r) => r.who === 'nana' || r.who === 'paps').every((r) => r.at[1] < 9.7)).toBe(true);
  });

  it('comes by itself once on every day', () => {
    for (const day of DAYS) {
      const life = new HouseLife();
      life.setDay(day);
      expect(run(life, 200).filter((e) => e.type === 'ring'), `day ${day}`).toHaveLength(1);
    }
  });

  it('comes in even if she stands in the hall and will not move', () => {
    const life = new HouseLife();
    life.setDay(1, HOUSE_PEOPLE, true);
    life.call('nana_paps');
    const ella = { x: 7.4, z: 9, floor: 'first' as const, talking: null };
    for (let t = 0; t < 12; t += 1 / 30) life.step(1 / 30, ella);
    life.useFrontDoor();
    for (let t = 0; t < 45; t += 1 / 30) life.step(1 / 30, ella);
    for (const who of ['nana', 'paps'] as const) expect(life.rows.find((r) => r.who === who)!.at[1], who).toBeLessThan(6);
  });
});

describe('hide-and-seek', () => {
  it('hides Dad, lets him jingle, and ends when she finds him', () => {
    const life = new HouseLife();
    life.setDay(1);
    expect(life.startHiding()).toBe(true);
    const ella = { x: 9.2, z: 3.2, floor: 'first' as HouseFloorId, talking: null };
    const seen: string[] = [];
    for (let i = 0; i < 20 * 20; i++) { life.step(1 / 20, ella); seen.push(...life.events.splice(0).map((e) => e.type)); }
    const dad = life.rows.find((r) => r.who === 'dad')!;
    expect(dad.hidden).toBe(true);
    expect(HIDING.some((h) => h.at[0] === dad.at[0] && h.at[1] === dad.at[1])).toBe(true);
    expect(seen).toContain('jingle');
    life.step(1 / 20, { ...ella, x: dad.at[0] + 0.4, z: dad.at[1] });
    expect(life.events.some((e) => e.type === 'found')).toBe(true);
    expect(life.hiding).toBeNull();
    expect(dad.hidden).toBe(false);
  });

  it('is every other talk with him, after the first two', () => {
    const talk = new HouseTalk(true), dad = HOUSE_PEOPLE.find((p) => p.who === 'dad' && p.day === 1)!;
    const games: boolean[] = [], first: string[] = [];
    for (let i = 0; i < 9; i++) {
      first.push(talk.start(dad).text);
      games.push(talk.startsHiding);
      while (talk.next());
    }
    expect(games).toEqual([false, false, true, false, true, false, true, false, true]);
    expect(new Set([first[3], first[5], first[7]]).size).toBe(3);
  });
});

describe('what the review found', () => {
  const day = (n: 1 | 2 | 3) => { const life = new HouseLife(); life.setDay(n, HOUSE_PEOPLE, true); return life; };

  it('never lets anybody who squeezes past push her through a wall, or hold her fast', () => {
    // Somebody stands half inside her, in the narrow hall behind the stairs.
    for (let a = 0; a < 16; a++) for (const reach of [0.05, 0.15, 0.3]) {
      const from = { x: 5.33, z: 5.61 };
      placePeople({ first: [{ x: from.x + Math.cos(a / 16 * 6.283) * reach, z: from.z + Math.sin(a / 16 * 6.283) * reach, r: 0.2 }], upper: [] });
      let moved = 0;
      for (let b = 0; b < 16; b++) {
        const to = moveInHouse(from.x, from.z, Math.cos(b / 16 * 6.283) * 0.06, Math.sin(b / 16 * 6.283) * 0.06, 'first');
        expect(wallBetween(from.x, from.z, to.x, to.z, 'first')).toBe(false);
        expect(Math.hypot(to.x - from.x, to.z - from.z)).toBeLessThan(0.12);
        if (to.x !== from.x || to.z !== from.z) moved++;
      }
      expect(moved).toBeGreaterThan(5);
    }
  });

  it('lets her walk away from the door when somebody rings right behind her', () => {
    const life = day(1);
    life.call('grandma');
    const ella = { x: 7.36, z: 10.16, floor: 'first' as const, talking: null };
    for (let t = 0; t < 9; t += 1 / 30) life.step(1 / 30, ella);
    const grandma = life.rows.find((r) => r.who === 'grandma')!;
    expect(Math.hypot(grandma.at[0] - ella.x, grandma.at[1] - ella.z)).toBeGreaterThan(0.6);
    const to = moveInHouse(ella.x, ella.z, -0.06, 0.06, 'first');
    expect(to.x).toBeLessThan(ella.x);
  });

  it('walks round people who stand in the passage', () => {
    const from: [number, number] = [5.6, 2.9], to: [number, number] = [9.5, 2.84], stands: [number, number] = [6.9, 2.95];
    const near = (path: Array<[number, number]>) => {
      let best = Infinity, at = from;
      for (const p of path) {
        for (let i = 0; i <= 40; i++) best = Math.min(best, Math.hypot(at[0] + (p[0] - at[0]) * i / 40 - stands[0], at[1] + (p[1] - at[1]) * i / 40 - stands[1]));
        at = p;
      }
      return best;
    };
    expect(near(findPath(from, to, 'first')!)).toBeLessThan(0.3);
    expect(near(findPath(from, to, 'first', [stands])!)).toBeGreaterThan(0.38);
  });

  it('closes what he opened before he hides', () => {
    const life = day(1), ella = { x: 10.0, z: 2.95, floor: 'first' as const, talking: null };
    const uses: LifeEvent[] = [];
    const run = (seconds: number) => {
      for (let t = 0; t < seconds; t += 1 / 30) { life.step(1 / 30, ella); uses.push(...life.events.splice(0).filter((e) => e.type === 'use' && e.id === 'fridge_kitchen')); }
    };
    for (let i = 0; i < 90 && !uses.length; i++) run(1);
    expect(uses).toHaveLength(1);
    life.startHiding();
    run(6);
    expect(uses.map((e) => e.type === 'use' && Boolean(e.back))).toEqual([false, true]);
  });

  it('closes the fridge when Ella talks to him, once', () => {
    const life = day(1), ella = { x: 10.0, z: 2.95, floor: 'first' as const, talking: null as LiveId | null };
    const uses: LifeEvent[] = [];
    const run = (seconds: number) => {
      for (let t = 0; t < seconds; t += 1 / 30) { life.step(1 / 30, ella); uses.push(...life.events.splice(0).filter((e) => e.type === 'use' && e.id === 'fridge_kitchen')); }
    };
    for (let i = 0; i < 90 && !uses.length; i++) run(1);
    expect(uses).toHaveLength(1);
    ella.talking = 'dad';
    run(3);
    ella.talking = null;
    run(20);
    expect(uses.map((e) => e.type === 'use' && Boolean(e.back))).toEqual([false, true]);
  });

  it('never hides or sends anybody into a bathroom', () => {
    for (const s of [...HIDING, ...allStops.map(([, n]) => n)]) expect(s.room).not.toMatch(/bath/);
  });

  it('only says what belongs to the place where somebody is', () => {
    for (const n of DAYS) {
      const life = day(n), seen = new Map<string, { at: readonly [number, number]; text: string }>();
      for (let t = 0; t < 600; t += 1 / 15) {
        const who = life.rows[Math.floor(t / 20) % life.rows.length];
        life.step(1 / 15, { x: who.at[0] + 0.9, z: who.at[1] + 0.9, floor: who.floor, talking: null });
        for (const e of life.events.splice(0)) if (e.type === 'say') {
          const r = life.rows.find((p) => p.who === e.who)!, stop = allStops.find(([k, s]) => k.startsWith(`${e.who} ${n}`) && s.says?.includes(e.text))?.[1];
          if (stop) { seen.set(e.text, { at: [...r.at], text: e.text }); expect(Math.hypot(r.at[0] - stop.at[0], r.at[1] - stop.at[1]), e.text).toBeLessThan(0.3); }
        }
      }
      expect(seen.size).toBeGreaterThan(1);
    }
  });

  it('hangs the closed garage door in its place from the first frame', () => {
    const yard = new HouseYard(), m = new THREE.Matrix4(), p = new THREE.Vector3();
    for (let i = 0; i < yard.garageDoor.count; i++) {
      yard.garageDoor.getMatrixAt(i, m);
      p.setFromMatrixPosition(m);
      expect(p.z).toBeGreaterThan(12);
      expect(p.y).toBeCloseTo(0.52 * (i + 0.5), 1);
    }
    yard.dispose();
  });

  it('does not let anybody walk through a talk, and draws nobody who stands before its camera', () => {
    const life = day(1), ella = { x: 10.3, z: 2.95, floor: 'first' as const, talking: null as LiveId | null };
    const dad = life.rows.find((r) => r.who === 'dad')!;
    const passes = () => Math.hypot(dad.at[0] - ella.x, dad.at[1] - ella.z) < 2.6 && dad.move === 'walk';
    for (let t = 0; t < 400 && !passes(); t += 1 / 30) life.step(1 / 30, ella);
    expect(passes()).toBe(true);
    ella.talking = 'mom';
    for (let t = 0; t < 1; t += 1 / 30) life.step(1 / 30, ella);
    const stood = [...dad.at];
    for (let t = 0; t < 20; t += 1 / 30) life.step(1 / 30, ella);
    expect(dad.at).toEqual(stood);
    ella.talking = null;
    for (let t = 0; t < 8; t += 1 / 30) life.step(1 / 30, ella);
    expect(dad.at).not.toEqual(stood);

    expect(between([0.1, 1], 0, 0, 0, 2)).toBe(true);
    expect(between([0, 2.6], 0, 0, 0, 2)).toBe(false);
    expect(between([2, 1], 0, 0, 0, 2)).toBe(false);
  });

  it('finds a side from which both are seen, at every place where somebody stops', () => {
    const lost: string[] = [];
    let shots = 0;
    for (const [name, s] of allStops) for (let a = 0; a < 8; a++) {
      const x = s.at[0] + Math.cos(a * Math.PI / 4), z = s.at[1] + Math.sin(a * Math.PI / 4);
      if (!isFreeSpot(x, z, s.floor) || wallBetween(x, z, s.at[0], s.at[1], s.floor)) continue;
      shots++;
      const { camera: [cx, , cz] } = talkView({ ...HOUSE_PEOPLE[0], floor: s.floor, at: [...s.at], seat: s.seat }, x, z, 1.8, []);
      if (tallBetween(cx, cz, x, z, s.floor) || tallBetween(cx, cz, s.at[0], s.at[1], s.floor)) lost.push(`${name} ${a}`);
    }
    expect(lost.length / shots).toBeLessThan(0.05);
  });
});
