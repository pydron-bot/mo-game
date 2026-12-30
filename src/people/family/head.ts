import { beard } from './paps';
import { spectacles } from './relatives';
import { CatmullRomCurve3, Vector3 } from 'three/webgpu';
import { Pattern, fade, type Binding, type Point } from '../child/pattern';
import { dark, skin, oval, cream } from './rig';

// Rings in millimetres, from the hairline past the lids, cheek, lips and chin.
// Keep the features on the very same surface at both resolutions.
const rings = [
  [1606, 1, 1, 0],
  [1598, 48, 46, 0],
  [1579, 81, 87, 0],
  [1546, 102, 110, 0],
  [1500, 108, 116, 0],
  [1479, 109, 117, 0],
  [1458, 110, 118, 0],
  [1447, 111, 119, 0],
  [1440, 112, 119, 1],
  [1432, 112, 119, 2],
  [1426, 112, 118, 3],
  [1420, 111, 118, 3],
  [1410, 108, 117, 4],
  [1399, 100, 115, 6],
  [1387, 91, 109, 9],
  [1372, 77, 89, 23],
  [1357, 55, 65, 39],
  [1347, 35, 40, 55],
  [1343, 20, 22, 62],
  [1342, 1, 1, 68],
];
// Mom's forehead is open to the parting and her jaw is fuller.
const momRings = [
  [1606, 1, 1, 0],
  [1598, 62, 62, 0],
  [1579, 90, 98, 0],
  [1546, 104, 113, 0],
  [1500, 108, 116, 0],
  [1479, 109, 117, 0],
  [1458, 110, 118, 0],
  [1447, 111, 119, 0],
  [1440, 112, 119, 1],
  [1432, 112, 119, 2],
  [1426, 112, 118, 3],
  [1420, 111, 118, 3],
  [1410, 110, 117, 4],
  [1399, 107, 115, 6],
  [1387, 101, 109, 9],
  [1372, 87, 89, 23],
  [1357, 66, 65, 39],
  [1347, 44, 40, 55],
  [1343, 27, 22, 62],
  [1342, 1, 1, 68],
];
// Dad's high forehead and straight sides taper only below the mouth.
// Every row is drawn in the same units as his side tracing.
const dadRings = [
  [1617, 1, 1, 0],
  [1608, 50, 64, 0],
  [1584, 83, 102, 0],
  [1550, 94, 114, 0],
  [1500, 96, 116, 0],
  [1479, 96, 117, 0],
  [1458, 96, 118, 0],
  [1432, 97, 119, 2],
  [1420, 97, 118, 3],
  [1399, 95, 115, 6],
  [1387, 91, 109, 9],
  [1366, 78, 91, 22],
  [1348, 59, 66, 38],
  [1334, 38, 45, 54],
  [1326, 22, 25, 65],
  [1325, 1, 1, 73],
];
// Keep the beard on the same surface as the square jaw.
const papsRings = [
  [1606, 1, 1, 0],
  [1598, 55, 55, 0],
  [1579, 82, 96, 0],
  [1546, 95, 111, 0],
  [1500, 98, 116, 0],
  [1479, 98, 117, 0],
  [1458, 98, 118, 0],
  [1432, 100, 119, 2],
  [1420, 100, 118, 3],
  [1399, 99, 115, 6],
  [1387, 96, 109, 9],
  [1372, 86, 89, 23],
  [1357, 66, 65, 39],
  [1347, 42, 40, 55],
  [1343, 25, 22, 62],
  [1342, 1, 1, 68],
];
const ringsOf = (who: string) =>
  who === 'paps' ? papsRings : who === 'dad' ? dadRings : who === 'mom' ? momRings : rings;
const at = (table: number[][], y: number, k: number) => {
  const i = Math.max(
      1,
      table.findIndex((p, n) => p[0] <= y || n === table.length - 1),
    ),
    a = table[i - 1],
    b = table[i];
  return a[k] + (b[k] - a[k]) * Math.max(0, Math.min(1, (a[0] - y) / (a[0] - b[0])));
};
// Rows close together at nose and mouth, and columns close together in the middle of the face.
const rows = [
  1606, 1592, 1552, 1504, 1478, 1463, 1454, 1446, 1439, 1433, 1427, 1422, 1417, 1411, 1404, 1397, 1390, 1380, 1369,
  1357, 1348, 1343.4, 1342,
];
// The small pointed noses and the lips of the two men need rows of their own.
const fine = [1450, 1442, 1436, 1430, 1424.5, 1419, 1414, 1407, 1400, 1393.5, 1385, 1363, 1352.5, 1345.5];
const rowsOf = (who: string, close: boolean) =>
  who === 'dad' || who === 'paps' ? [...rows, ...(close ? fine : fine.slice(1, 7))].sort((a, b) => b - a) : rows;
