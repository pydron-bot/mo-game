import * as T from 'three/webgpu';
import { Pattern, mix, fade, type Point } from './pattern';
export const skin = 0xf7b678,
  ink = 0x311512;
export type Expression = 'rest' | 'smile' | 'stubborn' | 'notice' | 'laugh';

const bell = (x: number) => Math.exp(-x * x);
// The front and profile are two continuous curves in the same coordinate
// system as the paper pattern. Evaluate them again for ink on the surface.
function width(y: number) {
  const t = (y - 1112) / (y < 1112 ? 127 : 135);
  return (
    Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), y < 1112 ? 2.08 : 2)), 0.5) *
    (98 + 13 * bell((y - 1037) / 44))
  );
}
function center(y: number) {
  return 9 + 40 * (1 - fade(y, 977, 1084)) + 19 * (1 - fade(y, 1000, 1085));
}
// Sagittal silhouette in millimetres. Follow the drawing from the chin
// under the lower lip, over the nose and up to the forehead. Keep these
// landmarks in both meshes so the profile survives the phone reduction.
const section = [
  [985, 68],
  [987, 93],
  [992, 108],
  [997, 117],
  [1005, 122],
  [1013, 123],
  [1021, 127],
  [1027, 128],
  [1032, 131],
  [1038, 129],
  [1046, 131],
  [1051, 131],
  [1056, 135],
  [1063, 142],
  [1068, 142],
  [1075, 132],
  [1084, 121],
  [1094, 119],
  [1106, 121],
  [1121, 125],
  [1137, 126],
  [1156, 124],
  [1173, 119],
  [1190, 109],
  [1205, 96],
  [1220, 80],
  [1234, 57],
  [1244, 32],
  [1247, 9],
];
function profile(y: number) {
  y = Math.min(1247, Math.max(985, y));
  const j = Math.max(
    1,
    section.findIndex(([h]) => h >= y),
  );
  const [a, start] = section[j - 1],
    [b, end] = section[j];
  const t = (y - a) / (b - a);
  const [low, prev] = section[Math.max(0, j - 2)],
    [high, next] = section[Math.min(section.length - 1, j + 1)];
  return (
    mix(start, end, t * t * (3 - 2 * t)) +
    t * (1 - t) * (b - a) * (((1 - t) * (end - prev)) / (b - low) - (t * (next - start)) / (high - a))
  );
}
function projection(y: number) {
  return (
    17 * bell((y - 1065) / 12) +
    5 * bell((y - 1076) / 21) +
    6 * bell((y - 1032) / 8) +
    5 * bell((y - 1021) / 7)
  );
}
function relief(x: number, y: number) {
  return (
    projection(y) * bell(x / (y < 1047 ? 23 : 13)) + 4 * bell((Math.abs(x) - 62) / 30) * bell((y - 1051) / 26)
  );
}
const round = (t: number) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(t), 1.7)), 0.56);
function depth(y: number) {
  return profile(y) - center(y) - projection(y);
}
function cheek(x: number, y: number, offset = 2): Point {
  const t = Math.min(1, Math.abs(x) / Math.max(width(y), 0.001));
  return [x, y, center(y) + depth(y) * round(t) + relief(x, y) + offset];
}

// Both ages use the same helix and recessed bowl. The older rig supplies
// the translation and scale that put it at the measured ear landmark.
const rings = [
  [0, 103],
  [0.35, 104],
  [0.59, 110],
  [0.79, 119],
  [0.94, 117],
  [1, 110],
  [0.87, 97],
  [0, 80],
];
export function earPoint(u: number, j: number): Point {
  const [r, x] = rings[j],
    a = 2 * Math.PI * u;
  const dy = r * Math.cos(a);
  const dz = r * Math.sin(a) * (23 + 3 * dy);
  return [x - 6 - 2 * dy - 0.46 * dz, 1067 + 30 * dy, 8 + 0.8 * dz - 5 * dy + 0.46 * (x - 103)];
}

interface AgeFit {
  age: 20;
  down: number[];
  shape(
    y: number,
    x: number,
    z: number,
    r: number,
    front: number,
    center: number,
    offset: number,
    tip: number,
  ): Point;
}

