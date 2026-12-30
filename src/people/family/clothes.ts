import * as T from 'three/webgpu';
import { Pattern, fade, type Binding, type InkPatch } from '../child/pattern';
import { skin, cream, oval, torso } from './rig';
import { hands } from '../child/body';
import { hair } from './head';

// One seamless repeat of the floral knit. Ribs are shaded separately.
export function knit() {
  const w = 256,
    h = 256,
    data = new Uint8Array(w * h * 4);
  const wool = new T.Color(0x852e30),
    flax = new T.Color(0xf6d09c);
  const cell = (v: number) => v - Math.round(v);
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w,
        v = (j + 0.5) / h;
      const x = cell(u),
        y = cell(v - 0.5) * 1.25,
        r = Math.hypot(x, y);
      const petals = 0.251 + 0.103 * Math.cos(Math.atan2(y, x) * 6);
      const leaf = Math.abs(x) > 0.365 && Math.abs(x) - Math.abs(y) > 0.35;
      const motif =
        (r < petals && r > 0.048) ||
        leaf ||
        Math.abs(Math.abs(y) - 0.414) < 0.019 ||
        Math.hypot(cell(u * 4) / 4, Math.abs(y) - 0.52) < 0.042;
      const c = motif || Math.abs(y) > 0.56 || (Math.abs(y) > 0.38 && Math.abs(y) < 0.46) ? wool : flax;
      const tone = (c === flax ? 0.81 : 1) * 0.955 + 0.045 * Math.cos(u * 2 * Math.PI * 24);
      data.set([c.r * 255 * tone, c.g * 255 * tone, c.b * 255 * tone, 255], 4 * (j * w + i));
    }
  const tex = new T.DataTexture(data, w, h);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.magFilter = T.LinearFilter;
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
  const startSweater = g.points.length;
  g.loft(
    torso,
    wool,
    [
      [1286, 62, 59],
      [1267, 124, 83],
      [1241, 166, 89],
      [1174, 165, 112, 0, 7],
      [1106, 154, 114, 0, 5],
      [995, 130, 93],
      [939, 144, 96],
      [925, 128, 91],
    ],
    22,
  );
  g.part = 'rib';
  g.loft(
    'chest',
    0xe0b181,
    [
      [1297, 56, 54, 0, 1],
      [1282, 84, 73, 0, 1],
      [1266, 120, 90, 0, 2],
      [1261, 132, 92, 0, 3],
    ],
    20,
  );
  g.loft(
    'spine',
    cream,
    [
      [953, 147, 101],
      [923, 145, 100],
      [899, 139, 99],
    ],
    16,
  );
  // Scoop the front neck seam on both layers before binding.
  const collar = g.points;
  for (let k = startSweater; k < collar.length; k += 3) {
    const y = collar[k + 1],
      z = collar[k + 2];
    if (y > 1.23 && y < 1.318 && z > 0.009 && Math.abs(collar[k]) < 0.128) {
      const dip = fade(z, 0.009, 0.077) * fade(y, 1.23, 1.27);
      collar[k + 1] -= 0.018 * dip;
    }
  }
  // Lower folds follow a suspended hem bone, with the waistband held at the hips.
  g.part = 'pleats';
  g.surface(
    close ? 96 : 48,
    7,
    ([, y]) => ['hips', 'staff', 1 - fade(y, 699, 836)],
    0x4c4052,
    (u, v) => {
      const a = u * Math.PI * 2,
        t = Math.sin(12 * a),
        fold = (t - 0.45 * Math.sin(24 * a)) * 8 * (0.4 + 0.6 * v);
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
        [1265, 15, 33, s * 136],
        [1249, 45, 44, s * 151],
        [1210, 57, 61, s * 157],
        [1115, 54, 57, s * 173],
        [993, 52, 53, s * 183],
        [855, 55, 59, s * 188],
        [814, 53, 52, s * 190],
        [789, 39, 45, s * 190],
      ],
      11,
    );
    g.part = 'rib';
    g.loft(
      `lowerArm${side}`,
      cream,
      [
        [825, 56, 58, s * 190],
        [769, 44, 49, s * 190],
      ],
      9,
    );
  }
  // Fit Ella's palm, rounded fingertips and finger lines to the adult wrist.
  g.part = 'hand';
  const start = g.points.length;
  hands(g, false);
  for (let k = start; k < g.points.length; k += 3) {
    const s = Math.sign(g.points[k]);
    g.points[k] += s * 0.041;
    g.points[k + 1] = 0.783 + (g.points[k + 1] - 0.546) * 1.24;
    g.points[k + 2] *= 1.14;
  }
  const geometry = g.geometry();
  // Coarser outlines can cut across a concave curl and show on the
  // inside of the hair. Keep ink and color on the same grid.
  for (const patch of geometry.userData.patches as InkPatch[]) if (patch.role === 'hair') patch.exact = true;
  return geometry;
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
