/**
 * The two lights as models (the owner's drawing of December 30, 2026): her little sister, a pearl with wings like
 * peach blossom petals and a thin gold ring, and Grandpa, a star lantern (*đèn ông sao*) made of light.
 *
 * One material and three draws for both, sparks and the light they throw on the floor included. They shine by
 * themselves and add no lamp to the scene, so no other material is ever built anew because of them.
 */
import * as T from 'three/webgpu';
import {
  attribute, cameraProjectionMatrix, cos, Fn, length, mix, modelViewMatrix, modelWorldMatrix, positionLocal, select, sin,
  smoothstep, uniform, varying, vec3, vec4,
} from 'three/tsl';
import { type LightSettings, LightsMotion, type LightGoal } from './motion';

type V3 = readonly [number, number, number];
/** Color, and how much it covers what is behind it: 0 only adds light, 1 is solid. */
type Ink = { c: T.Color; cover: number };
const ink = (hex: string, strength = 1, cover = 1): Ink => ({ c: new T.Color(hex).multiplyScalar(strength), cover });
const between = (a: Ink, b: Ink, t: number): Ink => ({ c: a.c.clone().lerp(b.c, t), cover: a.cover + (b.cover - a.cover) * t });

class Shape {
  private pos: number[] = [];
  private col: number[] = [];
  /** Corner of a glow in metres, its kind (0 solid, 1 soft glow, 2 pearl), and the wing it belongs to. */
  private spot: number[] = [];
  private uv: number[] = [];
  private index: number[] = [];

  vertex(p: V3, k: Ink, wing = 0, corner: readonly [number, number] = [0, 0], kind = 0, uv: readonly [number, number] = [0, 0]) {
    this.pos.push(...p);
    this.col.push(k.c.r, k.c.g, k.c.b, k.cover);
    this.spot.push(corner[0], corner[1], kind, wing);
    this.uv.push(...uv);
    return this.pos.length / 3 - 1;
  }
  tri(a: number, b: number, c: number) {
    this.index.push(a, b, c);
  }
  face(a: V3, ka: Ink, b: V3, kb: Ink, c: V3, kc: Ink) {
    this.tri(this.vertex(a, ka), this.vertex(b, kb), this.vertex(c, kc));
  }
  /** A glow that always faces the eye. */
  glow(at: V3, size: number, k: Ink, kind = 1) {
    const [a, b, c, d] = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map((q) =>
      this.vertex(at, k, 0, [q[0] * size, q[1] * size], kind, q));
    this.tri(a, b, c);
    this.tri(a, c, d);
  }
  /** A square with a soft edge that lies in the world. Its corners are moved later. */
  pool(k: Ink) {
    const [a, b, c, d] = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map((q) => this.vertex([0, 0, 0], k, 0, [0, 0], 1, q));
    this.tri(a, c, b);
    this.tri(a, d, c);
  }
  /** A thin rod with three sides. */
  rod(a: V3, b: V3, r: number, k: Ink, kb = k) {
    const d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    const u = new T.Vector3(0, 0, 1).cross(d);
    if (u.lengthSq() < 1e-6) u.set(1, 0, 0);
    u.normalize();
    const w = d.clone().cross(u);
    const ring = (p: V3, kk: Ink) => [0, 1, 2].map((i) => {
      const t = (i / 3) * Math.PI * 2;
      return this.vertex([p[0] + (u.x * Math.cos(t) + w.x * Math.sin(t)) * r, p[1] + (u.y * Math.cos(t) + w.y * Math.sin(t)) * r, p[2] + (u.z * Math.cos(t) + w.z * Math.sin(t)) * r], kk);
    });
    const p = ring(a, k), q = ring(b, kb);
    for (let i = 0; i < 3; i++) {
      const j = (i + 1) % 3;
      this.tri(p[i], p[j], q[i]);
      this.tri(p[j], q[j], q[i]);
    }
  }
  loop(point: (t: number) => V3, n: number, r: number, k: Ink) {
    for (let i = 0; i < n; i++) this.rod(point(i / n), point((i + 1) / n), r, k);
  }
  build(name: string) {
    const g = new T.BufferGeometry();
    g.name = name;
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('lightColor', new T.Float32BufferAttribute(this.col, 4));
    g.setAttribute('spot', new T.Float32BufferAttribute(this.spot, 4));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.index);
    return g;
  }
}

