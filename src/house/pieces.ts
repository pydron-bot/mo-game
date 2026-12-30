/**
 * Pieces drawn after the family's own things: the tie-dye dumpling, the tank stand, the toys by the television,
 * the front by the stairs, the corner shelf by Ella's room and the quiet corner upstairs.
 * Each is written in its own frame (`Kit`): x to the right as one looks at it, y up, z toward the one who looks.
 * Pictures and signs carry no words, and nothing here belongs to a brand.
 */
import * as THREE from 'three/webgpu';
import type { HouseThing, HouseTree } from './data';
import { FAMILY_CAR, SMALL_CAR, pushCar } from './cars';
import { currentPiece, pushGeo, type GeoBatch } from './furniture';

type V3 = readonly [number, number, number];

/** The same small random numbers on every load. */
function dice(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const m0 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), e0 = new THREE.Euler();
const p0 = new THREE.Vector3(), s0 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);

export class Kit {
  private readonly frame: THREE.Matrix4;
  constructor(private readonly batch: GeoBatch, private readonly glow: GeoBatch, readonly at: V3, readonly yaw = 0) {
    this.frame = new THREE.Matrix4().makeRotationY(yaw).setPosition(at[0], at[1], at[2]);
  }
  put(geo: THREE.BufferGeometry, col: string, at: V3, turn: V3 = [0, 0, 0], size: V3 = [1, 1, 1], lit = false) {
    m0.compose(p0.set(...at), q0.setFromEuler(e0.set(...turn)), s0.set(...size));
    pushGeo(lit ? this.glow : this.batch, geo, col, m0.premultiply(this.frame));
  }
  /** Paint a local gradient into this piece's existing vertex colours before batching. */
  shaded(geo: THREE.BufferGeometry, base: string, tint: (p: THREE.Vector3, color: THREE.Color) => void) {
    const start = this.batch.col.length, point = new THREE.Vector3(), color = new THREE.Color(), paint = new THREE.Color(base);
    const positions = geo.attributes.position;
    this.put(geo, base, [0, 0, 0]);
    for (let i = 0; i < positions.count; i++) {
      tint(point.fromBufferAttribute(positions, i), color.copy(paint));
      color.toArray(this.batch.col, start + i * 3);
    }
  }
  box(at: V3, size: V3, col: string, turn?: V3, lit = false) {
    this.put(new THREE.BoxGeometry(...size), col, at, turn, undefined, lit);
  }
  /** A box with soft edges: a box squeezed at its outer rows. */
  soft(at: V3, size: V3, r: number, col: string, turn?: V3) {
    const g = new THREE.BoxGeometry(size[0], size[1], size[2], 3, 3, 3), p = g.attributes.position, half = size.map((v) => v / 2);
    for (let i = 0; i < p.count; i++) {
      const v = [p.getX(i), p.getY(i), p.getZ(i)].map((c, k) => (Math.abs(c) > half[k] - 1e-6 ? c : Math.sign(c) * (half[k] - r)));
      const c = v.map((w, k) => Math.max(-half[k] + r, Math.min(half[k] - r, w)));
      const d = p0.set(v[0] - c[0], v[1] - c[1], v[2] - c[2]);
      if (d.lengthSq() > 0) d.setLength(r);
      p.setXYZ(i, c[0] + d.x, c[1] + d.y, c[2] + d.z);
    }
    g.computeVertexNormals();
    this.put(g, col, at, turn);
  }
  ball(at: V3, r: number, col: string, size: V3 = [1, 1, 1], seg = 10, lit = false, turn?: V3) {
    // Small beads need no round edge. There are hundreds of them.
    const g = seg < 6 ? new THREE.OctahedronGeometry(r * 1.12) : seg < 7 ? new THREE.IcosahedronGeometry(r * 1.05) : new THREE.SphereGeometry(r, seg, Math.max(5, Math.round(seg * 0.7)));
    this.put(g, col, at, turn, size, lit);
  }
  cyl(at: V3, rTop: number, rBottom: number, h: number, col: string, seg = 8, turn?: V3, lit = false) {
    this.put(new THREE.CylinderGeometry(rTop, rBottom, h, seg), col, at, turn, undefined, lit);
  }
  /** Part of a ring that stands upright and faces the viewer. */
  arc(at: V3, r: number, tube: number, from: number, length: number, col: string, stretch: V3 = [1, 1, 1]) {
    const seg = Math.max(4, Math.round((length / Math.PI) * 9));
    this.put(new THREE.TorusGeometry(r, tube, 4, seg, length).rotateZ(from), col, at, undefined, stretch);
  }
  /** A thin rod from a to b. */
  rod(a: V3, b: V3, rA: number, rB: number, col: string, seg = 5) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const g = new THREE.CylinderGeometry(rB, rA, d.length(), seg, 1, true);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize()));
    this.put(g, col, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]);
  }
  turned(points: ReadonlyArray<readonly [number, number]>, col: string, at: V3, seg = 12, size?: V3, turn?: V3) {
    this.put(new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), seg), col, at, turn, size);
  }
  /** A picture frame that hangs facing the viewer, with a mat inside. */
  frameOn(at: V3, w: number, h: number, border: number, col: string, inside: string, turn?: number) {
    const t: V3 = [0, 0, turn ?? 0];
    this.box(at, [w, h, 0.022], col, t);
    this.box([at[0], at[1], at[2] + 0.004], [w - border * 2, h - border * 2, 0.016], inside, t);
  }
  bear(at: V3, r: number, col: string, yaw = 0, ears: 'bear' | 'none' = 'bear', belly?: string) {
    const c = Math.cos(yaw), s = Math.sin(yaw), on = (x: number, y: number, z: number): V3 => [at[0] + (x * c + z * s) * r, at[1] + y * r, at[2] + (z * c - x * s) * r];
    this.ball(on(0, 0.9, 0), r, col, [0.86, 1, 0.8], 9);
    if (belly) this.ball(on(0, 0.85, 0.3), r * 0.62, belly, [0.9, 1, 0.8], 7);
    this.ball(on(0, 2.15, 0.08), r * 0.72, col, [1.05, 0.95, 0.95], 9);
    this.ball(on(0, 2.0, 0.68), r * 0.27, '#fff3e2', [1.1, 0.85, 0.8], 6);
    this.ball(on(0, 2.1, 0.9), r * 0.08, '#3a2a26', undefined, 5);
    for (const side of [-1, 1]) {
      this.ball(on(side * 0.27, 2.32, 0.68), r * 0.075, '#241b1c', undefined, 5);
      if (ears === 'bear') this.ball(on(side * 0.55, 2.72, 0), r * 0.24, col, [1, 1, 0.6], 6);
      this.ball(on(side * 0.82, 1.15, 0.3), r * 0.33, col, [0.8, 1.35, 0.8], 7);
      this.ball(on(side * 0.52, 0.32, 0.78), r * 0.36, col, [0.85, 0.85, 1.3], 7);
    }
  }
}

function kitFor(batch: GeoBatch, glow: GeoBatch, t: HouseThing, yaw: number) {
  return new Kit(batch, glow, [(t.min[0] + t.max[0]) / 2, 0, (t.min[1] + t.max[1]) / 2], yaw);
}

// ---------------------------------------------------------------- the dumpling

const fur = ['#ff8fb4', '#ffee8a', '#93d6f2', '#c9b0ee', '#b2ecc6', '#ffd9b0'].map((c) => new THREE.Color(c));
function wave(x: number, y: number, z: number, k: number) {
  return Math.sin(x * 21 + k * 2.1 + 1.7 * Math.sin(y * 17 + k)) + Math.sin(y * 24 - k * 1.3 + 1.5 * Math.sin(z * 19 + k * 3)) + Math.sin(z * 22 + k * 4.4 + 1.6 * Math.sin(x * 15 - k));
}
/** Soft blotches that run into each other, as dyed fur does. */
function tieDye(p: THREE.Vector3, out: THREE.Color) {
  let sum = 0;
  out.setRGB(0, 0, 0);
  for (let i = 0; i < fur.length; i++) {
    const w = Math.exp(1.25 * wave(p.x, p.y, p.z, i)) * (i > 2 ? 0.45 : 1);
    out.r += fur[i].r * w; out.g += fur[i].g * w; out.b += fur[i].b * w;
    sum += w;
  }
  return out.multiplyScalar(1 / sum);
}

/** A furry skin over rings of points, with short locks lying on it. World coordinates. */
function shag(batch: GeoBatch, rings: THREE.Vector3[][], centers: THREE.Vector3[], locks: number, length: number, seed: number) {
  const rnd = dice(seed), cols = rings[0].length, base = batch.pos.length / 3, c = new THREE.Color(), n = new THREE.Vector3(), a = new THREE.Vector3();
  const vertex = (p: THREE.Vector3, normal: THREE.Vector3, light: number) => {
    tieDye(p, c);
    batch.pos.push(p.x, p.y, p.z);
    batch.norm.push(normal.x, normal.y, normal.z);
    batch.col.push(Math.min(1, c.r * light), Math.min(1, c.g * light), Math.min(1, c.b * light));
    batch.uv.push(p.x, p.z);
    batch.piece.push(currentPiece.cx, currentPiece.cz, currentPiece.hx, currentPiece.hz);
    batch.pieceTop.push(currentPiece.top);
  };
  const normals = rings.map((ring, j) => ring.map((p) => p.clone().sub(centers[j]).normalize()));
  // At the two ends the skin closes, so it looks along the row of rings.
  const first = centers[0].clone().sub(centers[1]).normalize(), last = centers[centers.length - 1].clone().sub(centers[centers.length - 2]).normalize();
  normals[0].forEach((v) => v.copy(first));
  normals[normals.length - 1].forEach((v) => v.copy(last));
  rings.forEach((ring, j) => ring.forEach((p, i) => {
    n.copy(normals[j][i]).add(a.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.35)).normalize();
    vertex(p, n, 0.94 + rnd() * 0.1);
  }));
  for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < cols; i++) {
    const r = (i + 1) % cols, k = base + j * cols;
    batch.idx.push(k + i, k + r, k + cols + i, k + r, k + cols + r, k + cols + i);
  }
  const side = new THREE.Vector3(), tip = new THREE.Vector3(), root = new THREE.Vector3();
  for (let l = 0; l < locks; l++) {
    const j = Math.floor(rnd() * (rings.length - 1)), i = Math.floor(rnd() * cols), r = (i + 1) % cols, u = rnd(), v = rnd();
    root.copy(rings[j][i]).lerp(rings[j][r], u).lerp(a.copy(rings[j + 1][i]).lerp(rings[j + 1][r], u), v);
    n.copy(normals[j][i]).lerp(normals[j + 1][r], 0.5).normalize();
    side.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).cross(n).normalize();
    // Locks hang: mostly down, a little out.
    const down = a.set(rnd() - 0.5, -1.1, rnd() - 0.5).addScaledVector(n, 0.32).normalize(), len = length * (0.65 + rnd() * 0.7);
    tip.copy(root).addScaledVector(down, len);
    const w = length * 0.3, at = batch.pos.length / 3;
    root.addScaledVector(n, -0.004);
    vertex(root.clone().addScaledVector(side, w), n, 0.95);
    vertex(root.clone().addScaledVector(side, -w), n, 0.95);
    vertex(root.clone().addScaledVector(n, w * 1.1), n, 1.0);
    vertex(tip, n, 1.09);
    batch.idx.push(at, at + 2, at + 3, at + 2, at + 1, at + 3);
  }
}

