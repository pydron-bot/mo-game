import { Pattern, fade, type Binding, type Section } from './pattern';
import { skin, ink } from './face';

export const pink = 0xe93f81,
  cream = 0xffe6b8;
export const torso: Binding = ([, y]) =>
  y > 746 ? ['spine', 'chest', fade(y, 746, 841)] : ['hips', 'spine', fade(y, 625, 730)];
export function side(s: number) {
  const upper = s > 0 ? 'upperArmL' : 'upperArmR',
    lower = s > 0 ? 'lowerArmL' : 'lowerArmR',
    hand = s > 0 ? 'handL' : 'handR';
  const thigh = s > 0 ? 'thighL' : 'thighR',
    calf = s > 0 ? 'shinL' : 'shinR',
    foot = s > 0 ? 'footL' : 'footR';
  const leg: Binding = ([, y]) =>
    y > 445
      ? [thigh, 'hips', fade(y, 540, 628)]
      : y < 160
        ? [foot, calf, fade(y, 36, 99)]
        : [calf, thigh, fade(y, 259, 367)];
  const arm: Binding = ([, y]) =>
    y > 808
      ? [upper, 'chest', fade(y, 874, 965) * 0.38]
      : y < 656
        ? [hand, lower, fade(y, 526, 579)]
        : [lower, upper, fade(y, 663, 771)];
  return { upper, lower, leg, arm, foot, hand } as const;
}
export function hands(g: Pattern, dream: boolean) {
  for (const s of [-1, 1]) {
    const { arm } = side(s),
      x = 149 * s;
    g.outline = true;
    const fist = dream && s < 0;
    g.loft(arm, skin, [
      [684, 29, 32, x],
      [603, 23, 26, x],
      [546, 21, 24, x],
      [519, fist ? 37 : 27, 34, x, 5],
      [497, fist ? 32 : 17, 26, x, 7],
      [fist ? 474 : 490, 4, 6, x, 9],
    ]);
    g.outline = false;
    for (let i = 0; i < 4; i++) {
      const z = -14 + i * 14;
      const bone = (
        s > 0
          ? (['pinkyL', 'ringL', 'middleL', 'indexL'] as const)
          : (['pinkyR', 'ringR', 'middleR', 'indexR'] as const)
      )[i];
      const endX = x + s * (fist ? -18 : 7.2),
        endY = fist ? 491 : 461 + 4 * Math.abs(i - 2);
      if (g.close) {
        g.loft(
          bone,
          skin,
          [
            [endY + 5, 6, 6, endX, z + 7],
            [endY, 7, 7, endX, z + 7],
            [endY - 3, 4, 5, endX, z + 7],
            [endY - 4, 1, 1, endX, z + 7],
          ],
          5,
        );
        if (i > 0)
          g.stroke(
            bone,
            0x984f36,
            [
              [x + s * 21, 498, z - 6],
              [x + s * 15, 483, z - 3],
              [endX + s * 4, endY + 10, z + 1],
            ],
            0.65,
            1,
            3,
          );
      }
      g.stroke(
        bone,
        skin,
        [
          [x + s * 14, 503, z],
          [x + s * (fist ? 7 : 13), 481, z + 4],
          [endX, endY, z + 7],
        ],
        7.8,
        6.6,
        g.close ? 8 : 5,
      );
    }
    if (g.close)
      g.loft(
        s > 0 ? 'thumbL' : 'thumbR',
        skin,
        [
          [fist ? 501 : 488, 7, 8, x - s * 25, 39],
          [fist ? 495 : 482, 8, 8, x - s * 25, 39],
          [fist ? 489 : 476, 5, 5, x - s * 25, 39],
          [fist ? 488 : 475, 1, 1, x - s * 25, 39],
        ],
        5,
      );
    g.stroke(
      s > 0 ? 'thumbL' : 'thumbR',
      skin,
      [
        [x, 527, 21],
        [x - s * 16, 510, 36],
        [x - s * 25, fist ? 495 : 482, 39],
      ],
      14,
      8,
      8,
    );
  }
}
export function legs(g: Pattern, color: number, fit: 'silk' | 'tights' | 'jeans' | 'sleep') {
  const slim = fit === 'tights',
    sleep = fit === 'sleep',
    denim = fit === 'jeans';
  const r = slim ? 41 : fit === 'silk' ? 61 : denim ? 56 : 65;
  g.outline = true;
  // Both legs run under a continuous waistband, including the hidden back.
  g.loft(
    torso,
    color,
    [
      [688, 96, 72],
      [645, slim ? 102 : 117, slim ? 72 : 88],
      [586, slim ? 115 : denim ? 124 : 132, slim ? 72 : denim ? 84 : 92],
      [533, 112, slim ? 73 : 83],
      [495, 55, 64],
      [491, 1, 1],
    ],
    16,
  );
  for (const s of [-1, 1]) {
    const { leg } = side(s),
      x = s * 72;
    const end = slim || sleep ? 44 : denim ? 103 : 85;
    const rings: Section[] = [
      [635, 45, 65, x * 0.79],
      [583, slim ? 51 : denim ? 61 : 69, slim ? 64 : denim ? 70 : 88, x * 0.9],
      [505, slim ? 52 : denim ? 62 : 70, slim ? 63 : denim ? 76 : 89, x],
      [405, r + 5, r + 18, x],
      [359, r + 2, r + 16, x, 1],
      [314, r, r + 14, x, 3],
      [274, r, r + 14, x],
      [199, r + 1, r + 14, x, -4],
      [end + 32, slim ? 33 : r, r + 13, x],
      [end, slim ? 29 : sleep ? 44 : r, slim ? 34 : r + 12, x],
      [end, 2, 2, x],
    ];
    g.loft(leg, color, rings, 14);
    g.outline = false;
    if (denim)
      g.loft(
        leg,
        0x91a3ae,
        [
          [130, 54, 72, x],
          [128, 59, 74, x],
          [89, 59, 74, x],
          [87, 55, 70, x],
        ],
        14,
      );
    if (!slim)
      g.stroke(
        leg,
        denim ? 0x253753 : 0x1d1748,
        [
          [x + s * (denim ? 66 : 69), 531, 15],
          [x + s * r, 324, 13],
          [x + s * r, end + 4, 11],
        ],
        1.6,
      );
    g.outline = true;
  }
}
function feet(g: Pattern) {
  for (const s of [-1, 1]) {
    const { leg, foot } = side(s),
      x = 72 * s;
    g.outline = true;
    g.loft(
      leg,
      skin,
      [
        [126, 33, 40, x],
        [60, 34, 39, x],
        [42, 41, 70, x, 22],
        [26, 46, 93, x, 43],
        [6, 45, 91, x, 43],
        [2, 28, 69, x, 42],
      ],
      12,
    );
    g.outline = false;
    for (let k = 0; k < 5; k++) {
      const w = 13 - k * 1.3,
        u = x + (k - 2) * 18 * s,
        z = 136 - 2 * k * k;
      g.loft(
        foot,
        skin,
        [
          [w * 2, 2, 8, u, z],
          [w * 1.47, w, 17, u, z],
          [5, w, 17, u, z],
          [2, 5, 11, u, z],
        ],
        6,
      );
    }
  }
}
export function tunic(g: Pattern) {
  legs(g, 0x302e69, 'silk');
  feet(g);
  hands(g, true);
  g.outline = true;
  g.loft(
    torso,
    pink,
    [
      [956, 49, 46],
      [936, 77, 59],
      [915, 101, 68],
      [879, 111, 79],
      [811, 103, 83],
      [740, 99, 81],
      [683, 109, 84],
      [644, 121, 95],
      [615, 138, 93],
      [582, 140, 84],
      [558, 132, 73],
    ],
    18,
  );
  g.outline = false;
  for (const s of [-1, 1]) {
    const x = s * 145;
    g.outline = true;
    g.loft(
      side(s).arm,
      pink,
      [
        [917, 4, 9, s * 97],
        [893, 40, 54, s * 109],
        [865, 47, 61, s * 121],
        [795, 44, 53, s * 134],
        [750, 42, 48, s * 139],
        [713, 44, 49, s * 141],
        [671, 44, 54, x],
        [s < 0 ? 587 : 620, 48, 58, x],
        [s < 0 ? 586 : 619, 4, 7, x],
      ],
      12,
    );
    g.outline = false;
    g.loft(side(s).arm, 0x81244a, [
      [s < 0 ? 598 : 633, 52, 59, x],
      [s < 0 ? 593 : 628, 52, 59, x],
    ]);
  }
  g.loft(
    'chest',
    pink,
    [
      [980, 45, 43],
      [971, 54, 52],
      [951, 59, 55],
      [944, 71, 59],
    ],
    14,
  );
  g.stroke(
    'chest',
    ink,
    [
      [46, 968, 32],
      [14, 944, 62],
      [-45, 914, 67],
      [-77, 882, 63],
      [-92, 837, 43],
    ],
    2.6,
  );
  for (const [x, y, z] of [
    [-28, 932, 65],
    [-59, 902, 66],
    [-82, 866, 58],
  ]) {
    g.stroke(
      'chest',
      ink,
      [
        [x - 13, y + 7, z - 5],
        [x + 13, y - 7, z + 8],
      ],
      3.4,
    );
    g.loft(
      'chest',
      0xffc264,
      [
        [y + 6, 2, 2, x, z + 3],
        [y, 6, 6, x, z + 4],
        [y - 6, 1, 1, x, z + 3],
      ],
      6,
    );
  }
}
