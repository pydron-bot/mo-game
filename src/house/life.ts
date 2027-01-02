/**
 * The day at home as it goes by (`src/house/life.ts`): everyone's round through the house, the visits, and
 * hide-and-seek. It knows time and places only. Pictures come from `familyView.ts`, sounds and signs from the
 * game, which reads `events`. No DOM, Three.js or Node imports.
 */
import { HOUSE_PEOPLE, peopleOn, TALK_REACH, type HouseDay, type HousePersonRow, type TalkLine } from './family';
import type { HouseFloorId } from './data';
import { gateIsOpen, openGate, placePeople, wallBetween, type SolidDisc } from './geometry';
import { findPath, standingSpot, type Spot } from './paths';
import { HIDING, ROUNDS, VISITS, type LiveId, type LiveMove, type Stop, type VisitId } from './routines';

/** One of the family as they are right now. The same object all day, so a talk can hold on to it. */
export interface LiveRow extends Omit<HousePersonRow, 'who' | 'move' | 'lines'> {
  who: LiveId;
  move: LiveMove;
  lines: TalkLine[];
  /** Hidden: seen, but nobody to talk to until she is close. */
  hidden?: boolean;
}

export type LifeEvent =
  | { type: 'say'; who: LiveId; text: string }
  | { type: 'use'; id: string; at: Spot; /** Put back as it was: closed, or off. */ back?: boolean }
  | { type: 'ring'; visit: VisitId }
  | { type: 'door'; open: boolean }
  | { type: 'welcome'; visit: VisitId }
  | { type: 'jingle'; at: Spot }
  | { type: 'found'; who: LiveId; seconds: number };

/** Meters a second, and how long it takes to sit down or get up. */
export const STROLL = 0.95;
const SETTLE = 0.75;
/** They wait when she stands in the way. */
/** Meters around a talk in which the others stand still. */
const EARSHOT = 3.4;
const POLITE = 0.62;
/** Seconds of an ordinary day at home before somebody comes without being called. */
const SURPRISE = 95;
/** Nobody opens: then somebody in the house does. */
const PATIENCE = 32;
const PORCH_SPOTS: readonly Spot[] = [[7.36, 10.32], [7.86, 10.62]];

interface Actor {
  row: LiveRow;
  stops: readonly Stop[];
  i: number;
  phase: 'stay' | 'rise' | 'walk' | 'settle' | 'porch';
  left: number;
  t: number;
  from: Spot;
  /** Where they get up to, or sit down from. */
  beside: Spot;
  path: Spot[];
  used: string | null;
  said: number;
  quiet: number;
  waiting: number;
  /** Seconds in which she walks past Ella instead of waiting for her. */
  past: number;
  /** Waits for a free place, somewhere on the way to `i`. */
  idle: boolean;
  speed: number;
}

const copy = (p: readonly [number, number]): Spot => [p[0], p[1]];

export class HouseLife {
  readonly rows: LiveRow[] = [];
  readonly events: LifeEvent[] = [];
  private actors: Actor[] = [];
  private day: HouseDay = 1;
  private visit: { id: VisitId; left: number; rung: boolean; waited: number } | null = null;
  private readonly been = new Set<VisitId>();
  private surprise = Infinity;
  private hide: { who: LiveId; counting: number; seconds: number; jingle: number } | null = null;
  private lastSpot = -1;
  private hush = 4;
  private door = 0;

  /** `walking` false leaves everyone in the place of their row, for a schedule that was made in Studio. */
  setDay(day: number, rows: readonly HousePersonRow[] = HOUSE_PEOPLE, walking = true) {
    this.day = Math.max(1, Math.min(3, day)) as HouseDay;
    this.actors = [];
    this.rows.length = 0;
    this.events.length = 0;
    this.visit = null;
    this.hide = null;
    this.been.clear();
    this.door = 0;
    this.hush = 4;
    this.surprise = walking ? SURPRISE : Infinity;
    openGate('front', false);
    for (const row of peopleOn(day, rows)) {
      if (row.who === 'nana' || row.who === 'paps') this.been.add('nana_paps');
      this.add({ ...row, at: copy(row.at) }, walking ? ROUNDS[row.who][this.day] ?? [] : []);
    }
    this.place();
  }