/** A long floppy limb along a line, round at both ends. */
function limb(batch: GeoBatch, points: V3[], r: number, seed: number) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'centripetal'), n = 20, cols = 9, rnd = dice(seed + 9);
  const frames = curve.computeFrenetFrames(n), rings: THREE.Vector3[][] = [], centers: THREE.Vector3[] = [];
  for (let j = 0; j <= n; j++) {
    const u = j / n, c = curve.getPointAt(u), end = Math.min(1, Math.sqrt(Math.max(0, 1 - ((u - 0.94) / 0.06) ** 2 * (u > 0.94 ? 1 : 0))));
    const w = r * (0.9 + 0.16 * Math.sin(u * 17 + seed) + (u > 0.8 ? 0.18 : 0)) * Math.max(0.05, end);
    centers.push(c);
    rings.push(Array.from({ length: cols }, (_, i) => {
      const a = (i / cols) * Math.PI * 2, k = w * (0.93 + rnd() * 0.16);
      const q = c.clone().addScaledVector(frames.normals[j], Math.cos(a) * k).addScaledVector(frames.binormals[j], Math.sin(a) * k);
      q.y = Math.max(0.012, q.y);
      return q;
    }));
  }
  shag(batch, rings, centers, 230, 0.042, seed);
}

/** The big tie-dye dumpling on the long seat: a wide soft pillow of a body, a small calm face, two arms, two legs. */
export function pushDumpling(batch: GeoBatch, t: HouseThing) {
  const cx = (t.min[0] + t.max[0]) / 2, cz = (t.min[1] + t.max[1]) / 2, y = t.base, W = 0.36, H = 0.265, D = 0.27, rnd = dice(5);
  const mid = new THREE.Vector3(cx, y + H + 0.01, cz), rings: THREE.Vector3[][] = [], centers: THREE.Vector3[] = [];
  const pow = (v: number, e: number) => Math.sign(v) * Math.pow(Math.abs(v), e);
  for (let j = 0; j <= 22; j++) {
    const b = (j / 22 - 0.5) * Math.PI, ring: THREE.Vector3[] = [];
    // Pleats gather at the knot on top.
    const top = Math.max(0, (j / 22 - 0.72) / 0.28);
    for (let i = 0; i < 34; i++) {
      const a = (i / 34) * Math.PI * 2, flat = pow(Math.cos(b), 0.72), k = 1 + (rnd() - 0.5) * 0.035 - top * 0.13 * (0.5 + 0.5 * Math.cos(a * 9));
      ring.push(new THREE.Vector3(cx + W * flat * pow(Math.cos(a), 0.9) * k, mid.y + H * pow(Math.sin(b), 0.84) * (1 + (rnd() - 0.5) * 0.02), cz - D * flat * pow(Math.sin(a), 0.9) * k));
    }
    rings.push(ring);
    centers.push(new THREE.Vector3(cx, mid.y + H * 0.5 * Math.sin(b), cz));
  }
  shag(batch, rings, centers, 1500, 0.055, 7);
  const k = new Kit(batch, batch, [cx, 0, cz]);
  const crown = mid.y + H;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    k.ball([Math.cos(a) * 0.045, crown + 0.008, Math.sin(a) * 0.045], 0.042, i % 2 ? '#f77fa8' : '#fb9dbd', [0.9, 0.75, 0.9], 6);
  }
  k.ball([0, crown + 0.03, 0], 0.036, '#f77fa8', undefined, 7);

  // Left arm over the edge of the seat, right arm down its outer side, two legs over the front onto the carpet.
  limb(batch, [[cx - 0.27, y + 0.24, cz + 0.06], [cx - 0.38, y + 0.13, cz + 0.16], [cx - 0.475, y + 0.04, cz + 0.23], [cx - 0.52, y - 0.16, cz + 0.27], [cx - 0.545, 0.07, cz + 0.33], [cx - 0.52, 0.055, cz + 0.45]], 0.05, 21);
  limb(batch, [[cx + 0.27, y + 0.26, cz + 0.04], [cx + 0.385, y + 0.2, cz + 0.12], [cx + 0.405, y + 0.02, cz + 0.27], [cx + 0.40, y - 0.18, cz + 0.41], [cx + 0.375, 0.08, cz + 0.47], [cx + 0.30, 0.055, cz + 0.56]], 0.05, 22);
  limb(batch, [[cx - 0.12, y + 0.10, cz + 0.17], [cx - 0.125, y + 0.075, cz + 0.32], [cx - 0.14, y - 0.03, cz + 0.425], [cx - 0.145, y - 0.2, cz + 0.45], [cx - 0.12, 0.075, cz + 0.50], [cx - 0.03, 0.055, cz + 0.60]], 0.053, 23);
  limb(batch, [[cx + 0.10, y + 0.10, cz + 0.17], [cx + 0.115, y + 0.075, cz + 0.32], [cx + 0.13, y - 0.03, cz + 0.425], [cx + 0.15, y - 0.2, cz + 0.45], [cx + 0.17, 0.075, cz + 0.50], [cx + 0.15, 0.055, cz + 0.62]], 0.053, 24);

  // The face sits on the fur, a little below the middle.
  const front = (x: number, v: number) => D * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(x) / W, 2.4) - Math.pow(Math.abs(v) / H, 2.8))) + 0.006;
  for (const s of [-1, 1]) {
    const ex = s * 0.112, z = front(ex, 0) + 0.004;
    k.ball([ex, mid.y + 0.012, z], 0.04, '#17131a', [1, 1.05, 0.42], 14, false, [0, s * 0.3, 0]);
    k.ball([ex - 0.012, mid.y + 0.03, z + 0.015], 0.0125, '#ffffff', [1, 1, 0.4], 8);
    k.ball([ex + 0.014, mid.y + 0.002, z + 0.015], 0.006, '#ffffff', [1, 1, 0.4], 6);
    const bx = s * 0.172;
    k.ball([bx, mid.y - 0.05, front(bx, -0.05) + 0.004], 0.036, '#ee4a6e', [1.12, 0.8, 0.35], 12, false, [0, s * 0.55, 0]);
  }
  k.arc([0, mid.y - 0.022, front(0, -0.03) + 0.006], 0.022, 0.0042, Math.PI * 1.08, Math.PI * 0.84, '#3a2026');
}

// ---------------------------------------------------------------- small trees

/** A slim tree with short thick twigs and many ornaments. */
export function pushSlimTree(batch: GeoBatch, glow: GeoBatch, x: number, y: number, z: number, h: number, r: number, twig: readonly string[], balls: readonly string[], seed: number) {
  const k = new Kit(batch, glow, [x, y, z]), rnd = dice(seed), tiers = Math.round(10 + h * 4);
  k.turned([[r * 0.5, h * 0.05], [r * 0.3, h * 0.4], [r * 0.12, h * 0.8], [0.008, h * 0.97]], twig[0], [0, 0, 0], 9);
  for (let j = 0; j < tiers; j++) {
    const f = j / (tiers - 1), reach = r * (1 - f * 0.9), n = Math.max(5, Math.round(13 - f * 7)), at = h * (0.085 + f * 0.87);
    for (let i = 0; i < n; i++) {
      const a = ((i + (j % 2) * 0.5) / n) * Math.PI * 2 + rnd() * 0.25, len = reach * (0.86 + rnd() * 0.24);
      const c = Math.cos(a), s = Math.sin(a), dy = -len * (0.2 + rnd() * 0.12);
      k.rod([c * len * 0.12, at + 0.03, s * len * 0.12], [c * len, at + dy, s * len], 0.062 * (1 - f * 0.55), 0.016, twig[(i + j) % twig.length], 4);
      if (rnd() < 0.62) {
        const lit = rnd() < 0.3;
        k.ball([c * len * 0.94, at + dy - 0.012, s * len * 0.94], lit ? 0.013 : 0.019 + rnd() * 0.013, lit ? '#fff0c4' : balls[Math.floor(rnd() * balls.length)], undefined, 6, lit);
      }
    }
  }
  return k;
}

function bow(k: Kit, at: V3, r: number, col: string, tails = 1.6) {
  for (const s of [-1, 1]) {
    k.ball([at[0] + s * r * 0.62, at[1] + r * 0.12, at[2]], r * 0.6, col, [1, 0.62, 0.42], 7, false, [0, 0, s * 0.35]);
    if (tails) k.rod([at[0], at[1], at[2]], [at[0] + s * r * 0.55, at[1] - r * tails, at[2] + 0.01], r * 0.12, r * 0.26, col, 4);
  }
  k.ball(at, r * 0.26, col, undefined, 6);
}

/** Trees that are not the wide fairy-light kind. Returns false when the tree is drawn elsewhere. */
export function pushOwnTree(batch: GeoBatch, glow: GeoBatch, t: HouseTree) {
  if (t.name === 'snowy silver tree') {
    const k = pushSlimTree(batch, glow, t.at[0], 0, t.at[1], t.height - 0.05, 0.27, ['#83988f', '#c6d2cf', '#a3b5af'], ['#f3b7c8', '#ef7fa4', '#e9e4dc', '#d9b36a', '#ffffff', '#b9c3cf', '#d63d5c'], 31);
    bow(k, [0, t.height - 0.05, 0.02], 0.11, '#d9bd7c', 2.6);
    bow(k, [0.01, 1.42, 0.12], 0.10, '#efe3cb', 2.2);
    // A pink and white blanket lies around its foot, and a glitter deer on it.
    k.turned([[0.3, 0.006], [0.27, 0.06], [0.2, 0.1], [0.03, 0.12]], '#f7e3e6', [0, 0, 0], 16);
    k.put(new THREE.TorusGeometry(0.235, 0.014, 4, 18).rotateX(Math.PI / 2), '#eba8bb', [0, 0.085, 0]);
    k.ball([0.0, 0.17, 0.21], 0.05, '#b85877', [1.55, 0.85, 0.75], 8);
    for (const [a, b] of [[-0.05, 0.19], [-0.045, 0.235], [0.05, 0.19], [0.045, 0.235]] as const) k.rod([a, 0.15, b], [a, 0.07, b], 0.009, 0.007, '#b85877', 4);
    k.rod([0.06, 0.19, 0.21], [0.1, 0.25, 0.21], 0.02, 0.014, '#b85877');
    k.ball([0.115, 0.262, 0.21], 0.022, '#c56a88', [1.4, 0.85, 0.8], 6);
    return true;
  }
  if (t.name === 'small white tree') {
    // It stands on a round silver side table with white fur.
    const top = 0.46, k = pushSlimTree(batch, glow, t.at[0], top, t.at[1], t.height - top, 0.185, ['#f4f1ee', '#ffffff', '#e4e2e4'], ['#f6bccb', '#ffffff', '#e2bd72', '#efa1b8', '#dfe5ea', '#d9b26a'], 47);
    k.ball([0.0, t.height - top + 0.03, 0], 0.045, '#f6c9d4', [0.8, 1.2, 0.8], 8);
    k.turned([[0.19, -0.015], [0.22, 0.0], [0.215, 0.03], [0.16, 0.055], [0.0, 0.05]], '#fdfbf8', [0, 0, 0], 14);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, b = a + 0.63, c = a - 0.63;
      for (const to of [b, c]) {
        k.rod([Math.cos(a) * 0.17, -0.02, Math.sin(a) * 0.17], [Math.cos((a + to) / 2) * 0.125, -0.24, Math.sin((a + to) / 2) * 0.125], 0.006, 0.006, '#c3c7cc', 4);
        k.rod([Math.cos((a + to) / 2) * 0.125, -0.24, Math.sin((a + to) / 2) * 0.125], [Math.cos(to) * 0.17, -0.45, Math.sin(to) * 0.17], 0.006, 0.006, '#c3c7cc', 4);
      }
    }
    return true;
  }
  return false;
}

