import { Pattern, fade, type Binding, type Point } from '../child/pattern';
import { oval } from '../family/rig';
import { flesh as skin } from './face';
import { sizes, sides, type Age } from './rig';

export function clothes(age: Age, close: boolean) {
  const g = new Pattern(close),
    d = sizes[age],
    baby = age === 'baby';
  const shirt = baby ? 0xfba6ae : 0xf2587c,
    rib = baby ? 0xec8792 : 0xd6426a,
    pants = baby ? shirt : 0x3a343a;
  const { shoulder: y, hip: h, knee: k, ankle: a, wrist: w, elbow: e, belly: r } = d;
  const body: Binding = ([, v]) =>
    v < (h + y) / 2
      ? ['hips', 'spine', fade(v, h, (h + y) / 2)]
      : ['spine', 'chest', fade(v, (h + y) / 2, y - 26)];
  g.ink = 'body';
  g.loft('neck', skin, [
    [y + 2, 52, 50],
    [y + 16, 40, 40, 0, 2],
    [d.chin + 32, baby ? 38 : 33, 36],
  ]);
  // From the side: the belly in front and, on the baby, a round seat behind.
  // The toddler's shirt puffs out over a snug band.
  g.loft(
    body,
    shirt,
    baby
      ? [
          [h - 52, 0, 0, 0, -8],
          [h - 46, r - 38, 46, 0, -9],
          [h - 32, r - 15, 66, 0, -9],
          [h - 12, r - 4, 79, 0, -7],
          [h + 16, r, 87, 0, -4],
          [h + 54, r, 88, 0, 0],
          [h + 92, r - 6, 81, 0, 5],
          [h + 130, r - 13, 72, 0, 7],
          [y - 18, d.arm + 7, 62, 0, 4],
          [y + 4, d.arm - 4, 56],
          [y + 17, 50, 50],
          [y + 24, 46, 46],
        ]
      : [
          [h + 12, 50, 51],
          [h + 24, r - 16, 72, 0, 4],
          [h + 38, r - 7, 80, 0, 4],
          [h + 52, r + 3, 92, 0, 5],
          [h + 70, r + 4, 95, 0, 5],
          [h + 112, r - 4, 88, 0, 6],
          [h + 156, r - 11, 77, 0, 7],
          [y - 30, r - 15, 67, 0, 4],
          [y - 4, d.arm + 3, 59],
          [y + 9, d.arm - 10, 54],
          [y + 17, 48, 48],
        ],
    12,
  );
  // A soft round neckband, lower in front.
  const band = [
    [-4, -7],
    [5, -5],
    [7, 3],
    [1, 8],
    [-7, 5],
  ];
  g.surface(
    close ? 26 : 14,
    band.length - 1,
    'chest',
    rib,
    (u, _v, _i, j) => {
      const a = u * 2 * Math.PI,
        [out, up] = band[j];
      return [(49 + out) * Math.sin(a), y + (baby ? 21 : 17) + up - 9 * Math.cos(a), (48 + out) * Math.cos(a) + 3];
    },
    true,
  );
  if (!baby)
    g.loft('hips', pants, [
      [h - 62, 25, 46, 0, -6],
      [h - 48, r - 24, 60, 0, -6],
      [h - 20, r - 6, 73, 0, -3],
      [h + 8, r - 3, 77],
      [h + 31, r - 10, 73],
      [h + 33, 34, 46],
    ]);
  g.ink = undefined;
  if (baby) {
    for (const x of [-6, 6])
      g.stroke(
        body,
        rib,
        [
          [x, y + 5, 56],
          [x, y - 24, 68],
          [x, h + 130, 79],
          [x, h + 92, 86],
          [x, h + 54, 88],
          [x, h + 16, 83],
          [x, h - 18, 69],
        ],
        1.3,
      );
    oval(g, 'chest', 0xffd1bf, [0, y - 5, 62], [6, 6, 3], 6, 3);
  } else {
    g.loft(
      body,
      rib,
      [
        [h + 6, r - 11, 79, 0, 1],
        [h + 10, r - 5, 85, 0, 1],
        [h + 34, r - 4, 87, 0, 1],
        [h + 39, r - 8, 83, 0, 2],
      ],
      12,
    );
    for (let i = -7; i <= 7; i++) {
      const t = i * 0.19;
      g.stroke(
        body,
        0xa52b49,
        [
          [(r - 5) * Math.sin(t), h + 11, 85 * Math.cos(t) + 1],
          [(r - 4) * Math.sin(t), h + 33, 87 * Math.cos(t) + 1],
        ],
        1,
      );
    }
  }
  for (const side of sides) {
    const s = side === 'L' ? 1 : -1,
      x = s * d.leg,
      u = s * d.arm,
      v = s * (d.arm + 30),
      b = s * (d.arm + 51);
    const arm: Binding = ([, p]) => [`upperArm${side}`, `lowerArm${side}`, 1 - fade(p, e - 30, e + 30)];
    const leg: Binding = ([, p]) => [`thigh${side}`, `shin${side}`, 1 - fade(p, k - 33, k + 33)];
    const foot = `foot${side}` as const,
      hand = `hand${side}` as const;
    g.ink = 'body';
    g.loft(arm, shirt, [
      [w, 26, 26, b, 5],
      [w + 22, 36, 36, b, 5],
      [e - 15, 35, 35, v + s * 6],
      [e + 15, 34, 36, v - s * 5],
      [y - 28, 37, 39, u + s * 5],
      [y - 9, 33, 37, u - s * 2],
      [y + 5, 25, 32, u - s * 11],
      [y + 13, 13, 21, u - s * 22],
      [y + 16, 0, 0, u - s * 32],
    ]);
    g.loft(`lowerArm${side}`, rib, [
      [w - 2, 28, 28, b, 5],
      [w + 2, 31, 31, b, 5],
      [w + 16, 30, 31, b, 5],
    ]);
    if (!baby)
      g.loft(`upperArm${side}`, 0x244e9b, [
        [e + 9, 37, 39, v - s * 3],
        [e + 53, 39, 40, u + s * 15],
      ]);
    oval(g, hand, skin, [b, w - 16, 6], [22, 27, 25], close ? 10 : 7, 5);
    oval(g, hand, skin, [b - s * 21, w - 21, 22], [10, 18, 10], 6, 4);
    g.ink = undefined;
    for (let i = -1; i <= 1; i++)
      g.stroke(
        hand,
        skin,
        [
          [b + s * 5, w - 26, 7 + i * 13],
          [b + s * 4, w - 40, 8 + i * 13],
          [b, w - 50 + 3 * i * i, 8 + i * 12],
        ],
        9.5,
        7,
        5,
      );
    g.ink = 'body';
    g.loft(
      leg,
      pants,
      [
        [a - 12, 30, 35, x, -4],
        [a + 26, 43, 47, x, -7],
        [k - 25, d.leg - 10, 50, x, -8],
        [k + 8, d.leg - 6, 54, x, -5],
        [k + 44, d.leg - 3, 57, x, -7],
        [h - 36, d.leg, 62, x, -6],
        [h + 8, d.leg - 3, 68, x, -4],
        [h + 27, 26, 42, x],
      ],
      10,
    );
    if (baby) {
      g.loft(
        foot,
        shirt,
        [
          [0, 0, 0, x, 20],
          [0, 36, 51, x, 20],
          [6, 45, 60, x, 21],
          [24, 44, 59, x, 21],
          [41, 38, 50, x, 12],
          [56, 26, 25, x],
          [58, 0, 0, x],
        ],
        10,
      );
    } else {
      g.loft(`shin${side}`, 0x232027, [
        [a + 20, 46, 51, x, -7],
        [a + 24, 52, 56, x, -7],
        [a + 50, 52, 56, x, -8],
        [a + 54, 48, 53, x, -8],
      ]);
      g.loft(
        foot,
        0xc92e38,
        [
          [12, 48, 76, x, 27],
          [33, 48, 74, x, 27],
          [42, 44, 68, x, 22],
          [66, 41, 47, x, 2],
          [82, 37, 40, x],
        ],
        10,
      );
      g.loft(
        foot,
        0xffe7c7,
        [
          [0, 0, 0, x, 28],
          [0, 45, 73, x, 28],
          [6, 51, 79, x, 28],
          [21, 51, 79, x, 28],
          [25, 48, 76, x, 28],
        ],
        10,
      );
      // A rubber toe cap.
      oval(g, foot, 0xffe7c7, [x, 25, 74], [40, 22, 30], close ? 14 : 8, close ? 7 : 5);
      g.ink = undefined;
      for (let i = 0; i < 3; i++) {
        const p: Point = [x, 50 + i * 9, 74 - i * 12];
        g.stroke(foot, 0xffe7c7, [[x - 22, p[1], p[2] - 7], p, [x + 22, p[1], p[2] - 7]], 4);
      }
    }
  }
  return g.geometry();
}
