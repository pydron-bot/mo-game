import * as T from 'three/webgpu';
import { setWorldQuat, solveTwoBone } from 'fresnel-engine/characters';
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
  // Open the front progressively from the part over the eyebrow to the jaw.
  const n = g.close ? 44 : 24,
    m = g.close ? 22 : 13;
  const path = new T.CatmullRomCurve3(
    [
      [1, 1642, 4],
      [82, 1623, 0],
      [121, 1584, -6],
      [137, 1537, -11],
      [151, 1469, -15],
      [158, 1391, -21],
      [151, 1344, -14],
      [117, 1326, -6],
      [96, 1355, -14],
    ].map((p) => new T.Vector3(...p)),
  );
  const surface = (u: number, v: number, detail = 0): Point => {
    const p = path.getPoint(v);
    const a = (2 * u - 1) * (Math.PI - (1.08 + 0.24 * fade(v, 0.62, 0.99)) * fade(v, 0.195, 0.465)) + Math.PI;
    const radius = p.x + 3 * Math.cos(44 * Math.PI * u + v * 3) + detail;
    const edge = Math.pow(Math.abs(2 * u - 1), 8);
    return [
      radius * Math.sin(a) + 23 * (1 - fade(v, 0.04, 0.39)),
      p.y + edge * 5 * Math.sin(v * Math.PI),
      p.z + radius * Math.cos(a) + edge * (6 - 6 * v),
    ];
  };
  g.ink = 'hair';
  g.surface(n, m, 'head', 0xffc682, (u, v) => surface(u, v));
  g.ink = undefined;
  g.outline = true;
  for (const s of [-1, 1]) {
    g.surface(
      g.close ? 10 : 6,
      m,
      'head',
      0xf1b36f,
      (u, v) => {
        const [x, y, z] = surface(s > 0 ? 0 : 1, v);
        const a = u * Math.PI * 2,
          r = 16 * Math.sin(v * Math.PI);
        return [x + s * r * (0.45 + Math.cos(a)), y, z + r * Math.sin(a)];
      },
      true,
    );
  }
  g.outline = false;
  if (g.close)
    for (let i = 1; i < 22; i++) {
      g.surface(1, m, 'head', i % 2 ? 0xde985a : 0xffcf83, (u, v) => surface(i / 22 + (u - 0.5) * 0.004, v, 3));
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
    solveTwoBone(b[`upperArm${k}`], b[`lowerArm${k}`], b[`hand${k}`], wrist.applyMatrix4(group.matrixWorld), pole);
    const q = new T.Quaternion().setFromEuler(new T.Euler(stir ? -0.75 : -0.57, 0, -s * (stir ? 0.75 : 0.67)));
    setWorldQuat(b[`hand${k}`], q.premultiply(group.getWorldQuaternion(new T.Quaternion())));
  }
  group.updateMatrixWorld(true);
}
