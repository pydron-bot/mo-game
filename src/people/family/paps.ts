import * as T from 'three/webgpu';
import { setWorldQuat } from 'fresnel-engine/characters';
import { reachTo } from './reach';
import { Pattern, type Point } from '../child/pattern';

import type { ChildRig } from '../child/skeleton';

export function silver(g: Pattern) {
  g.part = 'hair';
  g.ink = 'hair';
  g.loft(
    'head',
    0xbdb1ac,
    [
      [1624, 0.5, 0.5, 0, -2],
      [1622, 5, 14],
      [1611, 64, 69],
      [1598, 89, 94, 0, -6],
      [1583, 101, 108, 0, -7],
      [1564, 104, 99, 0, -23],
      [1518, 106, 100, 0, -28],
      [1488, 103, 94, 0, -39],
      [1460, 100, 92, 0, -41],
      [1436, 94, 79, 0, -49],
      [1410, 80, 57, 0, -62],
      [1387, 50, 29, 0, -63],
      [1378, 1, 1, 0, -76],
    ],
    g.close ? 28 : 16,
  );
  for (const s of [-1, 1]) {
    g.loft(
      'head',
      0xb4aaa6,
      [
        [1578, 13, 51, s * 83, 22],
        [1547, 17, 66, s * 90, 15],
        [1489, 10, 50, s * 97, 13],
        [1444, 4, 9, s * 97, 51],
      ],
      12,
    );
  }
  const sweep = (path: Point[], width: number, color: number) => {
    const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
    const steps = g.close ? 16 : 8;
    const frames = curve.computeFrenetFrames(steps, false);
    const surface = (u: number, v: number, i: number, j: number): Point => {
      const a = Math.PI * 2 * u;
      const p = curve.getPoint(v);
      const r = width * (0.12 + 0.88 * Math.sin(Math.PI * v) ** 0.58);
      return p
        .addScaledVector(frames.binormals[j], Math.cos(a) * r)
        .addScaledVector(frames.normals[j], 0.81 * r * Math.sin(a))
        .toArray();
    };
    g.surface(g.close ? 14 : 8, steps, 'head', color, surface, true);
  };
  sweep(
    [
      [50, 1583, 67],
      [30, 1615, 91],
      [-42, 1606, 101],
      [-95, 1580, 71],
      [-113, 1582, 46],
    ],
    24,
    0xd4c7bf,
  );
  sweep(
    [
      [46, 1582, 73],
      [10, 1610, 52],
      [-75, 1596, 65],
      [-99, 1547, 8],
      [-100, 1507, -32],
    ],
    22,
    0xcfc6c2,
  );
  sweep(
    [
      [41, 1585, 66],
      [76, 1580, 63],
      [96, 1547, 36],
      [87, 1486, -39],
    ],
    16,
    0xbdb4ae,
  );
  // The cropped back is one surface, with the grain in its vertex colors.
  g.ink = undefined;
}

// Draw on the same rings as the face, tapering the lower edge around
// the chin. The profile and upward keys displace this skin and the jaw together.
export function beard(g: Pattern, skinAt: (x: number, y: number, z: number) => Point) {
  g.part = 'whiskers';
  const chin = (u: number, v: number, off: number) => {
    const x = 2 * u - 1;
    return skinAt(x * (45 - 27 * v * v), 1372 - 26 * v + 6 * x * x * v, off + 4 * Math.sin(v * Math.PI));
  };
  const grey = 0xded2c9;
  g.surface(g.close ? 22 : 12, 6, 'head', grey, (u, v) => chin(u, v, 3));
  for (const side of [-1, 1]) {
    // Two tapered halves curl down from the philtrum, on the same skin
    // as the goatee. Fan the strokes out toward the corners of the smile.
    const lip = (u: number, v: number, off: number) => {
      const t = u + 0.09 * (1 - v) * Math.sin(Math.PI * u);
      const y = 1411 + 3 * t + (v - 0.5) * (10 + 3 * Math.sin(Math.PI * t)) * (1 - t ** 5);
      return skinAt(side * (0.3 + 44 * t), y, off + 1.8 * Math.sin(v * Math.PI));
    };
    g.surface(g.close ? 14 : 8, 4, 'head', grey, (u, v) => lip(u, v, 4));
    const n = g.close ? 9 : 5;
    for (let k = 1; k < n; k++) {
      g.surface(1, 4, 'head', k % 2 ? 0xb2a49c : 0xf1e4db, (a, v) =>
        lip((k + (a - 0.5) * 0.23 * Math.sin(v * Math.PI)) / n, v, 4.9),
      );
    }
  }
  if (g.close)
    for (let i = 1; i < 11; i++) {
      g.surface(1, 6, 'head', 0xb9ada4, (u, v) =>
        chin(i / 11 + 0.012 * u + 0.013 * Math.sin(v * Math.PI), v, 3.7),
      );
    }
}