// ---------------------------------------------------------------- living room

const pinkSet = ['#f49ab8', '#fff0b0', '#8fd0e8', '#c9a6e4', '#8ed0a0', '#f2884a', '#e8506c', '#fffaf2'];

function pushTankStand(k: Kit, glow: Kit) {
  const black = '#1f1f24', w = 0.92, d = 0.36;
  // Four posts, an open shelf below with crosses at its sides, two doors above it.
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.box([x * (w / 2 - 0.02), 0.37, z * (d / 2 - 0.02)], [0.035, 0.74, 0.035], black);
  k.box([0, 0.085, 0], [w, 0.03, d], '#2a2a30');
  k.box([0, 0.585, 0], [w - 0.03, 0.3, d - 0.03], '#26262c');
  k.box([0, 0.752, 0], [w + 0.07, 0.028, d + 0.03], '#2d2d34');
  for (const s of [-1, 1]) {
    k.box([s * 0.215, 0.585, d / 2 - 0.008], [0.415, 0.28, 0.014], '#2b2b32');
    k.box([s * 0.045, 0.6, d / 2 + 0.012], [0.014, 0.15, 0.014], '#0e0e11');
    const x = s * (w / 2 - 0.02), z = d / 2 - 0.03;
    k.rod([x, 0.11, -z], [x, 0.43, z], 0.009, 0.009, black, 4);
    k.rod([x, 0.11, z], [x, 0.43, -z], 0.009, 0.009, black, 4);
  }
  const rnd = dice(3);
  const tank = (x: number, y: number, tw: number, th: number, td: number, water: string, light: string, plants: number, floor: readonly string[]) => {
    glow.box([x, y + th / 2, 0], [tw, th, td], water, undefined, true);
    glow.box([x, y + th * 0.9, 0.001], [tw + 0.001, th * 0.1, td + 0.002], light, undefined, true);
    for (const v of [0.006, th]) k.box([x, y + v, 0], [tw + 0.02, 0.02, td + 0.02], '#141417');
    for (const s of [-1, 1]) k.box([x + (s * tw) / 2, y + th / 2, td / 2], [0.008, th, 0.008], '#3a3f44');
    const z = td / 2 + 0.003;
    for (let i = 0; i < Math.round(tw * 60); i++) k.ball([x + (rnd() - 0.5) * tw * 0.96, y + 0.02 + rnd() * th * 0.09, z], 0.011, floor[Math.floor(rnd() * floor.length)], [1, 0.8, 0.4], 5);
    for (let i = 0; i < plants; i++) {
      const px = x + (rnd() - 0.5) * tw * 0.92, h = th * (0.3 + rnd() * 0.45), lean = (rnd() - 0.5) * 0.07, c = ['#4f7a34', '#6f9a3f', '#39602c', '#86a84c'][i % 4];
      k.rod([px, y + 0.03, z], [px + lean, y + 0.03 + h, z], 0.006, 0.003, c, 3);
      for (let l = 1; l < 4; l++) k.ball([px + (lean * l) / 4 + (l % 2 ? 0.013 : -0.013), y + 0.03 + (h * l) / 4, z], 0.017, c, [1, 0.55, 0.2], 5);
    }
  };
  // The large one: old wood and dark amber water, green up to the surface.
  tank(0, 0.77, 0.74, 0.34, 0.3, '#46502a', '#b9bf73', 26, ['#4a3a26', '#5c4a30', '#3a3020']);
  for (let i = 0; i < 15; i++) k.ball([(rnd() - 0.5) * 0.66, 1.085, 0.154], 0.02, i % 3 ? '#7da345' : '#9cbd58', [1.2, 0.4, 0.3], 5);
  k.rod([-0.1, 0.8, 0.155], [0.08, 0.98, 0.155], 0.012, 0.006, '#33241a', 5);
  k.rod([0.0, 0.9, 0.155], [-0.07, 1.0, 0.155], 0.007, 0.004, '#33241a', 4);
  // Its flat lamp on a bracket.
  k.box([0.1, 1.17, -0.13], [0.05, 0.13, 0.015], '#1a1a1e');
  k.box([0, 1.235, -0.02], [0.62, 0.014, 0.1], '#1a1a1e');
  glow.box([0, 1.226, -0.02], [0.58, 0.006, 0.08], '#e9ecff', undefined, true);
  // The small one below: colorful gravel, plants, a little lighthouse.
  tank(-0.08, 0.102, 0.46, 0.25, 0.24, '#6f8a4c', '#dfe6ff', 11, ['#e8674a', '#f0b64c', '#58b0c8', '#e486a8', '#f4ead2', '#79b86a']);
  k.cyl([0.07, 0.175, 0.128], 0.014, 0.022, 0.11, '#d9b25a', 7);
  k.cyl([0.07, 0.24, 0.128], 0.018, 0.018, 0.02, '#b5822f', 7);
  k.cyl([0.07, 0.262, 0.128], 0.002, 0.02, 0.026, '#c8553c', 7);
  glow.box([-0.08, 0.385, 0], [0.4, 0.012, 0.14], '#ecebff', undefined, true);
  k.rod([0.2, 0.36, 0.05], [0.31, 0.13, 0.12], 0.006, 0.006, '#101013', 4);
  k.rod([0.31, 0.13, 0.12], [0.36, 0.11, 0.0], 0.006, 0.006, '#101013', 4);
  k.put(new THREE.TorusGeometry(0.045, 0.006, 4, 10).rotateX(Math.PI / 2), '#101013', [0.3, 0.108, 0.06]);
  k.box([-0.37, 0.22, 0.12], [0.11, 0.22, 0.014], '#f3b9cb', [-0.12, 0, 0.12]);
  k.box([-0.37, 0.22, 0.128], [0.075, 0.18, 0.012], '#fdf3f0', [-0.12, 0, 0.12]);
  // On the top: a little tree of balls, the pump bottle, a pink lid.
  for (let j = 0; j < 8; j++) {
    const n = 7 - Math.floor(j * 0.8), r = 0.058 * (1 - j / 8.6);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + j * 0.5;
      k.ball([-0.42 + Math.cos(a) * r, 0.785 + j * 0.036, Math.sin(a) * r + 0.03], 0.021, ['#b8283a', '#4f8a5a', '#f0a3bb', '#d9d3cb'][(i + j * 2) % 4], undefined, 6);
    }
  }
  k.ball([-0.42, 1.085, 0.03], 0.02, '#c23246', undefined, 6);
  k.cyl([0.43, 0.835, 0.04], 0.034, 0.036, 0.14, '#17171b', 10);
  k.cyl([0.43, 0.925, 0.04], 0.009, 0.009, 0.05, '#17171b', 6);
  k.box([0.415, 0.95, 0.055], [0.022, 0.012, 0.055], '#17171b');
  k.cyl([0.43, 0.775, 0.14], 0.036, 0.036, 0.018, '#f2a9c0', 12);

  // Above, a black shelf frame with a carousel, two arched pictures, a deer and two small trees.
  const y = 1.62, z = -0.235, metal = '#17171b';
  for (const s of [-1, 1]) for (const dz of [0, 0.13]) k.box([s * 0.46, y + 0.19, z + dz], [0.012, 0.38, 0.012], metal);
  for (const v of [0, 0.38]) {
    for (const dz of [0, 0.13]) k.box([0, y + v, z + dz], [0.932, 0.012, 0.012], metal);
    for (const s of [-1, 1]) k.box([s * 0.46, y + v, z + 0.065], [0.012, 0.012, 0.13], metal);
  }
  k.box([0, y + 0.19, z], [0.9, 0.36, 0.006], '#d3dde2');
  k.box([0, y + 0.012, z + 0.065], [0.92, 0.01, 0.13], '#2a2a30');
  const at = z + 0.07, by = y + 0.018;
  for (const s of [-1, 1]) {
    k.box([s * 0.215, by + 0.085, at], [0.13, 0.17, 0.016], '#fbf5ec');
    k.put(new THREE.CylinderGeometry(0.065, 0.065, 0.016, 14, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), '#fbf5ec', [s * 0.215, by + 0.17, at]);
    k.box([s * 0.215, by + 0.085, at + 0.008], [0.1, 0.14, 0.008], s < 0 ? '#f0cfd8' : '#d5e2ec');
    k.box([s * 0.215, by + 0.07, at + 0.013], [0.045, 0.07, 0.004], s < 0 ? '#e2a6b8' : '#aac3d6');
  }
  k.cyl([0, by + 0.012, at], 0.12, 0.125, 0.024, '#f6ecd9', 16);
  k.cyl([0, by + 0.105, at], 0.012, 0.012, 0.17, '#d8b35c', 6);
  k.cyl([0, by + 0.215, at], 0.012, 0.13, 0.07, '#f6d9e0', 14);
  k.put(new THREE.TorusGeometry(0.126, 0.011, 5, 18).rotateX(Math.PI / 2), '#d8b35c', [0, by + 0.182, at]);
  k.ball([0, by + 0.262, at], 0.016, '#e2be68', undefined, 6);
  for (const [a, ry] of [[-0.075, 0.0], [0.005, 0.02], [0.08, 0.0]] as const) {
    k.rod([a, by + 0.024, at + 0.055], [a, by + 0.18, at + 0.055], 0.003, 0.003, '#d8b35c', 4);
    k.ball([a, by + 0.08 + ry, at + 0.055], 0.018, '#ffffff', [1.6, 0.85, 0.7], 6);
    k.rod([a + 0.022, by + 0.085 + ry, at + 0.055], [a + 0.037, by + 0.112 + ry, at + 0.055], 0.009, 0.006, '#ffffff', 4);
    k.ball([a + 0.044, by + 0.112 + ry, at + 0.055], 0.008, '#ffffff', [1.6, 0.9, 0.8], 5);
    for (const l of [-0.02, 0.018]) k.rod([a + l, by + 0.075 + ry, at + 0.055], [a + l * 1.5, by + 0.045 + ry, at + 0.055], 0.005, 0.003, '#ffffff', 3);
  }
  const magenta = '#b81f6c';
  k.ball([-0.385, by + 0.15, at], 0.034, magenta, [1.25, 0.9, 0.7], 7);
  for (const l of [-0.026, 0.026]) for (const dz of [-0.012, 0.012]) k.rod([-0.385 + l, by + 0.14, at + dz], [-0.385 + l, by, at + dz], 0.008, 0.005, magenta, 4);
  k.rod([-0.36, by + 0.165, at], [-0.345, by + 0.25, at], 0.017, 0.012, magenta);
  k.ball([-0.335, by + 0.262, at], 0.016, magenta, [1.5, 0.85, 0.8], 6);
  for (const s of [-1, 1]) {
    k.rod([-0.345, by + 0.27, at], [-0.35 + s * 0.022, by + 0.335, at], 0.004, 0.003, magenta, 3);
    k.rod([-0.348 + s * 0.012, by + 0.305, at], [-0.348 + s * 0.035, by + 0.32, at], 0.003, 0.002, magenta, 3);
  }
  for (const [x, h] of [[0.345, 0.2], [0.41, 0.27]] as const) for (let j = 0; j < 4; j++) k.cyl([x, by + h * (0.2 + j * 0.22), at], 0.002, 0.036 * (1 - j * 0.2), h * 0.32, j % 2 ? '#d23a86' : magenta, 7);
}

