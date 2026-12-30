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
  length: number;
  width: number;
  /** Wheels: front and rear axle along the car, radius. */
  front: number;
  rear: number;
  wheel: number;
  /** Underside and the line where the windows begin. */
  floor: number;
  belt: number;
  roof: number;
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
  cladding: boolean;
  rails: boolean;
}

export const FAMILY_CAR: CarShape = {
  length: 4.94,
  width: 1.98,
  front: 1.53,
  rear: -1.29,
  wheel: 0.375,
  floor: 0.24,
  belt: 1.1,
  roof: 1.74,
  body: [
    [2.4, 0.3],
    [2.47, 0.5],
    [2.45, 0.82],
    [2.34, 1.0],
    [1.85, 1.09],
    [1.12, 1.14],
    [-2.3, 1.14],
    [-2.42, 1.04],
    [-2.47, 0.72],
    [-2.43, 0.36],
  ],
  cabin: [
    [1.2, 1.06],
    [0.42, 1.66],
    [0.1, 1.73],
    [-1.0, 1.745],
    [-1.95, 1.7],
    [-2.08, 1.62],
    [-2.36, 1.06],
  ],
  windows: [
    [
      [0.93, 1.16],
      [0.44, 1.535],
      [0.24, 1.6],
      [-0.06, 1.61],
      [-0.06, 1.16],
    ],
    [
      [-0.14, 1.16],
      [-0.14, 1.61],
      [-1.0, 1.6],
      [-1.0, 1.16],
    ],
    [
      [-1.08, 1.17],
      [-1.08, 1.6],
      [-1.78, 1.57],
      [-1.95, 1.3],
      [-1.9, 1.22],
    ],
  ],
  seams: [0.98, -0.1, -0.98],
  handles: [0.08, -0.84],
  tuck: 0.17,
  head: { y: 0.87, h: 0.15, from: 0.52, wrap: 0.3 },
  tail: { y: 0.98, h: 0.2, from: 0.6, wrap: 0.3 },
  grille: { y: 0.785, h: 0.282, w: 1.13, bars: 2 },
  cladding: true,
  rails: true,
};

export const SMALL_CAR: CarShape = {
  length: 4.54,
  width: 1.76,
  front: 1.34,
  rear: -1.26,
  wheel: 0.315,
  floor: 0.19,
  belt: 0.93,
  roof: 1.45,
  body: [
    [2.2, 0.24],
    [2.27, 0.42],
    [2.25, 0.6],
    [2.12, 0.74],
    [1.65, 0.87],
    [1.0, 0.955],
    [-1.5, 1.0],
    [-2.12, 0.99],
    [-2.23, 0.88],
    [-2.26, 0.6],
    [-2.2, 0.28],
  ],
  cabin: [
    [1.08, 0.9],
    [0.26, 1.36],
    [-0.02, 1.43],
    [-0.5, 1.45],
    [-0.98, 1.4],
    [-1.18, 1.34],
    [-1.76, 0.94],
  ],
  windows: [
    [
      [0.79, 1.0],
      [0.25, 1.29],
      [0.05, 1.345],
      [-0.2, 1.355],
      [-0.2, 1.0],
    ],
    [
      [-0.28, 1.0],
      [-0.28, 1.355],
      [-0.72, 1.335],
      [-1.0, 1.23],
      [-1.27, 1.05],
      [-1.2, 1.01],
    ],
  ],
  seams: [0.86, -0.24, -1.02],
  handles: [-0.06, -0.86],
  tuck: 0.2,
  head: { y: 0.67, h: 0.12, from: 0.5, wrap: 0.3 },
  tail: { y: 0.83, h: 0.18, from: 0.52, wrap: 0.26 },
  grille: { y: 0.619, h: 0.128, w: 0.796, bars: 1 },
  cladding: false,
  rails: false,
};

const GLASS = '#34485a',
  DARK = '#1d1f21',
  RUBBER = '#232425',
  CHROME = '#d3d7d9',
  LAMP = '#eef3f5',
  RED = '#a8202a';

