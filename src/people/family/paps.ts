import * as T from 'three/webgpu';
import { setWorldQuat, solveTwoBone } from 'fresnel-engine/characters';
import { Pattern, type Point } from '../child/pattern';

import type { ChildRig } from '../child/skeleton';

export function silver(g: Pattern) {
  g.part = 'hair';
  g.ink = 'hair';
  g.loft(
    'head',
    0xa59c99,
    [
      [1619, 5, 14],
      [1603, 81, 93],
      [1566, 121, 119, 0, -5],
      [1539, 114, 115, 0, -11],
      [1507, 109, 79, 0, -36],
      [1455, 113, 73, 0, -61],
      [1402, 79, 51, 0, -76],
      [1381, 52, 26, 0, -71],
      [1378, 1, 1, 0, -76],
    ],
    g.close ? 32 : 17,
  );
  for (const s of [-1, 1]) {
    g.loft(
      'head',
      0xb4aaa6,
      [
        [1559, 12, 42, s * 96, 8],
        [1535, 22, 66, s * 94, 5],
        [1489, 13, 50, s * 104, 8],
        [1450, 6, 13, s * 104, 51],
      ],
      12,
    );
  }
  const sweep = (path: Point[], width: number, color: number) => {
    const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
    const steps = g.close ? 17 : 9;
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
      [47, 1563, 54],
      [14, 1616, 92],
      [-58, 1575, 110],
      [-113, 1553, 69],
      [-111, 1517, 21],
    ],
    32,
    0xdad2cc,
  );
  sweep(
    [
      [46, 1582, 73],
      [10, 1610, 52],
      [-79, 1599, 65],
      [-110, 1547, 8],
      [-111, 1507, -32],
    ],
    30,
    0xcfc6c2,
  );
  sweep(
    [
      [42, 1575, 71],
      [81, 1587, 82],
      [106, 1551, 30],
      [117, 1498, -39],
    ],
    21,
    0xbdb4ae,
  );
  sweep(
    [
      [5, 1601, 51],
      [4, 1614, -34],
      [5, 1582, -90],
      [0, 1514, -118],
      [0, 1393, -80],
    ],
    23,
    0xc9bebb,
  );
  for (const s of [-1, 1])
    sweep(
      [
        [22 * s, 1604, 33],
        [58 * s, 1585, -61],
        [71 * s, 1536, -103],
        [48 * s, 1453, -96],
        [13 * s, 1399, -81],
      ],
      28,
      0xbfb5b0,
    );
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
  g.surface(g.close ? 22 : 12, 6, 'head', 0xe0d6ca, (u, v) => chin(u, v, 3));
  for (const side of [-1, 1]) {
    g.surface(g.close ? 12 : 7, 4, 'head', 0xe7ded2, (u, v) =>
      skinAt(side * u * 45, 1411 + 5 * u + 7 * (2 * v - 1) * (1 - u ** 3), 4 + 2 * Math.sin(v * Math.PI)),
    );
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
  b.chest.rotation.x = sign ? 0 : 0.24;
  b.head.rotation.set(sign ? -0.05 : 0.54, sign ? -0.15 : -0.11, -0.081 * pulse);
  group.updateMatrixWorld(true);
  const [table, pen] = props;
  table.position.set(0, height / group.scale.y, 0.374);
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
    solveTwoBone(b[`upperArm${k}`], b[`lowerArm${k}`], b[`hand${k}`], dest.applyMatrix4(group.matrixWorld), pole);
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
