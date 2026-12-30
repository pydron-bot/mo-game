import * as T from 'three/webgpu';
import { Pattern, type Point } from '../child/pattern';
import { bow } from '../child/hair';
import { type Age, sizes } from './rig';

export const moods = ['calm', 'laughing', 'sleepy', 'crying'] as const;
export type Mood = (typeof moods)[number];
export const flesh = 0xffb680;

// Everything here is measured on the approved drawing (docs/art/ella-younger.png), in
// millimetres from the middle of the head. A head is 260 mm high with its hair.
const face = {
  baby: { eye: 53, eyeY: 18, brow: -40, nose: 43, mouth: 75, smile: 31, ear: -62, earSize: 31 },
  toddler: { eye: 50, eyeY: 23, brow: -28, nose: 48, mouth: 79, smile: 29, ear: -70, earSize: 27 },
};
const bell = (x: number) => Math.exp(-x * x);
const mix = T.MathUtils.lerp,
  fade = T.MathUtils.smoothstep;

// Height, half width, how far forward and how far back. The cheeks stay full down to
// the mouth, then turn into a broad round chin. The back of the head is deep.
type Ring = [h: number, side: number, front: number, back: number];
const heads: Record<Age, Ring[]> = {
  baby: [
    [122, 0, 0, 0],
    [112, 47, 47, 52],
    [96, 74, 77, 87],
    [72, 95, 99, 112],
    [44, 105, 112, 125],
    [16, 109, 114, 130],
    [-12, 110, 113, 129],
    [-40, 110, 116, 121],
    [-62, 108, 118, 108],
    [-82, 102, 116, 89],
    [-98, 90, 111, 68],
    [-112, 72, 100, 44],
    [-122, 49, 83, 18],
    [-128, 25, 60, -8],
    [-130, 0, 30, -30],
  ],
  toddler: [
    [122, 0, 0, 0],
    [112, 45, 46, 51],
    [96, 70, 75, 85],
    [72, 88, 96, 109],
    [44, 96, 109, 121],
    [16, 98, 111, 126],
    [-12, 98, 110, 124],
    [-40, 98, 113, 116],
    [-62, 96, 115, 103],
    [-82, 89, 113, 85],
    [-98, 78, 107, 64],
    [-112, 61, 96, 41],
    [-122, 41, 79, 16],
    [-128, 21, 57, -8],
    [-130, 0, 30, -30],
  ],
};
/** The turn from the crown (0) to under the chin (pi) that belongs to a height. */
const turn = (h: number) => Math.acos(T.MathUtils.clamp((h + 4) / 126, -1, 1));
const guides = {} as Record<Age, T.CatmullRomCurve3>;
function ring(age: Age, h: number) {
  const rings = heads[age];
  h = T.MathUtils.clamp(h, -130, 122);
  const j = Math.max(
    1,
    rings.findIndex(([y]) => y <= h),
  );
  const guide = (guides[age] ??= new T.CatmullRomCurve3(rings.map(([, w, f, b]) => new T.Vector3(w, f, b))));
  const a = turn(rings[j - 1][0]),
    b = turn(rings[j][0]);
  const p = guide.getPoint((j - 1 + (turn(h) - a) / (b - a)) / (rings.length - 1));
  return [Math.max(0, p.x), p.y, p.z];
}
/** A point on the head: the angle from the nose, the height, and how far above the skin. */
export function onHead(age: Age, angle: number, h: number, lift = 0): Point {
  const [w, f, b] = ring(age, h),
    c = Math.cos(angle),
    s = Math.sin(angle);
  const up = T.MathUtils.clamp((h - 40) / 82, 0, 1) ** 2;
  // Broad in front, so that the eyes look ahead and the cheeks turn late.
  const deep = c > 0 ? f * c ** 0.86 : b * c;
  return [
    (w + lift * (1 - 0.5 * up)) * s,
    sizes[age].head + h + lift * up,
    deep + lift * (1 - 0.5 * up) * c,
  ];
}

