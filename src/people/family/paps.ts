import * as T from 'three/webgpu';
import { setWorldQuat, solveTwoBone } from 'fresnel-engine/characters';
import { Pattern, type Point } from '../child/pattern';
import { oval } from './rig';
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
      [1539, 127, 121, 0, -11],
      [1507, 123, 87, 0, -36],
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
        [1535, 35, 71, s * 94, 5],
        [1489, 21, 54, s * 109, 6],
        [1442, 7, 15, s * 106, 50],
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
      [21, 1603, 95],
      [-58, 1575, 110],
      [-113, 1553, 69],
      [-126, 1517, 21],
    ],
    32,
    0xdad2cc,
  );
  sweep(
    [
      [46, 1582, 73],
      [12, 1617, 59],
      [-79, 1599, 65],
      [-123, 1547, 8],
      [-111, 1507, -32],
    ],
    30,
    0xcfc6c2,
  );
  sweep(
    [
      [42, 1575, 71],
      [81, 1587, 82],
      [121, 1548, 30],
      [117, 1498, -39],
    ],
    21,
    0xbdb4ae,
  );
  sweep(
    [
      [5, 1610, 51],
      [11, 1615, -32],
      [5, 1582, -104],
      [0, 1514, -131],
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
        [49 * s, 1447, -105],
        [13 * s, 1399, -92],
      ],
      28,
      0xbfb5b0,
    );
  g.ink = undefined;
}

export function beard(g: Pattern) {
  g.part = 'whiskers';
  for (const s of [-1, 1]) {
    oval(g, 'head', 0xddd3c8, [s * 20, 1412, 124], [25, 8, 7], 10, 5);
  }
  g.loft(
    'head',
    0xd7cbc2,
    [
      [1366, 37, 18, 0, 99],
      [1355, 44, 25, 0, 92],
      [1341, 38, 29, 0, 82],
      [1333, 20, 25, 0, 78],
      [1333, 1, 1, 0, 78],
    ],
    14,
  );
  if (g.close)
    for (let s = -3; s <= 3; s++) {
      g.stroke(
        'head',
        0xbaafa7,
        [
          [s * 11, 1364, 114 - Math.abs(s) * 1.6],
          [s * 12, 1352, 117 - Math.abs(s) * 2],
          [s * 9, 1338, 110 - Math.abs(s) * 2],
        ],
        0.86,
        0.42,
        3,
      );
      g.stroke(
        'head',
        0xaea199,
        [
          [s * 11, 1418, 129],
          [s * 12, 1409, 129],
        ],
        0.82,
        0.26,
        3,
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
