import { CatmullRomCurve3, Vector3 } from 'three/webgpu';
import { Pattern, fade, type Binding, type Point } from '../child/pattern';
import { dark, skin, oval, cream } from './rig';

// Rings in millimetres, from the hairline past the lids, cheek, lips and chin.
// Keep the features on the very same surface at both resolutions.
const rings = [
  [1606, 1, 1, 0],
  [1598, 48, 46, 0],
  [1579, 84, 87, 0],
  [1546, 108, 108, 0],
  [1500, 118, 115, 1],
  [1479, 119, 117, 1],
  [1458, 118, 117, 1],
  [1440, 118, 117, 3],
  [1432, 117, 117, 5],
  [1426, 116, 114, 7],
  [1420, 115, 114, 8],
  [1410, 112, 109, 10],
  [1399, 103, 102, 15],
  [1387, 94, 95, 20],
  [1372, 81, 79, 28],
  [1357, 63, 66, 36],
  [1343, 39, 38, 53],
  [1337, 22, 25, 53],
  [1335, 1, 1, 55],
];
function surface(x: number, y: number, r: number, d: number, c: number) {
  const a = Math.abs(x / r);
  const cheek = Math.pow(Math.max(0, 1 - a ** 1.99), 0.56);
  const bell = (v: number) => Math.exp(-v * v);
  return (
    c +
    d * cheek +
    bell(x / 16) * (11 * bell((y - 1426) / 10) + 6 * bell((y - 1435) / 18)) +
    bell(x / 30) * 5 * bell((y - 1397) / 7)
  );
}
function skinAt(x: number, y: number, z = 0): Point {
  const i = Math.max(
      1,
      rings.findIndex((p) => p[0] <= y),
    ),
    a = rings[i - 1],
    b = rings[i],
    t = (y - a[0]) / (b[0] - a[0]);
  const [_, r, d, c] = a.map((v, j) => v + (b[j] - v) * t);
  return [x, y, surface(x, y, r, d, c) + z];
}
export function portrait(close: boolean) {
  const g = new Pattern(close);
  g.part = 'skull';
  g.ink = 'skull';
  g.surface(
    close ? 44 : 20,
    rings.length - 1,
    'head',
    skin,
    (u, v, i, j) => {
      const [y, r, d, c] = rings[j],
        t = (u - 0.5) * Math.PI * 2,
        x = r * Math.sin(t);
      return [x, y, Math.cos(t) >= 0 ? surface(x, y, r, d, c) : c + d * Math.cos(t)];
    },
    true,
  );
  g.ink = undefined;
  for (const side of [-1, 1]) {
    const name = side > 0 ? 'L' : 'R';
    g.part = 'ear' + name;
    g.ink = 'ear';
    oval(g, 'head', skin, [115 * side, 1422, 25], [20, 29, 17], close ? 13 : 8);
    g.ink = undefined;
    oval(g, 'head', 0xc06a4b, [124 * side, 1426, 34], [9, 14, 9], 7, 4);
    oval(g, 'head', 0xffbb45, [120 * side, 1397, 41], [9, 9, 7], 9);
    oval(g, 'head', cream, [116 * side, 1401, 46], [3, 3, 2], 5, 3);
    g.part = 'eye' + name;
    const lens = (x: number, v: number, z: number) => {
      const arch = Math.max(0, 1 - x * x);
      return skinAt(side * (53 + 27 * x), 1469 + 1.6 * x + (v * 26 - 9) * arch ** 0.72, z);
    };
    const n = close ? 16 : 9;
    g.surface(n, 3, 'eyes', 0xfff1d9, (u, v) => lens(2 * u - 1, v, 3));
    for (const [radius, depth, color] of [
      [0.53, 6, 0x522c20],
      [0.415, 7, 0x24131b],
    ]) {
      g.surface(n, 4, ('gaze' + name) as 'gazeL' | 'gazeR', color, (u, v) => {
        const t = u * 2 - 1;
        return lens(t * radius - 0.03, 0.54 + (v - 0.5) * Math.sqrt(1 - t * t), depth);
      });
    }
    const shine = lens(-side * 0.19, 0.67, 9);
    oval(g, side > 0 ? 'gazeL' : 'gazeR', 0xfffbe6, shine, [2.3, 2.3, 1.6], 6, 3);
    const lid = Array.from({ length: 10 }, (_, i) => lens((2 * i) / 9 - 1, 1, 8));
    g.stroke('eyes', dark, [...lid, skinAt(side * 83, 1475, 5)], 1.35, 2.5);
    if (close) g.stroke('eyes', dark, [lid[8], skinAt(side * 81, 1475, 7), skinAt(side * 85, 1478, 5)], 2.4, 0.15);
    g.surface(n, 1, 'brows', dark, (u, v) =>
      skinAt(side * (23 + 58 * u), 1502 + Math.sin(u * 3.24) * 9 - 2 * u + (v - 0.5) * (11 - 7 * u), 4),
    );
    g.part = 'nose';
    g.stroke(
      'head',
      0xa54d3d,
      [skinAt(4 * side, 1418, 1), skinAt(9 * side, 1420, 2), skinAt(14 * side, 1422, 2)],
      0.88,
      0.35,
      3,
    );
  }
  g.part = 'mouth';
  // A single mouth joint opens the painted inside. The lip corners stay on the cheeks.
  const jaw: Binding = ([x, y]) => [
    'head',
    'mouth',
    Math.max(0, Math.min(1, (1397 + 11 * (x / 42) ** 2 - y) / 1.2)),
  ];
  const lip = (u: number, v: number, z: number) => {
    const a = 2 * u - 1;
    return skinAt(a * 42, 1397 + 11 * a * a - (1 - a * a) * 1.2 * v, 4.3 + z);
  };
  g.surface(close ? 20 : 10, 3, jaw, 0x6a2027, (u, v) => lip(u, v, 0));
  g.surface(10, 1, jaw, cream, (u, v) => lip(0.11 + u * 0.78, 0.04 + v * 0.29, 1));
  g.stroke(
    'head',
    0x762f23,
    Array.from({ length: 13 }, (_, i) => {
      const a = (i - 6) / 6;
      return skinAt(a * 42, 1397 + 11 * a * a, 5);
    }),
    1.8,
    1.7,
    4,
  );
  g.stroke('head', 0xcc744e, [skinAt(-10, 1418, 4), skinAt(0, 1416, 4), skinAt(11, 1419, 4)], 0.9, 0.6, 3);
  return g.geometry();
}