function pushTelevisionCabinet(k: Kit, sx: number, h: number, sz: number) {
  const silver = '#b3aea6', light = '#c9c4bc';
  k.box([0, 0.05, 0], [sx - 0.04, 0.06, sz - 0.04], '#8f8a83');
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.box([x * (sx / 2 - 0.03), 0.04, z * (sz / 2 - 0.03)], [0.05, 0.08, 0.05], silver);
  k.box([0, 0.08 + (h - 0.13) / 2, 0], [sx, h - 0.13, sz], silver);
  k.soft([0, h - 0.025, 0], [sx + 0.05, 0.05, sz + 0.04], 0.012, '#4a474a');
  const w = sx / 4 - 0.02, dh = h - 0.24, y = 0.1 + dh / 2 + 0.01, z = sz / 2;
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * (sx / 4);
    k.box([x, y, z + 0.004], [w, dh, 0.016], light);
    k.box([x, y, z + 0.009], [w - 0.07, dh - 0.07, 0.014], '#6d6a6b');
    // Bent strips over dark glass: a ring in the middle, half rings above and below.
    const r = w * 0.31, f = z + 0.02;
    k.arc([x, y, f], r, 0.0085, 0, Math.PI * 2, light);
    for (const s of [-1, 1]) {
      k.arc([x, y + s * (dh / 2 - 0.035), f], w * 0.36, 0.0085, s > 0 ? Math.PI : 0, Math.PI, light, [1, 1.35, 1]);
      k.arc([x + s * (w / 2 - 0.035), y, f], r * 0.9, 0.0085, s > 0 ? Math.PI / 2 : -Math.PI / 2, Math.PI, light, [0.8, 1.5, 1]);
    }
    k.ball([x + (i % 2 ? -1 : 1) * (w / 2 - 0.018), y + 0.02, z + 0.03], 0.016, '#e8e6e2', undefined, 8);
  }
  // Bottle-brush trees along the top.
  const trees: Array<[number, number, string]> = [[-0.64, 0.24, '#c4313f'], [-0.52, 0.17, '#f4e9d8'], [-0.4, 0.21, '#efa0b6'], [-0.27, 0.14, '#c4313f'], [0.3, 0.15, '#f4e9d8'], [0.42, 0.22, '#e0607f'], [0.54, 0.17, '#c4313f'], [0.65, 0.23, '#efa0b6']];
  for (const [x, th, col] of trees) {
    k.cyl([x, h + 0.014, 0.05], 0.024, 0.028, 0.028, '#8a5a38', 8);
    for (let j = 0; j < 4; j++) k.cyl([x, h + 0.028 + th * (0.16 + j * 0.23), 0.05], 0.004, 0.052 * (1 - j * 0.2), th * 0.34, col, 8);
    k.ball([x, h + 0.03 + th * 1.04, 0.05], 0.01, '#f2d48a', undefined, 5);
  }
}

/** An open doll house: floors and little furniture between two sides, under a gable. */
function dollHouse(k: Kit, x: number, z: number, w: number, floors: number, wall: string, roof: string, trim: string, seed: number, turn = 0) {
  const rnd = dice(seed), fh = 0.135, d = 0.17, h = floors * fh, c = Math.cos(turn), s = Math.sin(turn);
  const at = (lx: number, y: number, lz: number): V3 => [x + lx * c + lz * s, y, z + lz * c - lx * s], t: V3 = [0, turn, 0];
  k.box(at(0, 0.014, 0), [w + 0.03, 0.028, d + 0.04], trim, t);
  k.box(at(0, h / 2 + 0.02, -d / 2), [w, h, 0.012], wall, t);
  for (const v of [-1, 0, 1]) k.box(at((v * w) / 2, h / 2 + 0.02, 0), [0.012, h, d], v ? trim : wall, t);
  for (let f = 0; f < floors; f++) {
    if (f) k.box(at(0, 0.02 + f * fh, 0), [w, 0.012, d], trim, t);
    for (const v of [-1, 1]) {
      k.box(at((v * w) / 4, 0.03 + (f + 0.52) * fh, -d / 2 + 0.008), [w * 0.42, fh * 0.8, 0.006], ['#fbe3ea', '#e3f0f6', '#fdf3cf', '#e9e0f5'][(f * 2 + (v > 0 ? 1 : 0)) % 4], t);
      for (let i = 0; i < 4; i++) {
        const bh = 0.025 + rnd() * 0.05;
        k.box(at((v * w) / 4 + (i - 1.5) * w * 0.095, 0.03 + f * fh + bh / 2, (rnd() - 0.45) * d * 0.6), [w * 0.075, bh, 0.035], pinkSet[Math.floor(rnd() * pinkSet.length)], t);
      }
    }
  }
  const slope = 0.62, len = w / 2 / Math.cos(slope) + 0.03;
  for (const v of [-1, 1]) k.put(new THREE.BoxGeometry(len, 0.018, d + 0.03).rotateZ(-v * slope).translate((v * w) / 4, h + 0.02 + (w / 4) * Math.tan(slope), 0).rotateY(turn), roof, [x, 0, z]);
  k.put(new THREE.CylinderGeometry(0.001, w / 2, (w / 2) * Math.tan(slope), 4, 1).rotateY(Math.PI / 4).scale(1.38, 1, 0.03).translate(0, h + 0.02 + (w / 4) * Math.tan(slope), -d / 2).rotateY(turn), wall, [x, 0, z]);
}

function pushToyHouses(k: Kit) {
  const rnd = dice(12);
  // Green tree house with a slide.
  k.cyl([-0.8, 0.1, -0.03], 0.05, 0.075, 0.2, '#7cbf3a', 9);
  k.cyl([-0.8, 0.215, -0.03], 0.115, 0.115, 0.025, '#94d44a', 12);
  k.ball([-0.8, 0.36, -0.05], 0.1, '#8fd046', [1.1, 0.75, 0.9], 10);
  for (const a of [0.5, 2.6]) k.rod([-0.8 + Math.cos(a) * 0.09, 0.22, -0.03 + Math.sin(a) * 0.06], [-0.8 + Math.cos(a) * 0.09, 0.32, -0.03 + Math.sin(a) * 0.06], 0.01, 0.01, '#7cbf3a', 5);
  k.box([-0.75, 0.115, 0.1], [0.07, 0.012, 0.23], '#d9ef8e', [0.98, 0.25, 0]);
  // Two open houses side by side.
  dollHouse(k, -0.47, -0.02, 0.4, 2, '#fbeae4', '#d4506a', '#a93246', 4, 0.12);
  dollHouse(k, -0.05, -0.05, 0.38, 2, '#fff3e6', '#c8445e', '#a93246', 8, -0.05);
  // The white and green café with a red slide.
  k.box([0.27, 0.02, -0.04], [0.24, 0.03, 0.2], '#6fae6e');
  k.box([0.27, 0.15, -0.12], [0.22, 0.24, 0.014], '#f8f6ee');
  for (const x of [0.17, 0.37]) k.box([x, 0.15, -0.04], [0.014, 0.24, 0.15], '#f8f6ee');
  k.box([0.27, 0.16, -0.04], [0.2, 0.012, 0.15], '#8cc58a');
  for (const s of [-1, 1]) k.box([0.27 + s * 0.06, 0.315, -0.05], [0.16, 0.016, 0.19], '#3f8f58', [0, 0, -s * 0.55]);
  k.ball([0.27, 0.32, 0.03], 0.03, '#ffffff', [1, 1, 0.3], 10);
  k.box([0.2, 0.09, 0.09], [0.06, 0.012, 0.18], '#e23c3c', [0.75, -0.2, 0]);
  for (let i = 0; i < 6; i++) k.box([0.2 + (i % 3) * 0.065, i < 3 ? 0.055 : 0.19, -0.04], [0.035, 0.04, 0.035], pinkSet[(i * 3) % pinkSet.length]);
  // The tall house on a blue base, open on all floors, with an orange spiral down its side.
  const tx = 0.6;
  k.box([tx, 0.022, -0.03], [0.34, 0.044, 0.25], '#2f62b8');
  for (const x of [-0.12, 0.13]) for (const z of [-0.12, 0.06]) k.box([tx + x, 0.3, z], [0.016, 0.52, 0.016], '#fbfaf5');
  for (let f = 0; f < 4; f++) {
    k.box([tx + 0.005, 0.12 + f * 0.135, -0.03], [0.27, 0.014, 0.2], f === 3 ? '#74b48c' : '#ee7a2e');
    k.box([tx + 0.005, 0.155 + f * 0.135, -0.125], [0.25, 0.055, 0.008], '#fbfaf5');
    if (f < 4) for (let i = 0; i < 3; i++) k.box([tx - 0.07 + i * 0.075, 0.147 + f * 0.135, -0.03 + rnd() * 0.05], [0.04, 0.04, 0.045], ['#f2884a', '#8ed0a0', '#fff0b0', '#e8506c', '#8fd0e8'][(i + f * 2) % 5]);
  }
  k.box([tx + 0.005, 0.645, -0.12], [0.25, 0.1, 0.01], '#fdf6e4');
  for (const s of [-1, 1]) k.box([tx + 0.005 + s * 0.068, 0.725, -0.05], [0.165, 0.016, 0.17], '#c98a4a', [0, 0, -s * 0.6]);
  for (let i = 0; i < 22; i++) {
    const a = i * 0.62;
    k.ball([tx - 0.18 + Math.cos(a) * 0.028, 0.06 + i * 0.026, 0.04 + Math.sin(a) * 0.028], 0.014, '#f0772c', undefined, 5);
  }
  k.rod([tx - 0.18, 0.04, 0.04], [tx - 0.18, 0.64, 0.04], 0.008, 0.008, '#fbfaf5', 5);
  // Gingerbread house on a round white base.
  k.cyl([0.86, 0.02, 0.05], 0.1, 0.105, 0.036, '#fbf7f2', 16);
  k.box([0.86, 0.085, 0.05], [0.11, 0.1, 0.09], '#b9713c');
  for (const s of [-1, 1]) k.box([0.86 + s * 0.035, 0.158, 0.05], [0.095, 0.02, 0.12], '#fffaf4', [0, 0, -s * 0.75]);
  k.box([0.86, 0.07, 0.097], [0.03, 0.06, 0.008], '#fbf7f2');
  for (const s of [-1, 1]) k.ball([0.86 + s * 0.04, 0.11, 0.097], 0.009, s < 0 ? '#d63d5c' : '#5aa86a', undefined, 5);
  // Vehicles in front.
  const car = (x: number, z: number, turn: number, col: string, box: V3, roofed: boolean) => {
    const c = Math.cos(turn), s = Math.sin(turn), at = (lx: number, y: number, lz: number): V3 => [x + lx * c + lz * s, y, z + lz * c - lx * s], r: V3 = [0, turn, 0];
    k.soft(at(0, 0.03 + box[1] / 2, 0), box, 0.01, col, r);
    if (roofed) k.box(at(0, 0.032 + box[1] * 0.62, box[2] / 2 + 0.001), [box[0] * 0.6, box[1] * 0.3, 0.006], '#fdf0f4', r);
    else {
      k.box(at(box[0] * 0.18, 0.06 + box[1], 0), [0.01, 0.055, box[2] * 0.9], '#40454c', [0, turn, 0.25]);
      k.box(at(-box[0] * 0.15, 0.05 + box[1], 0), [0.05, 0.03, box[2] * 0.7], '#3a3a40', r);
    }
    for (const a of [-1, 1]) for (const b of [-1, 1]) k.put(new THREE.CylinderGeometry(0.024, 0.024, 0.016, 9).rotateX(Math.PI / 2).rotateY(turn), '#26262c', at(a * box[0] * 0.32, 0.024, b * (box[2] / 2 + 0.004)));
  };
  car(0.36, 0.125, 0.5, '#ef7b2c', [0.17, 0.06, 0.085], false);
  car(0.66, 0.145, -0.25, '#f39ab6', [0.16, 0.1, 0.075], true);
  car(-0.22, 0.14, 0.15, '#f7bdd0', [0.13, 0.05, 0.07], false);
}

