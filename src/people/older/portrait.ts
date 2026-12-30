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
  // Profile in millimetres. Keep both lips and the bridge in the phone mesh.
  // Front and back are signed depths, local prominence narrows toward the tip.
  const rings = [
    [10, 0, -10, -10, 0],
    [22, 32, 39, -49, 0],
    [43, 64, 68, -83, 0],
    [78, b - 2, 92, -111, 0],
    [d.brow, b, 100, -121, 0],
    [d.eye - 15, c - 1, 100, -123, 0],
    [d.eye, c, 97, -122, 0],
    [d.eye + 12, c, 98, -120, 1],
    [d.nose - 13, c - 1, 100, -118, 6],
    [d.nose - 5, c - 2, 101, -112, 16],
    [d.nose, c - 3, 102, -107, 17],
    [d.nose + 5, c - 4, 102, -100, 13],
    [d.nose + 10, c - 5, 101, -95, 1],
    [d.mouth - 5, m + 2, 102, -87, 4],
    [d.mouth, m, 102, -81, 1],
    [d.mouth + 6, m - 2, 102, -74, 3],
    [d.mouth + 13, m - 4, 100, -62, 0],
    [d.height - 27, m - 11, 101, -33, 0],
    [d.height - 15, j, 100, 0, 0],
    [d.height - 6, 32, 96, 26, 0],
    [d.height - 2, 23, 88, 41, 0],
    [d.height, 0, 68, 68, 0],
  ];
  const g = new Pattern(close);
  g.part = 'skull';
  g.ink = 'skull';
  const n = close ? 40 : 24;
  g.surface(
    n,
    rings.length - 1,
    'head',
    skin,
    (u, _v, _i, i) => {
      const [down, w, front, back, tip] = rings[i],
        a = u * 2 * Math.PI;
      const z = Math.cos(a),
        x = Math.sin(a);
      const middle = T.MathUtils.lerp(-9, 68, T.MathUtils.smoothstep(down, d.mouth, d.height));
      const nose = z > 0 ? tip * bell(x / (down > d.nose + 10 ? 0.35 : 0.16)) : 0;
      return [w * x, crown - down, middle + Math.abs(z) * ((z > 0 ? front : back) - middle) + nose];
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
    hair = 0x4a2a20;
  for (const s of [-1, 1]) {
    const y = crown - (d.top + d.end) / 2;
    g.part = 'ear';
    g.ink = 'ear';
    oval(g, 'head', skin, [s * (d.ear - 16), y, 6], [16, (d.end - d.top) / 2, 23], 10, 6);
    g.ink = undefined;
    g.stroke(
      'head',
      0xbd644d,
      [
        [s * (d.ear - 13), y + 9, 28],
        [s * (d.ear - 6), y + 12, 21],
        [s * d.ear, y + 3, 10],
        [s * (d.ear - 1), y - 9, 3],
      ],
      2,
      1,
    );
    if (year !== 15)
      oval(g, 'head', year === 20 ? 0xffe6bb : 0xffb436, [s * 95, y - 22, 17], [8, 9, 7], 8, 4);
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
        v * (2.72 - (2.72 - Math.acos(1 - d.line / 142)) * T.MathUtils.smoothstep(front, -0.27, 0.72));
      return [
        108 * Math.sin(a) * Math.sin(theta),
        crown - 142 + 142 * Math.cos(theta),
        -12 + Math.sin(theta) * front * (front > 0 ? 131 : d.depth - 131),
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
        const k = width * Math.max(0, Math.sin(v * Math.PI)) ** 0.36,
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
          [x * 96, 115, z * 103],
          [x * (year === 32 ? 105 : 133), 0.39 * end + 23, z * 108],
          [x * 109, end * 0.61, z * 101],
          [x * 145, end * 0.81, z * (year === 32 ? 123 : 148)],
          [x * 127, end * 0.91, z * 119],
          [x * 84, end, z * 93],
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
        [s * 106, 152, -43],
        [s * 122, 179, -30],
        [s * 106, 214, -50],
        [s * 144, 234 + (height - 310) * 0.36, -19],
        [s * 114, 255 + (height - 310) * 0.49, -27],
        [s * 139, height * 0.89, -25],
        [s * 90, height, -56],
      ],
      26,
      hair,
    );
    wave(
      [
        [s * 73, 109, 33],
        [s * 108, 162, -42],
        [s * 111, 214, -45],
        [s * 120, height * 0.8, -16],
        [s * 86, height, -41],
      ],
      24,
      0x60362a,
    );
  }
  wave(
    [
      [31, 18, 31],
      [9, 32, 65],
      [-26, 55, 85],
      [-75, 99, 70],
      [-99, 125, 23],
      [-106, 157, -6],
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
  // A curl separating at the nape breaks up the otherwise even back edge.
  if (year !== 32) {
    for (const sign of [-1, 1]) {
      wave(
        [
          [sign * 36, 136, -108],
          [sign * 54, 221, -141],
          [sign * 64, length * 0.64, -125],
          [sign * 48, length * 0.83, -169],
          [sign * 23, length * 0.94, -151],
          [sign * 56, length * 0.99, -144],
        ],
        16,
        0x603a2d,
      );
    }
  }
  if (year !== 32)
    wave(
      [
        [-100, 110, 65],
        [-84, 98, 85],
        [-63, 88, 100],
      ],
      9,
      0xec5142,
    );
  g.ink = undefined;
}
