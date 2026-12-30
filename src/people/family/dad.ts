import { Vector3, type BufferGeometry } from 'three/webgpu';
import { type Pattern, fade, type Point } from '../child/pattern';

const deg = Math.PI / 180;
// The lower edge of the hair around his head, in degrees from the front and millimetres:
// a straight hairline, rounded temples, sideburns to the middle of the ear, a short nape.
const EDGE = [
  [0, 1566],
  [14, 1569],
  [27, 1564],
  [38, 1566],
  [46, 1558],
  [51, 1538],
  [55, 1500],
  [58, 1456],
  [63, 1440],
  [69, 1450],
  [73, 1461],
  [84, 1457],
  [90, 1421],
  [100, 1404],
  [140, 1398],
  [180, 1396],
];
const edge = (a: number) => {
  const i = Math.max(
      1,
      EDGE.findIndex((p) => p[0] >= a),
    ),
    [x0, y0] = EDGE[i - 1],
    [x1, y1] = EDGE[i];
  return y0 + ((y1 - y0) * (a - x0)) / (x1 - x0);
};
const SPRING = 1550,
  RISE = 92,
  SQUARE = 2.35;
// A short thick crop on the skull, square at the top. `s` runs from the crown (0) over the brim of the
// dome (1) down to the edge (2), `out` lifts the point off the hair.
function crop(a: number, s: number, out = 0): Point {
  const turn = Math.abs(((((a + 180) % 360) + 360) % 360) - 180),
    low = edge(turn);
  const full = low > SPRING ? Math.acos(((low - SPRING) / RISE) ** (SQUARE / 2)) : Math.PI / 2;
  const phi = Math.min(1, s) * full;
  const wide = Math.max(0, Math.sin(phi)) ** (2 / SQUARE);
  const down = Math.max(0, s - 1);
  const y = SPRING + RISE * Math.max(0, Math.cos(phi)) ** (2 / SQUARE);
  const h = y + (low - y) * down;
  // Close to the skull at the nape and in front of the ear.
  const neck = 1 - fade(h, 1380, 1545),
    r = 109 - 13 * neck,
    // Behind the ears the hair runs in towards the neck.
    nape = fade(turn, 90, 150) * (1 - fade(h, 1380, 1472)),
    d = 128 - (turn > 90 ? 40 : 16) * neck + (turn > 90 ? 6 * (1 - neck) : 0) - 42 * nape;
  // In front the hair follows the broad temples of the face, not a plain ellipse.
  const x = Math.sin(a * deg),
    round = Math.cos(a * deg),
    z = round > 0 ? Math.max(round, (1 - Math.abs(x) ** 2.3) ** 0.49) : round;
  const lift = out / 100;
  return [x * wide * r * (1 + lift), h + out * 0.7 * (1 - Math.min(1, s)), z * wide * d * (1 + lift) - 4 - 8 * neck];
}
/** The points at the sides show on the outline only. Lit like the hair under them they leave no dark spots on it. */
export function blend(geometry: BufferGeometry) {
  const { position: p, normal } = geometry.attributes,
    n = new Vector3();
  for (let i = 0; i < p.count; i++) {
    if (geometry.userData.parts[i] !== 'tuft' || p.getY(i) > 1.605) continue;
    n.set(p.getX(i), 0.4 * (p.getY(i) - 1.5), p.getZ(i)).normalize();
    normal.setXYZ(i, n.x, n.y, n.z);
  }
}
/** Dad's hair after the owner's picture: cropped at the sides, a soft flat top, fine points along the outline. */
export function cropped(g: Pattern) {
  const cols = g.close ? 72 : 36,
    dome = g.close ? 9 : 5,
    side = g.close ? 6 : 3,
    rows = dome + side + 1;
  g.part = 'hair';
  g.ink = 'hair';
  g.surface(
    cols,
    rows,
    'head',
    0x4b372b,
    (u, _v, _i, j) => {
      const a = u * 360;
      if (j <= dome) return crop(a, j / dome);
      const p = crop(a, 1 + Math.min(1, (j - dome) / side));
      // The last row turns in to the skin, so the edge has thickness.
      if (j === rows) return [p[0] * 0.86, p[1] + 3, p[2] * 0.86];
      return p;
    },
    true,
  );
  g.ink = undefined;
  // Fine points: up and forward on top, outwards at the sides.
  g.part = 'tuft';
  const chance = (n: number) => {
    const v = Math.sin(n * 91.7 + 3.1) * 4375.5;
    return v - Math.floor(v);
  };
  let n = 0;
  const tuft = (a: number, s: number, wide: number, long: number, up: number, lean: number) => {
    n++;
    const base = crop(a, s, -3),
      left = crop(a - wide, s, -2),
      right = crop(a + wide, s, -2),
      back = crop(a, s + 0.16, -3);
    const [x, , z] = crop(a, 1);
    const size = Math.hypot(x, z) || 1,
      l = long * (0.72 + 0.56 * chance(n));
    const flat = Math.sqrt(1 - up * up);
    const tip: Point = [
      base[0] + ((x / size) * flat + lean) * l,
      base[1] + up * l,
      base[2] + (z / size) * flat * l,
    ];
    const ring = [left, crop(a, s, 4), right, back];
    g.surface(
      4,
      2,
      'head',
      0x4b372b,
      (_u, _v, i, j) => {
        const p = ring[i % 4],
          t = j === 0 ? 0 : j === 1 ? 0.52 : 1,
          thin = j === 1 ? 0.62 : 1;
        const mid = [0, 1, 2].map((k) => base[k] + (tip[k] - base[k]) * t);
        return j === 2
          ? tip
          : ([0, 1, 2].map((k) => mid[k] + (p[k] - base[k]) * (j === 0 ? 1 : thin)) as unknown as Point);
      },
      true,
    );
  };
  const step = g.close ? 1 : 2;
  for (let i = 0; i < 22; i += step) tuft(-168 + i * 16.4 + 11 * chance(i), 0.72 + 0.2 * chance(i + 11), 6 + 4 * chance(i + 5), 27, 0.8, 0.1);
  for (let i = 0; i < 15; i += step) tuft(-160 + i * 24 + 19 * chance(i + 40), 0.42 + 0.2 * chance(i + 23), 11, 27, 0.95, 0.2);
  for (let i = 0; i < 7; i += step) tuft(-150 + i * 51 + 14 * chance(i + 70), 0.3, 24, 22, 0.98, 0.2);
  // A few on the outline above the ears.
  for (const k of [-1, 1])
    for (let i = 0; i < 4; i += step)
      tuft(k * (78 + i * 13), 0.98 + 0.16 * chance(i + 31), 5, 15, 0.5, 0);
}