function pushToyBins(k: Kit) {
  const rnd = dice(77);
  const box = (x: number, z: number, w: number, h: number, d: number, col: string, inside: string, turn: number) => {
    const c = Math.cos(turn), s = Math.sin(turn), at = (lx: number, y: number, lz: number): V3 => [x + lx * c + lz * s, y, z + lz * c - lx * s];
    for (const v of [-1, 1]) {
      k.box(at((v * w) / 2, h / 2, 0), [0.01, h, d], col, [0, turn, 0]);
      k.box(at(0, h / 2, (v * d) / 2), [w, h, 0.01], col, [0, turn, 0]);
    }
    k.box(at(0, h * 0.4, 0), [w - 0.01, h * 0.7, d - 0.01], inside, [0, turn, 0]);
    for (let i = 0; i < w * d * 420; i++) {
      const p = at((rnd() - 0.5) * w * 0.82, h * 0.78 + rnd() * 0.015, (rnd() - 0.5) * d * 0.82);
      if (rnd() < 0.5) k.ball(p, 0.016 + rnd() * 0.01, pinkSet[Math.floor(rnd() * pinkSet.length)], [1.2, 0.9, 0.9], 5);
      else k.box(p, [0.03, 0.022, 0.024], pinkSet[Math.floor(rnd() * pinkSet.length)], [rnd(), rnd() * 3, rnd()]);
    }
  };
  box(0.17, 0.05, 0.2, 0.13, 0.17, '#fbfbfa', '#dfe6ea', 0.35);
  box(-0.02, 0.07, 0.19, 0.045, 0.15, '#f48cb0', '#ef7aa2', 0.25);
  box(-0.21, 0.09, 0.17, 0.12, 0.14, '#b58a5c', '#7d5d3d', -0.4);
  box(0.13, -0.12, 0.22, 0.12, 0.13, '#bd9263', '#80603f', -0.3);
  // The yellow bus and a flat gingerbread figure.
  k.soft([-0.06, 0.062, -0.09], [0.17, 0.075, 0.07], 0.012, '#f5c52e', [0, 0.5, 0]);
  k.box([-0.045, 0.078, -0.062], [0.12, 0.025, 0.01], '#3c4650', [0, 0.5, 0]);
  k.cyl([-0.2, 0.016, -0.08], 0.034, 0.034, 0.022, '#e58a3c', 12);
  k.soft([-0.2, 0.016, -0.135], [0.05, 0.022, 0.07], 0.009, '#e58a3c');
}

/** What lies about on the carpet. Low enough to step over. */
function pushSmallToys(k: Kit, sx: number, sz: number) {
  const rnd = dice(990);
  for (let i = 0; i < 46; i++) {
    const x = (rnd() - 0.5) * sx * 0.96, z = (rnd() - 0.5) * sz * 0.96, col = pinkSet[Math.floor(rnd() * pinkSet.length)], kind = rnd();
    if (kind < 0.36) k.box([x, 0.006, z], [0.03 + rnd() * 0.03, 0.003, 0.028], rnd() < 0.6 ? '#fbfaf6' : '#bfe0ee', [0, rnd() * 3, 0]);
    else if (kind < 0.6) k.ball([x, 0.02, z], 0.016 + rnd() * 0.01, col, undefined, 6);
    else if (kind < 0.8) k.soft([x, 0.018, z], [0.045, 0.028, 0.03], 0.006, col, [0, rnd() * 3, 0]);
    else {
      // A tiny animal.
      k.ball([x, 0.024, z], 0.017, col, [1.4, 0.9, 0.9], 6);
      k.ball([x + 0.024, 0.04, z], 0.012, col, undefined, 6);
    }
  }
}

// ---------------------------------------------------------------- the front by the stairs

/** A tailor's form: a slim torso on a stand. */
function pushDressForm(k: Kit, at: V3, h: number, bodice: string, foot: string) {
  const u = h / 1.5, [x, y, z] = at;
  k.rod([x, y, z], [x, y + 0.86 * u, z], 0.012 * u, 0.012 * u, foot, 6);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    k.rod([x, y + 0.1 * u, z], [x + Math.cos(a) * 0.15 * u, y + 0.012, z + Math.sin(a) * 0.15 * u], 0.01 * u, 0.008 * u, foot, 4);
  }
  k.turned([[0.13, 0.84], [0.145, 0.92], [0.1, 1.06], [0.135, 1.2], [0.15, 1.27], [0.125, 1.36], [0.055, 1.405], [0.045, 1.46], [0.0, 1.475]].map(([r, v]) => [r * u, v * u] as const), bodice, [x, y, z], 14, [1, 1, 0.74]);
  k.ball([x, y + 1.495 * u, z], 0.022 * u, foot, undefined, 6);
}

function pushMirrorCabinet(k: Kit, sx: number, sz: number) {
  const champagne = '#aea69b', edge = '#c6c0b6', h = 0.8;
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.box([x * (sx / 2 - 0.025), 0.05, z * (sz / 2 - 0.025)], [0.05, 0.1, 0.05], champagne);
  k.box([0, 0.09 + (h - 0.13) / 2, 0], [sx, h - 0.13, sz], champagne);
  k.soft([0, h - 0.02, 0], [sx + 0.04, 0.04, sz + 0.03], 0.01, edge);
  const w = sx / 2 - 0.03, dh = h - 0.24, y = 0.12 + dh / 2, z = sz / 2;
  for (const s of [-1, 1]) {
    const x = s * (sx / 4 - 0.003);
    k.box([x, y, z + 0.004], [w, dh, 0.016], edge);
    k.box([x, y, z + 0.008], [w - 0.05, dh - 0.05, 0.014], '#dfe3df');
    // Long pointed ovals that cross, over mirror glass.
    for (const v of [-0.27, 0.0, 0.27]) for (const c of [-1, 1]) k.arc([x + c * w * 0.1, y + v * dh, z + 0.018], w * 0.26, 0.007, c > 0 ? Math.PI * 0.62 : -Math.PI * 0.38, Math.PI * 0.76, champagne, [1, 2.1, 1]);
    for (const c of [-1, 1]) k.box([x + c * w * 0.16, y, z + 0.016], [0.009, dh - 0.05, 0.01], champagne);
    k.ball([s * 0.035, y + dh * 0.12, z + 0.03], 0.017, '#f3f7f8', undefined, 8);
  }
  // A quilted stocking hangs from a knob.
  const px = 0.07, pz = z + 0.055;
  k.soft([px, 0.52, pz], [0.13, 0.055, 0.045], 0.018, '#fff6f4');
  k.soft([px, 0.375, pz], [0.105, 0.25, 0.04], 0.018, '#f7c4d2');
  k.soft([px + 0.035, 0.245, pz], [0.165, 0.09, 0.04], 0.02, '#f3b4c6', [0, 0, -0.2]);
  for (let i = 0; i < 3; i++) k.box([px, 0.31 + i * 0.065, pz + 0.021], [0.1, 0.004, 0.003], '#eba5ba', [0, 0, 0.35]);
  k.rod([px, 0.545, pz], [0.035, 0.6, z + 0.03], 0.004, 0.004, '#f3b4c6', 4);

  // Lamp with a mercury-glass foot and a white drum shade.
  const top = h;
  k.cyl([0.19, top + 0.012, 0.02], 0.062, 0.066, 0.024, '#b89a63', 14);
  k.turned([[0.05, 0.02], [0.056, 0.09], [0.054, 0.24], [0.045, 0.3], [0.014, 0.33]], '#b9a88a', [0.19, top, 0.02], 14);
  for (let i = 0; i < 4; i++) k.put(new THREE.TorusGeometry(0.055, 0.004, 4, 14).rotateX(Math.PI / 2), '#e6d8b6', [0.19, top + 0.06 + i * 0.055, 0.02]);
  k.put(new THREE.CylinderGeometry(0.118, 0.138, 0.2, 18, 1, false), '#fbf6ea', [0.19, top + 0.45, 0.02], undefined, undefined, true);
  // Gold mirror with a bow at its head.
  k.put(new THREE.TorusGeometry(0.11, 0.011, 5, 22), '#c9a552', [0.0, top + 0.2, -0.12], undefined, [1, 1.15, 1]);
  k.put(new THREE.CylinderGeometry(0.105, 0.105, 0.008, 20).rotateX(Math.PI / 2), '#d9e3e6', [0.0, top + 0.2, -0.125], undefined, [1, 1.15, 1]);
  bow(k, [0.0, top + 0.345, -0.115], 0.045, '#c9a552', 1.1);
  // A little stage: white front, pink curtains, one dancer.
  const bx = -0.03, bz = 0.07;
  k.box([bx, top + 0.012, bz], [0.21, 0.024, 0.1], '#fbf4ee');
  k.box([bx, top + 0.1, bz - 0.04], [0.19, 0.16, 0.01], '#fbe6ec');
  for (const s of [-1, 1]) {
    k.box([bx + s * 0.095, top + 0.1, bz], [0.018, 0.17, 0.08], '#fbf4ee');
    for (let i = 0; i < 3; i++) k.cyl([bx + s * (0.08 - i * 0.016), top + 0.095, bz + 0.03], 0.009, 0.01 - i * 0.002, 0.14, '#ee9db6', 6);
  }
  k.box([bx, top + 0.185, bz], [0.22, 0.03, 0.09], '#fbf4ee');
  k.arc([bx, top + 0.19, bz + 0.02], 0.055, 0.014, 0, Math.PI, '#f3dfe2');
  k.cyl([bx, top + 0.075, bz + 0.015], 0.008, 0.034, 0.018, '#f7a8c0', 10);
  k.rod([bx, top + 0.03, bz + 0.015], [bx, top + 0.115, bz + 0.015], 0.005, 0.006, '#f2c8a6', 5);
  k.ball([bx, top + 0.126, bz + 0.015], 0.01, '#7a4a34', undefined, 6);
  // Nutcracker in pink, beside the lamp.
  const nx = 0.262, nz = 0.115;
  k.box([nx, top + 0.01, nz], [0.055, 0.02, 0.05], '#f3b4c6');
  for (const s of [-1, 1]) {
    k.cyl([nx + s * 0.013, top + 0.055, nz], 0.01, 0.011, 0.07, '#ffffff', 6);
    k.cyl([nx + s * 0.031, top + 0.125, nz], 0.008, 0.008, 0.075, '#e0607f', 6);
  }
  k.cyl([nx, top + 0.125, nz], 0.025, 0.022, 0.075, '#e8749a', 8);
  k.cyl([nx, top + 0.182, nz], 0.018, 0.018, 0.036, '#f3c9a8', 8);
  k.box([nx, top + 0.168, nz + 0.016], [0.022, 0.018, 0.01], '#ffffff');
  k.cyl([nx, top + 0.222, nz], 0.022, 0.02, 0.045, '#d9b36a', 8);
  // A round pink bird and a silver snowflake.
  k.ball([-0.18, top + 0.045, 0.1], 0.042, '#f7c9d3', [0.95, 1, 0.9], 9);
  k.ball([-0.18, top + 0.04, 0.125], 0.028, '#fff8f4', [0.95, 1, 0.8], 7);
  k.cyl([-0.18, top + 0.058, 0.146], 0.001, 0.007, 0.018, '#e8a04a', 5, [Math.PI / 2, 0, 0]);
  for (let i = 0; i < 3; i++) k.box([0.105, top + 0.06, 0.12], [0.1, 0.007, 0.005], '#dfe5ea', [0, 0, (i * Math.PI) / 3]);
  // The small silver form with a white lace top and a fur collar stands at the back left.
  const fx = -0.2, fz = -0.06;
  pushDressForm(k, [fx, top, fz], 0.62, '#fbf7f2', '#c9ccd2');
  const rnd = dice(61);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 13; i++) {
    const a = (i / 13) * Math.PI * 2 + j * 0.3, r0 = 0.045 + j * 0.013, v = top + 0.36 - j * 0.055;
    k.rod([fx + Math.cos(a) * r0, v, fz + Math.sin(a) * r0], [fx + Math.cos(a) * (r0 + 0.045), v - 0.09 - rnd() * 0.02, fz + Math.sin(a) * (r0 + 0.045)], 0.01, 0.004, ['#b9bfc8', '#e6eaef', '#9aa1ac'][(i + j) % 3], 3);
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2;
    k.ball([fx + Math.cos(a) * 0.045, top + 0.565, fz + Math.sin(a) * 0.036], 0.022, '#ffffff', undefined, 6);
  }
  bow(k, [fx, top + 0.45, fz + 0.045], 0.03, '#ffffff', 1.8);
}

