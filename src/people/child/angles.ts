import * as T from 'three/webgpu';
import type { Expression } from './face';
import { fade, type Point } from './pattern';

// The approved drawing changes its construction with the viewing angle. The
// ear and the bow turn toward the reader and both eyes stay whole. A key holds
// what the drawing shows at one angle, in pixels of its 640 square crop.
type Dot = [x: number, y: number];
export interface AngleKey {
  hideBow?: boolean;
  yaw: number;
  pitch: number;
  tilt: number;
  frame: { top: number; size: number; pan: number };
  marks: Record<string, Dot>;
  lift: number;
  jaw: Dot[];
  crown: Dot[];
  ears: Record<'L' | 'R', [x: number, y: number, w: number, h: number, turn: number]>;
  bow: [x: number, y: number, w: number, h: number, turn: number];
  /** The loose lock beside the face: its line and its fullness. */
  lock: { path: Dot[]; full: number };
}
export interface Parts {
  marks: Record<string, Point>;
  bow: { at: Point; turn: number };
}

function hull(points: Dot[]) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: Dot[]) => {
    const out: Dot[] = [];
    for (const q of list) {
      while (out.length > 1) {
        const [a, b] = out.slice(-2);
        if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 0) break;
        out.pop();
      }
      out.push(q);
    }
    return out.slice(0, -1);
  };
  return [...half(p), ...half(p.reverse())];
}
function cast(ring: Dot[], c: Dot, d: Dot): Dot {
  let far = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      b = ring[(i + 1) % ring.length];
    const ex = b[0] - a[0],
      ey = b[1] - a[1],
      det = d[0] * ey - d[1] * ex;
    if (Math.abs(det) < 1e-9) continue;
    const ax = a[0] - c[0],
      ay = a[1] - c[1];
    const t = (ax * ey - ay * ex) / det,
      s = (ax * d[1] - ay * d[0]) / det;
    if (s >= -1e-6 && s <= 1 + 1e-6) far = Math.max(far, t);
  }
  return [c[0] + d[0] * far, c[1] + d[1] * far];
}
function solve(m: number[][], b: number[][]) {
  const n = m.length;
  for (let i = 0; i < n; i++) {
    let p = i;
    for (let j = i + 1; j < n; j++) if (Math.abs(m[j][i]) > Math.abs(m[p][i])) p = j;
    [m[i], m[p]] = [m[p], m[i]];
    [b[i], b[p]] = [b[p], b[i]];
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const f = m[j][i] / m[i][i];
      if (!f) continue;
      for (let k = i; k < n; k++) m[j][k] -= f * m[i][k];
      for (let k = 0; k < 2; k++) b[j][k] -= f * b[i][k];
    }
  }
  return b.map((r, i) => r.map((v) => v / m[i][i]));
}
// A smooth plane warp that carries every mark onto its place in the drawing.
function warp(from: Dot[], to: Dot[]) {
  const n = from.length;
  const phi = (a: Dot, b: Dot) => {
    const q = (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2;
    return q < 1e-9 ? 0 : 0.5 * q * Math.log(q);
  };
  const m = Array.from({ length: n + 3 }, (_, i) =>
    Array.from({ length: n + 3 }, (_, j) => {
      if (i < n && j < n) return phi(from[i], from[j]) + (i === j ? 90 : 0);
      const [k, l] = i < n ? [i, j - n] : [j, i - n];
      return k >= n ? 0 : [1, ...from[k]][l];
    }),
  );
  const w = solve(m, [...to.map((p, i) => [p[0] - from[i][0], p[1] - from[i][1]]), [0, 0], [0, 0], [0, 0]]);
  return (p: Dot): Dot => {
    const out: Dot = [0, 0];
    for (let k = 0; k < 2; k++) {
      out[k] = w[n][k] + w[n + 1][k] * p[0] + w[n + 2][k] * p[1];
      for (let i = 0; i < n; i++) out[k] += w[i][k] * phi(p, from[i]);
    }
    return out;
  };
}

/** Moves the head in the picture plane of one key. Depth order stays as built. */
export function shapeForAngle(geometries: T.BufferGeometry[], parts: Parts, key: AngleKey, pivot: T.Vector3) {
  const turn = new T.Matrix4()
    .makeRotationY(key.yaw)
    .multiply(new T.Matrix4().makeTranslation(pivot))
    .multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(key.pitch, 0, key.tilt)))
    .multiply(new T.Matrix4().makeTranslation(pivot.clone().negate()));
  const back = turn.clone().invert();
  const turnMm = turn.clone().setPosition(new T.Vector3().setFromMatrixPosition(turn).multiplyScalar(1000));
  const mm = key.frame.size / 0.64;
  const paper = ([x, y]: Dot): Dot => [
    x * mm - (key.frame.size / 2 + key.frame.pan) * 1000,
    key.frame.top * 1000 - y * mm,
  ];
  const v = new T.Vector3();
  const see = (p: Point) =>
    v
      .set(...p)
      .multiplyScalar(0.001)
      .applyMatrix4(turn)
      .multiplyScalar(1000);
  const flat = (p: Point): Dot => {
    see(p);
    return [v.x, v.y];
  };
  const from: Dot[] = [],
    to: Dot[] = [];
  const middle = (list: Dot[]): Dot => [
    list.reduce((s, p) => s + p[0], 0) / list.length,
    list.reduce((s, p) => s + p[1], 0) / list.length,
  ];
  // Keep the mouth of the actual expression. The smile reference is
  // only applicable to the open jaw and the little O to the notice pose.
  for (const [name, dot] of Object.entries(key.marks)) {
    if (
      name.startsWith('mouth') &&
      Math.abs(
        parts.marks.mouthL[0] - parts.marks.mouthR[0] - Math.abs(key.marks.mouthL[0] - key.marks.mouthR[0]) * mm,
      ) > 18
    )
      continue;
    from.push(flat(parts.marks[name]));
    to.push(paper(dot));
  }
  const c0 = middle(from),
    c1 = middle(to);
  const cloud = (role: string) =>
    geometries.flatMap((g) => {
      const names = g.userData.parts as string[],
        p = g.attributes.position;
      return names.flatMap((n, i): Dot[] =>
        n === role ? [flat([p.getX(i) * 1000, p.getY(i) * 1000, p.getZ(i) * 1000])] : [],
      );
    });
  for (const [role, dots] of [
    ['skull', key.jaw],
    ['crown', key.crown],
  ] as const) {
    const ring = hull(cloud(role));
    for (const dot of dots) {
      const q = paper(dot);
      from.push(cast(ring, c0, [q[0] - c1[0], q[1] - c1[1]]));
      to.push(q);
    }
  }
  const shift = warp(from, to);
  // The ears are placed as whole pieces.
  const ear = (side: 'L' | 'R') => {
    const points = cloud('ear' + side);
    const [x, y, w, h, a] = key.ears[side];
    const xs = points.map((p) => p[0]),
      ys = points.map((p) => p[1]);
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const goal = paper([x, y]),
      sx = (w * mm) / (x1 - x0),
      sy = (h * mm) / (y1 - y0);
    return (p: Dot): Dot => {
      const u = (p[0] - (x0 + x1) / 2) * sx,
        t = (p[1] - (y0 + y1) / 2) * sy;
      return [goal[0] + u * Math.cos(a) - t * Math.sin(a), goal[1] + u * Math.sin(a) + t * Math.cos(a)];
    };
  };
  const ears = { earL: ear('L'), earR: ear('R') };
  const goal = paper([key.bow[0], key.bow[1]]);
  const { at, turn: angle } = parts.bow;
  let ribbonDepth = -Infinity;
  const moved: { g: T.BufferGeometry; i: number; q: T.Vector3 }[] = [];
  const bows: typeof moved = [];
  for (const g of geometries) {
    const p = g.attributes.position,
      names = g.userData.parts as string[];
    for (let i = 0; i < p.count; i++) {
      const name = names[i];
      if (!name) continue;
      const q = new T.Vector3().fromBufferAttribute(p, i).multiplyScalar(1000);
      if (name === 'lock') continue;
      if (name === 'bow' && key.hideBow) {
        // Seat the ribbon closer to the far temple. It disappears by
        // occlusion as the part comes forward.
        q.x += 14;
        q.z -= 14;
        moved.push({ g, i, q: q.applyMatrix4(turnMm) });
        continue;
      }
      if (name === 'bow' && !key.hideBow) {
        const x = q.x - at[0],
          z = q.z - at[2];
        q.set(x * Math.cos(angle) - z * Math.sin(angle), q.y - at[1], x * Math.sin(angle) + z * Math.cos(angle));
        bows.push({ g, i, q });
        continue;
      }
      // A profile has very little separation between projected features.
      // Keep its far eye inside the cheek and retain the underlying curvature.
      const profile = Math.abs(key.yaw) > 1;
      const share =
        name === 'long'
          ? fade(q.y, 930, 1085)
          : profile && (name === 'face' || name === 'skull')
            ? key.hideBow
              ? 0.18
              : 0.55
            : 1;
      see(q.toArray());
      // Let the far ear present the same shallow bowl as the near ear in front.
      if (key === front && name === 'earL') {
        const x = v.x - 104,
          z = v.z;
        v.x = 104 + x * Math.cos(0.94) - z * Math.sin(0.94);
        v.z = z * Math.cos(0.94) + x * Math.sin(0.94);
      }
      const place: Dot = [v.x, v.y];
      let next: Dot;
      if (name === 'earL' || name === 'earR') next = ears[name](place);
      else {
        const d = shift(place);
        const limit = profile ? 16 : 34;
        const scale = Math.min(1, limit / Math.max(0.001, Math.hypot(...d)));
        d[0] *= scale;
        d[1] *= scale;
        next = [place[0] + d[0] * share, place[1] + d[1] * share];
      }
      q.set(next[0], next[1], v.z + (name.startsWith('ear') ? key.lift : 0));
      if (Math.hypot(q.x - goal[0], q.y - goal[1]) < 34) ribbonDepth = Math.max(ribbonDepth, q.z);
      moved.push({ g, i, q });
    }
  }
  // Redraw the lock along the line of this view, at its own depth.
  const guide = new T.CatmullRomCurve3(
    key.lock.path.map((dot) => new T.Vector3(...paper(dot), 0)),
    false,
    'centripetal',
  );
  for (const g of geometries) {
    const names = g.userData.parts as string[],
      p = g.attributes.position;
    const patch = g.userData.patches.find((c: { base: number }) => names[c.base] === 'lock');
    if (!patch) continue;
    const { base, cols, rows } = patch;
    for (let j = 0; j <= rows; j++) {
      const ring = Array.from({ length: cols }, (_, i) =>
        new T.Vector3()
          .fromBufferAttribute(p, base + j * cols + i)
          .multiplyScalar(1000)
          .applyMatrix4(turnMm),
      );
      const c = ring.reduce((s, q) => s.add(q), new T.Vector3()).divideScalar(cols);
      const r = Math.max(...ring.map((q) => q.distanceTo(c))) * key.lock.full;
      // Place the attached section against the temple, freeing just the curled tip.
      if (key === front) c.z -= 57 * fade(j / rows, 0, 0.31) * (1 - 0.74 * fade(j / rows, 0.58, 0.93));
      const o = guide.getPoint(j / rows),
        t = guide.getTangent(j / rows);
      for (let i = 0; i < cols; i++) {
        const a = (i / cols) * Math.PI * 2;
        moved.push({
          g,
          i: base + j * cols + i,
          q: new T.Vector3(o.x - t.y * r * Math.cos(a), o.y + t.x * r * Math.cos(a), c.z + r * Math.sin(a)),
        });
      }
    }
  }
  const [, , w, h, tip] = key.bow;
  if (bows.length && !Number.isFinite(ribbonDepth)) throw Error('Invalid bow position');
  for (const item of bows) {
    const { q } = item,
      x = (q.x * w * mm) / (108 * 0.69),
      y = (q.y * h * mm) / (62 * 0.69);
    q.set(
      goal[0] + x * Math.cos(tip) - y * Math.sin(tip),
      goal[1] + x * Math.sin(tip) + y * Math.cos(tip),
      ribbonDepth + 5 + q.z,
    );
    moved.push(item);
  }
  for (const { g, i, q } of moved) {
    q.multiplyScalar(0.001).applyMatrix4(back);
    g.attributes.position.setXYZ(i, q.x, q.y, q.z);
  }
  for (const g of geometries) g.attributes.position.needsUpdate = true;
}

