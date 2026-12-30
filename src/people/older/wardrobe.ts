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
  const coat = teen ? 0xd76260 : student ? 0x45618a : 0x2c2a42;
  const trim = teen ? 0x994245 : student ? 0x2a435e : 0x1b1b2e;
  const trousers = 0x382b2c,
    boot = teen ? 0x9a382b : student ? 0xf6d1ab : 0x502b23;
  g.part = 'neck';
  g.loft('neck', skin, [
    [1390, 52, 47],
    [1333, 45, 43],
    [1270, 50, 45],
    [1230, 58, 46],
  ]);
  g.part = 'coat';
  g.ink = 'body';
  g.loft(
    torso,
    coat,
    [
      [1280, 51, 46],
      [1262, 111, 73],
      [1235, 151, 85],
      [1180, 153, 88],
      [1050, 134, 84, 0, 2],
      [948, 135, 91, 0, 2],
      [880, 149, 95],
      [843, 146, 90],
      [837, 120, 72],
    ],
    16,
  );
  g.ink = undefined;
  g.loft(
    'chest',
    trim,
    [
      [1291, 54, 50],
      [1273, 75, 65],
      [1258, 113, 82],
    ],
    16,
  );
  if (teen) {
    g.loft(
      'hips',
      trim,
      [
        [886, 151, 97],
        [845, 151, 95],
        [835, 138, 94],
      ],
      16,
    );
    for (let j = -7; j <= 7; j++) {
      const a = j * 0.19;
      g.stroke(
        'hips',
        coat,
        [
          [152 * Math.sin(a), 879, 99 * Math.cos(a)],
          [152 * Math.sin(a), 841, 97 * Math.cos(a)],
        ],
        2,
      );
    }
  }
  if (!teen) {
    g.surface(8, 6, torso, student ? 0xef9485 : 0x984849, (u, v) => {
      const a = (u - 0.5) * (0.81 + 0.3 * v);
      return [132 * Math.sin(a), 1263 - 399 * v, (v < 0.7 ? 92 : 100) * Math.cos(a)];
    });
  }
  g.loft(
    'hips',
    trousers,
    [
      [884, 136, 84],
      [831, 150, 94],
      [796, 150, 97],
      [742, 134, 84],
      [732, 100, 52],
      [732, 0, 0],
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
    if (!teen)
      g.stroke(
        torso,
        trim,
        [
          [sign * 53, 1268, 83],
          [sign * 60, 1200, 91],
          [sign * 56, 1060, 88],
          [sign * 69, 850, 99],
        ],
        8,
        10,
      );
    g.ink = 'body';
    g.loft(
      ([, _y]) => [upper, fore, Math.max(0, Math.min(1, (1050 - _y) / 97))],
      coat,
      [
        [1250, 19, 29, sign * 124],
        [1240, 43, 48, sign * 140],
        [1210, 55, 61, sign * 150],
        [1160, 55, 56, sign * 163],
        [1040, 53, 48, sign * 178],
        [996, 55, 48, sign * 183],
        [920, 49, 46, sign * 187],
        [832, 50, 49, sign * 191],
        [787, 38, 36, sign * 190],
        [779, 33, 31, sign * 190],
      ],
      10,
    );
    g.ink = undefined;
    g.loft(
      fore,
      trim,
      [
        [821, 48, 46, sign * 191],
        [777, 37, 35, sign * 190],
      ],
      10,
    );
    if (teen)
      g.loft(
        upper,
        0x364777,
        [
          [1129, 56, 56, sign * 167],
          [1060, 56, 53, sign * 175],
        ],
        10,
      );
    g.ink = 'body';
    g.loft(
      ([, y]) => [hip, shin, Math.max(0, Math.min(1, (490 - y) / 82))],
      trousers,
      [
        [833, 0, 0, sign * 77],
        [830, 68, 84, sign * 77],
        [764, 75, 103, sign * 77, -9],
        [621, 70, 78, sign * 83],
        [479, 58, 65, sign * 86],
        [441, 59, 64, sign * 87, 9],
        [388, 55, 62, sign * 89],
        [282, 56, 61, sign * 90],
        [153, 50, 49, sign * 93],
        [122, 53, 53, sign * 93],
        [118, 40, 44, sign * 93],
      ],
      12,
    );
    g.loft(
      foot,
      boot,
      [
        [128, 42, 43, sign * 93],
        [79, 52, 61, sign * 93],
        [46, 64, 101, sign * 93, 30],
        [33, 65, 102, sign * 93, 31],
        [18, 65, 104, sign * 93, 31],
      ],
      12,
    );
    g.ink = undefined;
    g.loft(
      foot,
      year === 32 ? 0x291b21 : 0xffe6be,
      [
        [21, 66, 105, sign * 93, 31],
        [4, 66, 105, sign * 93, 31],
        [0, 60, 96, sign * 93, 31],
        [0, 0, 0, sign * 93, 31],
      ],
      12,
    );
    if (year !== 32)
      g.surface(8, 3, foot, 0xffe8c9, (u, v) => {
        const a = (u - 0.5) * (2.18 - v * 0.6);
        // Follow the round boot above the sole, then roll the cap into the instep.
        return [
          sign * 93 + (67 - 3 * v) * Math.sin(a),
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
    g.points[j + 1] = 0.783 + (g.points[j + 1] - 0.546) * 1.18;
    g.points[j + 2] *= 1.12;
  }
  g.part = 'accessories';
  if (year === 32) unicorn(g, 'chest', 94, 1173, 82, 0.84);
  else {
    const leather = teen ? 0x2c405d : 0xf5cda4;
    const anchor: Binding = 'hips';
    g.stroke(
      torso,
      leather,
      [
        [teen ? 108 : -99, 1267, 0],
        [teen ? 104 : -101, 1259, 65],
        [teen ? 89 : -108, 1202, 89],
        [teen ? 7 : -120, 1090, 98],
        [-114, 928, 104],
        [-172, 825, 108],
      ],
      13,
    );
    g.stroke(
      torso,
      leather,
      [
        [teen ? 108 : -99, 1267, 0],
        [teen ? 86 : -117, 1200, -69],
        [teen ? 2 : -112, 1072, -75],
        [-143, 910, -63],
        [-187, 840, 33],
        [-170, 823, 98],
      ],
      13,
    );
    g.ink = 'body';
    g.loft(
      anchor,
      leather,
      [
        [872, 76, 38, -173, 107],
        [855, 92, 53, -173, 107],
        [721, 94, 58, -173, 107],
        [691, 81, 46, -173, 107],
        [682, 60, 41, -173, 107],
        [679, 0, 0, -173, 107],
      ],
      12,
    );
    g.ink = undefined;
    g.stroke(
      anchor,
      trim,
      [
        [-247, 848, 139],
        [-173, 838, 166],
        [-96, 848, 139],
      ],
      3,
    );
    unicorn(g, anchor, -173, 761, 166, 1.35);
  }
}