/** What hangs on the wall by the stairs folds with that wall. */
export function pushStairFrontWall(batch: GeoBatch, wallZ: number) {
  const k = new Kit(batch, batch, [6.94, 0, wallZ + 0.055]), wood = '#a8a093', y = 1.62;
  // A small wooden shelf in the shape of a fir tree.
  for (const s of [-1, 1]) k.rod([s * 0.155, y, 0.03], [0, y + 0.43, 0.03], 0.012, 0.012, wood, 4);
  for (const [v, w] of [[0, 0.34], [0.14, 0.245], [0.27, 0.15]] as const) k.box([0, y + v, 0.03], [w, 0.014, 0.075], wood);
  k.put(new THREE.CylinderGeometry(0.002, 0.15, 0.42, 3, 1).rotateY(Math.PI / 6).scale(1.1, 1, 0.05), '#cfc7ba', [0, y + 0.21, 0.0]);
  k.cyl([-0.07, y + 0.05, 0.03], 0.003, 0.03, 0.08, '#7fae8c', 7);
  k.ball([0.0, y + 0.032, 0.03], 0.024, '#f3b7c8', undefined, 7);
  k.box([0.07, y + 0.045, 0.03], [0.045, 0.07, 0.03], '#d9b36a');
  k.ball([-0.04, y + 0.168, 0.03], 0.02, '#ffffff', undefined, 7);
  k.box([0.035, y + 0.18, 0.03], [0.04, 0.05, 0.03], '#c4596f');
  k.ball([0, y + 0.297, 0.03], 0.02, '#e2be68', undefined, 7);
}

// ---------------------------------------------------------------- upstairs

const bookCols = ['#c85662', '#3c6e8c', '#d8a642', '#52805e', '#866094', '#ebe3d5', '#e58aa6', '#5aa8c4', '#f1c9a4', '#2f4a6c', '#fbfaf6', '#a8382f', '#7ab07a'];

/** A row of upright books from a to b (plan), their backs toward `out`. */
function bookRow(k: Kit, a: readonly [number, number], b: readonly [number, number], y: number, room: number, seed: number) {
  const rnd = dice(seed), len = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / len, uz = (b[1] - a[1]) / len, turn = -Math.atan2(uz, ux), d = 0.115;
  let at = 0.012;
  while (at < len - 0.03) {
    const w = 0.012 + rnd() * 0.021, h = room * (0.62 + rnd() * 0.3), lean = rnd() < 0.12 ? 0.14 : 0;
    const x = a[0] + ux * (at + w / 2) + uz * (d / 2), z = a[1] + uz * (at + w / 2) - ux * (d / 2);
    const col = bookCols[Math.floor(rnd() * bookCols.length)];
    k.box([x, y + h / 2, z], [w, h, d], col, [0, turn, lean]);
    if (rnd() < 0.55) k.box([x - uz * (d / 2 + 0.001), y + h * (0.55 + rnd() * 0.25), z + ux * (d / 2 + 0.001)], [w * 0.98, h * 0.08, 0.002], rnd() < 0.5 ? '#fbf5e4' : '#e2be68', [0, turn, lean]);
    at += w + 0.0015;
  }
}

/** The white corner unit: it stands in the corner, and two slanted fronts meet in an edge that points into the hall. */
function pushCornerUnit(batch: GeoBatch, glow: GeoBatch, t: HouseThing) {
  const k = new Kit(batch, glow, [t.min[0], 0, t.min[1]]), white = '#fbf9f5', H = t.top, S = t.max[0] - t.min[0], wing = 0.13, P = 0.385;
  const plan: Array<[number, number]> = [[0, 0], [S, 0], [S, wing], [P, P], [wing, S], [0, S]];
  const slab = (y: number, h: number, inset: number, col: string) => {
    const shape = new THREE.Shape(plan.map(([x, z]) => new THREE.Vector2(x - Math.sign(x) * inset, -(z - Math.sign(z) * inset))));
    k.put(new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }).rotateX(-Math.PI / 2), col, [0, y, 0]);
  };
  slab(0, 0.06, 0.006, '#f1ede6');
  const floors = [0.06, 0.42, 0.78], room = 0.34;
  for (const y of floors.slice(1)) slab(y - 0.018, 0.018, 0.006, white);
  slab(H - 0.03, 0.03, -0.008, '#ffffff');
  // Backs along both walls, the two short wings, and the edge in the middle.
  k.box([S / 2, H / 2, 0.008], [S, H, 0.014], '#f0ece4');
  k.box([0.008, H / 2, S / 2], [0.014, H, S], '#f0ece4');
  k.box([S - 0.009, H / 2, wing / 2], [0.018, H, wing], white);
  k.box([wing / 2, H / 2, S - 0.009], [wing, H, 0.018], white);
  k.box([P - 0.008, H / 2, P - 0.008], [0.024, H, 0.024], white, [0, Math.PI / 4, 0]);
  const mid = P / 2;
  k.box([mid, H / 2, mid], [0.012, H, P * 1.36], '#f4f1ea', [0, Math.PI / 4, 0]);
  // A low rim around the back of the top.
  k.box([S / 2, H + 0.03, 0.008], [S, 0.06, 0.014], white);
  k.box([0.008, H + 0.03, S / 2], [0.014, 0.06, S], white);
  floors.forEach((y, f) => {
    bookRow(k, [wing + 0.005, S - 0.03], [P - 0.03, P - 0.005], y, room, 40 + f);
    bookRow(k, [P - 0.005 + 0.012, P - 0.03], [S - 0.03 - (f === 1 ? 0.06 : 0), wing + 0.005 + (f === 1 ? 0.13 : 0)], y, room, 50 + f);
  });
  // A small golden figure stands where the middle row ends, and one bright box of books above.
  k.cyl([S - 0.045, 0.425, wing + 0.02], 0.02, 0.026, 0.012, '#9a6a2c', 8);
  k.turned([[0.02, 0], [0.012, 0.04], [0.016, 0.07], [0.006, 0.09]], '#e2b64e', [S - 0.045, 0.43, wing + 0.02], 8);
  k.ball([S - 0.045, 0.53, wing + 0.02], 0.011, '#e2b64e', undefined, 6);

  // On top. A bare twig tree in rose gold with balls and clear bows, at the back in the corner.
  const rnd = dice(17), rose = '#c08a7e', base: V3 = [0.13, H, 0.13];
  k.cyl([base[0], H + 0.03, base[2]], 0.045, 0.055, 0.06, '#e7c2ba', 10);
  for (let i = 0; i < 15; i++) {
    const a = rnd() * Math.PI * 2, r = 0.05 + rnd() * 0.05, bend: V3 = [base[0] + Math.cos(a) * r, H + 0.32 + rnd() * 0.12, base[2] + Math.sin(a) * r];
    k.rod([base[0], H + 0.05, base[2]], bend, 0.006, 0.004, rose, 4);
    for (let j = 0; j < 3; j++) {
      const b = a + (rnd() - 0.5) * 1.5, l = 0.14 + rnd() * 0.13, tip: V3 = [Math.max(0.03, bend[0] + Math.cos(b) * l * 0.62), bend[1] + l * 0.85, Math.max(0.03, bend[2] + Math.sin(b) * l * 0.62)];
      k.rod(bend, tip, 0.0035, 0.0015, rose, 3);
      if (rnd() < 0.55) k.ball([tip[0], tip[1] - 0.025, tip[2]], 0.017, rnd() < 0.5 ? '#f08fae' : '#fff7f4', undefined, 7);
      else if (rnd() < 0.3) bow(k, [tip[0], tip[1] - 0.01, tip[2]], 0.018, '#eef3f6', 0);
    }
  }
  // The pink ceramic tree with red lights, on a white foot.
  const px = 0.335, pz = 0.13;
  k.cyl([px, H + 0.03, pz], 0.045, 0.06, 0.06, '#fbeff1', 12);
  for (let j = 0; j < 6; j++) {
    const r = 0.092 * (1 - j * 0.145), y = H + 0.09 + j * 0.052;
    k.cyl([px, y, pz], r * 0.52, r, 0.062, '#f08bb0', 12);
    for (let i = 0; i < 7 - j; i++) {
      const a = (i / (7 - j)) * Math.PI * 2 + j * 0.45;
      k.ball([px + Math.cos(a) * r * 0.93, y - 0.018, pz + Math.sin(a) * r * 0.93], 0.009, '#ff4a56', undefined, 5, true);
    }
  }
  k.ball([px, H + 0.425, pz], 0.017, '#fff3f6', undefined, 7);
  // A small green tree on a round tray with thin red legs.
  const gx = 0.225, gz = 0.275;
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.4;
    k.rod([gx + Math.cos(a) * 0.05, H + 0.05, gz + Math.sin(a) * 0.05], [gx + Math.cos(a) * 0.058, H, gz + Math.sin(a) * 0.058], 0.004, 0.004, '#c43440', 4);
  }
  k.cyl([gx, H + 0.06, gz], 0.066, 0.058, 0.024, '#a8713c', 14);
  for (let j = 0; j < 4; j++) k.cyl([gx, H + 0.095 + j * 0.042, gz], 0.01, 0.05 * (1 - j * 0.2), 0.06, j % 2 ? '#4f9a57' : '#3f8449', 9);
  for (let i = 0; i < 9; i++) k.ball([gx + Math.cos(i * 2.4) * 0.044 * (1 - i * 0.07), H + 0.08 + i * 0.016, gz + Math.sin(i * 2.4) * 0.044 * (1 - i * 0.07)], 0.007, ['#e23c4a', '#f2d48a', '#ffffff'][i % 3], undefined, 5);
  // Snow globe on a green foot, market stall, calendar of blocks.
  k.cyl([0.365, H + 0.02, 0.27], 0.036, 0.042, 0.04, '#2f8a72', 12);
  k.ball([0.365, H + 0.073, 0.27], 0.042, '#dff0f6', undefined, 12);
  k.cyl([0.365, H + 0.062, 0.302], 0.002, 0.014, 0.036, '#e0607f', 6);
  k.box([0.1, H + 0.008, 0.4], [0.11, 0.016, 0.085], '#fbfaf6', [0, 0.5, 0]);
  k.box([0.1, H + 0.04, 0.4], [0.085, 0.05, 0.045], '#7a4a34', [0, 0.5, 0]);
  for (let i = 0; i < 5; i++) k.box([0.1 + (i - 2) * 0.018 * Math.cos(0.5), H + 0.088, 0.4 - (i - 2) * 0.018 * Math.sin(0.5)], [0.018, 0.012, 0.075], i % 2 ? '#fbfaf6' : '#2f8a5a', [0.25, 0.5, 0]);
  k.box([0.43, H + 0.035, 0.12], [0.055, 0.07, 0.05], '#f49ab8', [0, 0.9, 0]);
  for (const s of [-1, 1]) k.box([0.43 + 0.019 + s * 0.008, H + 0.03, 0.12 + 0.017 - s * 0.01], [0.02, 0.028, 0.012], '#f7dc7a', [0, 0.9, 0]);

  // Thin books in a narrow rack between the unit and the door frame.
  for (let i = 0; i < 5; i++) k.box([S + 0.034, 0.36 + i * 0.145, 0.05 - i * 0.004], [0.05, 0.2, 0.02], ['#4f9ac0', '#e58aa6', '#d8a642', '#5fae5a', '#7c8fb0'][i], [-0.12, 0, 0]);
  // Two canvases without words: a gray one with a brush stroke, a pink one with small stars.
  const gray = new Kit(batch, glow, [t.min[0] - 0.012, 0, t.min[1] + 0.42], Math.PI / 2);
  gray.box([0, 1.86, 0.014], [0.62, 0.62, 0.028], '#fdfcfa');
  gray.box([0, 1.86, 0.017], [0.6, 0.6, 0.026], '#dedad5');
  gray.arc([-0.04, 1.93, 0.032], 0.15, 0.006, 0.4, 2.3, '#35302f', [1, 0.6, 0.4]);
  gray.arc([0.05, 1.84, 0.032], 0.13, 0.005, 3.4, 2.5, '#35302f', [1.1, 0.5, 0.4]);
  for (const s of [-1, 1]) gray.ball([0.17 + s * 0.011, 1.7, 0.032], 0.015, '#241f20', [1, 1, 0.3], 7);
  gray.box([0.17, 1.69, 0.032], [0.021, 0.021, 0.008], '#241f20', [0, 0, Math.PI / 4]);
  const rosy = new Kit(batch, glow, [t.min[0] + 0.36, 0, t.min[1] - 0.012]);
  rosy.box([0, 1.88, 0.014], [0.46, 0.56, 0.028], '#eec3c8');
  for (let i = 0; i < 9; i++) rosy.put(new THREE.OctahedronGeometry(0.016 + (i % 3) * 0.007), i % 2 ? '#fdf6f2' : '#dcd2cf', [((i * 5) % 9) * 0.045 - 0.18, 1.67 + ((i * 7) % 9) * 0.052, 0.03], undefined, [0.7, 1.2, 0.2]);
}