// Her profile, height and depth in millimetres, taken point by point from the drawing.
const momLine: number[][] = [
  [1562.1, 128.5],
  [1549.5, 134.0],
  [1533.7, 138.7],
  [1524.3, 140.3],
  [1514.8, 141.9],
  [1505.3, 142.7],
  [1495.9, 142.7],
  [1486.4, 141.1],
  [1476.9, 139.1],
  [1470.6, 138.7],
  [1462.7, 140.3],
  [1456.4, 145.0],
  [1449.3, 157.7],
  [1442.2, 164.8],
  [1435.9, 166.3],
  [1429.6, 165.5],
  [1423.3, 160.0],
  [1418.5, 151.3],
  [1413.0, 147.4],
  [1404.3, 148.2],
  [1396.5, 146.2],
  [1388.6, 145.0],
  [1380.7, 143.5],
  [1372.8, 141.1],
  [1364.9, 138.7],
  [1357.0, 134.8],
  [1350.7, 129.2],
  [1344.4, 121.4],
];
// Coordinates sampled from family.jpg at source resolution. Convert the
// centre of each outline pixel to model millimetres using the side camera.
// Interpolate the forehead behind the rims and ignore the rims themselves.
function trace(
  cx: number,
  top: number,
  size: number,
  width: number,
  center: number,
  shift: number,
  edge: number[][],
) {
  const mm = width / size;
  return edge.map(([row, col]) => [center + (top + size / 2 - row - 0.5) * mm, (col + 0.5 - cx) * mm - shift]);
}
const line = {
  mom: momLine,
  // Height and depth in millimetres. His nose, mouth and chin stand at the heights of the model's own features.
  paps: [
    [1555.1, 114.8],
    [1540.4, 124.8],
    [1525.7, 130.8],
    [1511.0, 134.7],
    [1496.3, 137.2],
    [1481.6, 139.7],
    [1466.9, 143.2],
    [1457.1, 148.7],
    [1452.2, 154.2],
    [1447.3, 159.6],
    [1442.4, 164.6],
    [1438.9, 167.1],
    [1435.6, 168.1],
    [1432.4, 167.1],
    [1429.2, 164.6],
    [1426.4, 160.6],
    [1423.6, 155.1],
    [1421.2, 151.7],
    [1417.2, 153.7],
    [1411.2, 155.6],
    [1405.2, 155.1],
    [1399.2, 151.7],
    [1394.2, 150.7],
    [1389.1, 152.7],
    [1381.6, 149.7],
    [1376.6, 148.7],
    [1369.0, 151.2],
    [1359.0, 152.2],
    [1348.9, 151.2],
    [1341.4, 148.2],
    [1336.3, 143.7],
    [1332.3, 137.7],
    [1328.8, 129.3],
    [1326.3, 116.8],
  ],
  nana: trace(292, 669, 84, 414, 1468, 6 / 0.985, [
    [692, 316],
    [694, 317],
    [696, 318],
    [698, 319],
    [700, 320],
    [702, 320],
    [705, 320],
    [708, 320],
    [710, 320],
    [711, 321],
    [712, 323],
    [713, 324],
    [714, 325],
    [715, 325],
    [716, 325],
    [717, 325],
    [718, 323],
    [719, 322],
    [720, 322],
    [722, 322],
    [723, 321],
    [724, 322],
    [725, 322],
    [727, 321],
    [730, 321],
    [732, 321],
    [733, 320],
    [734, 319],
    [735, 318],
  ]),
  // Between pixels, so the small tip, the lips and the round chin keep their shape.
  dad: trace(303, 320, 77, 404, 1484, 5 / 1.084, [
    [343, 324.8],
    [344, 324.4],
    [346, 325],
    [348, 325.7],
    [350, 326.5],
    [352, 327],
    [354, 327.5],
    [356, 328],
    [358, 328.4],
    [360, 328.9],
    [362, 329.8],
    [363.5, 330.7],
    [365, 331.9],
    [366, 333],
    [367, 334],
    [368, 334.7],
    [368.7, 334.8],
    [369.5, 334.6],
    [370.3, 333.8],
    [371, 333],
    [371.6, 332.3],
    [372.3, 331.7],
    [373, 331.6],
    [374, 331.9],
    [375, 332.1],
    [376, 331.8],
    [376.8, 331.4],
    [377.6, 331.1],
    [378.5, 331.2],
    [379.5, 331.3],
    [380.5, 331],
    [381.5, 330.5],
    [382.5, 330.5],
    [383.5, 330.7],
    [385, 330.8],
    [386, 330.5],
    [386.8, 329.9],
    [387.4, 328.9],
    [387.9, 327.4],
    [388.3, 325],
  ]),
  grandma: trace(281, 1296, 80, 402, 1474, 6 / 0.93, [
    [1318, 308],
    [1320, 309],
    [1322, 310],
    [1325, 310],
    [1329, 310],
    [1332, 310],
    [1335, 310],
    [1337, 311],
    [1338, 312],
    [1339, 313],
    [1341, 313],
    [1342, 312],
    [1343, 310],
    [1344, 309],
    [1345, 309],
    [1346, 310],
    [1347, 310],
    [1349, 309],
    [1351, 309],
    [1353, 308],
    [1356, 308],
    [1358, 308],
    [1359, 307],
    [1360, 307],
    [1361, 305],
    [1362, 303],
  ]),
};
export type Profile = keyof typeof line;
export const hasProfile = (who: string): who is Profile => Object.hasOwn(line, who);
const [ROOT, BASE] = [1.47, 1.412];
/** The way forward of a point of the face in the side view, in metres. The nose stands narrow on a broad face. */
export function profileAt(x: number, y: number, who: Profile = 'mom') {
  const mm = y * 1000;
  const lead = (h: number) => {
    const base = who === 'paps' ? h + 17 * (1 - fade(h, 1332, 1454)) : h;
    const [r, d, c] = [1, 2, 3].map((k) => at(ringsOf(who), base, k));
    // Under the hair and under the chin the head keeps its own shape.
    return (
      (at(line[who], h, 1) - surface(0, base, r, d, c)) *
      (who === 'paps' ? fade(h, 1325, 1332) : who === 'dad' ? fade(h, 1325, 1331) : fade(h, 1340, 1346)) *
      (1 - fade(h, 1566, 1600))
    );
  };
  const all = lead(mm);
  const t = Math.max(0, Math.min(1, (ROOT - y) / (ROOT - BASE)));
  const broad = t > 0 && t < 1 ? lead(ROOT * 1000) * (1 - t) + lead(BASE * 1000) * t : all;
  const nose = 0.013 + 0.005 * Math.exp(-(((y - 1.431) / 0.012) ** 2));
  return (broad * Math.exp(-((x / 0.042) ** 2)) + (all - broad) * Math.exp(-((x / nose) ** 2))) / 1000;
}
/** Half the width of the head at a height and depth, in metres. */
export function halfWidth(y: number, z: number, who: Profile = 'mom') {
  const [r, d, c] = [1, 2, 3].map((k) => at(ringsOf(who), y * 1000, k));
  return (r * Math.sqrt(Math.max(0, 1 - ((z * 1000 - c) / d) ** 2))) / 1000;
}
function surface(x: number, y: number, r: number, d: number, c: number) {
  const a = Math.abs(x / r);
  const cheek = Math.pow(Math.max(0, 1 - a ** 2.3), 0.49);
  const bell = (v: number) => Math.exp(-v * v);
  return (
    c +
    d * cheek +
    bell(x / 20) * (12 * bell((y - 1433) / 18) + 8 * bell((y - 1444) / 27)) +
    bell(x / 30) * 2 * bell((y - 1397) / 11)
  );
}
function skinOn(rings: number[][], x: number, y: number, z: number): Point {
  const i = Math.max(
      1,
      rings.findIndex((p) => p[0] <= y),
    ),
    a = rings[i - 1],
    b = rings[i],
    t = (y - a[0]) / (b[0] - a[0]);
  const [_, r, d, c] = a.map((v, j) => v + (b[j] - v) * t);
  return [x, y, surface(x, y, r, d, c) + z];
}
// An ear: wide and round at the top, leaning back, narrow at the lobe, with a rolled rim around a shallow bowl.
// Outwards in the front view becomes backwards in the side view.
function ear(g: Pattern, side: number, height: number, tall: number, tone: number, bowl: number) {
  const n = g.close ? 24 : 10;
  const at = (turn: number, k: number, z: number, inner = 0): Point => {
    const a = turn * Math.PI * 2 * side,
      up = Math.cos(a),
      low = Math.max(0, -up);
    return [
      side * (109 + inner + k * ((20 - 7 * low ** 1.4) * Math.sin(a) * side + 3 * Math.max(0, up) - 7 * low * low)),
      height + inner * 3 + k * tall * up,
      z,
    ];
  };
  const rings = g.close
    ? [
        [0.02, 11],
        [0.78, 13],
        [0.96, 19],
        [1, 25],
        [0.95, 30],
        [0.84, 31.5],
        [0.72, 29],
      ]
    : [
        [0.02, 11],
        [0.98, 20],
        [0.92, 31],
        [0.7, 29],
      ];
  const last = rings.length - 1,
    [edge, depth] = rings[last];
  g.ink = 'ear';
  g.surface(n, last, 'head', tone, (u, _v, _i, j) => at(u, rings[j][0], rings[j][1], j === last ? 1.2 : 0), true);
  g.ink = undefined;
  const dish = g.close
    ? [
        [edge, depth],
        [0.56, 25],
        [0.3, 23.5],
        [0.01, 23],
      ]
    : [
        [edge, depth],
        [0.01, 24],
      ];
  g.surface(n, dish.length - 1, 'head', bowl, (u, _v, _i, j) => at(u, dish[j][0], dish[j][1], 1.2), true);
  // The fold runs from the front over the top and down the back, in one soft arc.
  if (g.close)
    g.stroke(
      'head',
      0xb5663f,
      Array.from({ length: 9 }, (_, i) => at((side > 0 ? -0.09 + i * 0.062 : -0.09 + i * 0.062), 0.66, 29.5, 1.2)),
      1.1,
      0.35,
      4,
    );
}
export function portrait(close: boolean, who: 'mom' | import('./relatives').Relative = 'mom') {
  const elder = who === 'grandma',
    man = who === 'dad' || who === 'paps';
  const dad = who === 'dad';
  const complexion = dad ? 0xffc29c : skin;
  const shape = ringsOf(who),
    levels = rowsOf(who, close);
  const skinAt = (x: number, y: number, z = 0) => skinOn(shape, x, y, z);
  const g = new Pattern(close);
  g.part = 'skull';
  g.ink = 'skull';
  g.surface(
    close ? 52 : 24,
    levels.length - 1,
    'head',
    complexion,
    (u, v, i, j) => {
      const y =
          who === 'dad'
            ? levels[j] + 11 * fade(levels[j], 1540, 1606) - 17 * (1 - fade(levels[j], 1342, 1400))
            : levels[j],
        [r, d, c] = [1, 2, 3].map((k) => at(shape, y, k)),
        s = (u - 0.5) * Math.PI * 2,
        t = s - 0.5 * Math.sin(s),
        x = r * Math.sin(t);
      const z = Math.cos(t) >= 0 ? surface(x, y, r, d, c) : c + d * Math.cos(t);
      // Under the jaw the silhouette climbs towards the ear.
      return [x, y + (1 - fade(y, 1345, 1442)) * (1 - fade(z, -53, 102)) * 29, z];
    },
    true,
  );
  g.ink = undefined;
  for (const side of [-1, 1]) {
    const name = side > 0 ? 'L' : 'R';
    g.part = 'ear' + name;
    ear(g, side, dad ? 1439 : 1433, dad ? 36 : man ? 38 : 31, complexion, dad ? 0xeba57c : 0xe08f5f);
    if (!man)
      oval(
        g,
        'head',
        elder ? 0xfff5e3 : who === 'nana' ? 0xffe2b6 : 0xffbb45,
        [109 * side, 1405, 42],
        [9, 9, 7],
        9,
      );
    if (!man) oval(g, 'head', cream, [105 * side, 1409, 47], [3, 3, 2], 5, 3);
    g.part = 'eye' + name;
    const mom = who === 'mom';
    const lens = (x: number, v: number, z: number) => {
      const arch = Math.max(0, 1 - x * x);
      return skinAt(
        side * (53 + 28 * x),
        (dad ? 1467 : 1471) +
          2.6 * x +
          (v * (elder ? 18 : who === 'nana' ? 29 : mom ? 23.5 : dad ? 20 : who === 'paps' ? 22 : 25) - 8) *
            arch ** 0.81,
        z,
      );
    };
    const n = close ? 16 : 9;
    g.surface(n, 3, 'eyes', 0xfff1d9, (u, v) => lens(2 * u - 1, v, 3));
    for (const [radius, depth, color] of [
      [mom ? 0.57 : 0.53, 6, 0x5a3324],
      [mom ? 0.46 : dad ? 0.37 : 0.445, 7, dad ? 0x38221c : 0x24131b],
    ]) {
      g.surface(n, 4, ('gaze' + name) as 'gazeL' | 'gazeR', color, (u, v) => {
        const t = u * 2 - 1;
        return lens(t * radius - 0.115, 0.48 + (v - 0.5) * Math.sqrt(1 - t * t), depth);
      });
    }
    const shine = lens(-side * 0.19, 0.67, 9);
    oval(g, side > 0 ? 'gazeL' : 'gazeR', 0xfffbe6, shine, [2.3, 2.3, 1.6], 6, 3);
    g.surface(n, 1, 'eyes', 0xc67b4d, (u, v) => {
      const [x, y] = lens(u * 1.8 - 0.88, 1, 0);
      return skinAt(x, y + 6 + (v - 0.5) * Math.sin(Math.PI * u) * 1.9, 3);
    });
    const lid = Array.from({ length: 10 }, (_, i) => lens((2 * i) / 9 - 1, 1, 8));
    g.stroke('eyes', dark, [...lid, skinAt(side * 83, 1475, 5)], 2.65, 3.65);
    if (close && !man)
      g.stroke('eyes', dark, [lid[8], skinAt(side * 81, 1475, 7), skinAt(side * 85, 1478, 5)], 2.4, 0.15);
    g.surface(
      n,
      1,
      'brows',
      elder || who === 'paps' ? 0x86716a : who === 'nana' ? 0x925b33 : mom ? 0x45291f : 0x392219,
      (u, v) =>
        skinAt(
          side * (24 + 60 * u),
          1525 +
            Math.sin(u * 3.24) * (mom ? 7 : 9) -
            4 * u +
            (v - 0.5) *
              ((dad ? 15 : man ? 19 : mom ? 12 : 15) - (mom ? 6 : 8) * u) *
              Math.sin(u * Math.PI) ** 0.31,
          4,
        ),
    );
    g.part = 'nose';
    if (!mom && !dad)
      g.stroke(
        'head',
        0xcf835b,
        [skinAt(4 * side, 1428, 3), skinAt(9 * side, 1430, 3), skinAt(14 * side, 1432, 3)],
        1.1,
        0.55,
        3,
      );
  }
  if (elder) {
    g.part = 'crease';
    const line = (a: number[][]) =>
      g.stroke(
        'head',
        0xbe744f,
        a.map(([x, y]) => skinAt(x, y, 3)),
        0.85,
        0.36,
        3,
      );
    for (const s of [-1, 1]) {
      line([
        [s * 26, 1426],
        [s * 39, 1415],
        [s * 45, 1398],
        [s * 41, 1388],
      ]);
      line([
        [s * 36, 1457],
        [s * 58, 1452],
        [s * 77, 1458],
      ]);
      line([
        [s * 80, 1474],
        [s * 88, 1472],
        [s * 92, 1469],
      ]);
      line([
        [s * 16, 1385],
        [s * 24, 1386],
        [s * 29, 1389],
      ]);
    }
    for (const y of [1542, 1553, 1563])
      line([
        [-38, y],
        [-21, y + 2],
        [0, y],
        [26, y + 1],
        [40, y - 1],
      ]);
  }
  g.part = 'bridge';
  g.stroke(
    'head',
    who === 'mom' ? 0xc77a4e : 0x984723,
    [
      [7, 1463, 116],
      [5, 1450, 124],
      [9, 1444, 131],
      [13, 1438, 132],
      [13, 1433, 131],
      [9, 1429, 131],
    ],
    0.24,
    1.4,
    4,
  );
  g.part = 'mouth';
  // A single mouth joint opens the painted inside. The lip corners stay on the cheeks.
  const jaw: Binding = ([x, y]) => [
    'head',
    'mouth',
    Math.max(0, Math.min(1, (1397 + 11 * (x / 38) ** 2 - y) / 1.2)),
  ];
  const lip = (u: number, v: number, z: number) => {
    const a = 2 * u - 1;
    return skinAt(a * 38, 1397 + 11 * a * a - (1 - a * a) * 1.2 * v, 2.1 + z);
  };
  g.surface(close ? 20 : 10, 3, jaw, 0x873c2d, (u, v) => lip(u, v, 0));
  g.surface(10, 1, jaw, cream, (u, v) => lip(0.11 + u * 0.78, 0.04 + v * 0.29, 1));
  g.stroke(
    'head',
    0x762f23,
    Array.from({ length: 13 }, (_, i) => {
      const a = (i - 6) / 6;
      return skinAt(a * 38, 1397 + 11 * a * a, 2.7);
    }),
    1.76,
    1.63,
    4,
  );
  if (who === 'mom' || dad) {
    // A soft shadow under the tip in place of nostrils.
    g.part = 'nose';
    g.surface(8, 1, 'head', 0xe0915f, (u, v) => {
      const a = 2 * u - 1;
      return skinAt(a * 15, 1425 + 3 * a * a - v * 4.5 * (1 - a * a), 1.6);
    });
    g.part = 'mouth';
  } else g.stroke('head', 0xde8d60, [skinAt(-10, 1428, 4), skinAt(0, 1426, 4), skinAt(11, 1419, 4)], 0.9, 0.6, 3);
  g.stroke('mouth', 0xce7550, [skinAt(-15, 1391, 3), skinAt(0, 1389, 4), skinAt(15, 1391, 3)], 0.98, 0.24, 3);
  if (who === 'nana') spectacles(g, 0x241819, 1.07, true);
  if (who === 'paps') {
    beard(g, skinAt);
    spectacles(g, 0x382021, 0.67);
  } else if (man) spectacles(g, 0x221b1d, 0.48, false, true);
  if (elder) spectacles(g, 0x482721);
  const geo = g.geometry();
  const { color, position: p, normal } = geo.attributes;
  // The face darkens where it is seen edge on, by the normals of the front view. An ear turns to the side view as
  // a whole and the middle of the face becomes its outline there, so both keep a normal that is never edge on.
  for (let i = 0; i < p.count; i++) {
    const part: string = geo.userData.parts[i];
    if (part.startsWith('ear')) normal.setXYZ(i, Math.sign(p.getX(i)) * Math.SQRT1_2, 0, Math.SQRT1_2);
    else if (part === 'skull' && p.getZ(i) > 0.05 && Math.abs(normal.getX(i)) < 0.2) {
      const x = 0.2 * (p.getX(i) < 0 ? -1 : 1),
        k = Math.sqrt(0.96) / (Math.hypot(normal.getY(i), normal.getZ(i)) || 1);
      normal.setXYZ(i, x, normal.getY(i) * k, normal.getZ(i) * k);
    }
  }
  const bell = (v: number) => Math.exp(-v * v);
  for (let i = 0; i < p.count; i++) {
    if (geo.userData.parts[i] !== 'skull' || p.getZ(i) < 0) continue;
    const x = Math.abs(p.getX(i)),
      y = p.getY(i);
    const blush = bell((x - 0.071) / 0.039) * bell((y - 1.436) / 0.023);
    const bridge = (dad ? 0.25 : 1) * bell((x - 0.013) / 0.009) * bell((y - 1.44) / 0.021);
    const shade = 0.105 * blush + 0.13 * bridge + 0.11 * bell((y - 1.427) / 0.006) * bell(x / 0.016);
    color.setXYZ(i, color.getX(i), color.getY(i) * (1 - shade), color.getZ(i) * (1 - shade * 0.72));
  }
  if (man) {
    geo.userData.shortHair = true;

    for (let i = 0; i < p.count; i++) {
      const name = geo.userData.parts[i];
      // Taper Dad's temples while keeping the jaw broad. Carry the lids,
      // ears and frames with the forehead for the frontal view.
      if (dad) {
        if (name !== 'skull' && name !== 'mouth' && name !== 'nose')
          p.setX(i, p.getX(i) * (name === 'frames' ? 0.94 : 0.905));
        // Round in from the back of the head to the nape.
        if (name === 'skull' && p.getZ(i) < 0)
          p.setZ(i, p.getZ(i) * (0.32 + 0.68 * fade(p.getY(i), 1.385, 1.535)));
        if (name === 'frames') p.setY(i, p.getY(i) + 0.003);
        continue;
      }
      if (name === 'frames') p.setY(i, p.getY(i) + 0.005);
      if (name === 'frames' || name === 'bridge' || name.startsWith('ear') || name.startsWith('eye'))
        p.setX(i, p.getX(i) * 0.93);
      if (name === 'skull' || name === 'whiskers' || name === 'mouth' || name === 'nose') {
        const jaw = 1 - fade(p.getY(i), 1.349, 1.454);
        p.setY(i, p.getY(i) - 0.017 * jaw);
      }
    }
  }
  if (who === 'nana') {
    for (let i = 0; i < p.count; i++) {
      if (geo.userData.parts[i] !== 'skull') continue;
      p.setX(i, p.getX(i) * (0.965 + 0.23 * (1 - fade(p.getY(i), 1.352, 1.43))));
    }
  }
  if (elder) {
    for (let i = 0; i < p.count; i++) {
      const name = geo.userData.parts[i];
      if (name !== 'frames') {
        const y = p.getY(i);
        p.setX(
          i,
          p.getX(i) *
            (1 + (name === 'skull' ? 0.27 * (1 - fade(y, 1.365, 1.467)) : 0.06 * (1 - fade(y, 1.39, 1.48)))),
        );
        p.setY(i, y + 0.006 * (1 - fade(y, 1.348, 1.424)));
      }
    }
  }
  return geo;
}

