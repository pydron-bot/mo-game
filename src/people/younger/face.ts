import * as T from 'three/webgpu';
import { Pattern, type Point } from '../child/pattern';
import { oval, skin } from '../family/rig';
import { type Age, sizes } from './rig';

export const moods = ['calm', 'laughing', 'sleepy', 'crying'] as const;
export type Mood = (typeof moods)[number];

// The four paintings share the same spherical coordinates. Moving the texture
// window leaves both the mesh and the shader alone, even on the first cry.
export function faces(age: Age, close: boolean) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas'),
    q = close ? 512 : 256;
  canvas.width = canvas.height = q * 2;
  const c = canvas.getContext('2d')!;
  const ink = '#2b1511';
  function dot(x: number, y: number, r: number, h: number, color: string) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, r, h, 0, 0, Math.PI * 2);
    c.fill();
  }
  function path(d: string, fill: string, line?: string, width = 2) {
    const shape = new Path2D(d);
    c.fillStyle = fill;
    c.fill(shape);
    if (line) {
      c.lineWidth = width;
      c.strokeStyle = line;
      c.stroke(shape);
    }
  }
  c.lineCap = 'round';
  c.scale(q / 320, q / 320);
  for (const [i, mood] of moods.entries()) {
    c.save();
    c.translate(160 + 320 * (i % 2), 160 + 320 * Math.floor(i / 2));
    c.fillStyle = '#ffb786';
    c.fillRect(-160, -160, 320, 320);
    const cry = mood === 'crying',
      sleep = mood === 'sleepy',
      laugh = mood === 'laughing';
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      const blush = c.createRadialGradient(64, 44, 0, 64, 44, 39);
      blush.addColorStop(0, '#fb8c6588');
      blush.addColorStop(1, '#ff845800');
      c.fillStyle = blush;
      c.fillRect(24, 3, 80, 80);
      if (age === 'toddler')
        for (const [x, y] of [
          [49, 44],
          [57, 49],
          [63, 42],
          [72, 46],
        ])
          dot(x, y, 1.6, 1.5, '#ba5437');
      path(cry ? 'M16 -29 Q24 -19 69 -14 Q29 -12 16 -29' : 'M22 -22 Q39 -45 71 -19 Q40 -32 22 -22', ink);
      if (sleep) path('M23 14 Q44 30 70 10 Q51 40 23 14', ink);
      else if (cry || laugh) path('M22 19 Q42 -9 71 17 Q46 4 22 19', ink, ink, 2);
      else {
        path('M21 19 C21 -7 63 -15 68 18 Q62 28 44 28 Q27 27 21 19', '#fff6e8');
        dot(39, 14, 14, 14, '#542b1b');
        dot(38, 11, 11, 12, '#1c100d');
        path('M20 19 C20 -9 61 -18 70 19 C55 -9 30 -3 20 19', ink, ink, 1.7);
        dot(34, 7, 3.6, 3.9, '#fff');
        dot(44, 19, 1.6, 1.6, '#e0a476');
      }
      if (cry && s < 0) path('M60 17 Q49 29 48 48 C42 63 58 66 55 50 Q52 31 66 16', '#e0f3ff', '#a08179', 1);
      c.restore();
    }
    const tip = c.createRadialGradient(0, 36, 0, 0, 36, 13);
    tip.addColorStop(0, '#f08a5e88');
    tip.addColorStop(1, '#f08a5e00');
    c.fillStyle = tip;
    c.fillRect(-14, 22, 28, 28);
    for (const s of [-1, 1]) dot(s * 5, 43, 2, 1.3, '#93452f');
    if (laugh) {
      path('M-31 53 Q0 61 31 53 C20 104 -17 106 -31 53', '#621e1b', ink, 3);
      path('M-17 78 Q-1 62 18 78 Q1 100 -17 78', '#f57268');
      path('M-16 57 L16 57 Q0 66 -16 57', '#fff4df');
    } else if (cry) {
      path('M-34 82 C-33 37 33 37 34 82 C27 94 16 74 0 76 C-16 74 -27 94 -34 82', '#571916', ink, 3);
      path('M-30 83 Q-2 45 30 83 Q5 65 -30 83', '#e3605b');
    } else if (sleep) dot(0, 64, 5, 4, '#71251d');
    else path('M-29 59 Q0 74 29 59', 'transparent', ink, 2.5);
    c.restore();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.repeat.set(0.5, 0.5);
  return map;
}
/** How wide the head is against a round one, measured on the approved drawing (`docs/art/ella-younger.png`). */
const width = { baby: 0.9, toddler: 0.82 };
/** How far the face sits below the middle of the head, mm. */
const low = { baby: 6, toddler: 11 };