const front: AngleKey = {
  yaw: 0.1,
  pitch: 0,
  tilt: 0,
  frame: { top: 1.317, size: 0.394, pan: 0 },
  marks: {
    outR: [192, 365],
    inR: [275, 368],
    topR: [234, 335],
    lowR: [237, 392],
    inL: [381, 371],
    outL: [456, 360],
    topL: [419, 330],
    lowL: [413, 390],
    brow1R: [198, 317],
    brow2R: [236, 291],
    brow3R: [282, 301],
    brow3L: [380, 301],
    brow2L: [419, 281],
    brow1L: [464, 304],
    nose: [337, 408],
    mouthR: [274, 456],
    mouthL: [386, 454],
    mouthM: [331, 472],
  },
  lift: 6,
  lock: {
    path: [
      [492, 150],
      [516, 226],
      [529, 299],
      [539, 373],
      [538, 431],
      [525, 482],
      [534, 529],
      [557, 547],
      [576, 524],
    ],
    full: 1.5,
  },
  jaw: [
    [477, 282],
    [479, 358],
    [475, 416],
    [458, 474],
    [416, 515],
    [378, 538],
    [330, 547],
    [275, 538],
    [230, 512],
    [192, 477],
    [173, 422],
    [165, 358],
  ],
  crown: [
    [275, 53],
    [230, 58],
    [179, 74],
    [138, 100],
    [102, 138],
    [74, 176],
    [54, 214],
    [31, 288],
    [320, 59],
    [371, 83],
    [400, 113],
    [448, 122],
    [486, 150],
    [518, 198],
    [538, 250],
    [546, 301],
  ],
  ears: { R: [151, 426, 66, 81, 0.24], L: [487, 413, 55, 81, -0.12] },
  bow: [148, 234, 104, 66, 0.04],
};
const side: AngleKey = {
  yaw: Math.PI / 2,
  pitch: 0,
  tilt: 0,
  frame: { top: 1.307, size: 0.394, pan: -0.003 },
  marks: {
    outR: [445, 336],
    topR: [480, 315],
    lowR: [480, 374],
    brow1R: [434, 299],
    brow2R: [478, 264],
    brow3R: [511, 279],
    nose: [546, 400],
  },
  lift: 24,
  lock: {
    path: [
      [380, 250],
      [382, 270],
      [384, 300],
      [384, 330],
      [384, 340],
      [384, 350],
    ],
    full: 0.5,
  },
  jaw: [
    [528, 256],
    [530, 282],
    [517, 339],
    [536, 422],
    [541, 442],
    [531, 458],
    [528, 477],
    [517, 493],
    [505, 512],
    [480, 524],
    [442, 527],
    [390, 516],
  ],
  crown: [
    [250, 54],
    [200, 62],
    [150, 82],
    [110, 108],
    [80, 140],
    [55, 178],
    [36, 220],
    [330, 66],
    [390, 74],
    [441, 107],
    [486, 111],
    [518, 134],
    [537, 180],
  ],
  ears: { R: [317, 408, 76, 86, 0], L: [360, 408, 20, 20, 0] },
  bow: [315, 237, 124, 77, -0.05],
};
const up: AngleKey = {
  yaw: 0.36,
  pitch: -0.2,
  tilt: 0.27,
  frame: { top: 1.281, size: 0.411, pan: 0.032 },
  marks: {
    outR: [261, 301],
    inR: [347, 291],
    topR: [307, 257],
    lowR: [300, 315],
    inL: [429, 246],
    outL: [479, 234],
    topL: [456, 206],
    lowL: [447, 267],
    brow1R: [254, 252],
    brow2R: [288, 212],
    brow3R: [328, 216],
    brow3L: [411, 182],
    brow2L: [435, 160],
    brow1L: [466, 173],
    nose: [424, 300],
    mouthR: [417, 368],
    mouthL: [449, 349],
    mouthM: [434, 359],
  },
  lift: 0,
  lock: {
    path: [
      [500, 150],
      [532, 222],
      [578, 265],
      [593, 322],
      [565, 374],
      [561, 402],
      [586, 417],
      [599, 405],
      [596, 389],
    ],
    full: 1,
  },
  jaw: [
    [490, 198],
    [496, 243],
    [512, 275],
    [518, 320],
    [509, 371],
    [480, 416],
    [442, 436],
    [397, 443],
    [346, 438],
    [301, 426],
    [256, 403],
  ],
  crown: [
    [237, 22],
    [186, 29],
    [115, 64],
    [64, 109],
    [38, 147],
    [22, 192],
    [18, 230],
    [288, 31],
    [320, 29],
    [358, 40],
    [389, 62],
    [416, 64],
    [448, 72],
    [499, 128],
    [515, 166],
    [521, 198],
  ],
  ears: { R: [205, 392, 89, 77, 0], L: [480, 300, 14, 20, 0] },
  bow: [152, 179, 102, 61, 0.05],
};
const smile: AngleKey = {
  ...up,
  yaw: 0.31,
  pitch: -0.19,
  tilt: 0.18,
  frame: { top: 1.291, size: 0.409, pan: 0.033 },
  marks: {
    outR: [256, 306],
    inR: [342, 298],
    topR: [301, 261],
    lowR: [301, 315],
    inL: [437, 264],
    outL: [498, 246],
    topL: [470, 227],
    lowL: [461, 280],
    brow1R: [246, 256],
    brow2R: [285, 206],
    brow3R: [328, 211],
    brow3L: [420, 193],
    brow2L: [454, 168],
    brow1L: [492, 195],
    nose: [424, 312],
    mouthR: [334, 382],
    mouthL: [475, 347],
    mouthM: [406, 368],
    mouthB: [416, 427],
  },
  lift: 0,
  lock: {
    path: [
      [536, 200],
      [562, 294],
      [600, 327],
      [609, 368],
      [582, 407],
      [574, 439],
      [596, 458],
      [612, 447],
      [609, 433],
    ],
    full: 1,
  },
  jaw: [
    [509, 205],
    [512, 250],
    [531, 301],
    [538, 352],
    [528, 397],
    [499, 442],
    [461, 470],
    [410, 480],
    [358, 475],
    [314, 464],
    [275, 442],
    [246, 419],
  ],
  crown: [
    [262, 20],
    [198, 32],
    [147, 58],
    [102, 96],
    [70, 141],
    [51, 192],
    [46, 237],
    [307, 27],
    [358, 32],
    [397, 48],
    [419, 66],
    [448, 67],
    [474, 75],
    [512, 106],
    [531, 128],
    [549, 166],
    [557, 198],
  ],
  ears: { R: [198, 394, 94, 84, 0], L: [500, 310, 14, 20, 0] },
  bow: [168, 172, 106, 62, 0.02],
};

