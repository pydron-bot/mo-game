import { Pattern, type Binding, type Point } from './pattern';
import { side, hands, legs, torso } from './body';
import { ink } from './face';

export type Dress = 'green' | 'plaid' | 'santa';
export const fabricColor = { green: 0x93935a, plaid: 0xc13231, santa: 0xb92432 };
const ivory = 0xffeed3,
  gold = 0xf3af39,
  black = 0x392422;
function dot(g: Pattern, binding: Binding, x: number, y: number, z: number, r: number, color: number) {
  g.loft(
    binding,
    color,
    [
      [y + r, 0.1, 0.1, x, z],
      [y + 0.56 * r, 0.89 * r, 0.56 * r, x, z],
      [y - 0.47 * r, 0.91 * r, 0.56 * r, x, z],
      [y - r, 0.1, 0.1, x, z],
    ],
    8,
  );
}
function glasses(g: Pattern) {
  for (const s of [-1, 1]) {
    const x = s * 54;
    const ring = (u: number, w: number): Point => [
      x + Math.cos(u) * w,
      1092 + Math.sin(u) * w,
      155 - s * Math.cos(u) * 14,
    ];
    for (const [w, col] of [
      [37, ink],
      [35, 0xbc142d],
      [30, gold],
    ])
      g.surface(24, 1, 'head', col, (u, v) => ring(u * Math.PI * 2, w - 6 * v), true);
    g.stroke(
      'head',
      0x8b1427,
      [
        [s * 90, 1099, 142],
        [s * 113, 1107, 98],
        [s * 119, 1103, 32],
      ],
      4.6,
    );
    const star = (i: number): Point => {
      const a = (i * Math.PI) / 5;
      const r = i % 2 ? 17 : 32;
      return [x + s * 42 + Math.sin(a) * r, 1132 + Math.cos(a) * r, 158];
    };
    g.surface(10, 1, 'head', gold, (_u, v, i) => (v ? star(i) : [x + s * 42, 1132, 159]), true);
  }
  g.stroke(
    'head',
    0xbc142d,
    [
      [-19, 1093, 156],
      [0, 1097, 163],
      [19, 1093, 156],
    ],
    6,
  );
}
function shoes(g: Pattern, dress: Dress) {
  const boot = dress === 'santa';
  for (const s of [-1, 1]) {
    const { leg, foot } = side(s),
      x = 72 * s;
    g.outline = true;
    if (boot) {
      g.loft(
        leg,
        black,
        [
          [193, 61, 75, x],
          [174, 58, 74, x],
          [117, 53, 72, x],
          [66, 51, 70, x],
          [23, 54, 66, x],
        ],
        12,
      );
      g.loft(leg, ink, [
        [197, 64, 77, x],
        [184, 64, 76, x],
      ]);
    }
    g.loft(
      foot,
      0x361d19,
      [
        [26, 58, 96, x, 36],
        [5, 59, 98, x, 37],
        [0, 47, 87, x, 35],
        [0, 1, 1, x, 34],
      ],
      12,
    );
    g.loft(
      foot,
      boot ? black : 0xbf272e,
      [
        [84, 32, 44, x],
        [68, 47, 64, x, 9],
        [53, 50, 91, x, 32],
        [38, 57, 98, x, 38],
        [18, 58, 97, x, 37],
      ],
      14,
    );
    g.outline = false;
    if (!boot) {
      g.stroke(
        foot,
        0xa71e22,
        [
          [x - 42, 62, 28],
          [x, 89, 56],
          [x + 42, 62, 28],
        ],
        9,
      );
      dot(g, foot, x + s * 37, 77, 48, 8, gold);
      if (dress === 'plaid')
        for (let i = -2; i <= 2; i++) dot(g, foot, x + i * 15, 48 - 2 * i * i, 129 - 3 * i * i, 2.8, 0xffb880);
    }
  }
}
export function dresses(g: Pattern, dress: Dress) {
  const santa = dress === 'santa',
    plaid = dress === 'plaid',
    tone = fabricColor[dress];
  legs(g, plaid ? 0x443537 : 0x98202b, 'tights');
  shoes(g, dress);
  hands(g, false);
  if (plaid) glasses(g);
  g.outline = true;
  g.loft(
    torso,
    tone,
    [
      [951, 54, 45],
      [922, 102, 70],
      [889, 119, 80],
      [824, 110, 84],
      [765, 101, 81],
      [700, 110, 84],
      [674, 114, 85],
    ],
    18,
  );
  for (const s of [-1, 1]) {
    const { arm } = side(s);
    const x = s * 149;
    g.outline = true;
    g.loft(
      arm,
      tone,
      [
        [923, 4, 9, s * 99],
        [904, 39, 48, s * 114],
        [866, 49, 54, s * 120],
        [778, 43, 49, s * 135],
        [689, 48, 53, x],
        [602, 54, 58, x],
        [571, 38, 45, x],
      ],
      12,
    );
    g.outline = false;
    g.loft(arm, santa ? ivory : tone, [
      [599, 44, 51, x],
      [santa ? 569 : 576, santa ? 55 : 39, 52, x],
      [546, 42, 48, x],
      [545, 15, 27, x],
    ]);
    if (santa || plaid) dot(g, 'chest', s * 39, 924, 53, 36, ivory);
  }
  g.loft(
    torso,
    santa ? black : plaid ? 0x731721 : 0x777746,
    [
      [739, 115, 101],
      [santa ? 657 : 713, 124, 108],
    ],
    16,
  );
  if (santa) {
    for (const y of [859, 786]) dot(g, 'chest', 0, y, 84, 19, black);
    g.stroke(
      torso,
      gold,
      [
        [-28, 676, 110],
        [-28, 727, 108],
        [28, 727, 108],
        [28, 676, 110],
        [-28, 676, 110],
      ],
      6,
    );
  }
}
