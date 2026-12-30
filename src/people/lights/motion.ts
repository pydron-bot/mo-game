/**
 * How the two lights move (`docs/plan.md`, "The two lights"). Only numbers here, so that it can be tested.
 *
 * Grandpa's star lantern hangs a little ahead of Ella and swings as if a hand carried it. Her little sister is quick:
 * she circles, looks at what is near, visits the star, and rests at Ella's hood when Ella stands still.
 * They are company. Nothing hurts them, and they never have anything to do with a fight.
 */
export interface LightGoal {
  /** Where Ella's feet are, and where she looks. */
  x: number;
  y: number;
  z: number;
  facingX: number;
  facingZ: number;
  /** Somebody talks to her, or she sits: her sister keeps still at her shoulder. */
  quiet?: boolean;
  /** Something near her that is worth a look. */
  near?: readonly [number, number, number] | null;
  /** Whether a light may go from her to that place. A wall is in the way otherwise. */
  free?: (ax: number, az: number, bx: number, bz: number) => boolean;
  /** Slower wings and no darting about, from the settings. */
  calm?: boolean;
}

export type SisterMode = 'circle' | 'hood' | 'thing' | 'star';

/** Sizes in metres, times in seconds. */
export const LIGHTS = {
  star: { size: 1, ahead: 0.42, aside: 0.52, height: 1.64, follow: 4, swing: 0.07 },
  sister: { size: 1, ring: 0.52, height: 1.16, tilt: 0.36, turn: 1.7, spring: 26, drag: 6.4 },
  /** One round of what the sister does while Ella stands. */
  round: [['circle', 5], ['hood', 6], ['thing', 3.5], ['circle', 4], ['star', 5]] as [SisterMode, number][],
  /** Seconds until they are there, or gone. */
  come: 0.9,
  sparks: 22,
};
export type LightSettings = typeof LIGHTS;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export class LightsMotion {
  /** 0 gone, 1 there. */
  shown = 0;
  readonly star = { x: 0, y: 0, z: 0, swing: 0, turn: 0 };
  readonly sister = { x: 0, y: 0, z: 0, lean: 0, turn: 0, mode: 'circle' as SisterMode };
  /** Beat of the wings, in rounds. */
  wings = 0;
  /** Where the sparks behind the sister hang: x, y, z, left life 0–1. */
  readonly sparks: Float32Array;
  readonly settings: LightSettings;

  constructor(settings: LightSettings = LIGHTS) {
    this.settings = structuredClone(settings);
    this.sparks = new Float32Array(settings.sparks * 4);
  }

  private time = 0;
  private still = 0;
  private old = { x: 0, y: 0, z: 0 };
  private v = { x: 0, y: 0, z: 0 };
  private swingSpeed = 0;
  private starSide = 1;
  private spark = 0;
  private sparkWait = 0;
  private placed = false;

  /** Put them beside her at once, without a flight through the house. */
  place(g: LightGoal) {
    this.old = { x: g.x, y: g.y, z: g.z };
    const s = this.starGoal(g);
    Object.assign(this.star, { x: s.x, y: s.y, z: s.z, swing: 0 });
    Object.assign(this.sister, { x: g.x, y: g.y + 1.3, z: g.z - 0.3 });
    this.v = { x: 0, y: 0, z: 0 };
    this.swingSpeed = 0;
    this.sparks.fill(0);
    this.placed = true;
  }

  step(dt: number, here: boolean, g: LightGoal) {
    const far = Math.hypot(g.x - this.old.x, g.z - this.old.z) > 2.5 || Math.abs(g.y - this.old.y) > 1.5;
    if (!this.placed || far || (here && this.shown === 0)) this.place(g);
    this.shown = clamp(this.shown + ((here ? 1 : -1) * dt) / this.settings.come, 0, 1);
    if (dt <= 0) return;
    dt = Math.min(dt, 0.1);
    this.time += dt;
    const vx = (g.x - this.old.x) / dt, vz = (g.z - this.old.z) / dt;
    this.old = { x: g.x, y: g.y, z: g.z };
    this.still = Math.hypot(vx, vz) > 0.25 ? 0 : this.still + dt;

    // The star. Her speed goes into the goal, so it stays ahead of her while she walks.
    const st = this.star;
    const to = this.starGoal(g);
    const k = 1 - Math.exp(-this.settings.star.follow * dt);
    const wasX = st.x;
    st.x += (to.x + vx / this.settings.star.follow - st.x) * k;
    st.y += (to.y + Math.sin(this.time * 0.9) * 0.025 - st.y) * k;
    st.z += (to.z + vz / this.settings.star.follow - st.z) * k;
    const push = clamp((st.x - wasX) / dt, -2.5, 2.5);
    const rest = Math.sin(this.time * 1.45) * this.settings.star.swing - push * 0.11;
    this.swingSpeed += ((rest - st.swing) * 18 - this.swingSpeed * 3.2) * dt;
    st.swing = clamp(st.swing + this.swingSpeed * dt, -0.5, 0.5);
    st.turn = Math.sin(this.time * 0.55) * 0.32;

    // The sister, on a soft spring in small steps, so a slow picture does not throw her about.
    const si = this.sister;
    const goal = this.sisterGoal(g);
    const lag = this.settings.sister.drag / this.settings.sister.spring;
    for (let left = dt; left > 1e-6; left -= 1 / 60) {
      const h = Math.min(left, 1 / 60);
      this.v.x += ((goal.x + vx * lag - si.x) * this.settings.sister.spring - this.v.x * this.settings.sister.drag) * h;
      this.v.y += ((goal.y - si.y) * this.settings.sister.spring - this.v.y * this.settings.sister.drag) * h;
      this.v.z += ((goal.z + vz * lag - si.z) * this.settings.sister.spring - this.v.z * this.settings.sister.drag) * h;
      si.x += this.v.x * h;
      si.y += this.v.y * h;
      si.z += this.v.z * h;
    }
    const ease = Math.min(1, dt * 6);
    si.lean += (clamp(-this.v.x * 0.35, -0.55, 0.55) - si.lean) * ease;
    si.turn += (clamp(this.v.x * 0.5, -0.7, 0.7) - si.turn) * ease;
    const speed = Math.hypot(this.v.x, this.v.y, this.v.z);
    this.wings = (this.wings + dt * (g.calm ? 1 : 1.3 + Math.min(1.9, speed * 1.6))) % 1000;
    this.trail(dt, speed);
  }

  private starGoal(g: LightGoal) {
    const s = this.settings.star;
    const len = Math.hypot(g.facingX, g.facingZ) || 1;
    const fx = g.facingX / len, fz = g.facingZ / len;
    const spot = (side: number, much: number) => ({
      x: g.x + (fx * s.ahead + fz * s.aside * side) * much,
      y: g.y + s.height,
      z: g.z + (fz * s.ahead - fx * s.aside * side) * much,
    });
    for (const [side, much] of [[this.starSide, 1], [-this.starSide, 1], [this.starSide, 0.5], [-this.starSide, 0.5]]) {
      const p = spot(side, much);
      // A little beyond it must be free too, or the points of the star go through the wall.
      const bx = p.x + (p.x - g.x) * 0.35, bz = p.z + (p.z - g.z) * 0.35;
      if (!g.free || g.free(g.x, g.z, bx, bz)) {
        this.starSide = side;
        return p;
      }
    }
    return { x: g.x, y: g.y + s.height + 0.12, z: g.z };
  }

  private sisterGoal(g: LightGoal) {
    const s = this.settings.sister;
    let mode: SisterMode = 'circle';
    if (g.quiet || g.calm) mode = 'hood';
    else if (this.still > 0.8) {
      const all = this.settings.round.reduce((sum, [, sec]) => sum + sec, 0);
      let t = (this.still - 0.8) % all;
      for (const [m, sec] of this.settings.round) {
        mode = m;
        if (t < sec) break;
        t -= sec;
      }
      if (mode === 'thing' && !g.near) mode = 'circle';
    }
    const free = (x: number, z: number) => !g.free || g.free(g.x, g.z, x, z);
    const a = this.time * s.turn;
    if (mode === 'thing' && g.near && free(g.near[0], g.near[2])) {
      this.sister.mode = mode;
      return { x: g.near[0] + Math.sin(a * 1.6) * 0.16, y: g.near[1] + 0.12 + Math.sin(a * 2.3) * 0.05, z: g.near[2] + 0.14 };
    }
    if (mode === 'star') {
      this.sister.mode = mode;
      return { x: this.star.x + Math.cos(a * 1.3) * 0.34, y: this.star.y - 0.2 + Math.sin(a * 1.3) * 0.2, z: this.star.z + 0.08 };
    }
    // Round Ella on a tilted ring: low in front of her, high behind, so she never flies across her face.
    const x = g.x + Math.cos(a) * s.ring, z = g.z + Math.sin(a) * s.ring;
    if (mode !== 'hood' && free(x, z)) {
      this.sister.mode = 'circle';
      return { x, y: g.y + s.height - Math.sin(a) * s.tilt + Math.sin(a * 2.7) * 0.05, z };
    }
    this.sister.mode = 'hood';
    const len = Math.hypot(g.facingX, g.facingZ) || 1;
    const fx = g.facingX / len, fz = g.facingZ / len;
    return { x: g.x - fz * 0.25 - fx * 0.06, y: g.y + 1.12 + Math.sin(this.time * 1.7) * 0.025, z: g.z + fx * 0.25 - fz * 0.06 };
  }

  private trail(dt: number, speed: number) {
    const p = this.sparks;
    if (!p.length) return;
    for (let i = 0; i < p.length; i += 4) {
      if (p[i + 3] <= 0) continue;
      p[i + 3] = Math.max(0, p[i + 3] - dt / 1.1);
      p[i + 1] -= dt * 0.07;
    }
    this.sparkWait -= dt * (0.25 + Math.min(1.4, speed));
    if (this.sparkWait > 0 || this.shown < 0.5) return;
    this.sparkWait = 0.055;
    const o = this.spark * 4;
    const n = this.spark * 2.399 + this.time * 7;
    p[o] = this.sister.x + Math.cos(n) * 0.018;
    p[o + 1] = this.sister.y - 0.03 + Math.sin(n * 1.7) * 0.018;
    p[o + 2] = this.sister.z + Math.sin(n) * 0.018;
    p[o + 3] = 1;
    this.spark = (this.spark + 1) % this.settings.sparks;
  }
}