  private add(row: LiveRow, round: readonly Stop[]): Actor {
    const own: Stop = {
      floor: row.floor, room: row.room, at: copy(row.at), yaw: row.yaw, move: row.move, seat: row.seat, busy: row.busy,
      seconds: 22 + this.actors.length * 9,
    };
    const actor: Actor = {
      row, stops: [own, ...round], i: 0, phase: 'stay', left: own.seconds, t: 0,
      from: copy(row.at), beside: copy(row.at), path: [], used: null, said: 0, quiet: 6, waiting: 0, past: 0, idle: false, speed: 0,
    };
    this.actors.push(actor);
    this.rows.push(row);
    return actor;
  }

  /** Can this visit still be invited? */
  canCall(id: VisitId): boolean {
    return !this.visit && !this.been.has(id);
  }

  call(id: VisitId): boolean {
    if (!this.canCall(id)) return false;
    this.visit = { id, left: VISITS[id].after, rung: false, waited: 0 };
    this.surprise = Infinity;
    return true;
  }

  get somebodyAtTheDoor(): VisitId | null {
    return this.visit?.rung ? this.visit.id : null;
  }

  /** She opens or closes the front door. */
  useFrontDoor() {
    const open = !gateIsOpen('front');
    if (!open && this.actors.some((a) => a.phase === 'porch' || Math.abs(a.row.at[1] - 9.74) < 0.6 && Math.abs(a.row.at[0] - 7.36) < 0.7)) return;
    this.setDoor(open);
    if (open && this.visit?.rung) this.letIn();
  }

  private setDoor(open: boolean) {
    if (gateIsOpen('front') === open) return;
    openGate('front', open);
    this.door = open ? 6 : 0;
    this.events.push({ type: 'door', open });
  }

  private letIn() {
    const id = this.visit!.id;
    this.visit = null;
    this.been.add(id);
    this.setDoor(true);
    for (const a of this.actors) {
      if (a.phase !== 'porch') continue;
      a.i = 0;
      a.phase = 'walk';
      a.path = this.wayFor(a, a.stops[0].at) ?? [copy(a.stops[0].at)];
      a.quiet = 20;
    }
    this.events.push({ type: 'welcome', visit: id });
    this.hush = 9;
  }

  /** Starts a game: five seconds to hide, then she looks for them. */
  startHiding(who: LiveId = 'dad'): boolean {
    const a = this.actors.find((n) => n.row.who === who);
    if (!a || a.row.floor !== 'first' || this.hide || a.phase === 'porch') return false;
    this.hide = { who, counting: 5, seconds: 0, jingle: 9 };
    return true;
  }

  get hiding() {
    return this.hide && { who: this.hide.who, counting: Math.max(0, Math.ceil(this.hide.counting)), seconds: this.hide.seconds };
  }

  /** Who is near enough to talk to. Turned toward someone, she means them and not the lamp beside them. */
  nearest(x: number, z: number, floor: HouseFloorId, nearestThing = Infinity, facingX = 0, facingZ = 0): LiveRow | null {
    let best: LiveRow | null = null, bestD = TALK_REACH;
    for (const a of this.actors) {
      const p = a.row;
      if (p.floor !== floor || p.hidden || a.phase === 'porch') continue;
      const d = Math.hypot(p.at[0] - x, p.at[1] - z);
      const meant = ((p.at[0] - x) * facingX + (p.at[1] - z) * facingZ) / (d || 1) > 0.6;
      if (d <= bestD && d <= nearestThing + (meant ? 0.7 : 0.2) && !wallBetween(x, z, p.at[0], p.at[1], floor)) {
        best = p;
        bestD = d;
      }
    }
    return best;
  }