const bump = (h: number, at: number, wide: number) => Math.exp(-(((h - at) / wide) ** 2));

/** Skull, ears and hair narrowed together, normals too. */
export function slim(g: T.BufferGeometry, age: Age) {
  g.applyMatrix4(new T.Matrix4().makeScale(width[age], 1, 1));
  return g;
}
export function portrait(age: Age, close: boolean) {
  const d = sizes[age],
    y = d.head;
  const g = new Pattern(close);
  g.ink = 'skull';
  // A broad forehead, cheeks widest below the eyes, then a short, tucked chin.
  const rings = [
    [-130, 0, 0, 34],
    [-127, 34, 40, 32],
    [-117, 64, 72, 20],
    [-101, 87, 92, 11],
    [-79, 104, 108, 7],
    [-59, 112, 115, 3],
    [-48, 115, 117, 2],
    [-38, 117, 118, 1],
    [-23, 118, 119, 0],
    [4, 118, 118, 0],
    [40, 114, 113, -2],
    [78, 94, 94, -4],
    [107, 60, 63, -8],
    [119, 0, 0, -8],
  ];
  g.surface(
    close ? 36 : 20,
    rings.length - 1,
    'head',
    0xffffff,
    (u, _v, _i, j) => {
      const [h, w, r, z] = rings[j],
        a = u * 2 * Math.PI;
      // From the side: a round forehead, a soft dip at the eyes, a small round chin.
      const front = Math.max(0, Math.cos(a)) ** 3;
      const profile = 5 * bump(h, 48, 34) - 5 * bump(h, 2, 24) + 3 * bump(h, -52, 22) + 9 * bump(h, -96, 20);
      // The nose is part of the skin, so its outline runs over the tip and back into the face.
      const nose = 8 * bump(h, -43, 11) * bump(Math.sin(a), 0, 0.1) * (Math.cos(a) > 0 ? 1 : 0);
      return [w * Math.sin(a), y + h, z + r * Math.cos(a) + profile * front + nose];
    },
    true,
  );
  // Slimmer before the face is laid on: the skull gets narrower, the eyes keep their size and their distance.
  const skull = slim(g.geometry(), age),
    { position, uv } = skull.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i);
    uv.setXY(
      i,
      0.5 + T.MathUtils.clamp(Math.atan2(x, z) * 0.312, -0.495, 0.495),
      0.5 + (position.getY(i) - (y - low[age]) * 0.001) * 3.125,
    );
  }
  return skull;
}
export function features(g: Pattern, age: Age) {
  const y = sizes[age].head - low[age];
  for (const s of [-1, 1]) {
    g.ink = 'ear';
    oval(g, 'head', skin, [s * 118, y - 51, 24], [23, 33, 26], g.close ? 12 : 8, 5);
    g.ink = undefined;
    oval(g, 'head', 0xe58a62, [s * 131, y - 49, 30], [12, 19, 13], 8, 4);
  }
}

