import { CatmullRomCurve3, Vector3 } from 'three/webgpu';
import { Pattern, type Point, type Binding, fade } from './pattern';
const dark = 0x36231f,
  warm = 0x422b26;
const moving: Binding = ([, y]) =>
  y > 1030
    ? ['head', 'mane', 1 - fade(y, 1030, 1090)]
    : y > 875
      ? ['mane', 'plait', 1 - fade(y, 874, 948)]
      : ['plait', 'tip', 1 - fade(y, 762, 821)];

function strand(g: Pattern, bone: Binding, points: Point[], width: number[], tone = dark, d = 0.8) {
  const path = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
  const n = (points.length - 1) * (g.close ? 3 : 2);
  const line = path.getPoints(n);
  g.surface(
    g.close ? 9 : 6,
    n,
    bone,
    tone,
    (u, v, i, j) => {
      const t = v * (width.length - 1),
        k = Math.min(width.length - 2, Math.floor(t));
      const r = width[k] + (width[k + 1] - width[k]) * (t - k);
      const start = line[Math.max(0, j - 1)],
        end = line[Math.min(j + 1, n)];
      const a = Math.atan2(end.x - start.x, start.y - end.y);
      const w = Math.cos(u * Math.PI * 2) * r;
      const { x, y, z } = line[j];
      return [x + Math.cos(a) * w, y + Math.sin(a) * w, z + Math.sin(u * Math.PI * 2) * r * d];
    },
    true,
  );
}

function bow(g: Pattern, bone: Binding, x: number, y: number, z: number, scale: number) {
  const pink = 0xfa6b8f;
  for (const s of [-1, 1]) {
    const v = (a: number, b: number, c: number): Point => [
      x + s * scale * a,
      y + b * scale,
      z + (c + (bone === 'head' ? 0.42 * s * a : 0)) * scale,
    ];
    strand(g, bone, [v(5, 1, 0), v(17, 2, 2), v(28, 4, 1), v(31, 4, 0)], [7, 15, 17, 2], pink, 0.5);
    g.stroke(bone, 0xcd345a, [v(5, 0, 6), v(17, 2, 10)], 2, 0.1);
  }
  g.loft(
    bone,
    pink,
    [
      [y + 11 * scale, 4, 6, x, z],
      [y, 11 * scale, 11 * scale, x, z],
      [y - 10 * scale, 5, 6, x, z],
    ],
    8,
  );
}
export function hair(g: Pattern, braid: boolean) {
  g.outline = true;
  g.surface(
    g.close ? 42 : 27,
    g.close ? 16 : 11,
    'head',
    dark,
    (u, v) => {
      const a = u * Math.PI * 2,
        c = Math.cos(a);
      const phi = v * (1.93 - 0.98 * c + 0.14 * Math.sin(2 * a));
      return [135 * Math.sin(phi) * Math.sin(a), 1137 + 143 * Math.cos(phi), -1 + 139 * Math.sin(phi) * c];
    },
    true,
  );
  g.outline = false;
  strand(
    g,
    'head',
    [
      [39, 1247, 56],
      [10, 1234, 99],
      [-38, 1209, 121],
      [-90, 1161, 111],
      [-112, 1125, 66],
      [-115, 1080, 50],
    ],
    [13, 29, 32, 21, 9, 0.3],
    warm,
  );
  strand(
    g,
    'head',
    [
      [44, 1239, 65],
      [87, 1216, 76],
      [114, 1170, 75],
      [124, 1130, 62],
    ],
    [13, 22, 18, 0.2],
  );
  strand(
    g,
    'lock',
    [
      [110, 1160, 57],
      [124, 1117, 56],
      [148, 1081, 57],
      [141, 1060, 66],
      [121, 1039, 72],
      [130, 1024, 76],
      [142, 1032, 77],
    ],
    [9, 9, 7, 7, 6, 4, 0.3],
  );
  strand(
    g,
    'head',
    [
      [43, 1243, 72],
      [14, 1224, 108],
      [-43, 1185, 128],
      [-65, 1169, 114],
    ],
    [5, 12, 7, 0.2],
    dark,
  );
  strand(
    g,
    'head',
    [
      [-68, 1176, 109],
      [-100, 1136, 97],
      [-96, 1094, 98],
      [-80, 1060, 98],
    ],
    [14, 11, 6, 0.2],
  );
  // Fine lines from the crown to the gathering at the nape.
  for (let i = -4; i <= 4; i++) {
    const x = i * 26;
    g.stroke(
      'head',
      0x291817,
      [
        [x * 0.23 + 11, 1276, -30],
        [x * 0.69, 1243, -Math.sqrt(9400 - x * x * 0.48)],
        [x, 1146, -Math.sqrt(19800 - x * x * 1.08)],
        [x * 0.96, 1084, -Math.sqrt(16900 - x * x)],
        [x * 0.4, 1032, -95],
      ],
      1.9,
      0.7,
      3,
    );
  }
  if (braid) {
    for (let j = 0; j < 3; j++) {
      const path: Point[] = [],
        width: number[] = [];
      for (let i = 0; i <= 24; i++) {
        const v = i / 24,
          a = v * Math.PI * 5 + (j * 2 * Math.PI) / 3;
        path.push([
          (27 - 13 * v) * Math.cos(a),
          1063 - 338 * v,
          -99 - 22 * Math.sin(v * 2.15) + (20 - 8 * v) * Math.sin(a * 2),
        ]);
        width.push(32 - 19 * v);
      }
      strand(g, moving, path, width, [dark, warm, 0x412823][j]);
    }
    strand(
      g,
      'tip',
      [
        [0, 734, -126],
        [0, 694, -114],
        [7, 624, -101],
      ],
      [14, 25, 0.3],
    );
    for (const s of [-1, 1])
      g.stroke(
        'tip',
        0xe75883,
        [
          [s * 9, 725, -137],
          [s * 21, 687, -144],
          [s * 29, 646 + s * 7, -132],
        ],
        9,
        6,
        5,
      );
    bow(g, 'tip', 0, 726, -134, 1.66);
  } else {
    // Overlapping waves. Drop a short layer over the outer shoulder on each side.
    for (let i = -4; i <= 4; i++) {
      const tip = [695, 732, 668, 642, 660, 681, 681, 726, 710][i + 4];
      const x = i * 37,
        s = i < 0 ? -1 : 1;
      const z = -125 + Math.abs(i) ** 2 * 6.3;
      strand(
        g,
        moving,
        [
          [x * 0.54, 1197, z * 0.56],
          [x * 0.81, 1116, z],
          [x, 1020, z - 22],
          [x - 5 * s, 944, z - 31],
          [x + 4 * s, 872, z - 43],
          [x - 12 * s, 802, z - 56],
          [x + 5 * s, tip + 53, z - 39],
          [x - 12 * s, tip, z - 15],
        ],
        [32, 37, 42, 43, 38, 34, 17, 0.2],
        i % 2 ? dark : warm,
        1.13,
      );
    }
    for (const s of [-1, 1])
      strand(
        g,
        moving,
        [
          [s * 107, 1153, 4],
          [s * 135, 1067, 9],
          [s * 150, 1016, 19],
          [s * 142, 947, 8],
          [s * 166, 873, -7],
          [s * 151, 814, 4],
          [s * 168, 782, 0],
        ],
        [13, 23, 27, 25, 27, 14, 0.2],
        dark,
      );
    bow(g, 'head', -89, 1178, 132, 1.07);
  }
  g.outline = true;
}
