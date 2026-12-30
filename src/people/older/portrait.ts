import * as T from 'three/webgpu';
import { Pattern, type Point } from '../child/pattern';
import { oval } from '../family/rig';

export type Year = 15 | 20 | 32;
export type Expression = 'calm' | 'laughing' | 'tired';
// Coordinates in the portrait are millimetres down from the crown. See docs/older-family.md.
export const faces = {
  15: {
    height: 278,
    brow: 113,
    eye: 163,
    apart: 84,
    w: 46,
    h: 32,
    nose: 202,
    mouth: 227,
    smile: 61,
    ear: 109,
    top: 173,
    end: 229,
    widths: [81, 86, 76, 45],
    depth: 260,
    line: 58,
  },
  20: {
    height: 280,
    brow: 116,
    eye: 165,
    apart: 81,
    w: 44,
    h: 30,
    nose: 204,
    mouth: 231,
    smile: 60,
    ear: 104,
    top: 176,
    end: 230,
    widths: [80, 84, 73, 43],
    depth: 256,
    line: 60,
  },
  32: {
    height: 282,
    brow: 119,
    eye: 166,
    apart: 81,
    w: 41,
    h: 27,
    nose: 206,
    mouth: 231,
    smile: 60,
    ear: 102,
    top: 177,
    end: 232,
    widths: [79, 82, 71, 42],
    depth: 258,
    line: 62,
  },
};
export const crown = 1600;
const skin = 0xffb282;

const bell = (x: number) => Math.exp(-x * x);

export function portrait(year: Year, close: boolean) {
  const d = faces[year],
    [b, c, m, j] = d.widths;
  const rings = [
    [9, 0, 0, 0],
    [22, 32, 39, 52],
    [43, 64, 68, 98],
    [78, b - 2, 89, 124],
    [d.brow, b, 97, 128],
    [d.eye - 15, c - 1, 96, 129],
    [d.eye, c, 94, 129],
    [d.eye + 16, c, 97, 124],
    [d.nose - 8, c - 2, 99, 113],
    [d.nose, c - 3, 100, 107],
    [d.nose + 7, c - 5, 99, 99],
    [d.mouth, m, 104, 75],
    [d.height - 31, m - 10, 102, 42],
    [d.height - 15, j, 99, 0],
    [d.height - 4, 22, 88, -38],
    [d.height, 0, 69, -69],
  ];
  const g = new Pattern(close);
  g.part = 'skull';
  g.ink = 'skull';
  const n = close ? 48 : 32;
  g.surface(
    n,
    rings.length - 1,
    'head',
    skin,
    (u, _v, _i, i) => {
      const [down, w, front, back] = rings[i],
        a = u * 2 * Math.PI;
      const z = Math.cos(a),
        x = Math.sin(a);
      const nose =
        z > 0 ? (11 * bell((down - d.nose) / 12) + 4 * bell((down - d.nose + 11) / 20)) * bell(x / 0.14) : 0;
      return [w * x, crown - down, (front - back) / 2 + (z * (front + back)) / 2 + nose];
    },
    true,
  );
  const geo = g.geometry();
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    const u = (i % n) / n;
    uv.setXY(i, 0.5 + (u > 0.5 ? u - 1 : u), 1 - rings[Math.floor(i / n)][0] / d.height);
  }
  return geo;
}

// Paint all three expressions once. Changing expression only moves the texture window.
export function paint(year: Year, close: boolean) {
  if (typeof document === 'undefined') return null;
  const d = faces[year],
    w = close ? 1024 : 512,
    h = w / 2;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = 3 * h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffb282';
  ctx.fillRect(0, 0, w, 3 * h);
  for (let row = 0; row < 3; row++) {
    ctx.save();
    ctx.translate(w / 2, h * row);
    ctx.scale(w / (Math.PI * 2 * d.widths[1]), h / d.height);
    const point = (x: number) => Math.asin(T.MathUtils.clamp(x / d.widths[1], -1, 1)) * d.widths[1];
    function disc(x: number, y: number, rx: number, ry: number, color: string) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI);
      ctx.fill();
    }
    function arc(x: number, y: number, r: number, dy: number, color: string, width: number) {
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(x - r, y);
      ctx.quadraticCurveTo(x, y + dy, x + r, y);
      ctx.stroke();
    }
    for (const sign of [-1, 1]) {
      const x = sign * point(d.apart / 2),
        y = d.eye,
        r = d.w * 0.61;
      const blush = ctx.createRadialGradient(x, y + 27, 2, x, y + 27, 36);
      blush.addColorStop(0, '#ee785f99');
      blush.addColorStop(1, '#f68a6400');
      ctx.fillStyle = blush;
      ctx.fillRect(x - 36, y - 9, 72, 72);
      for (const [dx, dy] of [
        [-8, 25],
        [4, 29],
        [14, 21],
        [19, 30],
      ])
        disc(x + sign * dx, y + dy, 1.6, 1.6, '#b76242');
      const dark = '#382221';
      if (row === 1) arc(x, y, 23, -22, dark, 5);
      else {
        const ry = d.h * (row === 2 ? 0.26 : 0.5);
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(x, y, r, ry, 0, 0, 2 * Math.PI);
        ctx.clip();
        disc(x, y, r, ry, '#fff4da');
        disc(x - sign * 3, y - 2, 18, 18, '#512d22');
        disc(x - sign * 3, y - 4, 12, 15, '#27151b');
        disc(x + 4, y - 7, 4, 4, '#fff9ed');
        disc(x - 8, y + 7, 2, 2, '#ffe5d4');
        ctx.restore();
        arc(x, y - ry * 0.12, r, -2 * ry, dark, 4.8);
        if (row === 2) arc(x, y + 15, 15, 4, '#da8560', 1.8);
      }
      ctx.save();
      ctx.translate(x, d.brow + (row === 2 ? 14 : 5));
      ctx.rotate(sign * (row === 2 ? 0.26 : 0.065));
      arc(0, 0, r * 0.85, -10, dark, 7);
      ctx.restore();
    }
    disc(0, d.nose + 2, 12, 4.4, '#da805a');
    disc(-2, d.nose - 4, 7, 3, '#ffce9f');
    if (row === 1) {
      disc(0, d.mouth + 1, 34, 19, '#60262c');
      disc(0, d.mouth - 9, 27, 6, '#fff6da');
      disc(0, d.mouth + 12, 18, 6, '#ef806d');
    } else arc(0, d.mouth - 3, point(d.smile / 2), row === 2 ? 4 : 14, '#81382e', 3.4);
    ctx.restore();
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  tex.repeat.y = 1 / 3;
  return tex;
}