  /** `talking` is the one she talks to: they stop and turn to her. */
  step(dt: number, ella: { x: number; z: number; floor: HouseFloorId; talking: LiveId | null }) {
    this.stepVisit(dt, ella);
    this.stepHiding(dt, ella);
    this.hush = Math.max(0, this.hush - dt);
    for (const a of this.actors) this.stepActor(a, dt, ella);
    // The door falls shut behind them when nobody is near it.
    if (gateIsOpen('front')) {
      const near = [[ella.x, ella.z], ...this.actors.filter((a) => a.row.floor === 'first').map((a) => a.row.at)]
        .some(([x, z]) => Math.hypot(x - 7.36, z - 9.74) < 1.5);
      this.door = near || ella.z > 9.74 ? Math.max(this.door, 2.5) : this.door - dt;
      if (this.door <= 0) this.setDoor(false);
    }
    this.place();
  }

  private stepVisit(dt: number, ella: { x: number; z: number; floor: HouseFloorId }) {
    this.surprise -= dt;
    if (this.surprise <= 0 && !this.visit && !this.hide) {
      this.surprise = Infinity;
      const id = (['nana_paps', 'grandma'] as const).find((n) => !this.been.has(n));
      if (id) this.visit = { id, left: 0, rung: false, waited: 0 };
    }
    const v = this.visit;
    if (!v) return;
    if (!v.rung) {
      v.left -= dt;
      if (v.left > 0) return;
      v.rung = true;
      // If she stands right there, they stop one step behind her.
      const behind = ella.floor === 'first' && PORCH_SPOTS.some(([x, z]) => Math.hypot(ella.x - x, ella.z - z) < 0.7) ? 1.1 : 0;
      VISITS[v.id].people.forEach((p, i) => {
        const a = this.add({
          ...p, lines: [...p.lines], day: this.day, at: [PORCH_SPOTS[i][0], PORCH_SPOTS[i][1] + behind], yaw: Math.PI, move: 'breathe', busy: false,
        }, []);
        a.stops = [
          { floor: 'first', room: p.room, at: p.at, yaw: p.yaw, move: p.move, busy: p.busy, seconds: 30 },
          ...(ROUNDS[p.who][this.day] ?? []),
        ];
        a.phase = 'porch';
      });
      this.events.push({ type: 'ring', visit: v.id });
      if (gateIsOpen('front')) this.letIn();
      return;
    }
    v.waited += dt;
    if (v.waited > PATIENCE) this.letIn();
  }

  private stepHiding(dt: number, ella: { x: number; z: number; floor: HouseFloorId }) {
    const h = this.hide;
    if (!h) return;
    const a = this.actors.find((n) => n.row.who === h.who)!;
    if (h.counting > 0) {
      h.counting -= dt;
      if (h.counting > 0) return;
      // Somewhere else than last time, and not right beside her.
      const far = HIDING.map((s, i) => ({ s, i, d: Math.hypot(s.at[0] - ella.x, s.at[1] - ella.z) }))
        .filter((o) => o.i !== this.lastSpot && o.d > 2.5);
      const pick = far[Math.floor((ella.x * 7.3 + ella.z * 3.1 + this.lastSpot * 2.7 + 50) * 13) % far.length] ?? far[0];
      this.lastSpot = pick.i;
      // Whatever he had opened he closes first.
      this.putBack(a);
      a.row.at[0] = pick.s.at[0];
      a.row.at[1] = pick.s.at[1];
      a.row.yaw = pick.s.yaw;
      a.row.room = pick.s.room;
      a.row.move = 'breathe';
      a.row.seat = undefined;
      a.row.busy = false;
      a.row.hidden = true;
      a.phase = 'stay';
      a.left = Infinity;
      a.used = null;
      return;
    }
    h.seconds += dt;
    h.jingle -= dt;
    if (h.jingle <= 0) {
      h.jingle = 11;
      this.events.push({ type: 'jingle', at: copy(a.row.at) });
    }
    if (ella.floor === 'first' && Math.hypot(ella.x - a.row.at[0], ella.z - a.row.at[1]) < 1.5
      && !wallBetween(ella.x, ella.z, a.row.at[0], a.row.at[1], 'first')) {
      a.row.hidden = false;
      a.row.move = 'laugh';
      a.left = 5;
      a.quiet = 12;
      this.events.push({ type: 'found', who: h.who, seconds: h.seconds });
      this.hide = null;
    }
  }

