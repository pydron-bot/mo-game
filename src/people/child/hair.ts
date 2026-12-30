import { CatmullRomCurve3, Vector3 } from 'three/webgpu';
import { Pattern, type Point, type Binding, fade } from './pattern';
const dark = 0x3a2c28,
  warm = 0x4a3933;
const moving: Binding = ([, y]) =>
  y > 1030
    ? ['head', 'mane', 1 - fade(y, 1030, 1090)]
    : y > 875
      ? ['mane', 'plait', 1 - fade(y, 874, 948)]
      : ['plait', 'tip', 1 - fade(y, 762, 821)];

function strand(g: Pattern, bone: Binding, points: Point[], width: number[], tone = dark, d = 0.8, detail = 1) {
  const path = new CatmullRomCurve3(points.map((p) => new Vector3(...p)));
  const n = Math.ceil((points.length - 1) * (g.close ? 3 : 2) * detail);
  const line = path.getPoints(n);
  const around = g.close ? 8 : 6;
  // Sample the ink and the lock from one guide. A tiny outward offset
  // keeps the lines attached as the tips follow the head.
  function at(turn: number, j: number, pad = 0): Point {
    const t = (j / n) * (width.length - 1),
      k = Math.min(width.length - 2, Math.floor(t));
    const f = t - k;
    const r =
      width[k] +
      (width[k + 1] - width[k]) * (k === width.length - 2 && width[k + 1] >= 1 ? 1 - Math.sqrt(1 - f * f) : f) +
      pad;
    const start = line[Math.max(0, j - 1)],
      end = line[Math.min(j + 1, n)];
    const a = Math.atan2(end.x - start.x, start.y - end.y);
    const w = Math.cos(turn) * r;
    const { x, y, z } = line[j];
    return [x + Math.cos(a) * w, y + Math.sin(a) * w, z + Math.sin(turn) * r * d];
  }
  g.ink = tone === 0xfa6b8f ? 'bow' : 'hair';
  g.surface(around, n, bone, tone, (u, _v, _i, j) => at(u * Math.PI * 2, j), true);
  g.ink = undefined;
  if (g.close && (tone === warm || tone === dark) && points.length >= 5) {
    const sign = Math.sign(points[0][0]) || 1;
    for (const [a, color] of [
      [Math.PI / 2, 0x211613],
      [sign === 1 ? 0 : Math.PI, 0x251917],
    ]) {
      g.surface(1, n - 2, bone, color, (u, v, _i, j) => {
        const w = Math.min(0.28, 1.65 / Math.max(1, width[Math.round(v * (width.length - 1))]));
        return at(a + (u - 0.5) * 2 * w * (0.35 + Math.sin(Math.PI * v)), j + 1, 0.7);
      });
    }
  }
}