const waves: Binding = ([, y]) =>
  y > 1350
    ? ['head', 'mane', 1 - fade(y, 1350, 1430)]
    : y > 1200
      ? ['mane', 'plait', 1 - fade(y, 1200, 1350)]
      : ['plait', 'tip', 1 - fade(y, 1040, 1200)];

// A swept lock on each side, sampled like Ella's strands. Each row runs
// from hairline over the crown to the centre back, returning under the hair.
// The front edge begins *at* the part. The nine rails never end at the ears.
export function hair(g: Pattern) {
  g.part = 'hair';
  for (const side of [-1, 1]) {
    const left = side < 0;
    const start: Point[] = [
      [16, 1592, 62],
      [30, 1607, 94],
      [40, 1637, 93],
      [31, 1634, 46],
      [23, 1620, -67],
      [2, 1544, -143],
      [-5, 1490, -109],
      [2, 1540, -35],
      [24, 1580, 4],
    ];
    const arch: Point[] = left
      ? [
          [-2, 1578, 80],
          [-6, 1592, 124],
          [-17, 1624, 133],
          [-7, 1654, 68],
          [-17, 1631, -67],
          [12, 1497, -170],
          [5, 1461, -99],
          [-12, 1540, -35],
          [-1, 1559, 35],
        ]
      : [
          [70, 1570, 70],
          [77, 1583, 94],
          [94, 1592, 94],
          [82, 1620, 37],
          [60, 1604, -72],
          [-12, 1497, -170],
          [-5, 1461, -99],
          [31, 1531, -35],
          [38, 1534, 35],
        ];
    const rows: Point[][] = [start, arch];
    const ring = (values: number[][]) => rows.push(values.map(([x, y, z]) => [x * side, y, z]));
    ring([
      [88, left ? 1508 : 1524, 62],
      [92, left ? 1510 : 1540, 106],
      [98, 1556, 116],
      [116, 1580, 44],
      [112, 1565, -100],
      [-18, 1441, -170],
      [-7, 1411, -96],
      [82, 1478, -64],
      [95, 1493, 10],
    ]);
    ring([
      [106, 1447, 14],
      [128, 1474, 65],
      [162, 1467, 88],
      [146, 1505, 24],
      [146, 1477, -104],
      [-17, 1387, -182],
      [-9, 1381, -92],
      [82, 1410, -78],
      [110, 1442, -6],
    ]);
    // Two broad S curves. The nearer lock comes forward across her shoulder.
    const bend = (y: number, x: number, z: number, back: number, r = 1) => {
      const inner = x - 72 * r;
      ring([
        [inner, y, z - 27 * r],
        [inner + 9 * r, y, z + 10 * r],
        [x - 11 * r, y, z + 19 * r],
        [x + 12 * r, y, z - 15 * r],
        [x + 4 * r, y, -98 * r],
        [-7, y - 8, back],
        [-10, y + 12, -85 * r],
        [inner - 59 * r, y, -68 * r],
        [inner - 10 * r, y, z - 50 * r],
      ]);
    };
    bend(1389, left ? 182 : 176, 8, -196);
    bend(1327, left ? 172 : 152, 22, -158);
    bend(1256, left ? 222 : 196, left ? 112 : 58, -190, 1.08);
    bend(1196, left ? 212 : 176, left ? 128 : 66, -168, 1);
    bend(1140, left ? 236 : 194, left ? 118 : 62, -178, 0.86);
    bend(1096, left ? 205 : 160, left ? 112 : 56, -150, 0.5);
    ring([
      [left ? 176 : 134, 1086, left ? 104 : 50],
      [left ? 184 : 142, 1078, left ? 106 : 52],
      [left ? 194 : 152, 1084, left ? 104 : 50],
      [left ? 180 : 138, 1096, left ? 76 : 26],
      [113, 1078, -64],
      [3, 1056, -132],
      [2, 1059, -131],
      [110, 1078, -60],
      [left ? 172 : 130, 1096, left ? 75 : 25],
    ]);
    const paths = start.map((_, i) => new CatmullRomCurve3(rows.map((r) => new Vector3(...r[i]))));
    const n = g.close ? 40 : 20,
      cols = g.close ? 29 : 16;
    const loops = Array.from(
      { length: n + 1 },
      (_, j) =>
        new CatmullRomCurve3(
          paths.map((path) => path.getPoint(j / n)),
          true,
        ),
    );
    // Sweep the back strands at different phases. Give the last bends
    // separate tips and carry the narrow ink ribbons with the surface.
    function wave(p: Vector3): Point {
      const back = 1 - fade(p.z, -120, 18);
      const amp = back * (1 - fade(p.y, 1390, 1580));
      const t = p.y * 0.041 + side * 0.27;
      const lane = p.x * 0.072 + 0.87 * Math.sin(t);
      const tip = 1 - fade(p.y, 1078, 1180);
      return [
        p.x + amp * (15 * Math.sin(t) + 7 * Math.sin(lane)),
        p.y + tip * (12 + 17 * Math.sin(lane)),
        p.z + amp * (11 * Math.cos(lane) + 14 * Math.sin(t + 0.1)),
      ];
    }
    function at(u: number, j: number): Point {
      const p = loops[j].getPoint(u);
      return wave(p);
    }
    g.ink = 'hair';
    g.surface(cols, n, waves, 0x55342b, (u, _v, _i, j) => at(u, j), true);
    g.ink = undefined;
    // Sample the same surface on both sides of each tapered line.
    if (g.close)
      for (const strand of [2, 5, 7, 9, 11, 13, 15, 17]) {
        for (const edge of [0]) {
          const k = strand + edge;
          g.surface(1, n - 2, waves, 0x352019, (u, v, _i, j) => {
            const r = loops[j + 1],
              t = k / cols;
            const center = r.getPoint(t);
            const other = r.getPoint((k + (u > 0.5 ? 1 : -1)) / cols);
            const tangent = other.sub(center).normalize();
            const along = loops[j + 2].getPoint(t).sub(loops[j].getPoint(t));
            const out = r.getTangent(t).cross(along).normalize();
            if (out.dot(center.clone().sub(r.getPoint((t + 0.5) % 1))) < 0) out.negate();
            const w = (strand % 2 ? 2.5 : 1.8) * Math.sin(v * Math.PI) ** 0.45;
            const p = center.addScaledVector(tangent, w).addScaledVector(out, 0.52);
            return wave(p);
          });
        }
      }
  }
  g.part = 'clip';
  // Rounded ends on the enamel barrette.
  oval(g, 'head', 0xd43624, [-126, 1528, 103], [7.3, 7.3, 7.3], 7, 4);
  oval(g, 'head', 0xd43624, [-91, 1554, 130], [7, 7, 7], 7, 4);
  g.stroke(
    'head',
    0xe13a2c,
    [
      [-126, 1528, 103],
      [-111, 1541, 122],
      [-91, 1554, 130],
    ],
    9.5,
    8.6,
    9,
  );
  g.stroke(
    'head',
    0xff9274,
    [
      [-125, 1532, 110],
      [-110, 1544, 129],
      [-94, 1558, 136],
    ],
    1.2,
    0.4,
    3,
  );
}
