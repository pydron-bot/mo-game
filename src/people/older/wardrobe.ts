import { hands } from '../child/body';
import { Pattern, type Binding, type Point } from '../child/pattern';
import { oval, torso } from '../family/rig';
import type { Year } from './portrait';

const skin = 0xffb282;
function unicorn(g: Pattern, bone: Binding, x: number, y: number, z: number, k: number) {
  const p = (u: number, v: number, d = 0): Point => [x + u * k, y + v * k, z + d * k];
  oval(g, bone, 0xffe3c9, p(0, 0), [15 * k, 19 * k, 5 * k], 8, 5);
  oval(g, bone, 0xffe3c9, p(-11, -4, 1), [13 * k, 9 * k, 5 * k], 8, 4);
  g.stroke(bone, 0xffc047, [p(-7, 10), p(-17, 30)], 4 * k, 0.4 * k);
  g.stroke(bone, 0xef6c75, [p(0, 17), p(13, 10), p(16, -13)], 5 * k, 3 * k);
  oval(g, bone, 0x271b23, p(-7, 3, 6), [2 * k, 2 * k, k], 6, 4);
}

export function wardrobe(g: Pattern, year: Year) {
  const teen = year === 15,
    student = year === 20;
  const coat = teen ? 0xd76260 : student ? 0x56627b : 0x37344c;
  const trim = teen ? 0x994245 : student ? 0x35405b : 0x1b1b2e;
  const trousers = 0x382b2c,
    boot = teen ? 0x9a382b : student ? 0xf6d1ab : 0x502b23;
  g.part = 'neck';
  g.loft(
    'neck',
    student ? 0xf1a77a : skin,
    [
      [1382, 40, 41],
      [1324, student ? 32 : 34, 36],
      [1274, student ? 34 : 36, 38],
      [1244, 39, 39],
      [1190, 56, 55],
    ],
    12,
  );
  g.part = 'coat';
  // The front of the neckline falls away from the throat. Widen at
  // the shoulder and let the back of the unbuttoned shirt drop past the hip.
  const hem = teen ? 855 : student ? 733 : 776;
  const rows = [
    [1271, 44, 46, 46],
    [1255, 78, 64, 41],
    [1230, 123, 78, 22],
    [1192, 140, 86, 0],
    [1140, 138, 92, 0],
    [1065, 126, 85, 0],
    [962, 129, 87, 0],
    [899, 145, 105, 0],
    [teen ? hem + 15 : 806, teen ? 139 : 161, teen ? 98 : 129, 0],
    [hem, teen ? 134 : 162, teen ? 96 : 122, 0],
  ];
  function cut(a: number, j: number, offset = 0): Point {
    const [y, w, d, scoop] = rows[j],
      front = Math.cos(a);
    const tail = student && j === 9 ? 30 * (1 - front * front) - 18 * Math.max(0, -front) : 0;
    return [(w + offset) * Math.sin(a), y - scoop * Math.max(0, front) + tail, (d + offset) * front];
  }
  const sides = g.close ? 32 : 20;
  g.ink = 'body';
  g.surface(sides, rows.length - 1, torso, coat, (u, v, i, j) => cut(u * Math.PI * 2, j), true);
  g.ink = undefined;
  const neckLine = (u: number, v: number): Point => {
    const a = u * 2 * Math.PI;
    return [
      (41 + 36 * v) * Math.sin(a),
      1274 - 20 * v - (46 - 4 * v) * Math.max(0, Math.cos(a)),
      (43 + 27 * v) * Math.cos(a),
    ];
  };
  const rose = student ? 0xf99f91 : 0xa95355;
  g.surface(sides, 1, 'chest', teen ? trim : rose, neckLine, true);
  g.stroke(
    'chest',
    0x4a2727,
    Array.from({ length: 13 }, (_, k) => neckLine((k - 6) / 24, 0.22)),
    2.1,
  );
  if (teen) {
    g.loft(
      'hips',
      trim,
      [
        [863, 139, 104],
        [831, 135, 97],
        [827, 130, 93],
      ],
      16,
    );
    for (let i = -7; i <= 7; i++) {
      const a = i * 0.2;
      g.stroke(
        'hips',
        coat,
        [
          [140 * Math.sin(a), 858, 105 * Math.cos(a)],
          [136 * Math.sin(a), 831, 98 * Math.cos(a)],
        ],
        1.6,
      );
      g.stroke('chest', coat, [neckLine(a / 6.28, 0.09), neckLine(a / 6.28, 0.94)], 1.6);
    }
  } else {
    const opening = [1.28, 0.83, 0.52, 0.35, 0.32, 0.35, 0.36, 0.38];
    g.surface(8, 7, torso, rose, (u, v, i, j) => cut((2 * u - 1) * opening[j], j, 2));
    for (const side of [-1, 1]) {
      const edge = opening.map((a, j) => cut(side * a, j, 5));
      edge.push(cut(side * 0.44, 8, 5), cut(side * 0.47, 9, 5));
      g.stroke(torso, trim, edge, 3, 4, 3);
      g.surface(2, 2, torso, trousers, (u, v, i, j) => cut(side * 0.45 * u, 7 + j, 2));
      if (student) {
        // Folded denim collar, pocket seam and two loose shirt tails.
        const corner: Point = [side * 94, 1167, 80];
        const root: Point = [side * 48, 1278, 31];
        const notch: Point = [side * 53, 1206, 94];
        g.surface(1, 1, 'chest', 0x67728d, (u, v) => (v ? (u ? corner : notch) : root));
        g.stroke('chest', trim, [root, corner, notch], 2);
      } else {
        for (let i = 0; i < 10; i++) {
          const a = side * (0.44 + i * 0.29);
          g.stroke(
            torso,
            0x292639,
            [2, 3, 4, 5, 6, 7, 8, 9].map((j) => cut(a, j, 1)),
            1.15,
            1.1,
            3,
          );
        }
      }
    }
    if (student)
      g.stroke(
        'chest',
        trim,
        [
          [62, 1131, 86],
          [106, 1131, 65],
          [103, 1090, 64],
          [81, 1081, 74],
          [61, 1092, 82],
          [62, 1131, 86],
        ],
        1.6,
      );
  }
  g.stroke(
    torso,
    trim,
    Array.from({ length: 13 }, (_, k) => cut((k - 6) * 0.26, 9, 2)),
    1.65,
  );
  g.part = 'pants';
  g.loft(
    'hips',
    trousers,
    [
      [919, 115, 79],
      [880, 134, 89],
      [835, 142, 94, 0, -3],
      [791, 147, 97, 0, -6],
      [749, 138, 83, 0, -5],
      [731, 103, 51],
      [728, 0, 0],
    ],
    16,
  );
  for (const sign of [-1, 1] as const) {
    const side = sign === 1 ? 'L' : 'R';
    const upper = ('upperArm' + side) as 'upperArmL' | 'upperArmR';
    const fore = ('lowerArm' + side) as 'lowerArmL' | 'lowerArmR';

    const hip = ('thigh' + side) as 'thighL' | 'thighR';
    const shin = ('shin' + side) as 'shinL' | 'shinR';
    const foot = ('foot' + side) as 'footL' | 'footR';
    g.part = 'sleeve';
    const cuffY = student ? 944 : 820;
    g.ink = 'body';
    g.loft(
      ([, y]) => [upper, fore, Math.max(0, Math.min(1, (1050 - y) / 97))],
      coat,
      [
        [1232, 0, 0, sign * 108],
        [1221, 27, 31, sign * 119],
        [1199, 38, 44, sign * 133],
        [1173, 42, 48, sign * 138],
        [1100, 46, 47, sign * 151],
        [1040, 43, 43, sign * 161],
        [1003, 46, 47, sign * 167],
        [974, 44, 48, sign * 169],
        [cuffY + 12, student ? 43 : 48, 47, sign * (student ? 172 : 181)],
        [cuffY - 6, 37, 38, sign * (student ? 175 : 185)],
      ],
      10,
    );
    g.ink = undefined;
    const cx = sign * (student ? 173 : 185);
    g.loft(
      fore,
      student ? 0x75809a : trim,
      [
        [cuffY + 7, 43, 45, cx],
        [cuffY - 6, 44, 46, cx],
        [cuffY - 40, 37, 36, cx],
        [cuffY - 44, 33, 32, cx],
      ],
      10,
    );
    if (student)
      g.loft(
        fore,
        skin,
        [
          [955, 32, 35, cx],
          [880, 30, 30, sign * 180],
          [794, 22, 24, sign * 189],
        ],
        10,
      );
    if (teen)
      g.loft(
        upper,
        0x364777,
        [
          [1126, 47, 50, sign * 147],
          [1062, 47, 48, sign * 158],
        ],
        10,
      );
    for (const y of [1014, cuffY + 9]) {
      const x = y === 1014 ? sign * 167 : cx;
      g.stroke(
        fore,
        trim,
        [
          [x - sign * 32, y + 16, 31],
          [x, y, 48],
          [x + sign * 21, y - 1, 42],
        ],
        2.1,
        0.7,
      );
    }
    g.part = 'pants';
    const ankle = teen ? 174 : student ? 170 : 146;
    g.ink = 'body';
    g.loft(
      ([, y]) => [hip, shin, Math.max(0, Math.min(1, (490 - y) / 82))],
      trousers,
      [
        [850, 0, 0, sign * 70],
        [835, 61, 83, sign * 70, -4],
        [793, 69, 87, sign * 73, -3],
        [751, 71, 90, sign * 75, -6],
        [695, 70, 88, sign * 78, -7],
        [621, 65, 78, sign * 80, -2],
        [510, 55, 65, sign * 84, 7],
        [462, 53, 62, sign * 85, 11],
        [421, 54, 60, sign * 87, 7],
        [353, 55, 61, sign * 88, -1],
        [283, 52, 56, sign * 90, -5],
        [ankle + 19, 47, 48, sign * 93],
        [ankle, 48, 49, sign * 93],
        [ankle - 3, 33, 35, sign * 93],
      ],
      12,
    );
    g.ink = undefined;
    if (year !== 32)
      g.loft(
        shin,
        0x493839,
        [
          [ankle + 14, 50, 51, sign * 93],
          [ankle + 5, 53, 52, sign * 93],
          [ankle - 21, 51, 51, sign * 93],
          [ankle - 25, 45, 47, sign * 93],
        ],
        10,
      );
    if (!teen) {
      g.ink = 'body';
      g.loft(
        shin,
        skin,
        [
          [ankle + 8, 32, 33, sign * 93],
          [84, 30, 39, sign * 93, 6],
          [53, 36, 65, sign * 93, 17],
        ],
        10,
      );
    }
    g.part = 'shoe';
    g.ink = 'body';
    g.loft(
      foot,
      boot,
      [
        [teen ? 153 : student ? 109 : 69, 38, 45, sign * 93, -8],
        [teen ? 108 : student ? 87 : 61, 45, 52, sign * 93, -3],
        [60, 53, 79, sign * 93, 15],
        [48, 57, 98, sign * 93, 30],
        [32, 58, 102, sign * 93, 31],
        [18, 58, 103, sign * 93, 31],
      ],
      12,
    );
    if (year === 32) {
      g.ink = undefined;
      g.stroke(
        foot,
        0x301d1a,
        [
          [sign * 93 - 43, 50, 75],
          [sign * 93, 65, 90],
          [sign * 93 + 43, 50, 75],
        ],
        5,
      );
      g.stroke(
        foot,
        0x301d1a,
        [
          [sign * 93 - 42, 60, -12],
          [sign * 93 - 33, 56, 31],
          [sign * 93, 60, 58],
          [sign * 93 + 33, 56, 31],
          [sign * 93 + 42, 60, -12],
        ],
        3,
      );
    }
    g.ink = undefined;
    g.loft(
      foot,
      year === 32 ? 0x291b21 : 0xffe6be,
      [
        [21, 60, 105, sign * 93, 31],
        [4, 60, 105, sign * 93, 31],
        [0, 56, 96, sign * 93, 31],
        [0, 0, 0, sign * 93, 31],
      ],
      12,
    );
    if (year !== 32)
      g.surface(8, 3, foot, 0xffe8c9, (u, v) => {
        const a = (u - 0.5) * (2.18 - v * 0.6);
        // Follow the round boot above the sole, then roll the cap into the instep.
        return [
          sign * 93 + (60 - 3 * v) * Math.sin(a),
          19 + v * 35,
          (107 - 4 * v - 16 * v ** 8) * Math.cos(a) + 32,
        ];
      });
    if (year !== 32)
      for (let i = 0; i < 3; i++)
        g.stroke(
          foot,
          0xfff2df,
          [
            [sign * 93 - 29, 57 + i * 11, 111 - i * 16],
            [sign * 93, 61 + i * 11, 120 - i * 16],
            [sign * 93 + 29, 57 + i * 11, 111 - i * 16],
          ],
          3,
        );
  }
  g.part = 'hand';
  const start = g.points.length;
  hands(g, false);
  for (let j = start; j < g.points.length; j += 3) {
    g.points[j] += Math.sign(g.points[j]) * 0.041;
    g.points[j + 1] = 0.783 + (g.points[j + 1] - 0.546) * (g.points[j + 1] > 0.546 ? 0.21 : 1.18);
    g.points[j + 2] *= 0.95;
  }
  g.part = 'accessories';
  if (year === 32) unicorn(g, 'chest', 89, 1157, 74, 0.84);
  else {
    const leather = teen ? 0x2c405d : 0xf5cda4;
    const anchor: Binding = 'hips';
    const shoulder = teen ? 92 : -96;
    g.stroke(
      torso,
      leather,
      [
        [shoulder, 1244, -13],
        [shoulder, 1232, 58],
        [teen ? 69 : -108, 1163, teen ? 83 : 68],
        [teen ? 8 : -119, 1075, teen ? 94 : 45],
        [teen ? -102 : -128, 948, teen ? 66 : 38],
        [-144, 901, 41],
        [-176, 831, 42],
      ],
      11,
    );
    g.stroke(
      torso,
      leather,
      [
        [shoulder, 1244, 0],
        [shoulder, 1205, -69],
        [teen ? 2 : -114, 1072, teen ? -93 : -51],
        [-134, 950, -49],
        [-164, 905, -30],
        [-180, 826, -41],
      ],
      11,
    );
    g.ink = 'body';
    g.loft(
      anchor,
      leather,
      [
        [847, 0, 0, -192, 6],
        [844, 44, 75, -192, 6],
        [821, 54, 85, -197, 7],
        [760, 61, 92, -207, 6],
        [695, 60, 89, -211, 1],
        [663, 55, 82, -208, -2],
        [645, 40, 60, -205, -6],
        [640, 0, 0, -205, -6],
      ],
      12,
    );
    g.ink = undefined;
    g.stroke(
      anchor,
      trim,
      [
        [-250, 819, 3],
        [-241, 798, 69],
        [-207, 793, 97],
        [-165, 796, 70],
      ],
      2.6,
    );
    unicorn(g, anchor, -212, 738, 98, 1.32);
  }
}