/** One feathered wing, spread to the side `s`. The long feathers point from `high` at the top to `low` at the body. */
function wing(k: Kit, at: V3, s: number, size: number, feathers: number, col: readonly string[], fluffy: boolean, high = 1.0, low = -1.2, rise = 0.34) {
  for (let row = 0; row < 3; row++) for (let i = 0; i < feathers; i++) {
    const f = i / (feathers - 1), a = high + (low - high) * f, len = size * (1 - row * 0.27) * (0.72 + 0.34 * Math.sin((0.12 + f * 0.6) * Math.PI));
    // The feathers grow along an arm that rises from the shoulder and bends outward.
    const u = 1 - f, root: V3 = [at[0] + s * size * (0.06 + 0.42 * u), at[1] + size * (rise * Math.sin(u * 2.1) - 0.12), at[2] + row * 0.009];
    const x = Math.cos(a) * s, y = Math.sin(a);
    k.ball([root[0] + (x * len) / 2, root[1] + (y * len) / 2, root[2]], len / 2, col[(i + row) % col.length], [1, fluffy ? 0.3 : 0.17, fluffy ? 0.14 : 0.05], 7, false, [0, 0, Math.atan2(y, x)]);
  }
}

/** The quiet corner at the top of the stairs: the red chair with its friends, and beside it wings and a white tree. */
function pushRedChair(batch: GeoBatch, glow: GeoBatch, t: HouseThing) {
  const k = new Kit(batch, glow, [4.93, 0, 4.67], 2.2), red = '#a3192a', deep = '#8a1322', light = '#b9253a';
  for (const x of [-1, 1]) for (const z of [-1, 1]) k.cyl([x * 0.22, 0.08, z * 0.2 - 0.01], 0.022, 0.014, 0.16, '#33221d', 7, [z * 0.1, 0, -x * 0.08]);
  k.soft([0, 0.255, 0.0], [0.56, 0.2, 0.52], 0.035, deep);
  k.soft([0, 0.385, 0.02], [0.555, 0.13, 0.52], 0.055, light);
  // The back bends around the seat and leans away a little.
  const shell: number[] = [], faces: number[] = [], cols = 16, ring = 12;
  for (let i = 0; i <= cols; i++) {
    const u = (i / cols) * 2 - 1, a = u * 1.02, h = 0.55 - 0.13 * Math.pow(Math.abs(u), 2.6), thick = 0.052 * Math.sqrt(Math.max(0.02, 1 - Math.pow(Math.abs(u), 8)));
    for (let j = 0; j < ring; j++) {
      const b = (j / ring) * Math.PI * 2, out = Math.sign(Math.cos(b)) * Math.pow(Math.abs(Math.cos(b)), 0.6), v = 0.5 + 0.5 * Math.sign(Math.sin(b)) * Math.pow(Math.abs(Math.sin(b)), 0.5);
      const r = out * thick + v * v * 0.055;
      shell.push(Math.sin(a) * (0.285 + r), 0.34 + v * h, 0.06 - Math.cos(a) * (0.31 + r));
      if (i < cols) faces.push(i * ring + j, i * ring + ((j + 1) % ring), (i + 1) * ring + j, i * ring + ((j + 1) % ring), (i + 1) * ring + ((j + 1) % ring), (i + 1) * ring + j);
    }
  }
  const back = new THREE.BufferGeometry();
  back.setAttribute('position', new THREE.Float32BufferAttribute(shell, 3));
  back.setIndex(faces);
  back.computeVertexNormals();
  k.put(back, red, [0, 0, 0]);
  k.bear([-0.13, 0.45, -0.07], 0.088, '#eadbc6', 0.15);
  k.bear([0.15, 0.45, -0.09], 0.068, '#a87a50', -0.25, 'bear', '#c9a076');
  for (let i = 0; i < 6; i++) k.ball([0.15 + Math.cos(i * 1.05) * 0.042, 0.45 + 0.068 * 2.72, -0.09 + Math.sin(i * 1.05) * 0.036], 0.014, ['#f3b7c8', '#fff3e2', '#f2d48a'][i % 3], undefined, 5);
  for (const s of [-1, 1]) wing(k, [0.15, 0.55, -0.155], s, 0.12, 4, ['#e2be68', '#d2a950'], false);
  k.bear([0.045, 0.6, -0.15], 0.036, '#f6d65c', 0, 'none');
  // The doll in pink with dark hair.
  k.cyl([0.035, 0.49, 0.035], 0.016, 0.045, 0.085, '#ef8fb0', 9);
  k.ball([0.035, 0.557, 0.035], 0.027, '#f2c8a6', undefined, 8);
  k.ball([0.035, 0.565, 0.027], 0.031, '#3a2622', [1.05, 1.02, 0.95], 8);
  for (const s of [-1, 1]) k.ball([0.035 + s * 0.032, 0.535, 0.03], 0.014, '#3a2622', [0.8, 1.7, 0.8], 6);
  // The cushion shaped like a house with a scalloped roof.
  k.soft([0.03, 0.53, 0.165], [0.3, 0.15, 0.09], 0.03, '#f6b3c6', [-0.3, 0, 0]);
  for (let j = 0; j < 3; j++) for (let i = 0; i < 7 - j; i++) k.ball([0.03 + (i - (6 - j) / 2) * 0.045, 0.612 + j * 0.026, 0.142 - j * 0.012], 0.027, j % 2 ? '#dc4a86' : '#c93a78', [1, 0.8, 0.9], 6);
  k.soft([0.03, 0.51, 0.215], [0.055, 0.075, 0.02], 0.008, '#fff3f2', [-0.3, 0, 0]);
  for (const s of [-1, 1]) k.soft([0.03 + s * 0.09, 0.535, 0.205], [0.045, 0.045, 0.016], 0.006, '#fff3f2', [-0.3, 0, 0]);

  // Five small ornate frames on the side wall. Quiet drawings, no photographs.
  const w = new Kit(batch, glow, [t.min[0] - 0.034, 0, 4.62], Math.PI / 2);
  const ornate = (x: number, y: number, fw: number, fh: number, col: string, inside: string, round = false) => {
    if (round) {
      w.put(new THREE.CylinderGeometry(fw / 2, fw / 2, 0.02, 18).rotateX(Math.PI / 2), col, [x, y, 0.014], undefined, [1, fh / fw, 1]);
      w.put(new THREE.CylinderGeometry(fw * 0.33, fw * 0.33, 0.024, 16).rotateX(Math.PI / 2), inside, [x, y, 0.016], undefined, [1, fh / fw, 1]);
    } else w.frameOn([x, y, 0.014], fw, fh, 0.042, col, inside);
    const n = 12;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), k1 = round ? 1 : 1 / Math.max(Math.abs(c), Math.abs(s));
      w.ball([x + (c * k1 * fw) / 2, y + (s * k1 * fh) / 2, 0.016], 0.018, col, [1, 1, 0.6], 6);
    }
    w.ball([x, y - fh * 0.06, 0.027], fw * 0.13, '#b9aeb0', [1, 1.2, 0.12], 7);
    w.ball([x, y + fh * 0.1, 0.027], fw * 0.075, '#b9aeb0', [1, 1, 0.12], 6);
  };
  ornate(-0.42, 2.02, 0.2, 0.27, '#eab4c0', '#f7ece8');
  ornate(-0.12, 1.86, 0.29, 0.25, '#f6f3ee', '#e6e2de');
  ornate(-0.44, 1.62, 0.17, 0.23, '#f3e8cc', '#efe9e2', true);
  ornate(-0.2, 1.46, 0.24, 0.22, '#f7efd9', '#e3dfda');
  ornate(-0.46, 1.27, 0.17, 0.18, '#efece9', '#e9dfe0');
}

