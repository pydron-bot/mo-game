import { nana } from './nana';
import { hoodie } from './hoodie';
import * as T from 'three/webgpu';
import { setWorldQuat } from 'fresnel-engine/characters';
import { reachTo } from './reach';
import { hands } from '../child/body';
import { Pattern, fade, type Point, type InkPatch, type Binding } from '../child/pattern';
import { oval, sizeOf, skin, torso } from './rig';
import type { ChildRig } from '../child/skeleton';

export type Relative = 'grandma' | 'dad' | 'nana' | 'paps';
export const relatives = {
  nana: { label: 'Nana', scale: sizeOf('nana'), moves: { hips: 3.5, stir: 3.5 } },
  paps: { label: 'Paps', scale: sizeOf('paps'), moves: { sign: 3.5, color: 3.5 } },
  dad: { label: 'Dad', scale: sizeOf('dad'), moves: { neck: 3.5 } },
  grandma: { label: 'Grandma', scale: sizeOf('grandma'), moves: { fold: 3.5, cheek: 3.5 } },
};

// Rounded rectangular rims with empty lenses. A single warm glint runs
// just inside each upper corner, clear of the pupils even in profile.
export function spectacles(g: Pattern, frame: number, shape = 0.79, round = false, compact = false) {
  g.part = 'frames';
  const signed = (x: number) => Math.sign(x) * Math.pow(Math.abs(x), shape);
  for (const side of [-1, 1]) {
    const rim = (t: number): Point => {
      const x = side * ((compact ? 51 : 54) + (compact ? 36 : 46) * signed(Math.cos(t)));
      const lift = round ? 14 * fade(Math.abs(x), 63, 100) * fade(Math.sin(t), -0.36, 0.49) : 0;
      return [x, 1469 + lift + (compact ? 24 : 32) * signed(Math.sin(t)), (round ? 138 : 147) - 0.002 * x * x];
    };
    const n = g.close ? 30 : 16;
    g.surface(
      n,
      5,
      'head',
      frame,
      (u, v) => {
        const a = u * Math.PI * 2,
          b = v * Math.PI * 2;
        const [x, y, z] = rim(a);
        return [
          x + side * (round ? 4.8 : 3.7) * Math.cos(a) * Math.cos(b),
          y + (round ? 4.8 : 3.7) * Math.sin(a) * Math.cos(b),
          z + 3.4 * Math.sin(b),
        ];
      },
      false,
    );
    g.stroke(
      'head',
      frame,
      [
        [side * (compact ? 87 : 99), 1477, round ? 118 : compact ? 132 : 128],
        [side * 116, 1473, 72],
        [side * 116, 1457, 17],
      ],
      3.7,
      2.5,
      5,
    );
    if (g.close)
      g.stroke(
        'head',
        0xffdcaa,
        [0.38, 0.56, 0.74, 0.92].map((t) => {
          const [x, y, z] = rim(t);
          return [x, y, z + 3.4];
        }),
        0.75,
        0.18,
        3,
      );
  }
  g.stroke(
    'head',
    frame,
    [
      [compact ? -16 : -9, 1476, round ? 137 : 146],
      [0, 1479, round ? 138 : 147],
      [compact ? 16 : 9, 1476, 146],
    ],
    3.2,
    3.2,
    6,
  );
}

// Use a single curved ribbon of hair with a rounded underside. The
// darker underside is painted on the mesh so it follows the part on turns.
function sweptWave(g: Pattern) {
  const rail = new T.CatmullRomCurve3(
    [
      [48, 1588, 83],
      [34, 1618, 102],
      [1, 1619, 111],
      [-32, 1591, 119],
      [-73, 1547, 106],
      [-112, 1528, 84],
      [-143, 1536, 44],
    ].map((a) => new T.Vector3(...a)),
  );
  const cols = g.close ? 16 : 10;
  const rows = g.close ? 19 : 11;
  g.part = 'hair';
  g.ink = 'hair';
  g.surface(
    cols,
    rows,
    'head',
    0xd8c8c1,
    (u, v) => {
      const p = rail.getPoint(v),
        t = rail.getTangent(v);
      const r = Math.sin(v * Math.PI) ** 0.64;
      const a = u * Math.PI * 2,
        w = (34 - 14 * v) * r * Math.cos(a);
      return [p.x + t.y * w, p.y - t.x * w, p.z + 22 * r * Math.sin(a)];
    },
    true,
  );
  g.ink = undefined;
}

