import * as T from 'three/webgpu';
import { setWorldQuat } from 'fresnel-engine/characters';
import { reachTo } from './reach';
import { Pattern, fade, type Binding, type Point } from '../child/pattern';
import { skin, torso, oval } from './rig';
import type { ChildRig } from '../child/skeleton';

export function plaid() {
  const data = new Uint8Array(64 * 64 * 4);
  const shades = [0xb04035, 0x802e26, 0x442325].map((c) => new T.Color(c));
  for (let i = 0; i < 64 * 64; i++) {
    const x = i % 64,
      y = i >> 6,
      c = shades[Number(x >= 32) + Number(y >= 32)];
    const w = ((x + y) % 4 < 2 ? 1 : 0.91) * (x % 32 === 4 || y % 32 === 4 ? 0.79 : 1);
    data.set([c.r * 255 * w, c.g * 255 * w, c.b * 255 * w, 255], i * 4);
  }
  const tex = new T.DataTexture(data, 64, 64);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.magFilter = T.LinearFilter;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}
function bob(g: Pattern) {
  g.part = 'hair';
  // Each half runs from a common off-centre part to the jaw. A closed
  // section returns up the inside of the curl, hiding the cut ends.
  const cols = g.close ? 32 : 16,
    rows = g.close ? 27 : 15;
  for (const s of [-1, 1]) {
    const left = s < 0;
    const guides: Point[][] = [
      [
        [46, 1598, 91],
        [48, 1611, 108],
        [40, 1613, 83],
        [34, 1626, 18],
        [19, 1611, -60],
        [0, 1579, -112],
        [2, 1508, -84],
        [0, 1524, 0],
      ],
      left
        ? [
            [-6, 1585, 103],
            [-4, 1633, 121],
            [-12, 1640, 98],
            [-23, 1640, 30],
            [-26, 1622, -87],
            [0, 1531, -151],
            [3, 1473, -109],
            [-32, 1554, 20],
          ]
        : [
            [60, 1575, 87],
            [78, 1595, 105],
            [84, 1609, 89],
            [72, 1622, 24],
            [65, 1605, -95],
            [0, 1531, -151],
            [-3, 1473, -109],
            [32, 1554, 20],
          ],
    ];
    const ring = (a: Point[]) => guides.push(a.map(([x, y, z]) => [x * s, y, z]));
    ring([
      [94, left ? 1511 : 1537, 79],
      [105, 1548, 106],
      [113, 1577, 80],
      [126, 1571, 22],
      [123, 1542, -103],
      [0, 1487, -170],
      [-6, 1455, -114],
      [81, 1491, -6],
    ]);
    ring([
      [124, 1456, 31],
      [132, 1493, 83],
      [142, 1506, 69],
      [145, 1495, 5],
      [128, 1472, -116],
      [0, 1438, -170],
      [-6, 1414, -109],
      [98, 1446, -14],
    ]);
    ring([
      [121, 1395, 0],
      [136, 1421, 65],
      [150, 1420, 62],
      [156, 1410, 0],
      [142, 1416, -113],
      [0, 1379, -163],
      [-6, 1375, -113],
      [99, 1394, -48],
    ]);
    ring([
      [102, 1355, -3],
      [128, 1355, 56],
      [153, 1354, 55],
      [161, 1354, 0],
      [134, 1343, -106],
      [0, 1330, -135],
      [0, 1357, -109],
      [95, 1351, -24],
    ]);
    ring([
      [87, 1342, -34],
      [99, 1326, 23],
      [134, 1321, 35],
      [127, 1318, -4],
      [102, 1318, -82],
      [0, 1323, -126],
      [0, 1347, -116],
      [77, 1340, -59],
    ]);
    ring([
      [103, 1369, -44],
      [112, 1365, -29],
      [119, 1372, -22],
      [121, 1376, -33],
      [96, 1373, -77],
      [0, 1372, -121],
      [0, 1372, -114],
      [69, 1375, -73],
    ]);
    const rails = guides[0].map((_, i) => new T.CatmullRomCurve3(guides.map((row) => new T.Vector3(...row[i]))));
    const loops = Array.from(
      { length: rows + 1 },
      (_, j) =>
        new T.CatmullRomCurve3(
          rails.map((a) => a.getPoint(j / rows)),
          true,
        ),
    );
    g.ink = 'hair';
    g.surface(
      cols,
      rows,
      'head',
      left ? 0xffc884 : 0xf6b974,
      (u, v, i, j) => {
        const p = loops[j].getPoint(u);
        // The two sections share the back rail. Turn the cut end inside the hair.
        if (u === 5 / 8) p.x = 0;
        if (u > 5 / 8 && p.z < -75) p.x = s * Math.abs(p.x);
        if (j === rows) p.set(s * 114, 1387, -61);
        return p.toArray();
      },
      true,
    );
    g.ink = undefined;
  }
}
export function nana(g: Pattern) {
  bob(g);
  g.part = 'neck';
  g.loft(
    'neck',
    skin,
    [
      [1394, 52, 56],
      [1300, 54, 59],
      [1225, 85, 74],
      [1161, 25, 28],
    ],
    14,
  );
  g.outline = true;
  g.part = 'check';
  g.loft(
    torso,
    0xffffff,
    [
      [1290, 64, 63],
      [1245, 160, 95],
      [1158, 181, 125],
      [1069, 159, 117],
      [974, 145, 108],
      [899, 161, 118],
    ],
    22,
  );
  // The two free front corners share a pinned row at the waist.
  g.surface(
    24,
    6,
    ([x, y]) => ['hips', x > 0 ? 'mane' : 'plait', fade(917 - y, 0, 112)],
    0xffffff,
    (u, v) => {
      const a = u * 2 * Math.PI;
      return [(163 + 30 * v) * Math.sin(a), 916 - v * (131 + 35 * Math.sin(a) ** 2), (119 + 18 * v) * Math.cos(a)];
    },
    true,
  );
  g.outline = false;
  g.part = 'seams';
  // Small wedge of skin in the open collar.
  g.surface(6, 5, 'chest', skin, (u, v) => {
    const x = (u - 0.5) * 110 * (1 - v);
    return [x, 1303 - v * 112, 64 + 64 * v + 10 * Math.sin(v * Math.PI) - 0.002 * x * x];
  });
  for (const s of [-1, 1]) {
    const k = s === 1 ? 'L' : 'R';
    g.stroke(
      'chest',
      0x592322,
      [
        [s * 53, 1297, -13],
        [s * 77, 1265, 61],
        [s * 76, 1235, 93],
        [s * 8, 1184, 125],
      ],
      18,
      7,
      6,
    );
    g.surface(5, 3, 'chest', 0x92261e, (u, v) => [
      s * (41 + 62 * u + 13 * v),
      1281 - 42 * u - 63 * v,
      74 + v * 45 - 21 * u,
    ]);
    const arm: Binding = ([, y]) => [`lowerArm${k}`, `upperArm${k}`, fade(y, 950, 1044)];
    g.part = 'check';
    g.outline = true;
    g.loft(
      arm,
      0xffffff,
      [
        [1268, 14, 27, s * 119],
        [1240, 52, 61, s * 151],
        [1180, 56, 59, s * 166],
        [1074, 58, 65, s * 177],
        [1020, 63, 66, s * 183],
        [975, 59, 64, s * 184],
      ],
      13,
    );
    g.loft(
      arm,
      0xd9b9a4,
      [
        [1025, 65, 67, s * 182],
        [975, 64, 69, s * 184],
        [953, 57, 60, s * 184],
      ],
      13,
    );
    g.part = 'arms';
    g.loft(
      `lowerArm${k}`,
      skin,
      [
        [978, 43, 47, s * 184],
        [910, 42, 45, s * 185],
        [786, 30, 33, s * 190],
      ],
      12,
    );
    g.outline = false;
    g.stroke(
      'chest',
      0x502021,
      [
        [s * 48, 1140, 124],
        [s * 86, 1123, 116],
        [s * 127, 1139, 93],
      ],
      3,
      3,
      4,
    );
  }
  g.stroke(
    torso,
    0x532124,
    [
      [0, 1185, 127],
      [0, 1069, 120],
      [0, 974, 112],
      [0, 899, 121],
      [0, 783, 139],
    ],
    4,
    4,
    5,
  );
  for (const [y, z] of [
    [1166, 128],
    [1081, 122],
    [993, 114],
    [904, 123],
    [828, 135],
  ])
    oval(g, torso, 0x331c20, [0, y, z], [5, 5, 3], 6, 3);
}

