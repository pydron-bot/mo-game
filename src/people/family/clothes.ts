import * as T from 'three/webgpu';
import { Pattern, fade, type Binding } from '../child/pattern';
import { skin, cream, berry, oval, torso } from './rig';
import { hair } from './head';

// Two ranks of little stepped diamonds and a star, woven into the same draw as the wool.
export function knit() {
  const rgb = [0x873134, 0xffe2b2, 0xaf4845, 0xe28c69].map((c) => new T.Color(c));
  const w = 32,
    h = 64,
    data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const a = Math.abs((x % 16) - 8),
        b = Math.abs((y % 32) - 16),
        band = y % 32;
      const star = (a + b < 7 && Math.min(a, b) < 2) || (a === b && a <= 4);
      const stripe = band === 4 || band === 28 || band === 6 || band === 26;
      const fleck = (a + b) % 4 === 0 && b > 11;
      const col = rgb[star || stripe || fleck ? 1 : band < 4 || band > 28 ? 2 : 0];
      const light = x % 2 === y % 2 ? 1 : 0.88;
      data.set(
        [Math.round(255 * col.r * light), Math.round(255 * col.g * light), Math.round(255 * col.b * light), 255],
        4 * (w * y + x),
      );
    }
  const tex = new T.DataTexture(data, w, h);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.magFilter = T.NearestFilter;
  tex.minFilter = T.LinearMipMapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}
export const wool = 0xffffff;
export function outfit(close: boolean) {
  const g = new Pattern(close);
  hair(g);
  g.part = 'neck';
  g.loft(
    'neck',
    skin,
    [
      [1384, 48, 48],
      [1340, 56, 54],
      [1291, 56, 49],
      [1244, 88, 82],
    ],
    12,
  );
  g.outline = true;
  g.part = 'sweater';
  g.loft(
    torso,
    wool,
    [
      [1306, 62, 59],
      [1280, 132, 84],
      [1252, 168, 89],
      [1174, 165, 112, 0, 7],
      [1106, 154, 114, 0, 5],
      [995, 130, 93],
      [939, 144, 96],
      [925, 128, 91],
    ],
    22,
  );
  g.loft(
    'chest',
    cream,
    [
      [1314, 66, 58],
      [1294, 82, 69],
      [1277, 136, 88],
    ],
    16,
  );
  g.loft(
    'spine',
    cream,
    [
      [950, 144, 99],
      [923, 143, 98],
      [910, 138, 97],
    ],
    16,
  );
  // Lower folds follow a suspended hem bone, with the waistband held at the hips.
  g.part = 'pleats';
  g.surface(
    close ? 96 : 48,
    5,
    ([, y]) => ['hips', 'staff', 1 - fade(y, 612, 810)],
    0x322a3d,
    (u, v) => {
      const a = u * Math.PI * 2,
        t = Math.sin(12 * a),
        fold = (t - 0.48 * Math.sin(24 * a)) * 11 * (0.4 + 0.6 * v);
      return [
        Math.sin(a) * (128 + v * 83 + fold),
        940 - 501 * v + 4 * Math.cos(a * 12) * v,
        Math.cos(a) * (89 + v * 46 + fold),
      ];
    },
    true,
  );
  const sole = 0x341d17,
    boot = 0x794b34;
  for (const s of [-1, 1]) {
    const side = s > 0 ? 'L' : 'R';
    const leg: Binding = ([, y]) => [`shin${side}`, `thigh${side}`, fade(y, 382, 490)];
    g.part = 'tights';
    g.loft(
      leg,
      0x29202a,
      [
        [829, 69, 68, s * 82],
        [725, 72, 75, s * 82],
        [480, 48, 47, s * 87],
        [442, 52, 51, s * 87, 8],
        [397, 51, 51, s * 87],
        [294, 49, 51, s * 90],
        [197, 35, 42, s * 93],
      ],
      10,
    );
    g.part = 'boot';
    g.loft(
      `shin${side}`,
      boot,
      [
        [236, 63, 64, s * 92],
        [220, 57, 56, s * 92],
        [117, 54, 57, s * 93],
        [74, 53, 57, s * 93],
      ],
      10,
    );
    g.loft(
      `foot${side}`,
      boot,
      [
        [133, 52, 54, s * 93],
        [97, 55, 68, s * 93, 10],
        [62, 61, 111, s * 93, 46],
        [24, 64, 118, s * 93, 48],
      ],
      11,
    );
    g.loft(
      `foot${side}`,
      sole,
      [
        [31, 65, 120, s * 93, 47],
        [3, 65, 119, s * 93, 47],
        [1, 1, 1, s * 93, 47],
      ],
      11,
    );
    g.outline = false;
    g.loft(
      `shin${side}`,
      sole,
      [
        [141, 57, 62, s * 93],
        [115, 56, 60, s * 93],
      ],
      10,
    );
    oval(g, `shin${side}`, 0xf7b554, [s * 128, 128, 49], [12, 11, 9], 6, 4);
    g.outline = true;
    g.part = 'sweater';
    const arm: Binding = ([, y]) => [`lowerArm${side}`, `upperArm${side}`, fade(y, 950, 1044)];
    g.loft(
      arm,
      wool,
      [
        [1281, 15, 33, s * 136],
        [1265, 52, 52, s * 151],
        [1227, 64, 72, s * 157],
        [1121, 62, 65, s * 173],
        [993, 58, 59, s * 183],
        [855, 61, 68, s * 188],
        [814, 53, 52, s * 190],
        [789, 39, 45, s * 190],
      ],
      11,
    );
    g.loft(
      `lowerArm${side}`,
      cream,
      [
        [825, 47, 52, s * 190],
        [772, 40, 44, s * 190],
      ],
      9,
    );
    g.part = 'hand';
    const hand = `hand${side}` as const;
    oval(g, hand, skin, [s * 191, 744, 4], [25, 53, 41], 9, 5);
    g.outline = false;
    for (const [j, digit] of (['pinky', 'ring', 'middle', 'index'] as const).entries()) {
      const z = -21 + j * 17;
      g.stroke(
        `${digit}${side}`,
        skin,
        [
          [s * 193, 732, z],
          [s * 193, 695, z + 1],
          [s * 181, 679 + Math.abs(j - 1.6) * 9, z + 3],
        ],
        10,
        6,
        5,
      );
    }
    g.stroke(
      `thumb${side}`,
      skin,
      [
        [s * 177, 767, 28],
        [s * 174, 739, 47],
        [s * 171, 719, 48],
      ],
      14,
      8,
      6,
    );
    g.outline = true;
  }
  return g.geometry();
}

// The cup stays in the scene for warm-up. Visibility is switched only by the mug action.
export function cupGeometry() {
  const g = new Pattern(true);
  g.loft(
    'root',
    cream,
    [
      [51, 46, 46],
      [47, 50, 50],
      [-52, 43, 43],
      [-53, 0, 0],
    ],
    12,
  );
  g.loft(
    'root',
    0x72442c,
    [
      [47, 45, 45],
      [46, 0, 0],
    ],
    12,
  );
  g.stroke(
    'root',
    cream,
    [
      [42, 33, 0],
      [76, 21, 0],
      [76, -12, 0],
      [43, -30, 0],
    ],
    7,
    7,
    7,
  );
  return g.geometry();
}