// Each curl travels from the part to its own tucked-in tip.
function bob(g: Pattern) {
  g.part = 'hair';
  for (const s of [-1, 1]) {
    const rows: Point[][] = [
      [
        [51, 1592, 79],
        [54, 1602, 108],
        [48, 1622, 94],
        [41, 1623, 30],
        [16, 1620, -68],
        [0, 1561, -136],
        [-4, 1496, -114],
        [0, 1540, -27],
        [25, 1557, 46],
      ],
      [
        [-8, 1598, 86],
        [-8, 1599, 108],
        [-15, 1637, 96],
        [-27, 1643, 58],
        [-27, 1623, -77],
        [12, 1501, -163],
        [3, 1461, -115],
        [-36, 1550, -24],
        [-5, 1564, 43],
      ],
    ];
    if (s > 0)
      rows[1] = [
        [65, 1577, 77],
        [69, 1584, 97],
        [83, 1600, 94],
        [75, 1612, 24],
        [56, 1604, -77],
        [-14, 1501, -163],
        [-8, 1463, -113],
        [38, 1520, -28],
        [38, 1530, 35],
      ];
    const ring = (pts: number[][]) => rows.push(pts.map(([x, y, z]) => [s * x, y, z]));
    ring([
      [78, s < 0 ? 1540 : 1544, 60],
      [89, s < 0 ? 1559 : 1556, 97],
      [96, s < 0 ? 1602 : 1586, 92],
      [125, s < 0 ? 1586 : 1571, 28],
      [117, 1550, -99],
      [-10, 1458, -166],
      [-8, 1420, -108],
      [72, 1452, -76],
      [90, 1491, 0],
    ]);
    ring([
      [112, 1474, 7],
      [111, 1498, 51],
      [154, 1493, 52],
      [145, 1512, -4],
      [145, 1492, -91],
      [-12, 1412, -173],
      [-11, 1395, -97],
      [82, 1414, -85],
      [94, 1459, -18],
    ]);
    ring([
      [116, 1420, -19],
      [123, 1434, -5],
      [166, 1424, 31],
      [173, 1437, -36],
      [150, 1436, -119],
      [-9, 1370, -147],
      [-14, 1367, -98],
      [86, 1374, -75],
      [104, 1395, -5],
    ]);
    ring([
      [83, 1368, 0],
      [95, 1379, 31],
      [136, 1373, 29],
      [156, 1377, -49],
      [114, 1365, -112],
      [-7, 1341, -115],
      [-8, 1343, -90],
      [54, 1359, -67],
      [74, 1368, -17],
    ]);
    ring([
      [63, 1340, -15],
      [76, 1341, 4],
      [78, 1351, 13],
      [90, 1340, -46],
      [68, 1333, -82],
      [-6, 1330, -87],
      [-4, 1336, -83],
      [48, 1340, -67],
      [61, 1340, -29],
    ]);
    ring([
      [18, 1349, -35],
      [36, 1349, -30],
      [58, 1377, -6],
      [62, 1375, -51],
      [34, 1347, -62],
      [-4, 1347, -59],
      [-2, 1349, -55],
      [27, 1350, -48],
      [40, 1348, -45],
    ]);
    const line = rows[0].map((_, k) => rows.map((row) => row[k]));
    const tracks = line.map((r) => new T.CatmullRomCurve3(r.map((p) => new T.Vector3(...p))));
    const n = g.close ? 26 : 14,
      cols = g.close ? 34 : 19;
    const loops = Array.from(
      { length: n + 1 },
      (_, j) =>
        new T.CatmullRomCurve3(
          tracks.map((r) => r.getPoint(j / n)),
          true,
        ),
    );
    const at = (u: number, j: number, off = 0): Point => {
      const p = loops[j].getPoint(u),
        v = j / n;
      const f = off + 1.15 * Math.sin(u * 12 * Math.PI + v * 4);
      return [
        p.x + s * f * Math.sin(Math.PI * v),
        p.y + 14 * (1 - fade(p.y, 1345, 1425)) + f * (1 - v),
        p.z + f * Math.cos(Math.PI * u),
      ];
    };
    g.ink = 'hair';
    g.surface(cols, n, 'head', s < 0 ? 0xd5c5bf : 0xcebbb4, (u, v, i, j) => at(u, j), true);
    g.ink = undefined;
    for (const k of [4, 6, 8, 10, 12, 14, 16, 18, 20]) {
      if (!g.close && k % 4 === 0) continue;
      const u = Math.round((k / 36) * cols) / cols;
      g.surface(1, n - 2, 'head', k % 4 ? 0xb39e97 : 0xbeada5, (a, v, i, j) =>
        at(u + (a - 0.5) * 0.0035 * Math.sin(v * Math.PI), j + 1, 1),
      );
    }
  }
}