// Turn the completed loops and knot together, so the ribbon keeps its volume.
function bow(g: Pattern, bone: Binding, x: number, y: number, z: number, scale: number, turn = 0) {
  const start = g.points.length;
  const pink = 0xfa6b8f;
  for (const s of [-1, 1]) {
    const v = (a: number, b: number, c: number): Point => [x + s * scale * a, y + b * scale, z + c * scale];
    strand(g, bone, [v(5, 1, 0), v(17, 2, 2), v(28, 4, 1), v(31, 4, 0)], [9, 15, 17, 3], pink, 0.5);
    g.stroke(bone, 0xcd345a, [v(5, 0, 6), v(17, 2, 10)], 2, 0.1);
  }
  g.ink = 'bow';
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
  g.ink = undefined;
  if (turn) {
    const c = Math.cos(turn),
      s = Math.sin(turn);
    for (let i = start; i < g.points.length; i += 3) {
      const a = g.points[i] - x / 1000,
        d = g.points[i + 2] - z / 1000;
      g.points[i] = x / 1000 + a * c + d * s;
      g.points[i + 2] = z / 1000 - a * s + d * c;
    }
  }
}
export function hair(g: Pattern, braid: boolean) {
  g.outline = true;
  const ink = 0x1a1212;
  // Sweep the hairline down from a part above the left eye.
  g.surface(
    g.close ? 42 : 27,
    g.close ? 16 : 11,
    'head',
    dark,
    (u, v) => {
      const a = (u - 0.5) * Math.PI * 2;
      const c = Math.cos(a);
      const part = Math.exp(-((a - 0.36) ** 2) / 0.17);
      const angle = v * (2.16 - 0.86 * c - 0.32 * part - 0.38 * Math.sin(a) ** 4);
      return [
        135 * Math.sin(angle) * Math.sin(a),
        1136 + 144 * Math.cos(angle),
        -2 + 145 * Math.sin(angle) * c - 18 * Math.max(0, c) * fade(v, 0.72, 1),
      ];
    },
    true,
  );
  g.outline = false;
  const sweep: Point[] = [
    [47, 1222, 57],
    [22, 1229, 88],
    [-23, 1203, 116],
    [-56, 1170, 110],
    [-92, 1143, 83],
    [-111, 1090, 31],
  ];
  strand(g, 'head', sweep, [11, 23, 27, 22, 20, 1], warm, 0.68);
  strand(
    g,
    'head',
    [
      [46, 1232, 61],
      [35, 1222, 92],
      [8, 1192, 119],
      [-19, 1170, 129],
      [-45, 1152, 112],
    ],
    [9, 13, 11, 6, 0.15],
    dark,
    0.46,
  );
  strand(
    g,
    'head',
    [
      [49, 1229, 66],
      [80, 1209, 66],
      [108, 1174, 54],
      [113, 1133, 35],
      [108, 1090, 41],
      [108, 1054, 41],
      [121, 1010, 35],
    ],
    [11, 20, 21, 18, 18, 15, 0.2],
    warm,
    0.74,
  );
  // Wide temple lock tucked just in front of the ear.
  strand(
    g,
    'head',
    [
      [-86, 1172, 76],
      [-104, 1134, 48],
      [-108, 1094, 33],
      [-103, 1054, 34],
      [-86, 1014, 55],
    ],
    [18, 19, 12, 7, 0.2],
    dark,
    0.76,
  );
  strand(
    g,
    'lock',
    [
      [107, 1171, 60],
      [120, 1131, 55],
      [144, 1092, 55],
      [141, 1064, 65],
      [123, 1038, 81],
      [126, 998, 91],
      [141, 1007, 93],
    ],
    [11, 10, 8, 7, 6, 5, 1],
    warm,
    0.95,
    1.75,
  );
  if (g.close) {
    for (const line of [
      [
        [40, 1234, 74],
        [12, 1220, 108],
        [-23, 1204, 135],
        [-63, 1162, 122],
        [-101, 1129, 81],
      ],
      [
        [37, 1229, 100],
        [20, 1204, 118],
        [-6, 1179, 134],
        [-28, 1163, 124],
        [-45, 1152, 111],
      ],
      [
        [51, 1233, 71],
        [82, 1212, 82],
        [110, 1174, 71],
        [121, 1133, 46],
      ],
      [
        [4, 1277, 27],
        [-54, 1258, 56],
        [-103, 1212, 62],
        [-126, 1152, 47],
      ],
      [
        [13, 1279, -21],
        [-46, 1268, -36],
        [-104, 1215, -58],
        [-128, 1174, -21],
      ],
    ] as Point[][])
      g.stroke('head', ink, line, 1.7, 0.28, 3);
  }
  bow(g, 'head', -143, 1170, 16, 1.12, -1.08);
  if (braid) {
    // Plait travels around the shoulder, then lies in front of the tunic.
    for (let j = 0; j < 3; j++) {
      const path: Point[] = [],
        width: number[] = [];
      for (let i = 0; i <= 30; i++) {
        const v = i / 30,
          a = v * Math.PI * 6 + (j * Math.PI * 2) / 3;
        const travel = fade(v, 0.06, 0.56);
        const x = 47 + 52 * Math.sin(Math.min(1, v * 2) * 1.8) - 40 * fade(v, 0.53, 1);
        path.push([
          -x - (23 - 10 * v) * Math.cos(a),
          1100 - 380 * v,
          -98 + 209 * travel + (18 - 8 * v) * Math.sin(2 * a),
        ]);
        width.push(23 - 8 * v);
      }
      strand(g, moving, path, width, [dark, warm, 0x2e2220][j], 0.98, 0.71);
    }
    strand(
      g,
      'tip',
      [
        [-59, 724, 111],
        [-69, 688, 118],
        [-82, 628, 126],
      ],
      [14, 24, 0.3],
    );
    for (const s of [-1, 1])
      g.stroke(
        'tip',
        0xe75883,
        [
          [-59 + s * 9, 725, 125],
          [-59 + s * 22, 686, 131],
          [-59 + s * 33, 646 + s * 7, 136],
        ],
        9,
        5,
        5,
      );
    bow(g, 'tip', -59, 722, 134, 1.55);
    strand(
      g,
      'head',
      [
        [93, 1156, 36],
        [116, 1122, 0],
        [115, 1088, -24],
        [134, 1042, -49],
        [107, 991, -61],
        [53, 1006, -95],
      ],
      [14, 22, 24, 25, 20, 8],
    );
  } else {
    // Nine overlapping waves at the back, two around the ears and
    // four curled ends in front. Vary the phase to avoid a comb edge.
    for (let i = -4; i <= 4; i++) {
      const tip = [726, 693, 667, 650, 658, 681, 695, 727, 740][i + 4];
      const x = i * 36,
        s = i < 0 ? -1 : 1,
        z = -138 + i * i * 4.7,
        dy = 19 * Math.sin(i * 2.9 + 0.54);
      const path: Point[] = [
        [x * 0.56, 1204, z * 0.62],
        [x * 0.79, 1141, z * 0.91],
        [x, 1047 + dy, z - 3],
        [x + 21 * s, 972 + dy, z - 33],
        [x - 6 * s, 905 + dy, z - 22],
        [x + 23 * s, 827 + dy * 0.42, z - 52],
        [x - 7 * s, tip + 60, z - 29],
        [x + 9 * s, tip + 17, z - 41],
        [x + 28 * s, tip + 7, z - 17],
      ];
      strand(g, moving, path, [31, 37, 40, 41, 39, 33, 25, 13, 0.15], i % 2 ? dark : warm, 1.14, 0.72);
      if (g.close)
        g.stroke(
          moving,
          ink,
          path.slice(1).map(([x, y, z], k) => [x, y, z - [42, 45, 46, 45, 38, 29, 15, 0][k]]),
          1.7,
          0.7,
          3,
        );
    }
    for (const s of [-1, 1]) {
      const dy = s * 12;
      strand(
        g,
        moving,
        [
          [s * 114, 1160, -30],
          [s * 131, 1100, -66],
          [s * 143, 1030, -72],
          [s * 128, 975, -60],
          [s * 168, 907, -46],
          [s * 150, 837, -46],
          [s * 175, 767 + dy, 7],
          [s * 160, 736 + dy, 22],
        ],
        [13, 26, 26, 26, 31, 24, 14, 0.2],
        dark,
        1,
        1.14,
      );
      for (let j = 0; j < 2; j++) {
        const d = j * 25;
        const path: Point[] = [
          [s * 114, 1150, -22 - d],
          [s * 124, 1100, -56 - d],
          [s * 99, 1040, -34 - d],
          [s * (73 + d), 989 + dy, -18 - d],
          [s * (130 + d), 942 + dy, -27 - d],
          [s * (129 + d), 896 + dy, -34 - d],
          [s * (146 + d), 843 + dy, -18 - d],
          [s * (133 + d), 801 + dy + d, -14 - d],
          [s * (113 + d), 792 + dy + d, -4 - d],
        ];
        strand(g, moving, path, [9, 20, 33, 36, 28, 20, 17, 8, 0.2], j ? dark : warm, 0.88, 0.95);
        if (g.close)
          g.stroke(
            moving,
            ink,
            path.slice(2).map(([x, y, z], k) => [x, y, z + [22, 21, 24, 21, 15, 7, 0][k]]),
            1.65,
            0.3,
            3,
          );
      }
    }
  }
  g.outline = true;
}