// Curved ribbons with a rounded cross-section, finer at the ends than the roots.
export function hair(g: Pattern, age: Age) {
  const baby = age === 'baby',
    y = sizes[age].head,
    coffee = 0x422820;
  g.part = 'hair';
  const bind = ([x, v]: Point): ['head', 'mane', number] => [
    'head',
    'mane',
    baby ? 0 : T.MathUtils.smoothstep(Math.abs(x), 36, 91) * (1 - T.MathUtils.smoothstep(v, y - 112, y + 19)),
  ];
  g.ink = 'hair';
  const n = g.close ? 32 : 20;
  g.surface(
    n,
    g.close ? 11 : 7,
    'head',
    coffee,
    (u, v) => {
      const a = u * Math.PI * 2,
        front = Math.cos(a),
        wave = Math.sin(8 * a + v * 2);
      const bottom = baby
        ? 1.94 -
          1.06 * T.MathUtils.smoothstep(front, 0.1, 0.7) +
          0.78 * T.MathUtils.smoothstep(-front, -0.06, 0.62)
        : 2.93 - 2.03 * T.MathUtils.smoothstep(front, -0.26, 0.82);
      const t = v * bottom,
        r = baby ? 127 + Math.max(0, t - 1.7) * 24 : 137;
      return [
        (r + wave * 2) * Math.sin(t) * Math.sin(a),
        y + (baby ? 130 : 132) * Math.cos(t) + Math.sin(7 * a) * v * v * 4,
        -6 + (r + wave * 2) * Math.sin(t) * front,
      ];
    },
    true,
  );
  function curl(path: Point[], w: number, depth: number, c: number) {
    const curve = new T.CatmullRomCurve3(path.map(([x, h, z]) => new T.Vector3(x, y + h, z)));
    const steps = Math.ceil((g.close ? 3 : 1.5) * (path.length - 1));
    g.surface(
      g.close ? 8 : 5,
      steps,
      bind,
      c,
      (u, v) => {
        const p = curve.getPoint(v),
          t = curve.getTangent(v),
          a = u * 2 * Math.PI;
        const k = Math.sin(v * Math.PI) ** 0.62;
        const axis = new T.Vector3(-t.y, t.x, 0).normalize();
        return p
          .addScaledVector(axis, w * k * Math.cos(a))
          .addScaledVector(t.cross(axis), depth * k * Math.sin(a))
          .toArray();
      },
      true,
    );
  }
  if (baby) {
    g.ink = undefined;
    // Fine wisps at the nape and temple, following the rounded skull.
    for (const s of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        const a = 0.29 + j * 0.39;
        curl(
          [
            [s * 70, 93, -44],
            [s * 118 * Math.sin(a), 30, -118 * Math.cos(a) - 14],
            [s * 125 * Math.sin(a), -49, -123 * Math.cos(a) - 7],
            [s * 101 * Math.sin(a), -95, -97 * Math.cos(a)],
          ],
          10,
          8,
          j % 2 ? 0x593629 : coffee,
        );
      }
    }
    for (let i = 0; i < 3; i++)
      curl(
        [
          [36 + i * 11, 112, 17],
          [15 + i * 22, 98, 73],
          [-35 + i * 29, 71, 100],
          [-89 + i * 38, 41 + i * 8, 86 + i * 13],
        ],
        11 - i * 1.3,
        6,
        i === 1 ? 0x522f22 : coffee,
      );
    for (const s of [-1, 1]) {
      curl(
        [
          [s * 41, 98, 40],
          [s * 93, 56, 65],
          [s * 115, -27, 49],
        ],
        6,
        6,
        coffee,
      );
      curl(
        [
          [s * 95, 64, 15],
          [s * 122, 15, 16],
          [s * 137, 6, 12],
        ],
        3,
        4,
        coffee,
      );
    }
  } else {
    for (const s of [-1, 1]) {
      for (let j = 0; j < 4; j += g.close ? 1 : 2) {
        const a = 0.36 + j * 0.37,
          x = s * Math.sin(a),
          z = -Math.cos(a);
        curl(
          [
            [x * 90, 78, z * 87],
            [x * 115, 4, z * 111],
            [x * 124, -72, z * 101],
            [x * 102, -120, z * 82],
            [x * 71, -134, z * 53],
          ],
          30,
          34,
          j % 2 ? coffee : 0x503128,
        );
      }
      curl(
        [
          [s * 61, 99, 34],
          [s * 109, 52, 57],
          [s * 133, -9, 22],
          [s * 163, -32, -12],
          [s * 155, -43, 4],
        ],
        21,
        20,
        coffee,
      );
      curl(
        [
          [s * 62, 96, 37],
          [s * 117, 16, 29],
          [s * 147, -66, -43],
          [s * 130, -106, -5],
          [s * 160, -106, 12],
        ],
        20,
        20,
        0x513226,
      );
    }
    curl(
      [
        [47, 114, 16],
        [5, 107, 80],
        [-70, 66, 94],
        [-104, 10, 75],
        [-98, -36, 57],
      ],
      29,
      16,
      coffee,
    );
    curl(
      [
        [46, 111, 41],
        [31, 96, 89],
        [-24, 62, 113],
        [-56, 44, 108],
      ],
      12,
      8,
      0x543529,
    );
    curl(
      [
        [39, 116, 37],
        [81, 84, 78],
        [103, 36, 76],
        [118, -34, 46],
      ],
      17,
      10,
      coffee,
    );
    g.part = 'clip';
    g.ink = 'bow';
    for (const s of [-1, 1])
      oval(g, 'head', 0xff6780, [-107 + 11 * s, y + 50 + 4 * s, 87 + 15 * s], [16, 20, 10], 8, 5);
    oval(g, 'head', 0xe54a64, [-112, y + 51, 94], [9, 10, 7], 7, 4);
  }
  g.ink = undefined;
}
