import { Pattern, mix, type Point, type Section } from './pattern';
import { hairstyle } from './hair';

export const skin = 0xf1b371,
  shade = 0xb96a37;
const ink = 0x271511;
export type Expression = 'smile' | 'anger' | 'laugh';
const profile: Section[] = [
  [1552, 3, 3, 0, 8],
  [1543, 43, 51, 0, 12],
  [1511, 75, 81, 0, 15],
  [1482, 81, 88, 0, 18],
  [1453, 80, 88, 0, 20],
  [1432, 76, 80, 0, 27],
  [1406, 67, 68, 0, 39],
  [1385, 53, 44, 0, 62],
  [1364, 34, 23, 0, 81],
  [1355, 20, 24, 0, 78],
  [1352, 2, 2, 0, 87],
];
function front(x: number, y: number, lift = 2): Point {
  const j = profile.findIndex((r) => r[0] <= y);
  const a = profile[j - 1],
    b = profile[j],
    t = (a[0] - y) / (a[0] - b[0]);
  const width = mix(a[1], b[1], t);
  return [
    x,
    y,
    lift + mix(a[4] ?? 0, b[4] ?? 0, t) + mix(a[2], b[2], t) * Math.sqrt(Math.max(0, 1 - (x / width) ** 2)),
  ];
}

export function portrait(g: Pattern, mood: Expression = 'smile') {
  const angry = mood === 'anger',
    laugh = mood === 'laugh';
  g.outline = true;
  g.loft('head', skin, profile, g.close ? 22 : 15);
  g.outline = false;
  for (const s of [-1, 1]) {
    const ear = 79 * s;
    g.loft(
      'head',
      skin,
      [
        [1460, 1, 4, ear, 22],
        [1451, 11, 17, ear, 20],
        [1427, 12, 11, ear, 19],
        [1417, 3, 8, ear, 22],
      ],
      8,
    );
    g.stroke(
      'head',
      shade,
      [
        [89 * s, 1431, 23],
        [91 * s, 1446, 22],
        [87 * s, 1445, 30],
      ],
      1.4,
      2.6,
    );
    const eye = (u: number, v: number, lift: number) => {
      const x = (10 + 49 * u) * s;
      const curve = Math.sin(Math.PI * u);
      const y = 1455 + u * (angry ? 13 : 6) + (laugh ? curve * 9 : curve * (v * 16 - 8));
      return front(x, y, lift);
    };
    g.surface(g.close ? 16 : 8, 2, 'eyes', 0xffebb8, (u, v) => eye(u, v, 2.4));
    g.surface(8, 2, 'eyes', ink, (u, v) => eye(0.44 + (u - 0.5) * (0.31 + 0.06 * Math.sin(v * Math.PI)), v, 3.7));
    g.stroke(
      'eyes',
      ink,
      [0, 0.27, 0.53, 0.87, 1.05].map((u) => eye(u, 1, 4)),
      1.7,
      2.65,
    );
    g.stroke('eyes', ink, [eye(0.71, 1, 4), eye(1.115, 1, 4)], 3, 0.1);
    if (g.close) g.stroke('eyes', 0xfff0bf, [eye(0.35, 0.7, 5), eye(0.31, 0.75, 5)], 0.92, 0.48);
    // One straight, weighty brush stroke with a taper at each temple.
    g.surface(12, 2, 'brows', ink, (u, v) => {
      const top = (angry ? 1470 + 22 * u : 1485 + u * 5 + s * 4) - 10 * u ** 6;
      return front(s * (12 + 51 * u), top - (1 - v) * (12 - 10 * u ** 4), 4);
    });
    for (const [x, y, r] of [
      [11, 1441, 1.3],
      [23, 1433, 2.1],
      [34, 1438, 1.4],
      [43, 1430, 2.55],
      [53, 1436, 1.7],
      [58, 1425, 1.3],
      [31, 1426, 1.1],
    ]) {
      g.surface(
        6,
        1,
        'head',
        0x96431e,
        (u, v) =>
          front(x * s + r * v * Math.sin(u * Math.PI * 2), y + 2 * s + v * r * Math.cos(u * Math.PI * 2), 2.2),
        true,
      );
    }
    if (g.close)
      g.stroke('head', 0x633018, [front(19 * s, 1358), front(54 * s, 1389), front(72 * s, 1423)], 1.9, 0.8);
  }
  g.loft(
    'head',
    skin,
    [
      [1460, 3, 5, 0, 102],
      [1430, 8, 10, 0, 112],
      [1423, 10, 11, 0, 117],
      [1416, 5, 8, 0, 108],
    ],
    9,
  );
  g.stroke(
    'head',
    0x783316,
    [
      [-10, 1419, 114],
      [-4, 1421, 123],
      [3, 1420, 122],
      [7, 1416, 116],
    ],
    1.1,
    0.3,
  );
  g.stroke(
    'head',
    0x723318,
    [
      [7, 1419, 118],
      [10, 1425, 120],
      [6, 1431, 118],
    ],
    1.2,
    0.38,
  );
  const lip = (u: number, v: number, d: number) => {
    const a = u * 2 - 1;
    const y = laugh ? 1408 + 6 * a + 4 * a * a : angry ? 1399 - 6 * a * a : 1396 + 7 * a * a + 3 * a;
    return front(a * (angry ? 23 : 39), y - (1 - v) * (laugh ? 41 : 3) * (1 - a * a), d);
  };
  g.surface(14, 3, 'smile', 0x451c16, (u, v) => lip(u, v, 3));
  g.stroke(
    'smile',
    ink,
    [0, 0.24, 0.56, 0.8, 1].map((u) => lip(u, 1, 3.4)),
    1.35,
    0.95,
  );
  g.surface(12, 1, 'smile', 0xffedbe, (u, v) => lip(0.05 + 0.9 * u, 1 - (laugh ? 0.31 : 0) * v, 4.1));
  g.surface(12, 1, 'smile', 0xd36136, (u, v) =>
    lip(0.18 + 0.65 * u, (laugh ? 0.36 : 0.08) * v * Math.sin(Math.PI * u), 4),
  );
  hairstyle(g);
}