// The four paintings share the same spherical coordinates. Moving the texture
// window leaves both the mesh and the shader alone, even on the first cry.
export function faces(age: Age, close: boolean) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas'),
    q = close ? 640 : 320,
    f = face[age];
  canvas.width = canvas.height = q * 2;
  const c = canvas.getContext('2d')!;
  const ink = '#241310';
  function dot(x: number, y: number, r: number, h: number, color: string) {
    c.fillStyle = color;
    c.beginPath();
    c.ellipse(x, y, r, h, 0, 0, Math.PI * 2);
    c.fill();
  }
  function path(d: string, fill: string | null, line?: string, width = 2) {
    const shape = new Path2D(d);
    if (fill) {
      c.fillStyle = fill;
      c.fill(shape);
    }
    if (line) {
      c.lineWidth = width;
      c.strokeStyle = line;
      c.stroke(shape);
    }
  }
  function glow(x: number, y: number, r: number, color: string, high = 1) {
    c.save();
    c.translate(x, y);
    c.scale(1, high);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    c.fillStyle = g;
    c.fillRect(-r, -r, 2 * r, 2 * r);
    c.restore();
  }
  c.scale(q / 320, q / 320);
  c.lineCap = c.lineJoin = 'round';
  for (const [i, mood] of moods.entries()) {
    c.save();
    c.translate(160 + 320 * (i % 2), 160 + 320 * Math.floor(i / 2));
    c.beginPath();
    c.rect(-160, -160, 320, 320);
    c.clip();
    c.fillStyle = '#ffb680';
    c.fillRect(-160, -160, 320, 320);
    const cry = mood === 'crying',
      sleep = mood === 'sleepy',
      laugh = mood === 'laughing';
    // Soft shade under the fringe and along the jaw.
    glow(0, -108, 110, '#d9804f66', 0.45);
    glow(0, 142, 90, '#d9804f77', 0.32);
    for (const s of [-1, 1]) {
      c.save();
      c.scale(s, 1);
      glow(f.eye + 20, f.eyeY + 39, 34, '#f5764f70', 0.7);
      if (age === 'toddler')
        for (const [x, y, r] of [
          [47, 64, 1.7],
          [57, 60, 2],
          [66, 67, 1.6],
          [73, 60, 2.1],
          [60, 71, 1.5],
          [81, 66, 1.6],
        ])
          dot(x, y, r, r, '#d9694a');
      c.save();
      c.translate(f.eye, f.brow);
      c.scale(1, 1.08);
      // Thick towards the nose, a high soft arch, a fine tail.
      if (cry) path('M-25 -7 Q-14 -10 1 3 Q16 13 29 15 Q12 17 -5 9 Q-18 2 -27 0 Q-29 -5 -25 -7', ink);
      else path('M-23 -3 Q-12 -10 3 -8 Q19 -5 29 12 Q16 1 2 -1 Q-10 -3 -19 2 Q-25 3 -23 -3', ink);
      c.restore();
      c.translate(f.eye, f.eyeY);
      c.scale(0.93, 0.91);
      if (sleep) path('M-25 6 Q0 25 28 3 L32 1 Q24 20 0 20 Q-17 18 -25 6', ink);
      else if (cry || laugh) path('M-26 10 Q0 -22 27 9 L31 12 Q2 -10 -26 10', ink, ink, 2.4);
      else {
        c.save();
        const white = new Path2D('M-27 5 C-24 -18 -4 -24 9 -21 C21 -18 27 -6 28 4 C22 19 6 22 -5 21 C-17 20 -24 13 -27 5');
        c.fillStyle = '#fffaf0';
        c.fill(white);
        c.clip(white);
        dot(-4, 1, 18, 21, '#3b231a');
        dot(-4, 0, 15, 18, '#1a0f0c');
        glow(-1, 15, 13, '#7a4a3099', 0.6);
        // The light comes from the same side in both eyes.
        dot(-3 - s * 7, -10, 5, 5.6, '#fff');
        dot(-3 + s * 8, 8, 2, 2.2, '#f3d9c4');
        glow(0, -22, 30, '#8a5a3f55', 0.32);
        c.restore();
        // One lash line, heavy above and pulled out at the corner.
        path('M-28 6 C-25 -21 -4 -27 9 -24 C22 -21 28 -10 34 -7 C32 -2 29 1 28 4 C24 -8 18 -16 8 -18 C-4 -21 -20 -14 -28 6', ink);
        path('M-20 15 Q-3 26 21 14', null, '#8a4a34', 1.1);
      }
      if (cry && s < 0) path('M8 14 Q-3 26 -4 45 C-10 60 6 63 3 47 Q0 28 14 13', '#e0f3ff', '#a08179', 1);
      c.restore();
    }
    // The bridge and wings of a small round nose.
    glow(0, f.nose - 3, 15, '#f0855a80', 0.8);
    path(`M-9 ${f.nose + 4} Q-14 ${f.nose - 2} -8 ${f.nose - 7}`, null, '#c4613f', 1.5);
    path(`M-6 ${f.nose + 6} q2 -2 4 0 M3 ${f.nose + 6} q2 -2 4 0`, null, '#8f3f29', 1.8);
    c.translate(0, f.mouth);
    const w = f.smile;
    if (laugh) {
      path(`M${-w} -6 Q0 4 ${w} -6 C${w - 5} 38 ${5 - w} 38 ${-w} -6`, '#6b1f1d', ink, 3);
      path('M-20 22 Q0 6 20 22 Q0 38 -20 22', '#f57268');
      path(`M${7 - w} -3 Q0 5 ${w - 7} -3 Q0 13 ${7 - w} -3`, '#fff8ea');
    } else if (cry) {
      path('M-32 17 C-30 -22 30 -22 32 17 C24 28 14 12 0 13 C-14 12 -24 28 -32 17', '#6b1f1d', ink, 3);
      path('M-24 17 Q0 -8 24 17 Q0 5 -24 17', '#e8685f');
    } else if (sleep) dot(0, 0, 5, 4, '#71251d');
    else {
      path(`M${-w} -3 Q0 17 ${w} -3`, null, ink, 2.7);
      for (const s of [-1, 1]) path(`M${s * (w - 2)} -8 Q${s * (w + 4)} -4 ${s * (w + 1)} 1`, null, ink, 1.8);
    }
    c.restore();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  map.repeat.set(0.5, 0.5);
  return map;
}
export function portrait(age: Age, close: boolean) {
  const y = sizes[age].head,
    g = new Pattern(close),
    nose = -face[age].nose + 2;
  g.ink = 'skull';
  const rows = close ? 24 : 14;
  g.surface(
    close ? 44 : 24,
    rows,
    'head',
    0xffffff,
    (u, v) => {
      // More meridians and rows where the nose is.
      const t = u * 2 * Math.PI,
        a = t - 0.5 * Math.sin(t);
      const h = -4 + 126 * Math.cos(Math.PI * v);
      const p = onHead(age, a, h);
      if (Math.cos(a) > 0) p[2] += 11 * bell((h - nose) / 10) * bell(p[0] / 10) + 3 * bell((h + 78) / 9) * bell(p[0] / 26);
      return p;
    },
    true,
  );
  const skull = g.geometry(),
    { position, uv } = skull.attributes;
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i),
      z = position.getZ(i);
    uv.setXY(
      i,
      0.5 + T.MathUtils.clamp(Math.atan2(x, z) * 0.32, -0.495, 0.495),
      0.5 + (position.getY(i) - y * 0.001) * 3.125,
    );
  }
  return skull;
}
/** Round ears that stand off the head, with a rolled rim around a darker bowl. */
export function features(g: Pattern, age: Age) {
  const { ear, earSize: r } = face[age],
    y = sizes[age].head + ear,
    [side] = ring(age, ear + 8);
  const cols = g.close ? 18 : 10;
  for (const s of [-1, 1]) {
    // Out from the head, forward along the ear, and up.
    const at = (out: number, along: number, up: number): Point => {
      const swing = 0.86;
      return [
        s * (side - 9 + out * Math.sin(swing) + (r * 0.78 - along) * 0.62 * Math.cos(swing - 0.2)),
        y + up,
        3 + along * 0.62 + out * 0.3,
      ];
    };
    const shell = (rings: [number, number][], color: number) =>
      g.surface(
        cols,
        rings.length - 1,
        'head',
        color,
        (u, _v, _i, j) => {
          const [k, out] = rings[j],
            a = 2 * Math.PI * u;
          // A little wider on top than at the lobe.
          const up = k * r * Math.cos(a);
          return at(out, k * (r * 0.78 + up * 0.14) * Math.sin(a), up);
        },
        true,
      );
    g.part = 'bowl';
    g.ink = undefined;
    shell(
      [
        [0, 4],
        [0.38, 5],
        [0.66, 11],
      ],
      0xe08a5c,
    );
    g.part = '';
    g.ink = 'ear';
    shell(
      [
        [0.6, 9],
        [0.76, 17],
        [0.93, 17],
        [1, 10],
        [0.9, -3],
        [0.4, -14],
      ],
      flesh,
    );
    g.ink = undefined;
    g.stroke(
      'head',
      0xa9552f,
      [at(9, r * 0.32, -r * 0.42), at(10, -r * 0.1, -r * 0.1), at(12, r * 0.02, r * 0.3), at(12, r * 0.36, r * 0.42)],
      2,
      0.6,
    );
  }
}