export function locks(g: Pattern, year: Year) {
  const d = faces[year],
    hair = 0x43271f;
  for (const s of [-1, 1]) {
    const y = crown - (d.top + d.end) / 2;
    g.part = 'ear';
    g.ink = 'ear';
    oval(g, 'head', skin, [s * (d.ear - 16), y, 10], [16, (d.end - d.top) / 2, 21], 10, 6);
    g.ink = undefined;
    g.stroke(
      'head',
      0xbd644d,
      [
        [s * 87, y + 8, 29],
        [s * 96, y + 12, 28],
        [s * 100, y + 3, 26],
        [s * 94, y - 9, 29],
      ],
      2,
      1,
    );
    if (year !== 15)
      oval(g, 'head', year === 20 ? 0xffe6bb : 0xffb436, [s * 95, y - 22, 28], [8, 9, 7], 8, 4);
  }
  g.part = 'hair';
  g.ink = 'hair';
  g.surface(
    g.close ? 36 : 24,
    12,
    'head',
    hair,
    (u, v) => {
      const a = u * 2 * Math.PI,
        front = Math.cos(a);
      const theta =
        v * (2.72 - (2.72 - Math.acos(1 - d.line / 142)) * T.MathUtils.smoothstep(front, -0.12, 0.76));
      return [
        108 * Math.sin(a) * Math.sin(theta),
        crown - 142 + 142 * Math.cos(theta),
        -12 + Math.sin(theta) * front * (front > 0 ? 131 : d.depth - 133),
      ];
    },
    true,
  );
  function wave(path: Point[], width: number, color: number) {
    const curve = new T.CatmullRomCurve3(path.map(([x, y, z]) => new T.Vector3(x, crown - y, z)));
    const steps = (path.length - 1) * (g.close ? 5 : 2);
    const frames = curve.computeFrenetFrames(steps, false);
    g.surface(
      g.close ? 9 : 6,
      steps,
      'head',
      color,
      (u, v, _i, i) => {
        const k = width * Math.max(0, Math.sin(v * Math.PI)) ** 0.31,
          a = u * Math.PI * 2;
        return curve
          .getPointAt(v)
          .addScaledVector(frames.normals[i], k * Math.sin(a))
          .addScaledVector(frames.binormals[i], k * Math.cos(a))
          .toArray();
      },
      true,
    );
  }
  const length = year === 15 ? 540 : year === 20 ? 444 : 318;
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const a = ((i + 0.5) * Math.PI) / 8,
        x = s * Math.sin(a),
        z = -Math.cos(a);
      const end = length - 16 * Math.cos(i * 2);
      wave(
        [
          [x * 81, 49, z * 88],
          [x * 102, 130, z * 106],
          [x * 129, 0.39 * end + 35, z * 112],
          [x * 103, end * 0.61, z * 105],
          [x * 146, end * 0.81, z * 104],
          [x * 132, end * 0.91, z * 101],
          [x * 84, end, z * 78],
        ],
        34,
        i % 2 ? hair : 0x523026,
      );
    }
    const height = length - 6;
    wave(
      [
        [s * 39, 22, 45],
        [s * 93, 91, 49],
        [s * 114, 152, -14],
        [s * 133, 179, -30],
        [s * 113, 214, -34],
        [s * 144, 234 + (height - 310) * 0.36, -19],
        [s * 114, 255 + (height - 310) * 0.49, -27],
        [s * 143, height * 0.89, -25],
        [s * 90, height, -56],
      ],
      26,
      hair,
    );
    wave(
      [
        [s * 73, 109, 33],
        [s * 109, 163, -18],
        [s * 109, 214, -31],
        [s * 120, height * 0.8, -16],
        [s * 86, height, -41],
      ],
      24,
      0x60362a,
    );
  }
  wave(
    [
      [31, 14, 40],
      [9, 23, 74],
      [-26, 54, 93],
      [-75, 99, 70],
      [-99, 135, 31],
      [-112, 162, -12],
    ],
    23,
    0x502d22,
  );
  wave(
    [
      [26, 33, 49],
      [76, 84, 80],
      [94, 135, 24],
      [108, 163, -10],
    ],
    17,
    hair,
  );
  if (year !== 32)
    wave(
      [
        [-100, 110, 65],
        [-84, 98, 94],
        [-63, 88, 102],
      ],
      9,
      0xec5142,
    );
  g.ink = undefined;
}