const waves: Binding = ([, y]) =>
  y > 1350
    ? ['head', 'mane', 1 - fade(y, 1350, 1430)]
    : y > 1200
      ? ['mane', 'plait', 1 - fade(y, 1200, 1350)]
      : ['plait', 'tip', 1 - fade(y, 1040, 1200)];
export function hair(g: Pattern) {
  g.part = 'hair';
  g.ink = 'hair';
  g.surface(
    g.close ? 38 : 22,
    g.close ? 14 : 9,
    'head',
    dark,
    (u, v) => {
      const a = (u - 0.5) * Math.PI * 2,
        h = v * (2.19 - 1.08 * Math.cos(a) - 0.24 * Math.exp(-(((a - 0.43) / 0.51) ** 2)));
      return [146 * Math.sin(h) * Math.sin(a), 1491 + 164 * Math.cos(h), -8 + 139 * Math.sin(h) * Math.cos(a)];
    },
    true,
  );
  for (let i = 0; i < 9; i++) {
    const a = (i - 4) * 0.407;
    g.surface(
      g.close ? 9 : 6,
      g.close ? 32 : 12,
      waves,
      [0x422523, 0x4c2d24, 0x3f2521][i % 3],
      (u, v) => {
        const r = 2 * Math.PI * u,
          t = v * Math.PI * 5.9 + i * 0.78,
          off = 21 * Math.sin(t);
        const w = Math.min(1, 0.06 + v * 6) * (1 - fade(v, 0.85, 1) * 0.98);
        const radius = 115 + off - 69 * (1 - fade(v, 0, 0.2)) + 34 * v;
        return [
          (radius + 32 * Math.sin(r) * w) * Math.sin(a) + 33 * Math.cos(r) * w * Math.cos(a),
          1598 - v * (513 + 33 * Math.sin(i * 3.5)),
          -(radius + 32 * Math.sin(r) * w) * Math.cos(a) +
            37 * Math.cos(r) * w * Math.sin(a) -
            22 * v +
            fade(v, 0.44, 0.72) * 60,
        ];
      },
      true,
    );
  }
  // Side part and the front two waves.
  for (const s of [-1, 1]) {
    const line =
      s < 0
        ? [
            [51, 1599, 76],
            [26, 1610, 93],
            [-11, 1585, 117],
            [-76, 1536, 109],
            [-118, 1499, 66],
            [-144, 1468, 22],
            [-141, 1429, 2],
          ]
        : [
            [43, 1591, 75],
            [80, 1586, 90],
            [110, 1548, 72],
            [124, 1507, 54],
            [139, 1461, 12],
            [143, 1424, 0],
            [143, 1395, 9],
          ];
    const widths = [9, 26, 28, 23, 21, 15, 3];
    const path = new CatmullRomCurve3(line.map((v) => new Vector3(...v)));
    const thick = new CatmullRomCurve3(widths.map((r, i) => new Vector3(i, r, 0)));
    g.surface(
      g.close ? 14 : 7,
      g.close ? 24 : 12,
      'head',
      0x492823,
      (u, v, i, j) => {
        const a = u * 2 * Math.PI;
        const r = thick.getPoint(v).y;
        const { x, y, z } = path.getPoint(v);
        return [x + s * r * Math.sin(a), y + r * Math.sin(a) * 0.76, z + r * Math.cos(a)];
      },
      true,
    );
    if (g.close) {
      for (const d of [-1, 1]) {
        const guide: Point[] = Array.from({ length: 16 }, (_, i) => {
          const v = 0.081 + (0.785 * i) / 15;
          const { x, y, z } = path.getPoint(v),
            r = thick.getPoint(v).y;
          return [x + d * r * 0.28, y + d * s * r * 0.19, z + r * 0.99];
        });
        g.ink = undefined;
        g.stroke('head', d < 0 ? 0x2b1819 : 0x754535, guide, 1.6, 0.49, 3);
        g.ink = 'hair';
      }
    }
  }
  g.ink = undefined;
  g.part = 'clip';
  g.stroke(
    'head',
    0xdc3122,
    [
      [-118, 1517, 99],
      [-104, 1531, 121],
      [-86, 1543, 136],
    ],
    8,
    7.5,
    7,
  );
  g.stroke(
    'head',
    0xff8d68,
    [
      [-119, 1521, 105],
      [-106, 1534, 129],
      [-95, 1543, 139],
    ],
    1,
    0.6,
    3,
  );
}
