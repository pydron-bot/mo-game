/**
 * The two cars in the garage: a big silver family car with three rows and a small gold sedan.
 * A car is its side view, pulled across its width with soft edges and then bent: narrower toward the roof,
 * rounded at nose and tail. Windows, lamps and seams lie on the same bent skin.
 * In its own frame the nose points to +z. No badge, and nothing on the plates.
 */
import * as THREE from 'three/webgpu';
import { mergeVertices, toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Kit } from './pieces';

/** A point of the side view: along the car, up. */
type P = readonly [number, number];

interface CarShape {
  length: number; width: number;
  /** Wheels: front and rear axle along the car, radius. */
  front: number; rear: number; wheel: number;
  /** Underside and the line where the windows begin. */
  floor: number; belt: number; roof: number;
  /** Side view of the lower body from the nose over hood and trunk to the tail. */
  body: readonly P[];
  /** Side view of the cabin: foot of the windshield, its head, over the roof, foot of the rear window. */
  cabin: readonly P[];
  windows: ReadonlyArray<readonly P[]>;
  seams: readonly number[];
  handles: readonly number[];
  /** How much narrower the roof is than the belt. */
  tuck: number;
  head: { y: number; h: number; from: number; wrap: number };
  tail: { y: number; h: number; from: number; wrap: number };
  grille: { y: number; h: number; w: number; bars: number };
  cladding: boolean; rails: boolean;
}

export const FAMILY_CAR: CarShape = {
  length: 4.94, width: 1.98, front: 1.53, rear: -1.29, wheel: 0.375, floor: 0.24, belt: 1.1, roof: 1.74,
  body: [[2.4, 0.3], [2.47, 0.5], [2.45, 0.82], [2.34, 1.0], [1.85, 1.09], [1.12, 1.14], [-2.3, 1.14], [-2.42, 1.04], [-2.47, 0.72], [-2.43, 0.36]],
  cabin: [[1.2, 1.06], [0.42, 1.66], [0.1, 1.73], [-1.0, 1.745], [-1.95, 1.7], [-2.08, 1.62], [-2.36, 1.06]],
  windows: [
    [[0.93, 1.16], [0.44, 1.535], [0.24, 1.6], [-0.06, 1.61], [-0.06, 1.16]],
    [[-0.14, 1.16], [-0.14, 1.61], [-1.0, 1.6], [-1.0, 1.16]],
    [[-1.08, 1.17], [-1.08, 1.6], [-1.78, 1.57], [-1.95, 1.3], [-1.9, 1.22]],
  ],
  seams: [0.98, -0.1, -0.98], handles: [0.08, -0.84], tuck: 0.17,
  head: { y: 0.87, h: 0.15, from: 0.52, wrap: 0.3 }, tail: { y: 0.98, h: 0.2, from: 0.6, wrap: 0.3 },
  grille: { y: 0.84, h: 0.2, w: 0.98, bars: 2 }, cladding: true, rails: true,
};

export const SMALL_CAR: CarShape = {
  length: 4.54, width: 1.74, front: 1.34, rear: -1.26, wheel: 0.315, floor: 0.19, belt: 0.93, roof: 1.45,
  body: [[2.2, 0.24], [2.27, 0.42], [2.25, 0.6], [2.12, 0.74], [1.65, 0.87], [1.0, 0.955], [-1.5, 1.0], [-2.12, 0.99], [-2.23, 0.88], [-2.26, 0.6], [-2.2, 0.28]],
  cabin: [[1.08, 0.9], [0.26, 1.36], [-0.02, 1.43], [-0.5, 1.45], [-0.98, 1.4], [-1.18, 1.34], [-1.76, 0.94]],
  windows: [
    [[0.79, 1.0], [0.25, 1.29], [0.05, 1.345], [-0.2, 1.355], [-0.2, 1.0]],
    [[-0.28, 1.0], [-0.28, 1.355], [-0.72, 1.335], [-1.0, 1.23], [-1.27, 1.05], [-1.2, 1.01]],
  ],
  seams: [0.86, -0.24, -1.02], handles: [-0.06, -0.86], tuck: 0.2,
  head: { y: 0.67, h: 0.12, from: 0.5, wrap: 0.3 }, tail: { y: 0.83, h: 0.18, from: 0.52, wrap: 0.26 },
  grille: { y: 0.62, h: 0.09, w: 0.72, bars: 1 }, cladding: false, rails: false,
};