/** One petal wing: a grid from its root to a tip with the little notch of a blossom petal. */
function petal(s: Shape, side: 1 | -1, angle: number, len: number, wide: number, root: number) {
  const base = ink('#fff0ee', 0.95, 0.94), middle = ink('#ffa9cd', 0.92, 0.92), tip = ink('#f7609f', 0.92, 0.9), edge = ink('#ffe3ef', 0.98, 0.97);
  const rows = 9, cols = 8;
  const at = (i: number, j: number): V3 => {
    const t = i / rows, u = (j / cols) * 2 - 1;
    const w = wide * Math.pow(Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.8)), 0.8) * (1 - 0.28 * t ** 6);
    const out = root + len * t * (1 - 0.17 * Math.pow(t, 5) * (1 - Math.abs(u)) ** 1.6 - 0.16 * t ** 3 * u * u);
    const x = u * w, y = out;
    return [side * (x * Math.cos(angle) + y * Math.sin(angle)), y * Math.cos(angle) - x * Math.sin(angle), 0.16 * wide * u * u + 0.1 * len * t * t];
  };
  const ids: number[][] = [];
  for (let i = 0; i <= rows; i++) {
    ids.push([]);
    for (let j = 0; j <= cols; j++) {
      const t = i / rows;
      let k = t < 0.5 ? between(base, middle, t * 2) : between(middle, tip, t * 2 - 1);
      if (j === 0 || j === cols || i === rows) k = between(k, edge, 0.85);
      else if (j % 2 === 0) k = between(k, edge, 0.28); // fine veins
      ids[i].push(s.vertex(at(i, j), k, side));
    }
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    s.tri(ids[i][j], ids[i][j + 1], ids[i + 1][j]);
    s.tri(ids[i][j + 1], ids[i + 1][j + 1], ids[i + 1][j]);
  }
}

/** About as wide as Ella's hand is long, wings included, a little larger for a phone. */
function sisterShape() {
  const s = new Shape(), r = 0.05;
  s.glow([0, 0, -0.02], r * 4.4, ink('#ff6fb4', 0.34, 0));
  for (const side of [1, -1] as const) {
    petal(s, side, 1.98, r * 1.25, r * 0.62, r * 0.35);
    petal(s, side, 0.98, r * 1.95, r * 0.86, r * 0.35);
  }
  s.glow([0, 0, 0.02], r * 1.25, ink('#ffd2e6', 0.4, 0.1));
  s.glow([0, 0, 0.03], r * 0.72, ink('#fffdf8', 1, 1), 2);
  s.loop((t) => [Math.cos(t * Math.PI * 2) * r * 0.5, r * 1.2 + Math.sin(t * Math.PI * 2) * r * 0.05, 0.03 + Math.sin(t * Math.PI * 2) * r * 0.4], 20, r * 0.045, ink('#ffdf94', 1.1));
  return s.build('sister');
}

/** The lantern hangs from its origin, a hand's breadth above the ring, and swings around it. */
function starShape() {
  const s = new Shape(), R = 0.15, y0 = -0.26;
  const p = (i: number, r: number): V3 => {
    const a = Math.PI / 2 - (i * Math.PI) / 5;
    return [Math.cos(a) * r, y0 + Math.sin(a) * r, 0];
  };
  const outline = (i: number) => p(i, i % 2 ? R * 0.44 : R);
  s.glow([0, y0, -0.05], R * 3.3, ink('#ff9a3c', 0.42, 0));
  const heart = ink('#fff6d8'), bright = ink('#ffb648'), warm = ink('#ee7420'), pale = ink('#ffd888');
  for (const front of [-1, 1]) {
    const c: V3 = [0, y0, 0.055 * front];
    for (let i = 0; i < 10; i++) {
      const light = i % 2 === 0;
      const k = (n: number) => (n % 2 ? pale : light ? bright : warm);
      s.face(c, heart, outline(i), k(i), outline((i + 1) % 10), k(i + 1));
    }
  }
  const frame = ink('#fff0c4', 1.05), ringInk = ink('#ffce7c');
  for (let i = 0; i < 10; i++) s.rod(outline(i), outline((i + 1) % 10), 0.0028, frame);
  for (let i = 0; i < 10; i += 2) s.rod([0, y0, 0.056], outline(i), 0.0018, frame);
  s.loop((t) => [Math.cos(t * Math.PI * 2) * R * 1.04, y0 + Math.sin(t * Math.PI * 2) * R * 1.04, 0], 44, 0.0034, ringInk);
  const bottom = y0 - R * 1.04;
  s.rod([0, bottom, 0], [0, bottom - 0.03, 0], 0.0026, ringInk);
  s.glow([0, bottom - 0.034, 0.004], 0.014, ink('#fff2c8', 1.1, 1), 2);
  for (let i = -3; i <= 3; i++) s.rod([i * 0.0022, bottom - 0.04, 0], [i * 0.0062, bottom - 0.125, 0], 0.0022, ink('#ffd98e'), ink('#ff9d4a'));
  s.glow([0, y0, 0.07], R * 0.85, ink('#fff0c0', 0.34, 0));
  return s.build('star lantern');
}

/** Sparks behind the sister, and the soft light of both on the floor. */
function airShape(count: number) {
  const s = new Shape();
  for (let i = 0; i < count; i++) s.glow([0, 0, 0], 1, ink(i % 3 ? '#ffb0d8' : '#fff0c8', 0.9, 0));
  s.pool(ink('#ff9ccc', 0.2, 0));
  s.pool(ink('#ffb45c', 0.32, 0));
  return s.build('sparks');
}

export class TwoLights {
  readonly group = new T.Group();
  readonly motion: LightsMotion;
  readonly material: T.MeshBasicNodeMaterial;
  readonly triangles: number;
  private readonly star: T.Mesh;
  private readonly sister: T.Mesh;
  private readonly air: T.Mesh;
  private readonly flap = uniform(0);