export function cookProps() {
  const g = new Pattern(false),
    spoon = new Pattern(false);
  g.loft(
    'root',
    0x36696b,
    [
      [143, 147, 147],
      [113, 146, 146],
      [14, 136, 136],
      [0, 117, 117],
      [0, 0, 0],
    ],
    20,
  );
  g.loft(
    'root',
    0xffcf7c,
    [
      [113, 142, 142],
      [112, 0, 0],
    ],
    20,
  );
  for (const s of [-1, 1])
    g.stroke(
      'root',
      0x372832,
      [
        [s * 137, 95, 0],
        [s * 203, 103, 0],
      ],
      13,
      12,
      7,
    );
  spoon.stroke(
    'root',
    0xb57333,
    [
      [0, -158, 0],
      [0, 57, 0],
    ],
    8,
    10,
    8,
  );
  oval(spoon, 'root', 0x8a4c27, [0, -144, 0], [21, 35, 9]);
  return [g.geometry(), spoon.geometry()];
}
export function kitchen(
  actor: ChildRig,
  group: T.Group,
  t: number,
  stir: boolean,
  props: T.Mesh[],
  counter: number,
) {
  const b = actor.bones,
    phase = (2 * Math.PI * t) / 3.5;
  b.hips.rotation.z = 0.044 * Math.cos(phase);
  b.chest.rotation.x = stir ? 0.11 : 0.015;
  b.head.rotation.set(stir ? 0.31 : 0.014, 0.09 * Math.sin(phase), -0.06);
  group.updateMatrixWorld(true);
  const y = counter / group.scale.y;
  const [pot, spoon] = props;
  pot.position.set(-0.015, y, 0.331);
  spoon.position.set(-0.015 + 0.068 * Math.cos(phase * 2), y + 0.232, 0.331 + 0.056 * Math.sin(phase * 2));
  for (const s of [-1, 1]) {
    const k = s === 1 ? 'L' : 'R';
    const wrist = stir
      ? s < 0
        ? spoon.position.clone().add(new T.Vector3(-0.041, 0.024, -0.021))
        : new T.Vector3(0.188, y + 0.118, 0.287)
      : new T.Vector3(s * 0.187, 0.941, 0.075);
    const pole = new T.Vector3(s, -0.63, -0.72).transformDirection(group.matrixWorld);
    reachTo(b[`upperArm${k}`], b[`lowerArm${k}`], b[`hand${k}`], wrist.applyMatrix4(group.matrixWorld), pole);
    const q = new T.Quaternion().setFromEuler(new T.Euler(stir ? -0.75 : -0.57, 0, -s * (stir ? 0.75 : 0.67)));
    setWorldQuat(b[`hand${k}`], q.premultiply(group.getWorldQuaternion(new T.Quaternion())));
  }
  group.updateMatrixWorld(true);
}
