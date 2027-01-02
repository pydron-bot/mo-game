/**
 * The surprises in and around the house (`src/house/fun.ts`): candy canes that sing, a snowman, mail from far away,
 * five little dumplings that hop along behind her, and jumping on the sofa. State and time only: no DOM, Three.js
 * or Node imports. `yard.ts` draws it.
 */
import type { HouseFloorId } from './data';
import type { TouchSoundId } from './interactions';
import { CANES } from './yardPlan';

export interface FunResult {
  sound?: TouchSoundId;
  pitch?: number;
  /** Words between stars are Vietnamese. */
  toast?: string;
  seconds?: number;
  /** A word for the notebook. */
  learn?: string;
}

/** Steps of a scale that sounds right in any order. */
export const SCALE = [1, 9 / 8, 5 / 4, 3 / 2, 5 / 3, 2, 9 / 4] as const;
const CANE_REACH = 0.95;
/** So long she has for the whole row before it starts over. */
const CANE_SECONDS = 26;
export const SNOWMAN_STEPS = 5;
export const SOFA_AT = [2.25, 0.62] as const;
export const SOFA_SEAT = 0.47;
const JUMPS = 5, JUMP_SECONDS = 0.62;

/** Where the little dumplings hide. Free floor that she can walk to. */
export const HIDDEN_DUMPLINGS: ReadonlyArray<{ floor: HouseFloorId; at: readonly [number, number] }> = [
  { floor: 'first', at: [6.86, 2.76] },
  { floor: 'first', at: [11.62, 7.3] },
  { floor: 'first', at: [1.62, 5.52] },
  { floor: 'upper', at: [10.62, 2.9] },
  { floor: 'upper', at: [11.5, 8.76] },
];
const BEHIND = 0.42;

interface Crumb { x: number; y: number; z: number; floor: HouseFloorId }
export interface LittleOne extends Crumb { found: boolean; hop: number; yaw: number }

export class HouseFun {
  /** Seconds since each cane last rang. */
  readonly caneRing = CANES.map(() => 99);
  private readonly sung = new Set<number>();
  private caneClock = 0;
  /** 0 is a heap of snow, `SNOWMAN_STEPS` is done. */
  snowman = 0;
  snowmanHop = 0;
  private mail = true;
  treeShake = 0;
  /** Thick snow for a while. */
  flurry = 0;
  readonly little: LittleOne[] = HIDDEN_DUMPLINGS.map((d) => ({ x: d.at[0], y: 0, z: d.at[1], floor: d.floor, found: false, hop: 0, yaw: 0 }));
  private readonly trail: Crumb[] = [];
  private order: LittleOne[] = [];
  private jump = 0;
  private jumps = 0;
  private clock = 0;

  get found() {
    return this.order.length;
  }
  get jumping() {
    return this.jumps > 0;
  }
  /** How high she is over the seat right now. */
  get jumpHeight() {
    if (!this.jumps) return 0;
    const k = this.jump / JUMP_SECONDS;
    return SOFA_SEAT + Math.max(0, 4 * k * (1 - k)) * (0.2 + 0.05 * (JUMPS - this.jumps));
  }

  press(id: string): FunResult {
    if (id === 'snowman') {
      if (this.snowman < SNOWMAN_STEPS) {
        this.snowman++;
        this.snowmanHop = 0.35;
        return [
          { sound: 'snow_pat', pitch: 0.8, toast: 'A big snowball. That’s the belly!' },
          { sound: 'snow_pat', pitch: 1, toast: 'Another one on top.' },
          { sound: 'snow_pat', pitch: 1.2, toast: 'And a head.' },
          { sound: 'hop', pitch: 1.2, toast: 'Two eyes, a carrot, and two arms.' },
          { sound: 'fanfare', toast: 'A hat and a scarf. Hello, Mr. Snowman!' },
        ][this.snowman - 1] as FunResult;
      }
      this.snowmanHop = 0.7;
      return { sound: 'hop', pitch: 0.7, toast: 'Did he just hop?' };
    }
    if (id === 'mailbox') {
      if (!this.mail) return { sound: 'drawer_slide', toast: 'Empty. The mail comes again tomorrow.' };
      this.mail = false;
      return { sound: 'tree_chime', toast: 'A card from Grandma: “*Bà thương con.*” I love you!', seconds: 5, learn: 'thuong' };
    }
    if (id === 'front_tree') {
      this.treeShake = 1.6;
      return { sound: 'snow_pat', pitch: 0.7, toast: 'Brrr! Right down the neck.' };
    }
    if (id === 'sofa_jump') {
      if (!this.jumps) { this.jumps = JUMPS; this.jump = 0; }
      return { sound: 'hop' };
    }
    return {};
  }