  constructor(settings?: LightSettings) {
    this.motion = new LightsMotion(settings);
    this.group.name = 'two lights';
    const m = (this.material = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, fog: false, forceSinglePass: true }));
    m.name = 'two lights';
    // Colors that already carry their cover: the same material can add light and lie over what is behind it.
    m.blending = T.CustomBlending;
    m.blendSrc = T.OneFactor;
    m.blendDst = T.OneMinusSrcAlphaFactor;
    m.blendSrcAlpha = T.OneFactor;
    m.blendDstAlpha = T.OneMinusSrcAlphaFactor;
    const spot = attribute('spot', 'vec4');
    const uv = varying(attribute('uv', 'vec2'));
    const kind = varying(spot.z);
    m.vertexNode = Fn(() => {
      const beat = spot.w.mul(this.flap);
      const p = positionLocal;
      const winged = vec3(p.x.mul(cos(beat)).add(p.z.mul(sin(beat))), p.y, p.z.mul(cos(beat)).sub(p.x.mul(sin(beat))));
      const size = length(modelWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz);
      const eye = modelViewMatrix.mul(vec4(winged, 1));
      return cameraProjectionMatrix.mul(eye.add(vec4(spot.xy.mul(size), 0, 0)));
    })();
    const c = varying(attribute('lightColor', 'vec4'));
    const d = length(uv);
    const soft = d.oneMinus().max(0);
    const pearl = smoothstep(1, 0.5, d);
    const much = select(kind.lessThan(0.5), 1, mix(soft.mul(soft), pearl, smoothstep(1.4, 1.6, kind)));
    m.fragmentNode = c.mul(much);

    const mesh = (g: T.BufferGeometry, order: number) => {
      const o = new T.Mesh(g, m);
      o.name = g.name;
      o.frustumCulled = false; // Glows reach beyond their points. Gone lights are not drawn at all.
      o.renderOrder = order;
      o.visible = false;
      this.group.add(o);
      return o;
    };
    this.air = mesh(airShape(this.motion.settings.sparks), 40);
    this.star = mesh(starShape(), 41);
    this.sister = mesh(sisterShape(), 42);
    (this.air.geometry.getAttribute('position') as T.BufferAttribute).setUsage(T.DynamicDrawUsage);
    (this.air.geometry.getAttribute('spot') as T.BufferAttribute).setUsage(T.DynamicDrawUsage);
    this.triangles = this.meshes.reduce((n, o) => n + o.geometry.index!.count / 3, 0);
  }

  get meshes(): T.Mesh[] {
    return [this.air, this.star, this.sister];
  }

  /** @param size 1 at home. In a dream the eye is farther away, and they are drawn larger. */
  sync(dt: number, here: boolean, goal: LightGoal, size = 1) {
    const m = this.motion;
    m.step(dt, here, goal);
    const on = m.shown > 0.001;
    for (const o of this.meshes) o.visible = on;
    if (!on) return;
    // They come as two small stars from above, and go the same way.
    const s = m.shown * m.shown * (3 - 2 * m.shown);
    const up = (1 - s) * 0.9;
    const starSize = size * m.settings.star.size, sisterSize = size * m.settings.sister.size;
    this.star.position.set(m.star.x, m.star.y + 0.26 * starSize + up, m.star.z);
    this.star.rotation.set(0, m.star.turn, m.star.swing);
    this.star.scale.setScalar(Math.max(0.001, s * starSize));
    this.sister.position.set(m.sister.x, m.sister.y + up, m.sister.z);
    this.sister.rotation.set(-0.12, m.sister.turn, m.sister.lean);
    this.sister.scale.setScalar(Math.max(0.001, s * sisterSize));
    this.flap.value = 0.18 + Math.sin(m.wings * Math.PI * 2) * (goal.calm ? 0.16 : 0.42);

    const pos = this.air.geometry.getAttribute('position') as T.BufferAttribute;
    const spot = this.air.geometry.getAttribute('spot') as T.BufferAttribute;
    let v = 0;
    for (let i = 0; i < m.settings.sparks; i++) {
      const o = i * 4, life = m.sparks[o + 3];
      const r = life * (0.012 + 0.012 * ((i * 7) % 5) / 4) * sisterSize * s;
      for (const [cx, cy] of CORNERS) {
        pos.setXYZ(v, m.sparks[o], m.sparks[o + 1], m.sparks[o + 2]);
        spot.setXY(v++, cx * r, cy * r);
      }
    }
    for (const [p, r] of [[m.sister, 0.6 * sisterSize], [m.star, 1.25 * starSize]] as const)
      for (const [cx, cz] of CORNERS) pos.setXYZ(v++, p.x + cx * r * s, goal.y + 0.034, p.z + cz * r * s);
    pos.needsUpdate = spot.needsUpdate = true;
  }

  dispose() {
    for (const o of this.meshes) o.geometry.dispose();
    this.material.dispose();
  }
}
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