export function face(close: boolean, expression: Expression, age: 8 | AgeFit = 8) {
  const g = new Pattern(close);
  const joy = expression === 'laugh',
    grin = joy || expression === 'smile',
    still = expression === 'notice',
    set = expression === 'stubborn';
  const n = close ? 16 : 10;
  // Map a sphere through both outlines. More meridians near the nose.
  const columns = age === 8 ? (close ? 34 : 24) : close ? 28 : 16;
  const heights = age === 8 ? section.map(([y]) => y).reverse() : age.down.map((d) => 1247 - (262 * d) / 220);
  if (close && age === 8) {
    for (let i = heights.length - 1; i > 0; i -= 2) heights.splice(i, 0, (heights[i - 1] + heights[i]) / 2);
  }
  g.ink = 'skull';
  g.part = 'skull';
  g.surface(
    columns,
    heights.length - 1,
    'head',
    0xfdb682,
    (u, _v, _i, j) => {
      const a = (u - 0.5) * 2 * Math.PI;
      const angle = age === 8 ? a - 0.65 * Math.sin(a) : a - 0.21 * Math.sin(2 * a);
      const y = heights[j];
      const x = width(y) * Math.sin(angle);
      const c = Math.cos(angle);
      // Opening the jaw lengthens the lower face a little. The cheeks
      // stay put, so the eye and brow meshes still meet the surface.
      const jaw = grin ? 12 * (1 - fade(y, 985, 1018)) : 0;
      const z = center(y) + depth(y) * (c > 0 ? round(Math.sin(angle)) : c) + (c > 0 ? relief(x, y) : 0);
      return age === 8
        ? [x, y - jaw, z]
        : age.shape(y, x, z, width(y), profile(y), center(y), c > 0 ? relief(x, y) : 0, projection(y));
    },
    true,
  );
  g.ink = undefined;
  const skull = g.vertexCount;
  if (age !== 8) {
    // The study rig already wears a neck and ears. Its drawn features move
    // with the camera, leaving the shared surface smooth under the lights.
    const geo = g.geometry();
    const { position, normal, uv } = geo.attributes;
    const p = new T.Vector3();
    for (let i = 0; i < skull; i++) {
      p.fromBufferAttribute(position, i);
      uv.setXY(i, p.x, p.z);
      p.set(p.x / 0.083, (p.y - 1.46) / 0.14, p.z / 0.121).normalize();
      normal.setXYZ(i, p.x, p.y, p.z);
    }
    geo.setAttribute(
      'down',
      new T.Float32BufferAttribute(
        heights.flatMap((h) => Array(columns).fill((h - 985) / 262)),
        1,
      ),
    );
    geo.userData.skull = skull;
    return geo;
  }
  g.part = '';
  g.loft(
    'neck',
    skin,
    [
      [1040, 29, 34],
      [991, 29, 33, 0, 13],
      [944, 30, 32],
      [891, 54, 54],
    ],
    12,
  );
  const throat = g.vertexCount;
  const bowls: { ear: number; cols: number }[] = [];
  for (const s of [-1, 1]) {
    // A rolled helix surrounding a recessed, warmer bowl. The back
    // tucks into the temple even when the head is turned in profile.
    const ear = g.vertexCount;
    g.part = s > 0 ? 'earL' : 'earR';
    g.ink = 'ear';
    const cols = close ? 18 : 12;
    g.surface(
      cols,
      7,
      'head',
      0xfdb682,
      (u, _v, _i, j) => {
        const [x, h, z] = earPoint(u, j);
        return [s * x, h, z];
      },
      true,
    );
    g.ink = undefined;
    bowls.push({ ear, cols });
    g.stroke(
      'head',
      0xa05132,
      [
        [s * 112, 1055, 16],
        [s * 108, 1062, 11],
        [s * 110, 1072, 4],
        [s * 116, 1082, 8],
        [s * 112, 1078, 16],
      ],
      1.4,
      0.5,
    );
    // A clipped iris spans the aperture. The lid cuts the top and just
    // touches the bottom. Its two reflections share the glance joint.
    g.part = 'face';
    const eyeRadius = still || grin ? 20 : 23;
    const eye = (a: number, v: number, h: number): Point => {
      const x = s * (55 + eyeRadius * a);
      const k = Math.sqrt(Math.max(0, 1 - a * a));
      const y =
        1088 +
        (still ? 3 : 0) +
        (set ? 6 : 2) * a +
        (joy ? 12 * (1 - a * a) : k * (v * (set ? 27 : 33) - 14));
      return cheek(x, y, h);
    };
    const name = s > 0 ? 'L' : 'R';
    g.marks['out' + name] = eye(1, 1, 7);
    g.marks['in' + name] = eye(-1, 1, 7);
    g.marks['top' + name] = eye(0, 1, 7);
    g.marks['low' + name] = eye(0, 0, 3);
    const gaze = s > 0 ? 'gazeL' : 'gazeR';
    if (!joy) {
      g.surface(n, 3, 'eyes', 0xfff5de, (u, v) => eye(2 * u - 1, v, 3.2));
      const dx = -0.06 + (still || grin ? 0.24 * s : 0);
      for (const [w, low, high, color, h] of [
        [0.625, 0.008, 1, 0x42241a, 5.3],
        [0.49, 0.09, 1, 0x201412, 6.4],
      ]) {
        g.surface(n, 5, gaze, color, (u, v) => {
          const k = u * 2 - 1;
          const span = Math.sqrt(1 - k * k);
          return eye(dx + k * w, mix(0.57 - (0.57 - low) * span, Math.min(high, 0.57 + 0.64 * span), v), h);
        });
      }
      for (const [du, dv, r] of [[-5, 0.7, 3.1]]) {
        g.surface(
          close ? 11 : 7,
          1,
          gaze,
          0xfff9e6,
          (u, v) =>
            eye(
              dx + (s * (du + r * v * Math.cos(u * 2 * Math.PI))) / eyeRadius,
              dv + (r * v * Math.sin(u * 2 * Math.PI)) / 35,
              7.7,
            ),
          true,
        );
      }
    }
    const lid = Array.from({ length: 11 }, (_, i) => eye(-Math.cos((i * Math.PI) / 10), 1, 7));
    g.stroke('eyes', 0x2b1210, lid, 1.55, 2.95);
    g.stroke(
      'eyes',
      0x2b1210,
      [lid[9], cheek(s * (56 + eyeRadius), 1092, 5), cheek(s * (59 + eyeRadius), 1094, 4)],
      3,
      0.2,
    );
    const brow = (u: number, v: number) => {
      const y = set
        ? 1118 + u * 24
        : (still || grin ? 1130 : 1121) + 8 * Math.sin(Math.PI * u) - s * (still ? 6 : 0.8) - u * 3;
      return cheek(s * (24 + 55 * u), y + (v - 0.5) * (3 + 9 * Math.sin(Math.PI * u)), 4);
    };
    g.surface(n, 1, 'brows', ink, brow);
    g.marks['brow3' + name] = brow(0, 0.5);
    g.marks['brow2' + name] = brow(0.5, 0.5);
    g.marks['brow1' + name] = brow(1, 0.5);
    if (close)
      for (const [x, y, r] of [
        [23, 1063, 1.3],
        [36, 1070, 1.5],
        [44, 1060, 2.3],
        [54, 1067, 1.6],
        [58, 1055, 1.9],
        [68, 1063, 2.4],
        [77, 1056, 1.4],
      ]) {
        g.surface(
          7,
          2,
          'head',
          0xc77752,
          (u, v) =>
            cheek(
              s * x + r * v * Math.sin(2 * Math.PI * u),
              y + 1.6 * s + r * v * Math.cos(2 * Math.PI * u),
              2,
            ),
          true,
        );
      }
    g.stroke('head', 0x92452c, [cheek(6 * s, 1056), cheek(9 * s, 1057), cheek(11 * s, 1058)], 0.9, 0.25);
  }
  const mouth = (u: number, v: number, z: number) => {
    const a = u * 2 - 1;
    const y = grin
      ? 1034 + 4 * a + 7 * a * a
      : set
        ? 1028 - 4 * a * a
        : still
          ? 1032 + 3 * a - 2 * a * a
          : 1027 + 7 * a * a + 1.5 * a;
    const height = grin ? (joy ? 43 : 41) : set ? 1 : still ? 4 : 1.2;
    return cheek(
      a * (grin ? 48 : set ? 27 : still ? 9 : 34),
      y - height * v * (1 - a * a),
      grin ? z : z * (0.2 + 0.8 * Math.abs(a)),
    );
  };
  g.marks.nose = cheek(0, 1065);
  g.marks.mouthR = mouth(0, 0, 4);
  g.marks.mouthL = mouth(1, 0, 4);
  g.marks.mouthM = mouth(0.5, 0, 4);
  g.marks.mouthB = mouth(0.5, 1, 4);
  g.surface(n, 4, 'mouth', 0x561e1b, (u, v) => mouth(u, v, 3));
  g.stroke(
    'mouth',
    ink,
    [0, 0.18, 0.34, 0.5, 0.68, 0.84, 1].map((u) => mouth(u, 0, 4)),
    grin ? 1.7 : 1.15,
    grin ? 1.75 : 1.1,
  );
  if (grin) {
    for (const [a, b, length] of [
      [0.17, 0.33, 0.27],
      [0.335, 0.5, 0.35],
      [0.505, 0.66, 0.33],
      [0.665, 0.8, 0.26],
    ]) {
      g.surface(5, 2, 'mouth', 0xfff0cf, (u, v) =>
        mouth(mix(a, b, u), 0.04 + v * length * Math.pow(Math.sin(Math.PI * (0.12 + 0.76 * u)), 0.45), 5),
      );
    }
    g.surface(n, 2, 'mouth', 0xf0706c, (u, v) =>
      mouth(0.16 + 0.68 * u, 0.96 - 0.45 * v * Math.sin(Math.PI * u), 6),
    );
  }
  if (close) {
    g.stroke(
      'head',
      0xbf724c,
      [
        cheek(-11, 1064, 1.5),
        cheek(-6, 1069, 1.5),
        cheek(4, 1069, 1.5),
        cheek(12, 1062, 1.5),
        cheek(10, 1056, 1.5),
      ],
      0.36,
      1.1,
    );
  }
  const geometry = g.geometry();
  const { position, normal, color } = geometry.attributes;
  const p = new T.Vector3(),
    tint = new T.Color(),
    shade = new T.Color(0xc07655),
    blush = new T.Color(0xff936e);
  for (let i = 0; i < throat; i++) {
    p.fromBufferAttribute(position, i).multiplyScalar(1000);
    const { x, y, z } = p;
    tint.fromBufferAttribute(color, i);
    if (i < skull) {
      // A smooth egg normal ignores the sculpted nose and lips. Keep a
      // painted wash just below the part, with a little warmth on cheeks.
      p.set(
        x / 104 + 0.76 * bell((y - 1065) / 15) * (x / 8) * bell(x / 13),
        (y - 1112) / 138,
        (z - center(y) - 1) / 111,
      ).normalize();
      normal.setXYZ(i, p.x, p.y, p.z);
      const fringe = 1148 + 64 * bell((x - 42) / 53);
      tint.lerp(blush, 0.48 * bell((Math.abs(x) - 63) / 32) * bell((y - 1054) / 21));
      tint.lerp(shade, 0.36 * fade(y, fringe - 15, fringe + 8));
    } else tint.lerp(shade, 0.92 * fade(y, 940, 979));
    color.setXYZ(i, tint.r, tint.g, tint.b);
  }
  for (const { ear, cols } of bowls)
    for (let i = ear; i < ear + 3 * cols; i++) {
      tint.set(0xfdb682).lerp(shade, [0.98, 0.95, 0.59][Math.floor((i - ear) / cols)]);
      color.setXYZ(i, tint.r, tint.g, tint.b);
    }
  geometry.userData.skull = skull;
  return geometry;
}
