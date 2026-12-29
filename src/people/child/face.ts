import { Pattern, mix, type Point, type Section } from './pattern';
export const skin = 0xf7b678,
  ink = 0x311512;
export type Expression = 'smile' | 'stubborn' | 'notice' | 'laugh';
const profile: Section[] = [
  [1252, 4, 5, 0, 8],
  [1244, 58, 61, 0, 7],
  [1209, 97, 97, 0, 8],
  [1164, 114, 114, 0, 13],
  [1122, 117, 118, 0, 15],
  [1084, 118, 114, 0, 21],
  [1058, 109, 103, 0, 28],
  [1038, 90, 87, 0, 33],
  [1019, 65, 70, 0, 41],
  [1008, 42, 44, 0, 53],
  [1002, 16, 19, 0, 53],
  [1001, 1, 1, 0, 55],
];
function cheek(x: number, y: number, offset = 2): Point {
  const i = profile.findIndex((p) => p[0] <= y),
    a = profile[i - 1],
    b = profile[i];
  const k = (a[0] - y) / (a[0] - b[0]);
  return [
    x,
    y,
    offset + mix(a[4]!, b[4]!, k) + mix(a[2], b[2], k) * Math.sqrt(Math.max(0, 1 - (x / mix(a[1], b[1], k)) ** 2)),
  ];
}
export function face(g: Pattern, expression: Expression) {
  const joy = expression === 'laugh',
    still = expression === 'notice',
    set = expression === 'stubborn';
  const n = g.close ? 16 : 10;
  g.outline = true;
  g.loft('head', skin, profile, 24);
  g.outline = false;
  g.stroke(
    'head',
    ink,
    [
      [-109, 1075, 67],
      [-85, 1034, 65],
      [-51, 1012, 79],
      [0, 1000, 78],
      [51, 1012, 79],
      [85, 1034, 65],
      [109, 1075, 67],
    ],
    1.95,
    1.5,
  );
  g.outline = true;
  g.loft(
    'neck',
    skin,
    [
      [1060, 32, 36],
      [1014, 35, 36, 0, 14],
      [944, 34, 32],
      [893, 55, 48],
    ],
    12,
  );
  for (const s of [-1, 1]) {
    const x = s * 112;
    g.outline = true;
    g.loft(
      'head',
      skin,
      [
        [1100, 5, 10, x, 24],
        [1091, 20, 22, x, 24],
        [1067, 22, 20, x, 23],
        [1054, 12, 14, x, 25],
        [1050, 3, 8, x, 26],
      ],
      10,
    );
    g.outline = false;
    g.stroke(
      'head',
      0xb75a32,
      [
        [s * 128, 1075, 36],
        [s * 125, 1083, 41],
        [s * 117, 1080, 45],
        [s * 120, 1066, 43],
      ],
      2.3,
      1.5,
    );
    const eye = (u: number, v: number, h: number) => {
      const a = u * 2 - 1;
      const x = s * (52 + a * 25);
      const y =
        1091 +
        (set ? 6 * a : 1.5 * a) +
        (joy ? 13 * (1 - a * a) : Math.sqrt(1 - a * a) * (v * (set ? 31 : 39) - 15));
      return cheek(x, y, h);
    };
    if (!joy) {
      g.surface(n, 3, 'eyes', 0xffefcc, (u, v) => eye(u, v, 2.3));
      for (const [r, dx, dy, color, h] of [
        [16, -1, 2, 0x391d19, 3.8],
        [11, -1, 4, 0x1b1010, 5.3],
        [4.6, -6, 10, 0xfff2de, 7],
      ]) {
        g.surface(
          n,
          2,
          'eyes',
          color,
          (u, v) => {
            const a = Math.PI * 2 * u;
            return cheek(
              50 * s + dx + (still ? 6 : 0) + r * v * Math.cos(a),
              1091 + dy + (still ? 3 : 0) + r * v * Math.sin(a) * (set ? 0.76 : 1.04),
              h,
            );
          },
          true,
        );
      }
    }
    g.stroke(
      'eyes',
      ink,
      Array.from({ length: 9 }, (_, i) => eye(i / 8, 1, 5)),
      2.1,
      4,
    );
    g.surface(n, 1, 'brows', ink, (u, v) => {
      const y = set ? 1121 + u * 25 : 1133 + 12 * Math.sin(Math.PI * u) - s * (still ? 8 : 3) - u * 5;
      return cheek(s * (23 + 58 * u), y + (v - 0.5) * (4 + 10 * Math.sin(Math.PI * u)), 4);
    });
    for (const [x, y, r] of [
      [10, 1072, 1.8],
      [21, 1061, 2.1],
      [34, 1069, 1.5],
      [43, 1053, 2.7],
      [55, 1065, 2.1],
      [68, 1058, 3.4],
      [82, 1064, 2.1],
      [74, 1048, 1.5],
    ]) {
      g.surface(
        7,
        1,
        'head',
        0xa65331,
        (u, v) =>
          cheek(s * x + r * v * Math.sin(2 * Math.PI * u), y + s * 2 + r * v * Math.cos(2 * Math.PI * u), 2.8),
        true,
      );
    }
  }
  g.loft(
    'head',
    skin,
    [
      [1088, 3, 4, 0, 129],
      [1065, 11, 12, 0, 134],
      [1058, 8, 9, 0, 132],
    ],
    10,
  );
  g.stroke(
    'head',
    0x893d24,
    [
      [-10, 1060, 140],
      [-3, 1062, 145],
      [3, 1061, 145],
      [9, 1059, 139],
    ],
    1.4,
    1,
  );
  const mouth = (u: number, v: number, z: number) => {
    const a = u * 2 - 1;
    const y = joy ? 1050 + 7 * a + 5 * a * a : set ? 1028 - 6 * a * a : still ? 1030 : 1035 + 7 * a * a + 2 * a;
    const height = joy ? 41 : set ? 1 : still ? 9 : 1.4;
    return cheek(a * (joy ? 48 : set ? 29 : still ? 13 : 37), y - height * v * (1 - a * a), z);
  };
  g.surface(n, 4, 'mouth', 0x561e1b, (u, v) => mouth(u, v, 3));
  g.stroke(
    'mouth',
    ink,
    [0, 0.2, 0.45, 0.72, 1].map((u) => mouth(u, 0, 4)),
    1.9,
    1.8,
  );
  if (joy) {
    // Three little enamel strokes and one consistent missing incisor.
    for (const [a, b] of [
      [0.12, 0.31],
      [0.47, 0.63],
      [0.64, 0.85],
    ]) {
      g.surface(5, 2, 'mouth', 0xfff0cf, (u, v) =>
        mouth(mix(a, b, u), 0.05 + v * (joy ? 0.27 : 0.56) * (0.83 + 0.17 * Math.sin(u * Math.PI)), 5),
      );
    }
    if (joy)
      g.surface(n, 2, 'mouth', 0xda704e, (u, v) =>
        mouth(0.18 + 0.64 * u, 0.95 - 0.32 * v * Math.sin(Math.PI * u), 6),
      );
  }
  g.outline = true;
}
