import { earPoint } from '../child/face';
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
    nose: 196,
    mouth: 222,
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
    nose: 197,
    mouth: 224,
    smile: 60,
    ear: 104,
    top: 176,
    end: 230,
    widths: [80, 83.31, 73, 43],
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
    nose: 198,
    mouth: 224,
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
    [d.nose - 5, c - 2, 101, -112, 17],
    [d.nose - 2, c - 2.5, 101.5, -109, 18],
    [d.nose + 1, c - 3, 102, -107, 17.5],
    [d.nose + 5, c - 4, 102, -100, 15],
    [d.nose + 7, c - 4.5, 102, -98, 11],
    [d.nose + 10, c - 5, 101, -95, 1],
    [d.mouth - 5, m + 2, 102, -87, 4],
    [d.mouth, m, 102, -81, 1],
    [d.mouth + 6, m - 2, 102, -74, 3],
    [d.mouth + 13, m - 4, 100, -62, 0],
    [d.height - 27, m - 14, 101, -33, 0],
    [d.height - 15, j, 98, 0, 0],
    [d.height - 6, 29, 93, 26, 0],
    [d.height - 2, 18, 84, 41, 0],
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
      return [w * x, crown - down, middle + Math.abs(z) * ((z > 0 ? front + 9 : back) - middle) + nose];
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
        r = d.w * 0.68;
      const blush = ctx.createRadialGradient(x, y + 27, 2, x, y + 27, 36);
      blush.addColorStop(0, '#f0827048');
      blush.addColorStop(1, '#f68a6400');
      ctx.fillStyle = blush;
      ctx.fillRect(x - 36, y - 9, 72, 72);
      for (const [dx, dy] of [
        [-8, 25],
        [4, 29],
        [14, 21],
        [19, 30],
      ])
        disc(x + sign * dx, y + dy, 1.35, 1.35, '#cd7951');
      const dark = '#251613';
      if (row === 1) arc(x, y, 23, -22, dark, 5);
      else {
        const ry = d.h * (row === 2 ? 0.28 : 0.54);
        ctx.save();
        ctx.beginPath();
        ctx.ellipse(x, y, r, ry, 0, 0, 2 * Math.PI);
        ctx.clip();
        disc(x, y, r, ry, '#fff4da');
        disc(x - sign * 3, y - 2, 19, 19, '#522f22');
        disc(x - sign * 3, y - 4, 14, 16, '#211518');
        disc(x + 4, y - 7, 4, 4, '#fff9ed');
        disc(x - 8, y + 7, 2, 2, '#ffe5d4');
        ctx.restore();
        arc(x, y - ry * 0.12, r, -2 * ry, dark, 6.1);
        if (row === 2) arc(x, y + 15, 15, 4, '#da8560', 1.8);
      }
      ctx.save();
      ctx.translate(x, d.brow + (row === 2 ? 14 : 5));
      ctx.rotate(sign * (row === 2 ? 0.26 : 0.065));
      arc(0, 0, r * 0.81, -10, dark, 9);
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
    hair = 0x4a332b;
  for (const s of [-1, 1]) {
    const y = crown - (d.top + d.end) / 2;
    g.part = 'ear';
    g.ink = 'ear';
    if (year === 20) {
      g.ink = undefined;
      g.surface(
        g.close ? 14 : 9,
        7,
        'head',
        skin,
        (u, _v, _i, j) => {
          const [x, h, z] = earPoint(u, j);
          return [s * (91 + (x - 103) * 0.88), 1400 + (h - 1067) * 0.86, -25 + (z - 8) * 1.22];
        },
        true,
      );
      g.ink = undefined;
      g.stroke(
        'head',
        0xb66343,
        [
          [s * 94, 1392, -16],
          [s * 92, 1399, -21],
          [s * 95, 1407, -28],
          [s * 98, 1414, -23],
          [s * 94, 1411, -14],
        ],
        1.35,
        0.55,
      );
      oval(g, 'head', 0xffe6bb, [s * 92, 1378, -6], [8, 9, 7], 8, 4);
      continue;
    }
    oval(g, 'head', skin, [s * (d.ear - 16), y, 13], [16, (d.end - d.top) / 2, 23], 10, 6);
    g.ink = undefined;
    g.stroke(
      'head',
      0xbd644d,
      [
        [s * (d.ear - 13), y + 9, 35],
        [s * (d.ear - 6), y + 12, 30],
        [s * d.ear, y + 3, 17],
        [s * (d.ear - 1), y - 9, 10],
      ],
      2,
      1,
    );
    if (year !== 15) oval(g, 'head', 0xffb436, [s * 95, y - 21, 23], [8, 9, 7], 8, 4);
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
      const hairline = Math.acos(1 - (d.line + 27 * (Math.sin(a) - 0.19) ** 2) / 142);
      const temple = year === 20 ? T.MathUtils.smoothstep(front, -0.55, -0.09) * 0.94 : 0;
      const theta = v * T.MathUtils.lerp(2.72 - temple, hairline, T.MathUtils.smoothstep(front, -0.25, 0.9));
      return [
        116 * Math.sin(a) * Math.sin(theta),
        crown - 142 + (year === 20 ? 146 : 142) * Math.cos(theta),
        -12 + Math.sin(theta) * front * (front > 0 ? (year === 20 ? 116 : 149) : 141),
      ];
    },
    true,
  );
  const bob = year === 32;
  const end = year === 15 ? 561 : year === 20 ? 501 : 301;
  const warm = 0x553c32;
  const ink = 0x2c1c18;

  // Like the younger hair, the lock and its comb line share a curved guide.
  // Width is measured in the plane of the cut, independently of the slope.
  // Twisting a circular Frenet frame along the S bends would lift the ink.
  type Knot = [x: number, down: number, z: number, radius: number];
  function strand(path: Knot[], color: number, line: number, depth = 1, fringe = false) {
    // On the adult skull the part is shallow and the barrette follows the
    // temple. Its guide is independent of the longer teen fringe.
    if (year === 20 && fringe) {
      path =
        color === 0xec5142
          ? [
              [-124, 134, -13, 0],
              [-130, 125, 4, 10],
              [-124, 111, 33, 10],
              [-106, 99, 55, 0],
            ]
          : color === warm
            ? [
                [27, 54, 78, 1],
                [12, 27, 65, 19],
                [-21, 35, 74, 29],
                [-54, 64, 78, 26],
                [-82, 89, 65, 26],
                [-108, 113, 34, 26],
                [-116, 135, -9, 24],
                [-116, 166, -51, 19],
                [-100, 204, -81, 0],
              ]
            : [
                [26, 54, 76, 1],
                [48, 57, 75, 14],
                [67, 81, 69, 19],
                [91, 111, 52, 19],
                [109, 141, 17, 23],
                [115, 171, -21, 17],
                [108, 203, -70, 0],
              ];
    }
    const n = (path.length - 1) * (g.close ? 4 : 2);
    const guide = new T.CatmullRomCurve3(path.map(([x, y, z]) => new T.Vector3(x, crown - y, z)));
    const spine = guide.getPoints(n);
    if (year === 20 && !fringe)
      for (const p of spine) {
        const tuck = T.MathUtils.smoothstep(Math.abs(p.x), 58, 98) * Math.exp(-(((p.y - 1398) / 54) ** 2));
        p.z -= tuck * 49;
      }
    const width = new T.CatmullRomCurve3(path.map((p, i) => new T.Vector3(p[3], i * 35, 0))).getPoints(n);
    const cross = spine.map((p, i) => {
      if (!fringe) return [new T.Vector3(1, 0, 0), new T.Vector3(0, 0, 1)];
      // Lay a flattened ribbon against the forehead from part to temple.
      const tangent = guide.getTangent(i / n);
      const out = new T.Vector3(
        p.x / 116 ** 2,
        (p.y - crown + 142) / 142 ** 2,
        (p.z + 12) / 149 ** 2,
      ).normalize();
      const side = tangent.clone().cross(out).normalize();
      return [side, side.clone().cross(tangent).normalize()];
    });
    function at(a: number, i: number, lift = 0): Point {
      return spine[i]
        .clone()
        .addScaledVector(cross[i][0], (width[i].x + lift) * Math.cos(a))
        .addScaledVector(cross[i][1], (depth * width[i].x + lift) * Math.sin(a))
        .toArray();
    }
    const sides = g.close ? 10 : 6;
    g.ink = 'hair';
    g.surface(sides, n, 'head', color, (u, _v, _i, j) => at(u * 2 * Math.PI, j), true);
    g.ink = undefined;
    // Seat the line on a sampled edge so it follows the low-poly surface too.
    if (color === 0xec5142) return;
    const step = (2 * Math.PI) / sides;
    const a = step * Math.round(line / step);
    g.surface(1, n - 2, 'head', ink, (u, v, _i, j) => {
      const sweep = ((0.35 + Math.sin(v * Math.PI)) * 1.55) / Math.max(9, width[j + 1].x);
      return at(a + (2 * u - 1) * sweep, j + 1, 0.85);
    });
  }

  // The nape is a continuous fan. Break up the silhouette with staggered
  // valleys and curled ends, keeping the widest bend down at the shoulder.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const a = ((i + 0.5) * Math.PI) / 8;
      const x = s * Math.sin(a),
        z = -Math.cos(a);
      const phase = (bob ? 8 : 14) * Math.sin(i * 1.8 + s * 0.4);
      const tip = end + (i === 1 ? 6 : 0) - (bob ? i * 3 : 12 * i) + phase * 0.45;
      const point = (y: number, rx: number, rz: number, r: number, drift = 0): Knot => [
        x * rx + s * drift,
        y,
        z * rz,
        r,
      ];
      const path: Knot[] = bob
        ? [
            point(38, 65, 78, 3),
            point(103, 89, 116, 28),
            point(152, 99, 113, 34),
            point(183 + phase, 105, 111, 36, -3),
            point(225 + phase, 127, 119, 41, 1),
            point(tip - 39, 124, 122, 42, 1),
            point(tip - 13, 106, 106, 32, -2),
            point(tip - 3, 92, 99, 19),
            point(tip, 79, 90, 0),
          ]
        : [
            point(38, 68, 77, 3),
            point(97, 87, 110, 26),
            point(152, 94, 113, 33),
            point(193 + phase, 103, 103, 35, -3),
            point(248 + phase, 117, 131, 39, 3),
            point(303 + phase * 0.7, 111, 109, 39, -5),
            point(349 + (tip - 470) * 0.36 + phase * 0.45, 141, 146, 43, 4),
            point(tip - 76, 125, 122, 39, -4),
            point(tip - 35, 126, 144, 33, 2),
            point(tip - 9, 101, 124, 18, -4),
            point(tip, 77, 112, 0, -5),
          ];
      strand(path, i % 2 ? hair : warm, s * a - Math.PI / 2);
    }
    const side = (path: Knot[]) => path.map(([x, y, z, r]): Knot => [s * x, y, z, r]);
    if (bob) {
      strand(
        side([
          [68, 54, 20, 4],
          [87, 103, 23, 24],
          [110, 145, 0, 31],
          [111, 182, -40, 33],
          [129, 207, -49, 39],
          [132, 228, -28, 42],
          [127, 249, -17, 42],
          [109, 271, -17, 38],
          [94, 284, -25, 25],
          [72, 287, -37, 0],
        ]),
        warm,
        s > 0 ? 0.8 : 2.3,
        1.14,
      );
    } else {
      strand(
        side([
          [57, 47, 27, 5],
          [88, 99, 24, 26],
          [109, 144, 3, 30],
          [111, 188, -41, 34],
          [122, 243, -44, 38],
          [109, 304, -9, 38],
          [141, year === 15 ? 389 : 351, -49, 43],
          [165, end - 93, -13, 44],
          [145, end - 58, -4, 33],
          [121, end - 33, -31, 19],
          [103, end - 36, -62, 0],
        ]),
        warm,
        s > 0 ? 0.8 : 2.3,
        1.05,
      );
      strand(
        side([
          [80, 158, -42, 6],
          [94, 211, -50, 25],
          [105, 255, -13, 26],
          [84, 303, 2, 26],
          [118, year === 15 ? 381 : 352, -18, 31],
          [132, end - 73, 9, 28],
          [114, end - 38, 26, 18],
          [81, end - 26, 21, 0],
        ]),
        hair,
        s > 0 ? 1.05 : 2.09,
      );
    }
  }
  // Slim lines continue up the crown where the separate locks meet.
  if (g.close) {
    for (const direction of [-1, 1]) {
      for (const turn of [0.16, 0.63, 1.13, 1.7]) {
        g.surface(1, 14, 'head', ink, (u, v) => {
          const phi = 0.24 + v * 1.17;
          const a =
            direction * (turn + 0.09 * Math.sin(Math.PI * v) + (2 * u - 1) * 0.013 * Math.sin(Math.PI * v));
          return [
            117 * Math.sin(a) * Math.sin(phi),
            crown - 142 + 143 * Math.cos(phi),
            -12 - 142 * Math.sin(phi) * Math.cos(a),
          ];
        });
      }
    }
  }
  // Two low sweeps meet at an off-centre part. They follow the curve of
  // the skull and narrow again behind the ear.
  strand(
    [
      [29, 57, 97, 6],
      [14, 27, 76, 23],
      [-24, 36, 88, 32],
      [-60, 74, 96, 34],
      [-91, 105, 73, 31],
      [-116, 129, 32, 31],
      [-128, 147, -11, 28],
      [-126, 169, -53, 20],
      [-100, 204, -81, 0],
    ],
    warm,
    Math.PI / 2,
    0.4,
    true,
  );
  strand(
    [
      [29, 53, 93, 3],
      [49, 56, 93, 20],
      [76, 86, 89, 25],
      [101, 119, 58, 24],
      [115, 148, 18, 23],
      [120, 171, -21, 17],
      [108, 203, -70, 0],
    ],
    hair,
    Math.PI / 2,
    0.4,
    true,
  );
  if (!bob)
    strand(
      [
        [-112, 119, 76, 0],
        [-100, 111, 87, 10],
        [-84, 100, 99, 10],
        [-70, 94, 107, 0],
      ],
      0xec5142,
      Math.PI / 2,
      0.6,
      true,
    );
}