  step(dt: number, ella: { x: number; y: number; z: number; floor: HouseFloorId; moving: boolean; outside: boolean }): FunResult[] {
    const out: FunResult[] = [];
    this.clock += dt;
    this.snowmanHop = Math.max(0, this.snowmanHop - dt);
    this.treeShake = Math.max(0, this.treeShake - dt);
    this.flurry = Math.max(0, this.flurry - dt);
    this.stepCanes(dt, ella, out);
    this.stepLittle(dt, ella, out);
    if (this.jumps) {
      this.jump += dt;
      if (this.jump >= JUMP_SECONDS) {
        this.jump -= JUMP_SECONDS;
        this.jumps--;
        if (this.jumps) out.push({ sound: 'hop', pitch: 1 + (JUMPS - this.jumps) * 0.12 });
        else out.push({ sound: 'bed_sit' });
      }
    }
    return out;
  }

  stopJumping() {
    this.jumps = 0;
  }

  private stepCanes(dt: number, ella: { x: number; z: number; outside: boolean }, out: FunResult[]) {
    if (this.sung.size) {
      this.caneClock += dt;
      if (this.caneClock > CANE_SECONDS) this.sung.clear();
    }
    CANES.forEach(([x, z], i) => {
      this.caneRing[i] += dt;
      if (!ella.outside || this.caneRing[i] < 2.2 || Math.hypot(ella.x - x, ella.z - z) > CANE_REACH) return;
      this.caneRing[i] = 0;
      if (!this.sung.size) this.caneClock = 0;
      if (!this.sung.has(i)) this.sung.add(i);
      out.push({ sound: 'cane', pitch: SCALE[Math.min(SCALE.length, this.sung.size) - 1] });
      if (this.sung.size === CANES.length) {
        this.sung.clear();
        this.flurry = 12;
        out.push({ sound: 'fanfare', toast: 'All seven canes! It’s snowing for you!', seconds: 3.5 });
      }
    });
  }

  private stepLittle(dt: number, ella: { x: number; y: number; z: number; floor: HouseFloorId; moving: boolean }, out: FunResult[]) {
    for (const d of this.little) {
      if (d.found || d.floor !== ella.floor || Math.abs(ella.y) > 0.3 || Math.hypot(d.x - ella.x, d.z - ella.z) > 0.7) continue;
      d.found = true;
      this.order.push(d);
      const n = this.order.length, all = n === this.little.length;
      out.push(all
        ? { sound: 'fanfare', toast: 'All five! A dumpling parade!', seconds: 3.5 }
        : { sound: 'plush_squeak', pitch: 1 + n * 0.12, toast: n === 1 ? 'A little dumpling! It wants to come along.' : `Little dumpling number ${n}!` });
    }
    if (!this.order.length) return;
    const last = this.trail[0];
    // Both floors begin at height 0. What lies behind her goes along with the change.
    if (last && last.floor !== ella.floor) {
      const shift = ella.y - last.y;
      for (const c of this.trail) { c.y += shift; c.floor = ella.floor; }
    }
    if (!last || Math.hypot(last.x - ella.x, last.z - ella.z) > 0.06) {
      // Put down anywhere else, they start fresh.
      if (last && Math.hypot(last.x - ella.x, last.z - ella.z) > 1.5) this.trail.length = 0;
      this.trail.unshift({ x: ella.x, y: ella.y, z: ella.z, floor: ella.floor });
      if (this.trail.length > 60) this.trail.length = 60;
    }
    this.order.forEach((d, i) => {
      let need = BEHIND * (i + 1), at: Crumb = this.trail[this.trail.length - 1];
      for (let k = 1; k < this.trail.length; k++) {
        const a = this.trail[k - 1], b = this.trail[k], far = Math.hypot(a.x - b.x, a.z - b.z);
        if (need <= far) { at = b; break; }
        need -= far;
      }
      const dx = at.x - d.x, dz = at.z - d.z, far = Math.hypot(dx, dz);
      const k = d.floor !== at.floor || far > 2.5 ? 1 : Math.min(1, dt * 7);
      d.x += dx * k;
      d.z += dz * k;
      d.y += (at.y - d.y) * (k === 1 ? 1 : Math.min(1, dt * 10));
      d.floor = at.floor;
      if (far > 0.05) d.yaw = Math.atan2(dx, dz);
      d.hop = far > 0.06 ? Math.abs(Math.sin(this.clock * 8 + i * 0.9)) * 0.13 : d.hop * Math.max(0, 1 - dt * 9);
    });
  }
}
