import { Pattern, type Point } from './pattern';

// Broad, tapered locks with a turned ridge rather than round cords.
export function hairstyle(g: Pattern) {
  const ink = 0x261715,
    light = 0x3a2120;
  function lock(bone: 'locks' | 'tail' | 'head', path: Point[], radii: number[], tone = ink, depth = 0.82) {
    const sides = g.close ? 9 : 5;
    const track = path.map(([x, y, z], j) => ({ x, y, z, r: radii[j] }));
    g.surface(
      sides,
      path.length - 1,
      bone,
      tone,
      (u, _v, _i, j) => {
        const { x, y, z, r } = track[j];
        const a = track[Math.max(0, j - 1)],
          b = track[Math.min(j + 1, path.length - 1)];
        const theta = Math.atan2(b.x - a.x, a.y - b.y);
        const w = Math.cos(2 * Math.PI * u) * r;
        return [x + Math.cos(theta) * w, y + Math.sin(theta) * w, z + Math.sin(2 * Math.PI * u) * r * depth];
      },
      true,
    );
  }
  // Nape and side part. Leave the temples open above the ears.
  g.surface(
    g.close ? 38 : 21,
    8,
    'head',
    ink,
    (u, v) => {
      const a = 2 * Math.PI * u,
        c = Math.cos(a);
      const phi = v * (1.87 - 0.94 * c + 0.09 * Math.sin(a * 3));
      return [91 * Math.sin(phi) * Math.sin(a), 1469 + 99 * Math.cos(phi), 9 + 106 * Math.sin(phi) * c];
    },
    true,
  );
  for (const s of [-1, 1]) {
    lock(
      'head',
      [
        [56 * s, 1526, 64],
        [75 * s, 1498, 53],
        [76 * s, 1468, 45],
        [75 * s, 1430, 48],
        [83 * s, 1416, 57],
      ],
      [13, 15, 13, 5, 0],
    );
    lock(
      'head',
      [
        [55 * s, 1456, -34],
        [60 * s, 1422, -20],
        [43 * s, 1399, -30],
        [51 * s, 1378, -17],
        [64 * s, 1372, -16],
      ],
      [17, 19, 11, 5, 0],
    );
  }
  // Part high on her left. The longest blade passes the opposite temple.
  lock(
    'head',
    [
      [29, 1555, 40],
      [10, 1554, 67],
      [-20, 1533, 90],
      [-51, 1502, 96],
      [-72, 1479, 72],
      [-88, 1450, 44],
    ],
    [8, 18, 19, 13, 8, 0],
  );
  lock(
    'head',
    [
      [24, 1555, 53],
      [10, 1535, 88],
      [-7, 1503, 106],
      [-25, 1484, 108],
    ],
    [9, 13, 6, 0],
  );
  lock(
    'head',
    [
      [27, 1553, 56],
      [18, 1526, 104],
      [14, 1503, 112],
      [8, 1488, 111],
    ],
    [9, 9, 5, 0],
  );
  lock(
    'head',
    [
      [27, 1553, 51],
      [53, 1540, 63],
      [70, 1520, 76],
      [93, 1472, 52],
    ],
    [10, 13, 8, 0],
    light,
  );
  lock(
    'locks',
    [
      [33, 1555, 45],
      [62, 1541, 74],
      [91, 1521, 59],
      [109, 1489, 54],
    ],
    [6, 10, 6, 0],
  );
  lock(
    'locks',
    [
      [68, 1505, 42],
      [82, 1478, 44],
      [94, 1452, 45],
      [119, 1423, 47],
      [125, 1401, 47],
      [119, 1382, 44],
      [101, 1360, 46],
      [93, 1342, 52],
      [100, 1327, 57],
      [111, 1321, 61],
    ],
    [11, 11, 9, 7, 6, 5, 3, 2, 1, 0],
  );
  lock(
    'locks',
    [
      [-69, 1504, 37],
      [-77, 1472, 50],
      [-76, 1424, 44],
      [-80, 1396, 43],
      [-88, 1384, 45],
    ],
    [8, 7, 4, 2, 0],
  );
  // Eight independently pointed wisps fan out from the same tie.
  for (const [i, [x, y, z, w]] of [
    [-163, 1545, -188, 18],
    [-182, 1421, -199, 24],
    [-151, 1310, -174, 24],
    [-117, 1190, -137, 30],
    [-94, 1212, -123, 30],
    [-67, 1258, -94, 25],
    [-80, 1327, -106, 23],
    [-114, 1260, -177, 21],
  ].entries()) {
    const short = i < 2;
    const radius = short ? 0.67 : 1;
    const p: Point[] = [
      [-35, 1530, -60],
      [-44, 1553, -84],
      [-74, 1570, -105],
      [-101, 1557, -121],
    ];
    if (i === 0) p[3] = [-122, 1575, -137];
    if (!short) p.push([x * 0.36 - 61, 1512, z * 0.44 - 63], [x * 0.74 - 22, 1459, z * 0.73 - 30]);
    p.push([x * 0.93, y + (i === 0 ? 10 : 75), z - 8], [x, y, z]);
    lock(
      'tail',
      p,
      [20, 21, 24, 24, ...(short ? [] : [w + 6, w]), w * 0.72, 0.15].map((x) => x * radius),
      i % 3 === 0 ? 0x2e1b17 : ink,
      1.15,
    );
  }
  g.stroke(
    'head',
    0xad3917,
    [
      [-21, 1513, -57],
      [-39, 1532, -72],
      [-48, 1540, -77],
    ],
    32,
    34,
    11,
  );
  if (g.close) {
    for (let j = 0; j < 4; j++) {
      const y = 1521 + j * 5;
      g.stroke(
        'head',
        0xba4d21,
        [
          [-65, y, -49],
          [-56, y + 33, -58],
          [-33, y + 42, -71],
        ],
        1.4,
        0.3,
      );
    }
    g.stroke(
      'head',
      0xb77b42,
      [
        [-78, 1482, 61],
        [-50, 1509, 108],
        [-13, 1545, 94],
        [14, 1562, 63],
      ],
      0.95,
      0.22,
    );
  }
}