function pushQuarterShelf(batch: GeoBatch, glow: GeoBatch, t: HouseThing) {
  // The round front looks into the hall, the corner lies at the front wall and the side wall.
  const k = new Kit(batch, glow, [t.min[0], 0, t.max[1]]), gold = '#a8823e', R = 0.235;
  for (const y of [0.18, 0.46, 0.74, t.top]) {
    k.put(new THREE.CylinderGeometry(R, R, 0.012, 9, 1, false, Math.PI / 2, Math.PI / 2), '#cbb27a', [0, y, 0]);
    k.put(new THREE.TorusGeometry(R, 0.007, 4, 9, Math.PI / 2).rotateX(-Math.PI / 2), gold, [0, y, 0]);
  }
  for (const [x, z] of [[0.012, -0.012], [R, -0.012], [0.012, -R]] as const) k.box([x, t.top / 2, z], [0.014, t.top, 0.014], gold);
  const angel = (x: number, y: number, z: number, h: number, col: string, wings: string) => {
    k.turned([[h * 0.24, 0], [h * 0.15, h * 0.35], [h * 0.09, h * 0.68], [0.004, h * 0.74]], col, [x, y, z], 9);
    k.ball([x, y + h * 0.85, z], h * 0.12, '#f1d6bd', undefined, 7);
    const turn = 2.35, c = Math.cos(turn), s = Math.sin(turn);
    for (const d of [-1, 1]) k.ball([x + c * d * h * 0.2 - s * h * 0.1, y + h * 0.58, z - s * d * h * 0.2 - c * h * 0.1], h * 0.22, wings, [0.62, 1.1, 0.2], 7, false, [0, turn, d * -0.5]);
  };
  angel(0.09, 0.468, -0.09, 0.2, '#fbf8f3', '#ffffff');
  angel(0.1, 0.188, -0.1, 0.17, '#efe6d8', '#f8f4ec');
  k.cyl([0.13, 0.8, -0.065], 0.03, 0.03, 0.1, '#f3a9be', 10);
  k.ball([0.13, 0.864, -0.065], 0.009, '#fff0b8', [0.7, 1.4, 0.7], 6, true);
  angel(0.065, 0.748, -0.15, 0.15, '#fbf8f3', '#ffffff');
  // A small golden queen with a crown, and two more angels on the top shelf.
  const y = t.top + 0.006;
  k.cyl([0.075, y + 0.045, -0.075], 0.022, 0.026, 0.09, '#f3ead8', 8);
  k.cyl([0.075, y + 0.125, -0.075], 0.024, 0.02, 0.07, '#d9ab48', 8);
  k.ball([0.075, y + 0.183, -0.075], 0.021, '#f3d5bb', undefined, 8);
  k.cyl([0.075, y + 0.215, -0.075], 0.024, 0.018, 0.035, '#e6bd58', 8);
  angel(0.165, y, -0.06, 0.13, '#fde6ec', '#ffffff');
  angel(0.055, y, -0.17, 0.13, '#fbf8f3', '#f6dfe5');
}

function pushWingedForm(batch: GeoBatch, glow: GeoBatch, t: HouseThing) {
  // It looks into the hall, away from the front wall.
  const cx = (t.min[0] + t.max[0]) / 2, cz = t.max[1] - 0.2, k = new Kit(batch, glow, [cx, 0, cz], Math.PI), rnd = dice(83);
  pushDressForm(k, [0, 0, 0], 1.5, '#fbf9f6', '#e6e2dc');
  for (let j = 0; j < 8; j++) {
    const n = 13 + j;
    k.turned([[0.13 + j * 0.0165, 0.95 - j * 0.062], [0.108 + j * 0.015, 1.0 - j * 0.062]], '#de7f9c', [0, 0, 0], 14, [1, 1, 0.85]);
    for (let i = 0; i < n; i++) {
      const a = ((i + (j % 2) * 0.5) / n) * Math.PI * 2 + rnd() * 0.2, r = 0.095 + j * 0.0165, y = 1.0 - j * 0.062, l = 0.05 + rnd() * 0.045;
      k.rod([Math.cos(a) * r, y, Math.sin(a) * r * 0.85], [Math.cos(a) * (r + l), y - 0.055 - rnd() * 0.045, Math.sin(a) * (r + l) * 0.85], 0.034, 0.014, ['#ee93ad', '#f6b6c7', '#e27f9d'][Math.floor(rnd() * 3)], 4);
    }
  }
  k.turned([[0.112, 0], [0.114, 0.045]], '#eceff2', [0, 0.985, 0], 14, [1, 1, 0.8]);
  bow(k, [0, 1.0, 0.1], 0.085, '#f1f3f5', 3.4);
  for (const s of [-1, 1]) wing(k, [0, 1.12, -0.115], s, 0.27, 8, ['#ffffff', '#f3f1ee', '#fbfaf8'], true, 0.75, -1.35);
  // A small angel of silver tinsel sits on the carpet beside it.
  const ax = -0.2, az = 0.15;
  for (let j = 0; j < 3; j++) for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + j * 0.3, y = 0.17 - j * 0.045;
    k.rod([ax + Math.cos(a) * 0.02, y, az + Math.sin(a) * 0.02], [ax + Math.cos(a) * (0.05 + j * 0.02), Math.max(0.01, y - 0.085), az + Math.sin(a) * (0.05 + j * 0.02)], 0.011, 0.004, ['#c5cad2', '#eef1f4', '#a5acb6'][(i + j) % 3], 3);
  }
  k.ball([ax, 0.215, az], 0.03, '#eceff2', undefined, 8);
  for (const s of [-1, 1]) wing(k, [ax, 0.165, az - 0.03], s, 0.11, 5, ['#ffffff', '#f1f3f5'], true);
}

/** What hangs on the front wall of the upstairs hall. It folds with that wall. */
export function pushQuietCornerWall(batch: GeoBatch, wallZ: number) {
  // Seen from the hall, x runs the other way: to the left is the stair side.
  const k = new Kit(batch, batch, [5.4, 0, wallZ - 0.055], Math.PI);
  // Large silver wings.
  // One long pair, hung at a slant: the left wing sweeps up, the right one down.
  const silver = ['#c6c8ca', '#a9acb0', '#dcdee0'];
  wing(k, [0.42, 1.92, 0.014], -1, 0.34, 8, silver, false, 0.95, 0.15, 0.5);
  wing(k, [0.41, 1.95, 0.014], 1, 0.36, 8, silver, false, -0.05, -0.85, -0.3);
  // A black frame on a pink ground: a loose drawing of a sleeping bird.
  k.frameOn([-0.56, 1.86, 0.014], 0.46, 0.62, 0.032, '#1d1c1f', '#efd6d2');
  k.arc([-0.56, 1.87, 0.029], 0.1, 0.005, 0.2, 5.2, '#4a4145', [1.15, 0.9, 0.5]);
  k.arc([-0.52, 1.85, 0.029], 0.07, 0.004, 2.7, 2.6, '#4a4145', [1.2, 0.8, 0.5]);
  k.arc([-0.63, 1.93, 0.029], 0.042, 0.004, 0, 6.28, '#4a4145', [1, 1, 0.5]);
  k.box([-0.56, 1.69, 0.029], [0.22, 0.005, 0.004], '#4a4145', [0, 0, 0.06]);
  // A small black frame with a white tree.
  k.frameOn([-0.42, 1.32, 0.014], 0.26, 0.28, 0.022, '#1d1c1f', '#33363c');
  k.rod([-0.42, 1.24, 0.029], [-0.42, 1.31, 0.029], 0.005, 0.003, '#f1f3f5', 4);
  for (let i = 0; i < 8; i++) {
    const a = 0.35 + (i / 7) * 2.44;
    k.rod([-0.42, 1.3, 0.029], [-0.42 + Math.cos(a) * 0.065, 1.32 + Math.sin(a) * 0.075, 0.029], 0.003, 0.001, '#f1f3f5', 3);
  }
  // A soft white painting of light and wings.
  k.frameOn([-0.05, 1.66, 0.014], 0.3, 0.42, 0.012, '#f2f0ed', '#cfd0d2');
  k.ball([-0.05, 1.7, 0.029], 0.075, '#f6f5f2', [0.7, 1.2, 0.05], 10);
  for (const s of [-1, 1]) k.ball([-0.05 + s * 0.07, 1.72, 0.028], 0.075, '#e6e6e6', [0.5, 1.3, 0.04], 8, false, [0, 0, -s * 0.5]);
  // A white box frame in pink, with small keepsakes: a heart, a feather, a star.
  k.frameOn([0.34, 1.42, 0.014], 0.36, 0.42, 0.026, '#fbfaf8', '#f0c4ce');
  for (const s of [-1, 1]) k.ball([0.27 + s * 0.016, 1.51, 0.03], 0.022, '#e0607f', [1, 1, 0.3], 7);
  k.box([0.27, 1.495, 0.03], [0.031, 0.031, 0.01], '#e0607f', [0, 0, Math.PI / 4]);
  k.ball([0.42, 1.45, 0.03], 0.06, '#ffffff', [0.24, 1, 0.12], 7, false, [0, 0, -0.4]);
  k.put(new THREE.OctahedronGeometry(0.03), '#e2be68', [0.29, 1.34, 0.03], undefined, [0.8, 1.2, 0.3]);
  k.box([0.41, 1.32, 0.028], [0.09, 0.06, 0.006], '#fdf6ee');
}

/** Draws a thing that has its own piece here. Returns false for all others. */
export function pushOwnPiece(batch: GeoBatch, glow: GeoBatch, t: HouseThing): boolean {
  const sx = t.max[0] - t.min[0], sz = t.max[1] - t.min[1], h = t.top - t.base;
  switch (`${t.room}/${t.name}`) {
    case 'garage/big silver family car': pushCar(kitFor(batch, glow, t, Math.PI), FAMILY_CAR, t.color); return true;
    case 'garage/small gold car': pushCar(kitFor(batch, glow, t, Math.PI), SMALL_CAR, t.color); return true;
    case 'living/rainbow dumpling': pushDumpling(batch, t); return true;
    case 'living/two fish tanks, one above the other': { const k = kitFor(batch, glow, t, 0); pushTankStand(k, k); return true; }
    case 'living/television cabinet': pushTelevisionCabinet(kitFor(batch, glow, t, Math.PI), sx, h, sz); return true;
    case 'living/toy houses by the television': pushToyHouses(kitFor(batch, glow, t, Math.PI)); return true;
    case 'living/toy bins on the carpet': pushToyBins(kitFor(batch, glow, t, Math.PI)); return true;
    case 'living/small toys on the carpet': pushSmallToys(kitFor(batch, glow, t, Math.PI), sx, sz); return true;
    case 'hall/cabinet with mirror doors': pushMirrorCabinet(kitFor(batch, glow, t, 0), sx, sz); return true;
    case 'upperhall/white corner shelf with books': pushCornerUnit(batch, glow, t); return true;
    case 'upperhall/red velvet chair': pushRedChair(batch, glow, t); return true;
    case 'upperhall/gold corner shelf': pushQuarterShelf(batch, glow, t); return true;
    case 'upperhall/white dress form with wings': pushWingedForm(batch, glow, t); return true;
    default: return false;
  }
}