// The part, loose curl and ribbon stay on the same physical sides. Here
// the near ear sits under the part, and the ribbon retreats behind the head.
const reverse: AngleKey = {
  yaw: -Math.PI / 2,
  pitch: 0,
  tilt: 0,
  hideBow: true,
  frame: { top: 1.307, size: 0.394, pan: 0.003 },
  marks: {
    outL: [194, 339],
    topL: [158, 317],
    lowL: [161, 372],
    brow1L: [212, 301],
    brow2L: [167, 270],
    brow3L: [134, 276],
    nose: [96, 400],
  },
  lift: 17,
  ears: { L: [321, 410, 73, 88, 0.04], R: [276, 393, 19, 19, 0] },
  bow: [300, 245, 60, 38, 0],
  lock: {
    path: [
      [216, 222],
      [235, 273],
      [260, 326],
      [269, 397],
      [245, 449],
      [240, 482],
      [262, 501],
      [280, 487],
      [275, 474],
    ],
    full: 1.16,
  },
  jaw: [
    [115, 262],
    [111, 286],
    [121, 342],
    [103, 420],
    [102, 440],
    [111, 462],
    [119, 492],
    [133, 514],
    [162, 524],
    [210, 527],
    [254, 516],
  ],
  crown: [
    [97, 226],
    [103, 169],
    [141, 125],
    [198, 94],
    [230, 65],
    [283, 55],
    [347, 56],
    [405, 69],
    [467, 85],
    [514, 113],
    [570, 169],
    [592, 221],
  ],
};
const reverseUp: AngleKey = {
  yaw: -0.36,
  pitch: -0.2,
  tilt: -0.27,
  hideBow: true,
  frame: { top: 1.281, size: 0.411, pan: -0.032 },
  marks: {
    outL: [384, 300],
    inL: [294, 291],
    topL: [337, 259],
    lowL: [339, 317],
    inR: [214, 248],
    outR: [159, 238],
    topR: [184, 209],
    lowR: [192, 270],
    brow1L: [389, 247],
    brow2L: [351, 208],
    brow3L: [314, 214],
    brow3R: [229, 184],
    brow2R: [203, 163],
    brow1R: [175, 178],
    nose: [216, 300],
  },
  lift: 5,
  ears: { L: [431, 388, 67, 76, -0.15], R: [153, 298, 15, 22, 0] },
  bow: [103, 137, 29, 36, -0.22],
  lock: {
    path: [
      [459, 184],
      [461, 258],
      [432, 320],
      [394, 392],
      [421, 440],
      [461, 455],
      [477, 491],
      [460, 512],
      [443, 497],
    ],
    full: 1.23,
  },
  jaw: [
    [150, 211],
    [144, 242],
    [130, 283],
    [125, 324],
    [134, 369],
    [163, 415],
    [202, 437],
    [242, 442],
    [301, 437],
    [346, 424],
    [387, 402],
  ],
  crown: [
    [110, 184],
    [120, 126],
    [173, 80],
    [201, 62],
    [255, 41],
    [304, 32],
    [362, 23],
    [420, 32],
    [480, 59],
    [534, 92],
    [584, 155],
    [608, 220],
  ],
};
export function keysFor(expression: Expression) {
  return [front, side, reverse, expression === 'smile' ? smile : up, reverseUp];
}