  private stepActor(a: Actor, dt: number, ella: { x: number; z: number; floor: HouseFloorId; talking: LiveId | null }) {
    const r = a.row;
    a.quiet = Math.max(0, a.quiet - dt);
    if (a.phase === 'porch') return;
    const talking = ella.talking === r.who;
    const d = r.floor === ella.floor ? Math.hypot(ella.x - r.at[0], ella.z - r.at[1]) : Infinity;
    if (talking && (a.phase === 'walk' || a.phase === 'stay')) {
      // The soup can wait.
      if (a.phase === 'walk') r.move = 'breathe';
      a.speed = 0;
      a.left = Math.max(a.left, 4);
      // Nobody talks through an open fridge door.
      this.putBack(a);
      return;
    }
    if (a.phase === 'stay') {
      a.left -= dt;
      const says = a.stops[a.i].says;
      if (says && !a.idle && !r.hidden && !this.hide && !this.hush && !a.quiet && !ella.talking && d < 2.6 && d > 0.3
        && !wallBetween(ella.x, ella.z, r.at[0], r.at[1], r.floor)) {
        this.events.push({ type: 'say', who: r.who, text: says[a.said++ % says.length] });
        a.quiet = 26;
        this.hush = 7;
      }
      if (a.left > 0 || a.stops.length < 2) return;
      if (ella.talking && d < EARSHOT) return;
      // With her right beside them nobody runs off.
      if (d < 1.1 && a.left > -12) return;
      this.leave(a);
      return;
    }
    if (a.phase === 'rise' || a.phase === 'settle') {
      a.t = Math.min(1, a.t + dt / SETTLE);
      const k = a.t * a.t * (3 - 2 * a.t);
      const [fx, fz] = a.from, [tx, tz] = a.phase === 'rise' ? a.beside : a.stops[a.i].at;
      r.at[0] = fx + (tx - fx) * k;
      r.at[1] = fz + (tz - fz) * k;
      if (a.t < 1) return;
      if (a.phase === 'rise') this.setOff(a);
      else this.arrive(a);
      return;
    }
    // Walking.
    const next = a.path[0];
    if (!next) return this.sitOrStay(a);
    const dx = next[0] - r.at[0], dz = next[1] - r.at[1], far = Math.hypot(dx, dz);
    a.past = Math.max(0, a.past - dt);
    const inWay = a.past === 0 && d < POLITE && ((ella.x - r.at[0]) * dx + (ella.z - r.at[1]) * dz) / ((d || 1) * (far || 1)) > 0.25;
    const meets = this.actors.some((o) => o !== a && o.row.floor === r.floor && o.phase === 'walk' && o.row.who < r.who
      && Math.hypot(o.row.at[0] - r.at[0], o.row.at[1] - r.at[1]) < 0.6
      && (o.row.at[0] - r.at[0]) * dx + (o.row.at[1] - r.at[1]) * dz > 0);
    a.waiting = inWay || meets ? a.waiting + dt : 0;
    // Nobody walks through a talk of the others.
    const listens = Boolean(ella.talking) && d < EARSHOT;
    const go = listens || inWay || (meets && a.waiting < 2.5) ? 0 : STROLL;
    if (inWay && !listens && a.waiting > 1.2 && !a.quiet && !this.hush) {
      this.events.push({ type: 'say', who: r.who, text: EXCUSE[r.who] });
      a.quiet = 15;
      this.hush = 5;
    }
    // She really will not move. So: past her, close to the wall.
    if (inWay && !listens && a.waiting > 5) a.past = 3;
    a.speed += (go - a.speed) * Math.min(1, dt * 6);
    if (go === 0 && a.speed < 0.08) a.speed = 0;
    r.move = a.speed > 0.12 ? 'walk' : 'breathe';
    const step = Math.min(far, a.speed * dt);
    if (far > 1e-4) {
      r.at[0] += (dx / far) * step;
      r.at[1] += (dz / far) * step;
      r.yaw = Math.atan2(dx, dz);
    }
    if (far - step < 0.03) a.path.shift();
  }