export function pushCar(k: Kit, c: CarShape, paint: string) {
  const half = c.width / 2,
    soft = 0.055,
    v = new THREE.Vector3();
  /** The bend of the whole skin. `x` runs from -half to half before it. */
  const bend = (p: THREE.Vector3) => {
    const u = p.x / half,
      end = Math.max(0, (Math.abs(p.z) - c.length * 0.3) / (c.length * 0.2));
    const height = Math.max(0, (p.y - c.belt) / (c.roof - c.belt)),
      low = Math.max(0, (0.5 - p.y) / 0.3);
    const top = Math.max(0, (p.y - 0.6) / (c.belt - 0.6));
    p.x *=
      (1 - 0.11 * end * end) *
      (1 - c.tuck * height) *
      (1 - 0.035 * low * low) *
      (1 - 0.02 * Math.min(1, top) ** 3);
    p.z *= 1 - 0.062 * u * u * Math.min(1, end);
    p.y += (0.028 + 0.02 * height) * (1 - u * u) * Math.min(1, top);
    // Leave space for the projecting lips and plates at both ends.
    p.z *= c.rails ? 0.98785 : 0.987;
    p.y -= (c.rails ? 0.061 : 0.028) * Math.min(height, 1);
    return p;
  };
  const gleam = new THREE.Color('#fff6df'),
    sky = new THREE.Color('#a0c5d9');
  function finish(g: THREE.BufferGeometry, col: string) {
    if (col === GLASS)
      k.shaded(g, col, (p, color) => {
        const t = (p.y - c.belt) / (c.roof - c.belt);
        color
          .lerp(sky, 0.09 + 0.32 * Math.max(0, t) + 0.04 * Math.sin(p.z * 4))
          .multiplyScalar(p.z < -0.92 ? 0.55 : 1);
      });
    else if (col === paint)
      k.shaded(g, col, (p, color) => {
        const crest = Math.exp(-(((p.y - c.belt + 0.04) / 0.13) ** 2));
        const hood = p.z > 1.05 && p.y > c.belt - 0.12;
        color
          .multiplyScalar(0.68 + 0.37 * Math.min(1, p.y / c.belt))
          .lerp(gleam, 0.065 + 0.22 * crest + (hood ? 0.11 : 0));
      });
    else k.put(g, col, [0, 0, 0]);
  }
  const skin = (g: THREE.BufferGeometry, col: string, crease: number) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      bend(v.fromBufferAttribute(p, i));
      p.setXYZ(i, v.x, v.y, v.z);
    }
    g.deleteAttribute('normal');
    g.deleteAttribute('uv');
    finish(mergeVertices(toCreasedNormals(mergeVertices(g, 1e-4), crease)), col);
  };
  // Centripetal spacing keeps the long shoulder from overshooting the short tail.
  function contour(points: readonly P[]) {
    const curve = new THREE.CatmullRomCurve3(points.map(([z, y]) => new THREE.Vector3(z, y, 0)));
    return curve.getPoints(3 * (points.length - 1));
  }
  /** A side view pulled across the car. */
  const pull = (points: readonly P[], width: number, arches: boolean) => {
    const s = new THREE.Shape();
    s.moveTo(points[0][0], points[0][1]);
    for (const pt of contour(points).slice(1)) s.lineTo(pt.x, pt.y);
    if (arches)
      for (const z of [c.rear, c.front]) {
        const r = c.wheel + 0.055,
          dip = Math.asin((c.wheel - c.floor) / r);
        s.lineTo(z - r * Math.cos(dip), c.floor);
        s.absarc(z, c.wheel, r, Math.PI + dip, -dip, true);
      }
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, {
      depth: width * 2 - soft * 2,
      steps: 5,
      bevelEnabled: true,
      bevelThickness: soft,
      bevelSize: soft,
      bevelOffset: -soft,
      bevelSegments: 2,
      curveSegments: 5,
    });
    // The shape's x is the car's length, its depth the width.
    g.translate(0, 0, -(width - soft));
    return g.applyMatrix4(new THREE.Matrix4().set(0, 0, -1, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1));
  };
  skin(pull(c.body, half, true), paint, 0.6);
  skin(pull(c.cabin, half * 0.965, false), paint, 0.6);
  // The dark inside of the arches and the underside.
  k.box([0, c.wheel + 0.105, 0], [c.width * 0.78, c.wheel * 1.26, c.length * 0.76], '#141516');

  /** A flat piece on both sides of the car, given in the side view. */
  const onSide = (points: readonly P[], col: string, out: number, from = half) => {
    const flat = THREE.ShapeUtils.triangulateShape(
      points.map(([z, y]) => new THREE.Vector2(z, y)),
      [],
    );
    for (const s of [-1, 1]) {
      const g = new THREE.BufferGeometry();
      const pos: number[] = [];
      for (const [z, y] of points) pos.push(s * from, y, z);
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(flat.flatMap(([a, b, d]) => (s > 0 ? [a, d, b] : [a, b, d])));
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        bend(v.fromBufferAttribute(p, i));
        p.setXYZ(i, v.x + s * out, v.y, v.z);
      }
      g.computeVertexNormals();
      finish(g, col);
    }
  };
  const strip = (z0: number, y0: number, z1: number, y1: number): P[] => [
    [z0, y0],
    [z1, y0],
    [z1, y1],
    [z0, y1],
  ];
  /** A piece across the car on a line of the side view, from `x0` to `x1`. */
  const across = (a: P, b: P, x0: number, x1: number, col: string, out: number) => {
    const n = 10,
      pos: number[] = [],
      idx: number[] = [],
      s = Math.sign(a[0]) || 1;
    for (const [q, l0, l1] of [
      [a, x0, x1],
      [b, x0, x1],
    ] as const)
      for (let i = 0; i <= n; i++) {
        bend(v.set(l0 + ((l1 - l0) * i) / n, q[1], q[0]));
        pos.push(v.x, v.y + 0.63 * out, v.z + s * 0.84 * out);
      }
    for (let i = 0; i < n; i++)
      idx.push(
        ...(s > 0
          ? [i, i + 1, i + n + 1, i + 1, i + n + 2, i + n + 1]
          : [i, i + n + 1, i + 1, i + 1, i + n + 1, i + n + 2]),
      );
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    finish(g, col);
  };

  const cab = half * 0.965;
  for (const w of c.windows) {
    onSide(w, GLASS, 0.009, cab);
    const low = w[0][1];
    const end = w.at(-1)!;
    onSide(
      [
        [w[0][0], low],
        [end[0], end[1]],
        [end[0], end[1] - 0.014],
        [w[0][0], low - 0.014],
      ],
      CHROME,
      0.012,
      cab,
    );
  }
  // The dark frame between the panes.
  for (let i = 0; i + 1 < c.windows.length; i++) {
    const z =
      i === 0
        ? (c.windows[0].at(-1)![0] + c.windows[1][0][0]) / 2
        : (c.windows[1].at(-1)![0] + c.windows[2][0][0]) / 2;
    onSide(strip(z - 0.045, c.belt + 0.07, z + 0.045, c.windows[1][1][1]), DARK, 0.004, cab);
  }
  for (const front of [true, false]) {
    const line = contour(c.cabin);
    if (!front) line.reverse();
    const path = line.slice(0, 4).map(({ x, y }): P => [x, y]);
    const point = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    path[0] = point(path[0], path[1], 0.56);
    path[3] = point(path[2], path[3], 0.85);
    const w = cab * (front ? 0.88 : 0.84);
    for (let i = 0; i < 3; i++) across(path[i], path[i + 1], -w, w, GLASS, 0.012);
    if (!front) across(point(path[2], path[3], 0.83), path[3], -0.19, 0.19, RED, 0.021);
  }
  // The front of the side skins sits a little farther out at sill height.
  const sill = c.floor + 0.14,
    backDoor = c.rear + c.wheel + 0.09;
  for (const [i, z] of c.seams.entries()) {
    const end = i === 2 ? backDoor : z;
    const mid = (end + z) / 2;
    for (const [a, y, b, h] of [
      [end, sill, mid, 0.64],
      [mid, 0.64, z, c.belt + 0.01],
    ]) {
      onSide(
        [
          [a - 0.005, y],
          [b - 0.005, h],
          [b + 0.005, h],
          [a + 0.005, y],
        ],
        '#50463f',
        0.013,
      );
    }
  }
  const start = c.seams[0] - 0.04;
  onSide(strip(backDoor, sill, start, sill + 0.012), '#50463f', 0.012);
  onSide(
    [
      [backDoor, sill + 0.09],
      [start - 0.16, sill + 0.09],
      [start - 0.33, sill + 0.135],
      [backDoor + 0.14, sill + 0.12],
    ],
    c.rails ? '#c1c5cb' : '#cdb686',
    0.013,
  );
  for (const z of c.handles) {
    const y = c.belt - 0.1;
    onSide(strip(z - 0.109, y - 0.026, z + 0.109, y + 0.024), '#554c46', 0.016);
    onSide(strip(z - 0.092, y - 0.009, z + 0.092, y + 0.016), c.rails ? CHROME : '#e2c698', 0.019);
  }
  if (c.cladding) onSide(strip(backDoor - 0.032, c.floor + 0.01, start, c.floor + 0.106), DARK, 0.012);
  const outline = contour(c.body);
  // Intersect the actual sampled contour, including the rear slope.
  function edge(y: number, front: boolean) {
    const sign = front ? 1 : -1;
    y = Math.max(y, front ? c.body[0][1] : c.body.at(-1)![1]);
    let extreme = 0;
    for (let i = 1; i < outline.length; i++) {
      const a = outline[i - 1],
        b = outline[i];
      if ((a.y - y) * (b.y - y) > 0 || a.y === b.y) continue;
      extreme = Math.max(extreme, sign * THREE.MathUtils.lerp(a.x, b.x, (y - a.y) / (b.y - a.y)));
    }
    return sign * extreme;
  }
  type XYZ = [number, number, number];
  // Draw a strip over paired bottom/top points. Choose the winding from
  // the outward direction so the left and right lamps share one profile.
  function ribbon(pairs: XYZ[][], col: string, dir: XYZ) {
    const geo = new THREE.BufferGeometry(),
      idx: number[] = [];
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pairs.flat(2), 3));
    const [a, b] = pairs[0].map((p) => new THREE.Vector3(...p));
    const flip =
      new THREE.Vector3(...pairs[1][0])
        .sub(a)
        .cross(b.sub(a))
        .dot(new THREE.Vector3(...dir)) < 0;
    for (let j = 0; j < pairs.length - 1; j++) {
      const i = 2 * j;
      idx.push(...(flip ? [i, i + 1, i + 2, i + 2, i + 1, i + 3] : [i, i + 2, i + 1, i + 2, i + 3, i + 1]));
    }
    geo.setIndex(idx);
    geo.computeVertexNormals();
    finish(geo, col);
  }
  function face(x: number, y: number, front: boolean, out: number): XYZ {
    bend(v.set(x, y, edge(y, front)));
    return [v.x, v.y, v.z + (front ? out : -out)];
  }
  function band(
    y: number,
    h: number,
    w: number,
    top: number,
    front: boolean,
    col: string,
    out: number,
    x = 0,
  ) {
    ribbon(
      Array.from({ length: 9 }, (_, i) => {
        const t = i / 4 - 1;
        return [face(x + w * t, y - h / 2, front, out), face(x + top * t, y + h / 2, front, out)];
      }),
      col,
      [0, 0, front ? 1 : -1],
    );
  }
  const g = c.grille;
  const gw = g.w / 2,
    gy = g.y,
    gh = g.h;
  // Raised surround, dark throat and separate projecting slats.
  for (const s of [-1, 1]) {
    const rim = [-0.5, 0, 0.5].map((t) => {
      const x = s * gw * (0.9 + t * 0.2),
        y = gy + gh * t;
      return [face(x, y, true, 0.018), face(x + s * 0.02, y, true, 0.038)];
    });
    ribbon(rim, CHROME, [0, 0, 1]);
  }
  band(gy, gh + 0.04, gw * 0.8 + 0.026, gw + 0.022, true, CHROME, 0.012);
  band(gy, gh, gw * 0.8, gw, true, '#17191c', 0.019);
  for (let i = 0; i < g.bars; i++) {
    const t = (i + 1) / (g.bars + 1),
      y = gy + (t - 0.5) * gh;
    const w = gw * (0.79 + 0.2 * t);
    band(y - 0.013, 0.036, w, w, true, '#505158', 0.027);
    band(y, 0.019, w, w, true, CHROME, 0.036);
  }
  band(c.floor + 0.174, 0.12, 0.54, 0.48, true, DARK, 0.018);
  band(c.floor + 0.088, 0.035, 0.62, 0.65, true, c.rails ? '#575962' : '#cbb792', 0.017);
  for (const s of [-1, 1]) {
    const lamp = (front: boolean) => {
      const o = front ? c.head : c.tail,
        f = front ? 1 : -1;
      const path = (t: number, h: number, off: number): XYZ => {
        const y = o.y + h * o.h + t * (front ? 0.04 : 0.018);
        if (t <= 0.62) return face(s * THREE.MathUtils.lerp(o.from, half - 0.051, t / 0.62), y, front, off);
        const side = (t - 0.62) / 0.38;
        const z = edge(y, front) - f * (0.041 + side * o.wrap);
        bend(v.set(s * half, y, z));
        return [v.x + s * off, v.y, v.z + f * off * (1 - side)];
      };
      const layer = (stops: number[][], col: string, off: number) =>
        ribbon(
          stops.map(([t, lo, hi]) => [path(t, lo, off), path(t, hi, off)]),
          col,
          [s, 0, f],
        );
      layer(
        [
          [0, -0.26, 0.24],
          [0.36, -0.52, 0.5],
          [0.62, -0.49, 0.51],
          [0.69, -0.44, 0.47],
          [1, 0.1, 0.33],
        ],
        front ? '#3f4142' : '#741b21',
        0.016,
      );
      layer(
        [
          [0.04, -0.21, 0.2],
          [0.36, -0.43, 0.41],
          [0.62, -0.38, 0.43],
          [0.69, -0.32, 0.4],
          [0.95, 0.11, 0.27],
        ],
        front ? '#e0ddd5' : RED,
        0.024,
      );
      layer(
        [
          [0.14, -0.12, 0.02],
          [0.39, -0.2, 0.05],
          [0.6, -0.16, 0.07],
        ],
        front ? '#fff5c9' : '#fcd3be',
        0.034,
      );
      layer(
        [
          [0.54, -0.29, 0.33],
          [0.62, -0.34, 0.36],
          [0.71, -0.21, 0.31],
          [0.9, 0.1, 0.24],
        ],
        front ? '#e9983c' : '#ed4e42',
        0.031,
      );
    };
    lamp(true);
    lamp(false);
    for (const front of [true, false]) {
      const spec = front ? c.head : c.tail;
      const x = s * (spec.from + 0.104),
        y = spec.y;
      const center = face(x, y, front, 0.04);
      k.ball(center, 0.041, front ? '#faf4e6' : '#ff6b55', [1.34, 1, 0.28], 8);
    }
    const x = s * (half - 0.256);
    band(c.floor + 0.223, 0.116, 0.09, 0.114, true, DARK, 0.016, x);
    band(c.floor + 0.212, 0.037, 0.065, 0.067, true, LAMP, 0.026, x);
    band(c.floor + 0.185, 0.044, 0.103, 0.11, false, RED, 0.018, x);
    // A small shadow and highlight around the wheel openings.
    for (const axle of [c.front, c.rear]) {
      const arch = Array.from({ length: 15 }, (_, i) => {
        const a = (i * Math.PI) / 14;
        return [0.047, 0.074].map((delta) => {
          const r = c.wheel + delta;
          bend(v.set(s * half, c.wheel + Math.sin(a) * r, axle + r * Math.cos(a)));
          return [v.x + s * 0.009, v.y, v.z] as XYZ;
        });
      });
      ribbon(arch, c.rails ? '#484748' : '#846745', [s, 0, 0]);
    }
    const mz = c.windows[0][0][0] - 0.08;
    k.box([s * (half - 0.02), c.belt + 0.081, mz], [0.15, 0.047, 0.065], DARK);
    k.soft([s * (half + 0.065), c.belt + 0.124, mz], [0.18, 0.122, 0.114], 0.038, paint);
    k.box([s * (half + 0.065), c.belt + 0.124, mz - 0.056], [0.145, 0.085, 0.005], '#849cae');
    if (c.rails) {
      const x = s * 0.65;
      k.rod([x, 1.732, 0.1], [x, 1.735, -1.78], 0.014, 0.014, DARK, 6);
      k.rod([x, 1.748, 0.1], [x, 1.752, -1.78], 0.018, 0.018, CHROME, 6);
      for (const z of [0.09, -1.77]) {
        const tilt = z > 0 ? 0.34 : -0.34;
        k.box([x, 1.701, z], [0.076, 0.079, 0.19], DARK, [tilt, 0, 0]);
      }
    }
  }
  for (const front of [true, false]) {
    const y = front ? c.floor + 0.247 : c.tail.y - 0.116;
    // Back each plate against the panel, including at grazing angles.
    const sign = front ? 1 : -1;
    const [, py, pz] = face(0, y, front, 0);
    k.box([0, py, pz - sign * 0.022], [0.38, 0.173, 0.098], DARK);
    k.box([0, py, pz + sign * 0.03], [0.352, 0.147, 0.008], '#f1e7d5');
  }
  band(c.tail.y + 0.012, 0.032, 0.4, 0.395, false, CHROME, 0.025);
  band(c.floor + 0.172, 0.09, 0.57, 0.63, false, DARK, 0.021);
  band(c.floor + 0.183, 0.025, 0.48, 0.49, false, '#96938d', 0.028);
  for (const z of [c.front, c.rear])
    for (const s of [-1, 1]) {
      const x = s * (half - 0.132),
        r = c.wheel,
        side: XYZ = [0, 0, Math.PI / 2];
      k.cyl([x, r, z], r, r, 0.198, RUBBER, 20, side);
      const radial = (a: number, d: number, out: number): XYZ => [
        x + s * out,
        r + Math.cos(a) * r * d,
        z + Math.sin(a) * r * d,
      ];
      const circle = (d: number, e: number, inset: number, out: number, col: string) => {
        ribbon(
          Array.from({ length: 21 }, (_, i) => {
            const a = (i * Math.PI) / 10;
            return [radial(a, d, inset), radial(a, e, out)];
          }),
          col,
          [s, 0, 0],
        );
      };
      circle(1, 0.86, 0.099, 0.112, '#343336');
      circle(0.86, 0.697, 0.112, 0.112, RUBBER);
      circle(0.697, 0.628, 0.112, 0.107, CHROME);
      k.cyl([x + s * 0.101, r, z], r * 0.63, r * 0.63, 0.005, '#3b3e44', 20, side);
      const spokes = c.rails ? 10 : 12;
      for (let i = 0; i < spokes; i++) {
        const a = (2 * Math.PI * i) / spokes + (c.rails ? (i % 2 ? 0.13 : -0.13) : 0);
        ribbon(
          [
            [radial(a - 0.2, 0.14, 0.117), radial(a + 0.2, 0.14, 0.117)],
            [radial(a - 0.078, 0.65, 0.111), radial(a + 0.078, 0.65, 0.111)],
          ],
          CHROME,
          [s, 0, 0],
        );
      }
      k.cyl([x + s * 0.115, r, z], r * 0.19, r * 0.19, 0.022, '#9a9ca1', 10, side);
      k.cyl([x + s * 0.128, r, z], r * 0.104, r * 0.104, 0.008, CHROME, 8, side);
    }
}