const GLASS = '#27333c', DARK = '#1d1f21', RUBBER = '#232425', CHROME = '#d3d7d9', LAMP = '#eef3f5', RED = '#a8202a';

export function pushCar(k: Kit, c: CarShape, paint: string) {
  const half = c.width / 2, soft = 0.055, v = new THREE.Vector3();
  /** The bend of the whole skin. `x` runs from -half to half before it. */
  const bend = (p: THREE.Vector3) => {
    const u = p.x / half, end = Math.max(0, (Math.abs(p.z) - c.length * 0.3) / (c.length * 0.2));
    const height = Math.max(0, (p.y - c.belt) / (c.roof - c.belt)), low = Math.max(0, (0.5 - p.y) / 0.3);
    const top = Math.max(0, (p.y - 0.6) / (c.belt - 0.6));
    p.x *= (1 - 0.11 * end * end) * (1 - c.tuck * height) * (1 - 0.035 * low * low) * (1 - 0.02 * Math.min(1, top) ** 3);
    p.z *= 1 - 0.062 * u * u * Math.min(1, end);
    p.y += (0.028 + 0.02 * height) * (1 - u * u) * Math.min(1, top);
    return p;
  };
  const skin = (g: THREE.BufferGeometry, col: string, crease: number, lit = false) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { bend(v.fromBufferAttribute(p, i)); p.setXYZ(i, v.x, v.y, v.z); }
    g.deleteAttribute('normal'); g.deleteAttribute('uv');
    k.put(mergeVertices(toCreasedNormals(mergeVertices(g, 1e-4), crease)), col, [0, 0, 0], undefined, undefined, lit);
  };
  /** A side view pulled across the car. */
  const pull = (points: readonly P[], width: number, arches: boolean) => {
    const s = new THREE.Shape();
    s.moveTo(points[0][0], points[0][1]);
    s.splineThru(points.slice(1).map(([z, y]) => new THREE.Vector2(z, y)));
    if (arches) for (const z of [c.rear, c.front]) {
      const r = c.wheel + 0.045, dip = Math.asin((c.wheel - c.floor) / r);
      s.lineTo(z - r * Math.cos(dip), c.floor);
      s.absarc(z, c.wheel, r, Math.PI + dip, -dip, true);
    }
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: width * 2 - soft * 2, steps: 6, bevelEnabled: true, bevelThickness: soft, bevelSize: soft, bevelOffset: -soft, bevelSegments: 2, curveSegments: 3 });
    // The shape's x is the car's length, its depth the width.
    g.translate(0, 0, -(width - soft));
    return g.applyMatrix4(new THREE.Matrix4().set(0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1));
  };
  skin(pull(c.body, half, true), paint, 0.6);
  skin(pull(c.cabin, half * 0.965, false), paint, 0.6);
  // The dark inside of the arches and the underside.
  k.box([0, c.wheel + 0.02, 0], [c.width * 0.8, c.wheel * 1.5, c.length * 0.86], '#141516');

  /** A flat piece on both sides of the car, given in the side view. */
  const onSide = (points: readonly P[], col: string, out: number, from = half) => {
    const flat = THREE.ShapeUtils.triangulateShape(points.map(([z, y]) => new THREE.Vector2(z, y)), []);
    for (const s of [-1, 1]) {
      const g = new THREE.BufferGeometry();
      const pos: number[] = [], turned = THREE.ShapeUtils.area(points.map(([z, y]) => new THREE.Vector2(z, y))) > 0;
      for (const [z, y] of points) pos.push(s * from, y, z);
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(flat.flatMap(([a, b, d]) => ((s > 0) === turned ? [a, d, b] : [a, b, d])));
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { bend(v.fromBufferAttribute(p, i)); p.setXYZ(i, v.x + s * out, v.y, v.z); }
      g.computeVertexNormals();
      k.put(g, col, [0, 0, 0]);
    }
  };
  const strip = (z0: number, y0: number, z1: number, y1: number): P[] => [[z0, y0], [z1, y0], [z1, y1], [z0, y1]];
  /** A piece across the car on a line of the side view, from `x0` to `x1`. */
  const across = (a: P, b: P, x0: number, x1: number, col: string, out: number) => {
    const n = 8, pos: number[] = [], idx: number[] = [], dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy), s = Math.sign(a[0]) || 1;
    for (const [q, l0, l1] of [[a, x0, x1], [b, x0, x1]] as const) for (let i = 0; i <= n; i++) {
      bend(v.set(l0 + ((l1 - l0) * i) / n, q[1], q[0]));
      pos.push(v.x, v.y + (Math.abs(dz) / l) * out, v.z + s * (Math.abs(dy) / l) * out);
    }
    for (let i = 0; i < n; i++) idx.push(...(s > 0 ? [i, i + 1, i + n + 1, i + 1, i + n + 2, i + n + 1] : [i, i + n + 1, i + 1, i + 1, i + n + 1, i + n + 2]));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    k.put(g, col, [0, 0, 0]);
  };

  const cab = half * 0.965;
  for (const w of c.windows) onSide(w, GLASS, 0.006, cab);
  // The dark frame between the panes.
  for (let i = 0; i + 1 < c.windows.length; i++) {
    const z = i === 0 ? (c.windows[0].at(-1)![0] + c.windows[1][0][0]) / 2 : (c.windows[1].at(-1)![0] + c.windows[2][0][0]) / 2;
    onSide(strip(z - 0.045, c.belt + 0.07, z + 0.045, c.windows[1][1][1]), DARK, 0.004, cab);
  }
  const [foot, brow] = c.cabin, back = c.cabin.at(-1)!, crown = c.cabin.at(-2)!;
  const between = (a: P, b: P, f: number): P => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  across(between(foot, brow, 0.1), between(foot, brow, 0.97), -cab * 0.88, cab * 0.88, GLASS, 0.028);
  across(between(back, crown, 0.16), between(back, crown, 0.93), -cab * 0.84, cab * 0.84, GLASS, 0.028);

  // Doors, their handles, and the sill.
  for (const z of c.seams) onSide(strip(z - 0.006, c.floor + 0.17, z + 0.006, c.belt - 0.02), '#4b4b48', 0.004);
  onSide(strip(c.rear + c.wheel + 0.1, c.floor + 0.165, c.front - c.wheel - 0.1, c.floor + 0.177), '#4b4b48', 0.004);
  for (const z of c.handles) onSide(strip(z - 0.09, c.belt - 0.13, z + 0.09, c.belt - 0.1), c.cladding ? CHROME : paint, 0.022);
  if (c.cladding) onSide(strip(c.rear + c.wheel + 0.07, c.floor + 0.01, c.front - c.wheel - 0.07, c.floor + 0.12), DARK, 0.008);

  const nose = c.body[1][0], stern = c.body.reduce((m, p) => Math.min(m, p[0]), 0);
  /** The outline as it is drawn, a curve through the points. */
  const outline = new THREE.SplineCurve(c.body.map(([z, y]) => new THREE.Vector2(z, y))).getPoints(90);
  /** Where the outline stands at this height, at the nose or the tail. */
  const edge = (y: number, front: boolean) => {
    let best = front ? nose : stern, near = 9;
    for (const q of outline) {
      if ((front ? q.x < c.length * 0.33 : q.x > -c.length * 0.33) || Math.abs(q.y - y) >= near) continue;
      near = Math.abs(q.y - y);
      best = q.x;
    }
    return best;
  };
  /** A piece that lies on the nose or the tail and follows its curve. */
  const face = (y0: number, y1: number, x0: number, x1: number, col: string, out: number, front: boolean) => {
    const rows = 4, at = (i: number): P => { const y = y0 + ((y1 - y0) * i) / rows; return [edge(y, front), y]; };
    for (let i = 0; i < rows; i++) across(at(i), at(i + 1), x0, x1, col, out);
  };
  const g = c.grille;
  face(g.y - g.h / 2, g.y + g.h / 2, -g.w / 2, g.w / 2, DARK, 0.02, true);
  for (let i = 0; i < g.bars; i++) { const y = g.y + g.h * ((i + 1) / (g.bars + 1) - 0.5); face(y - 0.018, y + 0.018, -g.w / 2, g.w / 2, CHROME, 0.034, true); }
  face(c.floor + 0.09, c.floor + 0.22, -half * 0.62, half * 0.62, DARK, 0.02, true);
  for (const s of [-1, 1]) {
    const lamp = (o: { y: number; h: number; from: number; wrap: number }, col: string, front: boolean) => {
      face(o.y - o.h / 2, o.y + o.h / 2, Math.min(s * o.from, s * half * 0.97), Math.max(s * o.from, s * half * 0.97), col, 0.022, front);
    };
    lamp(c.head, LAMP, true);
    lamp(c.tail, RED, false);
    face(c.tail.y - 0.03, c.tail.y + 0.02, Math.min(s * (c.tail.from + 0.05), s * half * 0.9), Math.max(s * (c.tail.from + 0.05), s * half * 0.9), '#f3ded8', 0.03, false);
    k.ball([s * half * 0.66, c.floor + 0.17, edge(c.floor + 0.17, true) - 0.07], 0.05, LAMP, [1, 1, 0.5], 8);
    // Mirrors.
    const mz = c.windows[0][0][0] - 0.08;
    k.soft([s * (half + 0.09), c.belt + 0.1, mz], [0.2, 0.14, 0.1], 0.04, paint);
    k.box([s * (half + 0.09), c.belt + 0.1, mz - 0.052], [0.16, 0.1, 0.005], '#aebcc4');
    if (c.rails) k.rod([s * half * 0.7, c.roof + 0.02, 0.0], [s * half * 0.7, c.roof + 0.0, -1.8], 0.018, 0.018, '#c4c8ca', 6);
  }
  // Lamps run around the corner onto the side.
  const lampSide = (o: { y: number; h: number; wrap: number }, col: string, front: boolean) => {
    const z = edge(o.y, front) * 0.965, e = z - (front ? 1 : -1) * o.wrap;
    onSide(front ? [[z, o.y - o.h / 2], [z, o.y + o.h / 2], [e, o.y + o.h / 2 + 0.02], [e, o.y + o.h / 2 - 0.03]] : strip(e, o.y - o.h / 2, z, o.y + o.h / 2), col, 0.01);
  };
  lampSide(c.head, LAMP, true);
  lampSide(c.tail, RED, false);
  // Plates without a letter.
  k.box([0, c.floor + 0.27, nose + 0.012], [0.32, 0.16, 0.012], '#f1efe9');
  k.box([0, c.tail.y - 0.02, stern - 0.02], [0.32, 0.16, 0.012], '#f1efe9');
  if (c.rails) k.box([0, c.tail.y + 0.12, stern - 0.012], [0.9, 0.03, 0.02], CHROME);
  k.box([0, c.floor + 0.13, stern], [c.width * 0.66, 0.1, 0.05], DARK);

  for (const z of [c.front, c.rear]) for (const s of [-1, 1]) {
    const x = s * (half - 0.125), r = c.wheel, side: readonly [number, number, number] = [0, 0, Math.PI / 2];
    k.cyl([x, r, z], r, r, 0.21, RUBBER, 24, side);
    k.cyl([x + s * 0.1, r, z], r * 0.7, r * 0.7, 0.02, '#4a4d50', 20, side);
    k.put(new THREE.TorusGeometry(r * 0.69, 0.018, 4, 20), CHROME, [x + s * 0.112, r, z], [0, Math.PI / 2, 0]);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 + 0.3;
      k.rod([x + s * 0.115, r, z], [x + s * 0.112, r + Math.cos(a) * r * 0.67, z + Math.sin(a) * r * 0.67], 0.034, 0.024, CHROME, 5);
    }
    k.cyl([x + s * 0.12, r, z], r * 0.17, r * 0.17, 0.02, CHROME, 10, side);
  }
}
