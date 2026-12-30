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
  baby: { eye: 53, eyeY: 17, brow: -40, nose: 37, mouth: 71, smile: 31, ear: -66, earSize: 32, earZ: -14 },
  toddler: { eye: 50, eyeY: 23, brow: -28, nose: 43, mouth: 79, smile: 29, ear: -74, earSize: 28, earZ: -7 },
};
const bell = (x: number) => Math.exp(-x * x);
const mix = T.MathUtils.lerp,
  fade = T.MathUtils.smoothstep;

// Height, half width, the front and the back of the head from the side, and where between
// the two it is widest. The forehead stands upright, the cheeks stay full down to the
// mouth and turn into a broad round chin, and the back of the head is deep and round.
type Ring = [h: number, side: number, front: number, back: number, middle: number];
const heads: Record<Age, Ring[]> = {
  baby: [
    [122, 0, -26, -26, -26],
    [113, 48, 28, -72, -24],
    [98, 73, 58, -98, -22],
    [74, 94, 84, -126, -20],
    [50, 104, 98, -141, -18],
    [26, 109, 105, -149, -16],
    [2, 110, 107, -152, -15],
    [-22, 110, 108, -150, -14],
    [-46, 110, 111, -146, -13],
    [-68, 107, 116, -139, -12],
    [-84, 101, 116, -130, -12],
    [-98, 90, 110, -115, -11],
    [-109, 76, 99, -99, -10],
    [-119, 56, 78, -78, -9],
    [-126, 34, 52, -52, -8],
    [-130, 0, -6, -6, -6],
  ],
  toddler: [
    [122, 0, -20, -20, -20],
    [113, 46, 32, -66, -19],
    [98, 70, 62, -92, -17],
    [74, 88, 90, -114, -15],
    [50, 96, 103, -128, -13],
    [26, 98, 108, -135, -11],
    [2, 98, 108, -136, -10],
    [-22, 98, 107, -133, -9],
    [-46, 98, 110, -127, -8],
    [-68, 95, 114, -118, -7],
    [-84, 88, 115, -108, -6],
    [-98, 77, 109, -94, -5],
    [-109, 63, 99, -78, -4],
    [-119, 45, 82, -58, -3],
    [-126, 27, 56, -36, -2],
    [-130, 0, 0, 0, 0],
  ],
};
/** Through every row of a table, without swinging past any of them. */
function between(rows: number[][], at: number[], x: number, k: number) {
  const n = rows.length - 1;
  let j = at.findIndex((t) => t >= x);
  j = j < 0 ? n : Math.max(1, j);
  const slope = (i: number) => (rows[i][k] - rows[i - 1][k]) / (at[i] - at[i - 1]);
  const lean = (i: number) => {
    if (i === 0) return slope(1);
    if (i === n) return slope(n);
    const a = slope(i),
      b = slope(i + 1);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  const w = at[j] - at[j - 1],
    t = T.MathUtils.clamp((x - at[j - 1]) / w, 0, 1),
    s = 1 - t;
  return (
    rows[j - 1][k] * (1 + 2 * t) * s * s +
    rows[j][k] * t * t * (1 + 2 * s) +
    w * t * s * (lean(j - 1) * s - lean(j) * t)
  );
}
/** The turn from the crown (0) to under the chin (pi) that belongs to a height. */
const turn = (h: number) => Math.acos(T.MathUtils.clamp((h + 4) / 126, -1, 1));
const turns = Object.fromEntries(Object.entries(heads).map(([k, v]) => [k, v.map(([h]) => turn(h))])) as Record<
  Age,
  number[]
>;
const ring = (age: Age, h: number) => [1, 2, 3, 4].map((k) => between(heads[age], turns[age], turn(h), k));

/** A point on the head: the angle from the nose, the height, and how far above the skin. */
export function onHead(age: Age, angle: number, h: number, lift = 0): Point {
  const [w, front, back, middle] = ring(age, h),
    c = Math.cos(angle),
    s = Math.sin(angle);
  const up = T.MathUtils.clamp((h - 40) / 82, 0, 1) ** 2,
    out = lift * (1 - 0.5 * up);
  // Broad in front, so that the eyes look ahead and the cheeks turn late.
  const deep = c > 0 ? (front - middle) * c ** 0.86 : (middle - back) * c;
  return [(w + out) * s, sizes[age].head + h + lift * up, middle + deep + out * c];
}

// The small turned-up nose and the soft lips, as the outline shows them from the side.
const noses: Record<Age, number[][]> = {
  baby: [
    [14, 0],
    [21, 2.5],
    [26, 7],
    [30, 11.5],
    [34, 14.5],
    [38, 15],
    [42, 13],
    [46, 8.5],
    [51, 3.5],
    [57, 0],
  ],
  toddler: [
    [18, 0],
    [26, 3],
    [31, 6.5],
    [36, 10.5],
    [40, 13],
    [44, 13.5],
    [48, 11.5],
    [52, 7],
    [57, 2.5],
    [62, 0],
  ],
};
const lips: Record<Age, number[][]> = {
  baby: [
    [50, 0],
    [58, 2.8],
    [64, 4],
    [70, 1.8],
    [75, 3],
    [81, 1.6],
    [90, 0],
  ],
  toddler: [
    [57, 0],
    [66, 2.4],
    [72, 3.2],
    [78, 1],
    [84, 2.2],
    [89, 1],
    [97, 0],
  ],
};
const relief = (table: number[][], h: number) =>
  -h <= table[0][0] || -h >= table[table.length - 1][0]
    ? 0
    : between(
        table,
        table.map(([y]) => y),
        -h,
        1,
      );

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
      for (const s of [-1, 1]) path(`M${s * (w - 1)} -6 Q${s * (w + 3)} -4 ${s * (w + 1)} 0`, null, ink, 1.5);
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
    g = new Pattern(close);
  g.ink = 'skull';
  // Rows follow the nose and the lips, so that the outline runs over them.
  const low = age === 'baby' ? 0 : -6;
  const rows = close
    ? [
        122, 116, 105, 90, 72, 52, 30, 8, -10, -20,
        ...[-25, -29, -33, -37, -41, -45, -50, -56, -63, -70, -75, -82].map((h) => h + low),
        -92, -101, -110, -118, -124, -128, -130,
      ]
    : [122, 109, 86, 56, 24, -6, ...[-22, -30, -37, -45, -53, -64, -70, -76].map((h) => h + low), -92, -106, -119, -127, -130];
  g.surface(
    close ? 42 : 24,
    rows.length - 1,
    'head',
    0xffffff,
    (u, _v, _i, j) => {
      const t = u * 2 * Math.PI,
        a = t - 0.55 * Math.sin(t),
        h = rows[j];
      const p = onHead(age, a, h);
      if (Math.cos(a) > 0)
        p[2] += relief(noses[age], h) * bell(p[0] / 11.5) + relief(lips[age], h) * bell(p[0] / 21);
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
      0.5 + T.MathUtils.clamp(Math.atan2(x, z + 0.004) * 0.32, -0.495, 0.495),
      0.5 + (position.getY(i) - y * 0.001) * 3.125,
    );
  }
  return skull;
}
/** Round ears that stand off the head, with a rolled rim around a darker bowl. */
export function features(g: Pattern, age: Age) {
  const { ear, earSize: r, earZ } = face[age],
    y = sizes[age].head + ear,
    [side] = ring(age, ear + 8);
  const cols = g.close ? 18 : 10;
  for (const s of [-1, 1]) {
    // Out from the head, forward along the ear, and up.
    const at = (out: number, along: number, up: number): Point => {
      const swing = 0.86;
      return [
        s * (side - 9 + out * Math.sin(swing) + (r * 0.84 - along) * 0.56 * Math.cos(swing - 0.2)),
        y + up,
        earZ + along * 0.9 + out * 0.3 - up * 0.12,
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
          return at(out, k * (r * 0.84 + up * 0.14) * Math.sin(a), up);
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
      0xe99a6b,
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
    // The outline goes all the way round the ear, also where hair lies behind it.
    if (g.close)
      g.stroke(
        'head',
        line,
        [-2.3, -1.7, -1.1, -0.5, 0.1, 0.7, 1.25].map((a) => {
          const up = r * Math.cos(a);
          return at(13, (r * 0.84 + up * 0.14) * Math.sin(a), up);
        }),
        1.3,
        1.3,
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
          [-3.15, -119],
          [-2.4, -121],
          [-1.95, -117],
          [-1.7, -92],
          [-1.52, -58],
          [-1.46, -20],
          [-1.43, 20],
          [-1.28, 58],
          [-0.94, 82],
          [-0.5, 91],
          [-0.1, 96],
          [0.34, 107],
          [0.68, 93],
          [0.98, 80],
          [1.28, 58],
          [1.43, 20],
          [1.46, -20],
          [1.52, -58],
          [1.7, -92],
          [1.95, -117],
          [2.4, -121],
          [3.15, -119],
        ]
      : [
          [-3.15, -112],
          [-2.4, -112],
          [-1.9, -96],
          [-1.58, -66],
          [-1.47, -40],
          [-1.42, -8],
          [-1.24, 24],
          [-0.86, 62],
          [-0.5, 84],
          [-0.1, 98],
          [0.34, 102],
          [0.66, 92],
          [0.96, 62],
          [1.26, 24],
          [1.42, -8],
          [1.47, -40],
          [1.58, -66],
          [1.9, -96],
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
    const curve = new T.CatmullRomCurve3(path.map((p) => new T.Vector3(...p)));
    const n = Math.ceil((path.length - 1) * (g.close ? 3 : 1.4));
    const spine = curve.getPoints(n);
    const at = (t: number, j: number, pad = 0): Point => {
      const f = (j / n) * (width.length - 1),
        k = Math.min(width.length - 2, Math.floor(f)),
        r = mix(width[k], width[k + 1], f - k) + pad;
      const a = spine[Math.max(0, j - 1)],
        b = spine[Math.min(n, j + 1)],
        along = new T.Vector3().subVectors(b, a).normalize();
      // Lay the flat side against the head.
      const out = new T.Vector3(spine[j].x, Math.max(0, spine[j].y - y - 40) * 1.5, spine[j].z + 6).normalize();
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
    for (const a of baby ? [2.98, 2.76, 2.54, 2.32, 2.1, 1.88, 1.66, 1.5].flatMap((v) => [-v, v]) : [-2.7, -2.1, 2.1, 2.7])
      g.stroke(
        'head',
        line,
        [0.24, 0.42, 0.6, 0.78, 0.93].map((v) => cap(a + 0.3 * Math.sign(a) * Math.sin(v * 3.6 - 0.5), v, 0.4)),
        0.4,
        baby ? 1.5 : 1,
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
        [on(from, 112, -4), on(mix(from, tip, 0.35), 104, 0), on(mix(from, tip, 0.72), mix(104, low, 0.5), 6), on(tip, low, 3)],
        [2, w, w * 0.8, 0.3],
        tip === -0.42 ? warm : dark,
        0.4,
        1,
      );
    for (const [tip, low, w] of [
      [0.72, 62, 9],
      [0.98, 30, 9],
    ])
      lock([on(0.4, 112, -4), on(mix(0.4, tip, 0.5), 100, 1), on(tip * 0.94, low + 20, 5), on(tip, low, 2)], [2, w, w * 0.8, 0.3], dark, 0.4, 1);
    for (const s of [-1, 1]) {
      // Thin at the temple, then one soft point in front of the ear.
      lock([on(s * 1.0, 97, 3), on(s * 1.19, 80, 5), on(s * 1.29, 60, 5), on(s * 1.25, 36, 2)], [3, 9, 7, 0.3], dark, 0.4, 1);
      lock([on(s * 1.36, 66, 4), on(s * 1.46, 30, 6), on(s * 1.5, -8, 6), on(s * 1.42, -34, 4), on(s * 1.3, -52, 2)], [4, 12, 13, 8, 0.3], dark, 0.42, 1);
      // Flyaways at the side, the crown and the back.
      for (const [a, h, up, out] of [
        [1.45, 74, 14, 15],
        [1.6, 30, 6, 16],
        [2.6, 104, 13, 15],
        [2.95, -44, 8, 20],
        [2.7, -78, 5, 18],
      ])
        lock([on(s * a, h, 5), on(s * a, h - 9, 9), on(s * a, h - 12 + up * 0.4, out), on(s * a, h - 8 + up, out + 6)], [3.6, 3.2, 2, 0.3]);
      // Soft curls at the nape.
      for (const [a, w] of [
        [1.98, 12],
        [2.3, 14],
        [2.62, 14],
        [2.95, 13],
      ])
        lock([on(s * a, -44, 3), on(s * a, -84, 6), on(s * (a - 0.03), -112, 6), on(s * (a - 0.08), -124, 9)], [w * 0.8, w, w * 0.8, 0.4], a === 2.3 || a === 2.95 ? warm : dark, 0.5, 1);
    }
  } else {
    // The whole mass of hair: it swells over the ears and turns under at the collar.
    const swell = [
      [-70, 108, 112],
      [-40, 115, 130],
      [-15, 119, 140],
      [10, 122, 146],
      [35, 124, 147],
      [65, 125, 144],
      [92, 124, 142],
      [117, 117, 134],
      [137, 104, 114],
      [150, 86, 90],
    ];
    const deep = swell.map(([h]) => h);
    const mass = (a: number, h: number, lift = 0): Point => [
      (between(swell, deep, -h, 1) + lift) * Math.sin(a),
      y + h,
      (between(swell, deep, -h, 2) + lift) * Math.cos(a) - 10,
    ];
    g.ink = 'hair';
    g.part = 'hair';
    g.surface(
      g.close ? 34 : 18,
      g.close ? 11 : 7,
      ([, h]) => ['head', 'mane', 1 - fade(h, y - 120, y + 10)],
      dark,
      (u, v) => {
        const edge = 1.62 + 0.22 * v * v,
          a = mix(edge, 2 * Math.PI - edge, u);
        const h = mix(66, -146 + 7 * Math.cos(u * 38), v);
        return mass(a, h, mix(-14, 0, fade(v, 0, 0.3)) + (1 + 4 * v) * Math.sin(u * 38 + 2.4 * Math.sin(v * 6)) + 3.5 * v * Math.sin(v * 13));
      },
    );
    for (const s of [-1, 1]) {
      const m = (a: number, h: number, lift = 1) => mass(s * a, h, lift);
      const top = (a: number, h: number) => on(s * a, h, 4);
      // Waves run from the crown round the head, and every end curls outwards.
      for (const [a, high, low, w, flip, color] of [
        [1.84, 92, -100, 17, 13, warm],
        [2.05, 102, -128, 20, 18, dark],
        [2.3, 105, -138, 22, 14, warm],
        [2.55, 104, -122, 22, 22, dark],
        [2.84, 100, -138, 21, 18, warm],
      ]) {
        const n = 6,
          path = [top(a - 0.32, high)];
        for (let i = 0; i < n; i++) {
          const t = i / (n - 1);
          path.push(m(a + (0.045 + 0.05 * t) * Math.sin(i * 1.9 + a * 5), mix(54, low, t), 1 + 7 * t ** 3));
        }
        path.push(m(a - 0.13, low - 9, 8 + flip * 0.5), m(a - 0.2, low + 4, 8 + flip));
        lock(path, [3, w * 0.9, w, w, w * 0.95, w * 0.85, w * 0.62, w * 0.34, 0.4], color, 0.6, 2, true);
      }
      // Two curls flick away from the back, where the outline shows them from the side.
      lock([m(2.9, 66, -6), m(2.98, 26, 5), m(3.0, -14, 9), m(3.02, -42, 13), m(3.05, -58, 24), m(3.08, -48, 34)], [4, 15, 17, 13, 7, 0.4], dark, 0.6, 1, true);
      lock([m(2.72, -20, -4), m(2.8, -62, 5), m(2.88, -96, 9), m(2.96, -118, 19), m(3.02, -108, 30)], [4, 15, 14, 8, 0.4], warm, 0.6, 1, true);
    }
    // One wide sweep from the part, back over the temple to a soft point before the ear.
    lock([on(0.36, 110, -5), on(0.02, 104, 0), on(-0.46, 88, 4), on(-0.88, 64, 10), on(-1.2, 34, 9), on(-1.42, -6, 8), on(-1.46, -46, 6), on(-1.3, -84, 2)], [2, 17, 25, 27, 24, 18, 11, 0.4], warm, 0.42, 3);
    lock([on(0.38, 109, -5), on(0.18, 100, -3), on(-0.16, 86, 3), on(-0.48, 66, 7), on(-0.74, 44, 3)], [1.5, 11, 12, 8, 0.3], dark, 0.4, 1);
    lock([on(0.38, 110, -5), on(0.6, 99, -3), on(0.92, 74, 4), on(1.22, 34, 9), on(1.43, -6, 8), on(1.46, -46, 6), on(1.3, -82, 2)], [2, 14, 20, 20, 16, 10, 0.4], warm, 0.45, 2);
    g.part = 'clip';
    const [x, h, z] = on(-1.27, 58, 24);
    bow(g, 'head', x, h, z, 0.66, -1.02);
  }
  g.ink = undefined;
  g.part = '';
}