export function artProps() {
  const g = new Pattern(false),
    pen = new Pattern(false);
  const slab = (w: number, h: number, d: number, y: number, c: number) => {
    g.surface(4, 1, 'root', c, (u, v, i) => [i === 0 || i === 3 ? -w : w, y - v * h, i < 2 ? -d : d], true);
    g.surface(1, 1, 'root', c, (u, v) => [w * (2 * u - 1), y, d * (2 * v - 1)]);
  };
  slab(328, 34, 201, 0, 0xa5664b);
  slab(143, 2, 109, 3, 0xfff3d7);
  for (const s of [-1, 1])
    for (const d of [-1, 1])
      g.stroke(
        'root',
        0x754639,
        [
          [s * 272, -31, d * 146],
          [s * 288, -740, d * 163],
        ],
        21,
        16,
        6,
      );
  for (const s of [-1, 1])
    g.stroke(
      'root',
      0x487e76,
      [
        [s * 97, 5, 50],
        [s * 64, 5, 74],
        [s * 42, 5, 48],
        [0, 5, 56],
      ],
      2,
      2,
      4,
    );
  for (let i = 0; i < 5; i++)
    g.stroke(
      'root',
      0xe6a433,
      [
        [-75, 5, -20 + i * 7],
        [-6, 5, -18 + i * 7],
      ],
      3,
      2,
      4,
    );
  pen.loft(
    'root',
    0xf5ae31,
    [
      [137, 8, 8],
      [24, 8, 8],
      [6, 4, 4],
      [0, 1, 1],
    ],
    8,
  );
  pen.loft(
    'root',
    0xc94b41,
    [
      [149, 7, 7],
      [137, 8, 8],
    ],
    8,
  );
  return [g.geometry(), pen.geometry()];
}

export function personal(
  actor: ChildRig,
  group: T.Group,
  t: number,
  sign: boolean,
  props: T.Mesh[],
  height: number,
) {
  const b = actor.bones,
    phase = (2 * Math.PI * t) / 3.5,
    pulse = 0.5 - 0.5 * Math.cos(phase);
  b.chest.rotation.x = sign ? 0 : 0.3;
  b.head.rotation.set(sign ? -0.05 : 0.48, sign ? -0.15 : -0.11, -0.081 * pulse);
  group.updateMatrixWorld(true);
  const [table, pen] = props;
  table.position.set(0, height / group.scale.y, 0.374);
  // Furniture keeps its real size beside a person of any height.
  table.scale.setScalar(1 / group.scale.y);
  pen.position
    .copy(table.position)
    .add(new T.Vector3(-0.045 + 0.031 * Math.sin(phase * 7), 0.006, 0.014 - 0.033 * Math.cos(phase)));
  pen.rotation.z = 0.44;
  for (const s of [-1, 1]) {
    if (sign && s > 0) continue;
    const k = s > 0 ? 'L' : 'R';
    const dest = sign
      ? new T.Vector3(-0.31, 1.28 + 0.044 * pulse, 0.19)
      : s > 0
        ? table.position.clone().add(new T.Vector3(0.16, 0.052, -0.053))
        : pen.position.clone().add(new T.Vector3(-0.073, 0.075, -0.024));
    const pole = new T.Vector3(s * 0.79, -1, -0.66).transformDirection(group.matrixWorld);
    reachTo(b[`upperArm${k}`], b[`lowerArm${k}`], b[`hand${k}`], dest.applyMatrix4(group.matrixWorld), pole);
    const q = sign
      ? new T.Quaternion().setFromEuler(new T.Euler(Math.PI, -1.57, 0.11 * Math.sin(phase), 'YXZ'))
      : new T.Quaternion().setFromEuler(new T.Euler(-0.85, 0, -s * 0.81));
    setWorldQuat(b[`hand${k}`], q.premultiply(group.getWorldQuaternion(new T.Quaternion())));
  }
  if (sign) {
    b.indexR.rotation.set(-0.15, 0, 0);
    b.pinkyR.rotation.set(0.28, 0, 0);
    b.thumbR.rotation.set(-0.89, -0.51, -0.15);
    b.ringR.rotation.z = b.middleR.rotation.z = 1.99;
  } else {
    b.ringR.rotation.z = b.middleR.rotation.z = 0.86;
    b.indexR.rotation.z = 0.51;
  }
  group.updateMatrixWorld(true);
}
