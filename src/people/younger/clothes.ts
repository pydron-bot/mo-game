import { Pattern, fade, type Binding, type Point } from '../child/pattern';
import { oval, skin } from '../family/rig';
import { sizes, sides, type Age } from './rig';

export function clothes(age: Age, close: boolean) {
  const g = new Pattern(close),
    d = sizes[age],
    baby = age === 'baby';
  const shirt = baby ? 0xfca3ab : 0xf04668,
    rib = baby ? 0xe97f89 : 0xcd3556,
    pants = baby ? shirt : 0x302932;
  const { shoulder: y, hip: h, knee: k, ankle: a, wrist: w, elbow: e, belly: r } = d;
  const body: Binding = ([, v]) =>
    v < (h + y) / 2
      ? ['hips', 'spine', fade(v, h, (h + y) / 2)]
      : ['spine', 'chest', fade(v, (h + y) / 2, y - 26)];
  g.ink = 'body';
  g.loft('neck', skin, [
    [y + 4, 42, 40],
    [d.chin + 32, 41, 39],
  ]);
  g.loft(
    body,
    shirt,
    [
      [baby ? h - 48 : h + 10, 50, 51],
      [baby ? h - 28 : h + 19, r - 10, 79],
      [h + 43, r, 86, 0, 6],
      [h + 88, r - 7, 79, 0, 5],
      [y - 30, r - 14, 63],
      [y + 3, d.arm + 6, 58],
      [y + 23, 45, 46],
    ],
    12,
  );
  g.loft('chest', rib, [
    [y + 11, 56, 54],
    [y + 16, 56, 54],
    [y + 26, 45, 44],
  ]);
  g.loft('hips', pants, [
    [h - 55, 25, 42],
    [h - 38, r - 19, 72],
    [h - 4, r, 82],
    [h + 31, r - 7, 76],
    [h + 33, 34, 46],
  ]);
  g.ink = undefined;
  if (baby) {
    for (const x of [-6, 6])
      g.stroke(
        body,
        rib,
        [
          [x, y + 11, 54],
          [x, y - 31, 64],
          [x, h + 87, 85],
          [x, h + 41, 93],
          [x, h - 5, 83],
          [x, h - 37, 72],
        ],
        1.3,
      );
    oval(g, 'chest', 0xffd1bf, [0, y + 10, 54], [5, 5, 3], 6, 3);
  } else {
    g.loft(
      body,
      rib,
      [
        [h + 6, r - 8, 83],
        [h + 10, r, 88],
        [h + 33, r - 1, 92],
        [h + 36, r - 4, 87],
      ],
      12,
    );
    for (let i = -7; i <= 7; i++) {
      const t = i * 0.19;
      g.stroke(
        body,
        0xa52b49,
        [
          [r * Math.sin(t), h + 11, 88 * Math.cos(t)],
          [r * Math.sin(t), h + 32, 92 * Math.cos(t)],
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
      [y - 9, 36, 38, u],
      [y + 10, 25, 31, u - s * 6],
      [y + 19, 2, 6, u - s * 16],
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
          [b + s * 6, w - 29, 7 + i * 12],
          [b + s * 4, w - 46, 8 + i * 12],
          [b - s * 5, w - 57 + 4 * i * i, 8 + i * 12],
        ],
        8,
        5,
        5,
      );
    g.ink = 'body';
    g.loft(
      leg,
      pants,
      [
        [a - 12, 30, 35, x],
        [a + 26, 43, 46, x],
        [k - 25, d.leg - 10, 49, x],
        [k + 8, d.leg - 6, 52, x, 4],
        [k + 44, d.leg - 3, 54, x],
        [h - 36, d.leg, 61, x],
        [h + 8, d.leg - 3, 68, x],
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
        [a + 20, 46, 50, x],
        [a + 24, 52, 53, x],
        [a + 50, 52, 53, x],
        [a + 54, 48, 51, x],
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
      g.ink = undefined;
      for (let i = 0; i < 3; i++) {
        const p: Point = [x, 45 + i * 9, 86 - i * 12];
        g.stroke(foot, 0xffe7c7, [[x - 22, p[1], p[2] - 7], p, [x + 22, p[1], p[2] - 7]], 4);
      }
    }
  }
  return g.geometry();
}