export function relativeOutfit(who: Relative, close: boolean, neck?: 'crew' | 'zip') {
  const g = new Pattern(close);
  const granny = who === 'grandma';
  if (who === 'nana') nana(g);
  else if (!granny) hoodie(g, who === 'paps', neck);
  else {
    bob(g);
    sweptWave(g);
    g.part = 'neck';
    g.loft(
      'neck',
      skin,
      [
        [1394, 51, 53],
        [1303, 61, 58],
        [1240, 91, 76],
      ],
      14,
    );
    const coat = 0x862f34,
      trim = 0x372628;
    g.part = 'jacket';
    g.outline = true;
    g.loft(
      torso,
      coat,
      [
        [1310, 66, 65],
        [1284, 98, 75],
        [1247, 167, 101],
        [1150, 181, 123, 0, 7],
        [1050, 171, 125, 0, 8],
        [915, 174, 133],
        [795, 183, 128],
        [775, 181, 125],
      ],
      22,
    );
    g.loft(
      'chest',
      0x72242b,
      [
        [1329, 63, 64],
        [1306, 81, 77],
        [1272, 104, 88],
      ],
      16,
    );
    g.outline = false;
    g.stroke(
      torso,
      trim,
      [
        [0, 1326, 65],
        [0, 1292, 83],
        [0, 1247, 104],
        [0, 1150, 134],
        [0, 1050, 137],
        [0, 915, 137],
        [0, 795, 131],
        [0, 775, 127],
      ],
      9,
      10,
      6,
    );
    for (const s of [-1, 1]) {
      g.stroke(
        'chest',
        trim,
        [
          [s * 60, 1325, 26],
          [s * 55, 1311, 61],
          [s * 21, 1286, 82],
          [0, 1261, 96],
        ],
        3.8,
        6,
        6,
      );
      const k = s > 0 ? 'L' : 'R';
      const sleeve: Binding = ([, y]) => [`lowerArm${k}`, `upperArm${k}`, fade(y, 950, 1044)];
      g.outline = true;
      g.part = 'sleeve';
      g.loft(
        sleeve,
        coat,
        [
          [1270, 12, 25, s * 125],
          [1242, 54, 58, s * 151],
          [1180, 59, 64, s * 167],
          [1030, 57, 62, s * 180],
          [966, 63, 65, s * 184],
          [818, 53, 57, s * 191],
          [792, 48, 48, s * 190],
        ],
        14,
      );
      g.loft(
        `lowerArm${k}`,
        0x69212b,
        [
          [818, 54, 59, s * 191],
          [780, 49, 52, s * 190],
        ],
        10,
      );
    }
    g.part = 'watch';
    oval(g, 'lowerArmL', 0x332425, [191, 807, 0], [59, 24, 62]);
    oval(g, 'lowerArmL', 0xeac999, [238, 810, 19], [12, 22, 21], 10, 6);
  }
  const pants = granny ? 0x352f30 : who === 'paps' ? 0x403839 : 0x394766;
  for (const s of [-1, 1]) {
    const k = s > 0 ? 'L' : 'R';
    const leg: Binding = ([, y]) => [`shin${k}`, `thigh${k}`, fade(y, 391, 496)];
    g.outline = true;
    g.part = 'trousers';
    g.loft(
      leg,
      pants,
      [
        [837, granny ? 82 : 66, granny ? 92 : 68, s * (granny ? 82 : 78)],
        [granny ? 745 : 727, granny ? 89 : 83, granny ? 112 : 91, s * 83],
        [590, 79, 91, s * 84],
        [446, 75, 82, s * 87],
        [375, 76, 81, s * 88],
        [160, 67, 71, s * 93],
        [145, 68, 72, s * 93],
      ],
      14,
    );
    g.outline = false;
    g.stroke(
      leg,
      0x221e21,
      [
        [s * 90, granny ? 756 : 718, granny ? 111 : 94],
        [s * 89, 592, 93],
        [s * 91, 443, 83],
        [s * 93, 160, 73],
      ],
      1.7,
      1.2,
      3,
    );
    g.loft(
      `shin${k}`,
      granny ? skin : pants,
      [
        [161, 41, 44, s * 93],
        [70, 44, 52, s * 93],
      ],
      11,
    );
    g.outline = true;
    g.loft(
      `foot${k}`,
      granny ? 0x272128 : 0x72432c,
      [
        [granny ? 84 : 143, 49, 69, s * 93],
        [69, 55, 103, s * 93, 33],
        [39, 61, 116, s * 93, 44],
        [9, 57, 115, s * 93, 45],
        [1, 51, 102, s * 93, 38],
        [1, 1, 1, s * 93, 38],
      ],
      14,
    );
    if (!granny) {
      g.loft(
        `foot${k}`,
        0x361f1c,
        [
          [24, 62, 118, s * 93, 44],
          [3, 61, 118, s * 93, 44],
        ],
        14,
      );
      for (const y of [69, 82, 95])
        g.stroke(
          `foot${k}`,
          0x45291d,
          [
            [s * 93 - 35, y, 133 - (y - 69) * 1.32],
            [s * 93, y + 4, 142 - (y - 69) * 1.32],
            [s * 93 + 35, y, 133 - (y - 69) * 1.32],
          ],
          3,
          3,
          4,
        );
    }
  }
  const start = g.points.length;
  g.part = 'hand';
  hands(g, false);
  for (let i = start; i < g.points.length; i += 3) {
    g.points[i] += 0.041 * Math.sign(g.points[i]);
    g.points[i + 1] = 0.783 + (g.points[i + 1] - 0.546) * 1.16;
  }
  const geo = g.geometry();
  if (who === 'dad' || who === 'paps') {
    // Shade the neck itself. A second surface can cut into it on a turn.
    const { position, color, uv } = geo.attributes;
    const shade = new T.Color(0xd88559);
    for (let i = 0; i < position.count; i++) {
      const part = geo.userData.parts[i];
      if (part === 'neck') {
        const shadow = fade(position.getY(i), 1.302, 1.334) * fade(position.getZ(i), -0.04, 0.04);
        const c = new T.Color(who === 'dad' ? 0xffc29c : skin).lerp(shade, shadow);
        color.setXYZ(i, c.r, c.g, c.b);
      } else if (part === 'hair' || part === 'tuft') {
        // Dad's points darken to the tip and carry the outline of his hair.
        const t =
          who === 'paps'
            ? 1 +
              0.16 * Math.cos(uv.getX(i) * 8 * Math.PI + uv.getY(i) * 5) -
              0.19 * (1 - fade(position.getY(i), 1.42, 1.56))
            : (part === 'tuft' ? 0.66 + 0.34 * uv.getY(i) : 1) *
              (0.74 + 0.34 * fade(position.getY(i), 1.44, 1.6));
        color.setXYZ(i, color.getX(i) * t, color.getY(i) * t, color.getZ(i) * t);
      }
    }
  }
  if (granny || who === 'nana') {
    const { color, position, uv } = geo.attributes;
    for (let i = 0; i < position.count; i++) {
      if (geo.userData.parts[i] !== 'hair') continue;
      const lane = Math.cos(2 * Math.PI * (close ? 10 : 6) * uv.getX(i) + 1.5 * Math.sin(uv.getY(i) * 5));
      const shade = granny
        ? 0.32 + 0.68 * fade(position.getY(i), 1.35, 1.436)
        : (1 - 0.56 * (1 - fade(uv.getX(i), 0, 0.12) + fade(uv.getX(i), 0.6, 0.74))) *
          (0.55 + 0.45 * fade(uv.getY(i), 0.05, 0.19));
      const t = (1 + 0.19 * lane) * shade;
      color.setXYZ(i, color.getX(i) * t, color.getY(i) * t, color.getZ(i) * t);
    }
    for (const patch of geo.userData.patches as InkPatch[]) if (patch.role === 'hair') patch.exact = true;
  }
  return geo;
}