const dark = 0x4e3429,
  warm = 0x5b3d30,
  line = 0x2b1a14;
export function hair(g: Pattern, age: Age) {
  const baby = age === 'baby',
    y = sizes[age].head;
  const on = (a: number, h: number, lift = 6) => onHead(age, a, h, lift);
  g.part = 'hair';
  // Where the hair ends on the skin, from the nose round to the nape.
  const edge = new T.CatmullRomCurve3(
    (baby
      ? [
          [-3.15, -100],
          [-2.2, -98],
          [-1.84, -76],
          [-1.5, -18],
          [-1.24, -6],
          [-1.0, 40],
          [-0.62, 74],
          [-0.1, 88],
          [0.34, 104],
          [0.68, 80],
          [1.0, 42],
          [1.24, -6],
          [1.5, -18],
          [1.84, -76],
          [2.2, -98],
          [3.15, -100],
        ]
      : [
          [-3.15, -112],
          [-2.4, -112],
          [-1.9, -80],
          [-1.52, -40],
          [-1.2, -20],
          [-0.98, 20],
          [-0.6, 62],
          [-0.1, 90],
          [0.34, 108],
          [0.62, 84],
          [0.94, 34],
          [1.16, -20],
          [1.52, -40],
          [1.9, -80],
          [2.4, -112],
          [3.15, -112],
        ]
    ).map(([a, h]) => new T.Vector3(a, h, 0)),
  );
  const edges = edge.getPoints(160);
  const hem = (a: number) => {
    const j = Math.max(1, edges.findIndex((p) => p.x >= a)),
      p = edges[j - 1],
      q = edges[j];
    return mix(p.y, q.y, T.MathUtils.clamp((a - p.x) / (q.x - p.x || 1), 0, 1));
  };
  const cap = (a: number, v: number, pad = 0): Point => {
    const low = turn(hem(a)),
      h = -4 + 126 * Math.cos(low * v);
    // Thick on the crown, thin where it meets the skin.
    return on(a, h, mix(8, baby ? 2.5 : 5, v ** 3) + pad + 1.2 * Math.sin(a * 11) * v);
  };
  g.ink = 'hair';
  g.surface(g.close ? 44 : 24, g.close ? 14 : 8, 'head', dark, (u, v) => cap((u - 0.5) * 2 * Math.PI, v), true);
  g.ink = undefined;

  /** A lock with a round section. `width` is given along its length and ends in a point. */
  function lock(path: Point[], width: number[], color = dark, flat = 0.6, comb = 0, loose = false) {
    // Hair that falls freely swings from side to side.
    if (loose)
      path = path.map(([x, h, z], i) => [x, h, z + (i > 0 && i < 5 ? (i % 2 ? 9 : -7) : 0)]);
    const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
    const n = Math.ceil((path.length - 1) * (g.close ? 3 : 1.7));
    const spine = curve.getPoints(n);
    const at = (t: number, j: number, pad = 0): Point => {
      const f = (j / n) * (width.length - 1),
        k = Math.min(width.length - 2, Math.floor(f)),
        r = mix(width[k], width[k + 1], f - k) + pad;
      const a = spine[Math.max(0, j - 1)],
        b = spine[Math.min(n, j + 1)],
        along = new T.Vector3().subVectors(b, a).normalize();
      // Lay the flat side against the head.
      const out = new T.Vector3(spine[j].x, 0, spine[j].z + 6).normalize();
      const across = new T.Vector3().crossVectors(along, out).normalize();
      out.crossVectors(across, along).normalize();
      return spine[j]
        .clone()
        .addScaledVector(across, r * Math.cos(t))
        .addScaledVector(out, r * flat * Math.sin(t))
        .toArray();
    };
    const bind = ([, h]: Point): ['head', 'mane', number] => ['head', 'mane', loose ? 1 - fade(h, y - 120, y + 10) : 0];
    g.part = 'hair';
    g.ink = Math.max(...width) > 4 ? 'hair' : undefined;
    g.surface(g.close ? 8 : 5, n, bind, color, (u, _v, _i, j) => at(u * 2 * Math.PI, j), true);
    g.ink = undefined;
    // Fine ink lines follow the comb.
    if (g.close && comb) {
      g.part = 'line';
      for (let i = 0; i < comb; i++) {
        const side = comb === 1 ? 0.2 : mix(-0.5, 0.55, i / (comb - 1));
        g.surface(1, n - 2, bind, line, (u, v, _i, j) =>
          at(Math.PI / 2 + side + (u - 0.5) * 0.1 * (0.3 + Math.sin(Math.PI * v)), j + 1, 0.6),
        );
      }
    }
  }
  // Combed lines over the crown, away from the part.
  if (g.close) {
    g.part = 'line';
    for (const a of baby ? [-2.8, -2.35, -1.95, -1.6, -1.25, 1.2, 1.55, 1.95, 2.4, 2.85] : [-2.9, -2.4, -1.95, 1.9, 2.35, 2.85])
      g.stroke(
        'head',
        line,
        [0.24, 0.42, 0.6, 0.78, 0.93].map((v) => cap(a + 0.16 * Math.sin(v * 5 + a), v, 0.4)),
        0.4,
        1,
        3,
      );
  }
  if (baby) {
    // Soft tufts combed over the forehead from the part, each ending in a point.
    for (const [tip, low, from, w] of [
      [-0.78, 50, 0.2, 13],
      [-0.42, 56, 0.27, 12],
      [-0.1, 63, 0.33, 10],
    ])
      lock(
        [on(from, 114, 7), on(mix(from, tip, 0.35), 104, 9), on(mix(from, tip, 0.72), mix(104, low, 0.5), 8), on(tip, low, 3)],
        [6, w, w * 0.8, 0.3],
        tip === -0.42 ? warm : dark,
        0.4,
        1,
      );
    for (const [tip, low, w] of [
      [0.72, 62, 9],
      [0.98, 30, 9],
    ])
      lock([on(0.4, 114, 6), on(mix(0.4, tip, 0.5), 100, 8), on(tip * 0.94, low + 20, 6), on(tip, low, 2)], [5, w, w * 0.8, 0.3], dark, 0.4, 1);
    // The sides come down in front of the ears.
    for (const s of [-1, 1]) {
      lock([on(s * 0.9, 82, 6), on(s * 1.12, 48, 7), on(s * 1.2, 14, 6), on(s * 1.12, -22, 2)], [8, 14, 11, 0.3], dark, 0.45, 1);
      lock([on(s * 1.3, 40, 6), on(s * 1.4, 0, 8), on(s * 1.45, -26, 10), on(s * 1.36, -38, 17)], [7, 11, 7, 0.3], warm, 0.45);
      // Flyaways.
      for (const [a, h, up, out] of [
        [1.2, 70, 16, 17],
        [1.45, 34, 8, 18],
        [0.95, 98, 15, 13],
        [1.75, 4, -7, 20],
      ])
        lock([on(s * a, h, 5), on(s * a, h - 9, 9), on(s * a, h - 12 + up * 0.4, out), on(s * a, h - 8 + up, out + 6)], [3.4, 3, 1.8, 0.3]);
      // Curls at the nape.
      for (const a of [2.36, 2.66, 2.95])
        lock([on(s * a, -40, 4), on(s * a, -76, 7), on(s * (a - 0.04), -101, 8), on(s * (a - 0.06), -112, 14)], [12, 14, 9, 0.3], a === 2.66 ? warm : dark, 0.5, 1);
    }
  } else {
    // The back falls in soft folds to the collar.
    g.ink = 'hair';
    g.part = 'hair';
    g.surface(
      g.close ? 30 : 16,
      g.close ? 9 : 5,
      ([, h]) => ['head', 'mane', 1 - fade(h, y - 120, y + 10)],
      dark,
      (u, v) => {
        const a = mix(1.5, 2 * Math.PI - 1.5, u),
          h = mix(30, -142 - 9 * Math.sin(u * 27) ** 2, v);
        const wave = (2 + 5 * v) * Math.sin(u * 27 + v * 3.4) + 5 * Math.sin(v * 7);
        const [w, , b] = ring(age, Math.max(h, -46)),
          grow = mix(-8, 13, fade(v, 0, 0.36));
        return [(w + grow + wave * fade(v, 0, 0.4) - 12 * v * v) * Math.sin(a), y + h, (b + grow + wave * fade(v, 0, 0.4) - 26 * v * v) * Math.cos(a) - 8 * v];
      },
    );
    for (const s of [-1, 1]) {
      const m = (x: number, h: number, z: number): Point => [s * x, y + h, z];
      // Loose waves that turn outwards at the ends, from the temple back to the nape.
      lock([m(66, 92, -14), m(104, 52, -16), m(118, 8, -24), m(122, -26, -36), m(134, -50, -26), m(149, -54, -18), m(156, -42, -16)], [8, 20, 21, 17, 12, 6, 0.4], warm, 0.75, 2, true);
      lock([m(74, 78, -48), m(112, 18, -52), m(121, -34, -52), m(115, -76, -46), m(122, -104, -30), m(137, -114, -8), m(147, -102, -6)], [10, 24, 25, 21, 15, 8, 0.4], dark, 0.8, 2, true);
      lock([m(54, 60, -84), m(92, -16, -80), m(101, -74, -62), m(91, -114, -40), m(98, -138, -24), m(114, -145, -16), m(124, -135, -14)], [12, 27, 28, 23, 16, 8, 0.4], warm, 0.8, 2, true);
      lock([m(34, 10, -110), m(58, -66, -92), m(66, -112, -62), m(56, -138, -40), m(64, -154, -28), m(78, -154, -24)], [12, 27, 26, 18, 10, 0.4], dark, 0.8, 1, true);
    }
    // One wide sweep across the forehead and down in front of the ear.
    lock([on(0.36, 110, 1), on(0.02, 103, 4), on(-0.46, 80, 10), on(-0.86, 44, 12), on(-1.13, 4, 10), on(-1.36, -26, 7), on(-1.56, -40, 5)], [2, 20, 29, 28, 21, 11, 0.4], warm, 0.42, 3);
    lock([on(0.38, 109, 1), on(0.18, 99, 5), on(-0.16, 80, 10), on(-0.46, 58, 8), on(-0.68, 34, 3)], [1.5, 12, 13, 9, 0.3], dark, 0.4, 1);
    lock([on(0.38, 110, 1), on(0.6, 98, 7), on(0.86, 66, 9), on(1.08, 22, 10), on(1.3, -18, 7), on(1.52, -38, 5)], [2, 16, 21, 18, 11, 0.4], warm, 0.45, 2);
    g.part = 'clip';
    const [x, h, z] = on(-0.94, 64, 25);
    bow(g, 'head', x, h, z, 0.6, -0.8);
  }
  g.ink = undefined;
  g.part = '';
}