  /** Closes or turns off what was opened or turned on for the stop. */
  private putBack(a: Actor) {
    if (!a.used || !a.stops[a.i].back) return;
    this.events.push({ type: 'use', id: a.used, at: copy(a.row.at), back: true });
    a.used = null;
  }

  private leave(a: Actor) {
    this.putBack(a);
    a.used = null;
    a.i = (a.i + 1) % a.stops.length;
    a.row.busy = false;
    if (a.row.seat === undefined) return this.setOff(a);
    a.beside = standingSpot(a.row.at, a.row.floor) ?? copy(a.row.at);
    a.row.seat = undefined;
    a.row.move = 'breathe';
    a.from = copy(a.row.at);
    a.t = 0;
    a.phase = 'rise';
  }

  private setOff(a: Actor) {
    const to = a.stops[a.i];
    // Seats and places that somebody else has are taken.
    const taken = this.actors.some((o) => o !== a && o.row.floor === to.floor && Math.hypot(o.row.at[0] - to.at[0], o.row.at[1] - to.at[1]) < 0.5)
      || this.actors.some((o) => o !== a && o.phase !== 'stay' && o.phase !== 'porch' && o.stops[o.i].floor === to.floor
        && Math.hypot(o.stops[o.i].at[0] - to.at[0], o.stops[o.i].at[1] - to.at[1]) < 0.5);
    const path = taken || to.floor !== a.row.floor ? null : this.wayFor(a, to.at);
    if (!path) {
      // Another idea, in a moment.
      a.idle = true;
      a.phase = 'stay';
      a.left = 3;
      a.row.move = 'breathe';
      return;
    }
    a.path = path;
    a.idle = false;
    a.speed = 0;
    a.phase = 'walk';
  }

  /** Around those who stand somewhere, if there is room, and otherwise straight on. */
  private wayFor(a: Actor, to: Readonly<Spot>): Spot[] | null {
    const standing = this.actors.filter((o) => o !== a && o.phase === 'stay' && o.row.seat === undefined && o.row.floor === a.row.floor).map((o) => o.row.at);
    return (standing.length ? findPath(a.row.at, to, a.row.floor, standing) : null) ?? findPath(a.row.at, to, a.row.floor);
  }

  private sitOrStay(a: Actor) {
    const to = a.stops[a.i];
    a.row.yaw = to.yaw;
    if (to.seat === undefined) return this.arrive(a);
    a.beside = copy(a.row.at);
    a.from = copy(a.row.at);
    a.row.seat = to.seat;
    a.row.move = to.move;
    a.t = 0;
    a.phase = 'settle';
  }

  private arrive(a: Actor) {
    const to = a.stops[a.i], r = a.row;
    r.at[0] = to.at[0];
    r.at[1] = to.at[1];
    r.yaw = to.yaw;
    r.move = to.move;
    r.busy = to.busy;
    r.room = to.room;
    r.seat = to.seat;
    a.phase = 'stay';
    a.left = to.seconds;
    a.speed = 0;
    if (to.uses) {
      a.used = to.uses;
      this.events.push({ type: 'use', id: to.uses, at: copy(r.at) });
    }
  }

  /** Those who stand or walk are in her way like furniture. The seated ones are inside a chair that already is. */
  private place() {
    const at: Record<HouseFloorId, SolidDisc[]> = { first: [], upper: [] };
    for (const a of this.actors) {
      if (a.row.seat === undefined) at[a.row.floor].push({ x: a.row.at[0], z: a.row.at[1], r: 0.2 });
      if (a.row.brings && a.i === 0 && a.phase === 'stay') at[a.row.floor].push(a.row.brings);
    }
    placePeople(at);
  }
}

const EXCUSE: Record<LiveId, string> = {
  mom: 'Beep, beep. Mom coming through.',
  dad: 'Is this a toll road? Can I pay with a cookie?',
  nana: 'Excuse me, young lady.',
  paps: 'After you. No, after you.',
  grandma: '*Con ơi*, let Grandma by.',
};