export function perform(actor: ChildRig, group: T.Group, move: string, t: number, target?: T.Vector3) {
  const b = actor.bones,
    pulse = 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 3.5);
  if (move === 'neck') {
    b.head.rotation.set(0.13 * pulse, -0.16 * pulse, -0.15 * pulse);
    group.updateMatrixWorld(true);
    const wrist = new T.Vector3(-0.096, 1.302 + 0.013 * Math.sin(t * 11), 0.09).applyMatrix4(group.matrixWorld);
    wrist.lerp(b.handR.getWorldPosition(new T.Vector3()), 1 - T.MathUtils.smoothstep(pulse, 0, 0.57));
    reachTo(
      b.upperArmR,
      b.lowerArmR,
      b.handR,
      wrist,
      new T.Vector3(-0.77, -1, 0.24).transformDirection(group.matrixWorld),
    );
    const hand = new T.Quaternion().setFromEuler(new T.Euler(2.1, -0.06, 0.41));
    setWorldQuat(
      b.handR,
      b.handR
        .getWorldQuaternion(new T.Quaternion())
        .slerp(hand.premultiply(group.getWorldQuaternion(new T.Quaternion())), pulse),
    );
    group.updateMatrixWorld(true);
    return;
  }
  const reach = move === 'cheek';
  if (reach) {
    b.chest.rotation.y = -0.44 * pulse;
    b.head.rotation.set(0.12 * pulse, -0.31 * pulse, 0.09 * pulse);
  }
  group.updateMatrixWorld(true);
  for (const s of [-1, 1]) {
    const k = s > 0 ? 'L' : 'R';
    const wrist = new T.Vector3(0.052 * s, 0.889 + s * 0.014 + 0.008 * pulse, 0.182).applyMatrix4(
      group.matrixWorld,
    );
    const rot = new T.Quaternion().setFromEuler(new T.Euler(-0.43, 0, -s * 1.02));
    if (reach && s < 0) {
      const contact = target ?? new T.Vector3(-0.52, 1.17, 0.13).applyMatrix4(group.matrixWorld);
      wrist.lerp(contact, pulse);
      rot.slerp(new T.Quaternion().setFromEuler(new T.Euler(0.12, 0, -2.3)), pulse);
    }
    const pole = new T.Vector3(s * 0.75, -1, -0.23).transformDirection(group.matrixWorld);
    reachTo(b[`upperArm${k}`], b[`lowerArm${k}`], b[`hand${k}`], wrist, pole);
    setWorldQuat(b[`hand${k}`], rot.premultiply(group.getWorldQuaternion(new T.Quaternion())));
  }
  group.updateMatrixWorld(true);
}
