import * as T from 'three/webgpu';
import { Pattern, fade, type Binding, type InkPatch } from '../child/pattern';
import { skin, cream, oval, torso } from './rig';
import { hands } from '../child/body';
import { hair } from './head';

// The front of the sweater from cuff height to shoulder, once over its height and repeated around her:
// brick red, a cream band of flowers across the chest and one above the cuffs, rows of dots between them.
export const KNIT = { from: 0.76, height: 0.54, around: 9.2 };
export function knit(base = 0x96342f, thread = 0xf7d9b4) {
  const w = 128,
    h = 512,
    data = new Uint8Array(w * h * 4);
  const wool = new T.Color(base),
    flax = new T.Color(thread);
  const cell = (v: number) => v - Math.round(v);
  const wide = 1000 / KNIT.around;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / w,
        y = (KNIT.from + (KNIT.height * (j + 0.5)) / h) * 1000;
      let cream = false;
      for (const middle of [1131, 893]) {
        const dy = y - middle;
        if (Math.abs(dy) < 47) {
          const x = cell(u) * wide,
            r = Math.hypot(x, dy);
          const petals = 27 + 12 * Math.cos(Math.atan2(dy, x) * 6);
          const bud = Math.abs(cell(u - 0.5) * wide) + Math.abs(dy) * 0.62 < 12;
          cream = !((r < petals && r > 5) || bud || Math.abs(Math.abs(dy) - 41) < 1.6);
        }
        cream ||= Math.abs(Math.abs(dy) - 55) < 2.2;
        cream ||= Math.hypot(cell(u * 5) * (wide / 5), Math.abs(dy) - 68) < 4.6;
      }
      cream ||= Math.abs(y - 984) < 2.2 || Math.hypot(cell(u * 5) * (wide / 5), y - 971) < 4.4;
      const c = cream ? flax : wool;
      const tone = 0.965 + 0.035 * Math.cos(u * 2 * Math.PI * 22) * Math.cos((y / 7) * 2 * Math.PI);
      data.set([c.r * 255 * tone, c.g * 255 * tone, c.b * 255 * tone, 255], 4 * (j * w + i));
    }
  const tex = new T.DataTexture(data, w, h);
  tex.wrapS = T.RepeatWrapping;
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
      [1424, 48, 60, 0, -24],
      [1384, 43, 55, 0, -12],
      [1336, 42, 49, 0, -5],
      [1300, 46, 45],
      [1278, 62, 53],
      [1248, 100, 80],
    ],
    12,
  );
  // The shadow of the chin.
  g.surface(12, 2, 'neck', 0xdc9061, (u, v) => {
    const a = (u - 0.5) * Math.PI,
      drop = 74 * Math.cos(a) ** 0.6;
    return [Math.sin(a) * 42.6, 1398 - drop * v, Math.cos(a) * 45];
  });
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
    0xf3d8b2,
    [
      [1286, 70, 62, 0, 1],
      [1279, 86, 74, 0, 1],
      [1262, 120, 92, 0, 2],
      [1253, 137, 97, 0, 3],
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
      collar[k + 1] -= 0.026 * dip;
    }
  }
  // Lower folds follow a suspended hem bone, with the waistband held at the hips.
  g.part = 'pleats';
  g.surface(
    close ? 96 : 48,
    7,
    ([, y]) => ['hips', 'staff', 1 - fade(y, 699, 836)],
    0x454257,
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
  const geo = g.geometry();
  // Painted locks: broad soft lanes of lighter and darker hair that follow her waves.
  const { color, uv } = geo.attributes;
  const base = new T.Color(0x55342b),
    lanes = close ? 6 : 4;
  for (let i = 0; i < color.count; i++) {
    if (geo.userData.parts[i] !== 'hair' || Math.abs(color.getX(i) - base.r) > 0.002) continue;
    const lane = Math.cos(2 * Math.PI * lanes * uv.getX(i) + 1.1 * Math.sin(uv.getY(i) * 17));
    const tone = 1.02 + 0.2 * lane;
    color.setXYZ(i, base.r * tone, base.g * tone, base.b * tone);
  }
  // Coarser outlines can cut across a concave curl and show on the
  // inside of the hair. Keep ink and color on the same grid.
  for (const patch of geo.userData.patches as InkPatch[]) if (patch.role === 'hair') patch.exact = true;
  return geo;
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
