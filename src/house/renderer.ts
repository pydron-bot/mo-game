/**
 * Two-floor measured house renderer (`src/house/renderer.ts`, Job 214).
 *
 * Built **strictly** from `docs/house.json` (`HOUSE_DATA`) — never traced by eye!
 * Lives as a toggled `THREE.Group` inside the shared `MoRenderer` scene so:
 *   - ZERO extra GPU context, ZERO extra shader compiles when switching to the dream
 *   - Bed launches Level 1 immediately (already loaded!)
 *   - Batched vertex-color geometry keeps draw calls around ~28–36 (budget <= 120)
 *   - South/near walls fold smoothly to 0.12 m baseboards so Ella is always clear
 *   - Glowing gold ring highlights the nearest interactive thing within touch reach
 */
import * as THREE from 'three/webgpu';
import { attribute, clamp, float, max, positionGeometry, smoothstep, uniform, varying, vec3 } from 'three/tsl';
import { HOUSE_DATA, HOUSE_INTERACTIVES, type HouseFloorData, type HouseFloorId, type HouseThing } from './data';
import { faceDir, normalizeFaces } from './faces';
import {
  createCarpetTexture,
  createEveningLakePaintingTexture,
  createFridgeMagnetsTexture,
  createGeckoTvTexture,
  createSkyBackdropTexture,
  createStoneCounterTexture,
  createTileFloorTexture,
  createWarmGlowPoolTexture,
  createWinterLawnTexture,
} from './textures';

/** Maps every room's `floor` field in `docs/house.json` strictly to its surface (zero wood floors anywhere!). */
export function resolveHouseFloorKind(roomFloor: string): 'carpet' | 'tile' | 'concrete' | 'closet' | null {
  if (roomFloor === 'carpet') return 'carpet';
  if (roomFloor === 'tile') return 'tile';
  if (roomFloor === 'concrete') return 'concrete';
  if (roomFloor === 'closet') return 'closet';
  return null;
}

const FLOOR_COLORS: Record<string, string> = {
  carpet: '#e2d6c3',
  tile: '#a9a198',
  closet: '#dcd0bd',
  concrete: '#c6c2bc',
};

interface GeoBatch {
  pos: number[];
  norm: number[];
  col: number[];
  uv: number[];
  idx: number[];
  /** Which whole piece each vertex belongs to: middle x, middle z, half width, half depth. */
  piece: number[];
  /** How tall that piece is. Zero means it never folds away. */
  pieceTop: number[];
}

function newBatch(): GeoBatch {
  return { pos: [], norm: [], col: [], uv: [], idx: [], piece: [], pieceTop: [] };
}

/** The piece whose boxes are being pushed. Everything between two calls of `asPiece` folds away together. */
const currentPiece = { cx: 0, cz: 0, hx: 0, hz: 0, top: 0 };

function asPiece(min: readonly number[], max: readonly number[], top: number, push: () => void) {
  Object.assign(currentPiece, {
    cx: (min[0] + max[0]) * 0.5, cz: (min[1] + max[1]) * 0.5,
    hx: (max[0] - min[0]) * 0.5, hz: (max[1] - min[1]) * 0.5, top,
  });
  push();
  currentPiece.top = 0;
}

const _c = new THREE.Color();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _yAxis = new THREE.Vector3(0, 1, 0);
const _p = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);
const _n = new THREE.Vector3();

function pushGeo(batch: GeoBatch, geo: THREE.BufferGeometry, colorHex: string, mat4?: THREE.Matrix4) {
  _c.set(colorHex);
  const pAttr = geo.getAttribute('position') as THREE.BufferAttribute;
  const nAttr = geo.getAttribute('normal') as THREE.BufferAttribute;
  const uvAttr = geo.getAttribute('uv') as THREE.BufferAttribute | undefined;
  const index = geo.getIndex();
  const base = batch.pos.length / 3;
  const nMat = mat4 ? new THREE.Matrix3().getNormalMatrix(mat4) : null;
  for (let i = 0; i < pAttr.count; i++) {
    _p.fromBufferAttribute(pAttr, i);
    _n.fromBufferAttribute(nAttr, i);
    if (mat4) {
      _p.applyMatrix4(mat4);
      _n.applyMatrix3(nMat!).normalize();
    }
    batch.pos.push(_p.x, _p.y, _p.z);
    batch.norm.push(_n.x, _n.y, _n.z);
    batch.col.push(_c.r, _c.g, _c.b);
    batch.piece.push(currentPiece.cx, currentPiece.cz, currentPiece.hx, currentPiece.hz);
    batch.pieceTop.push(currentPiece.top);
    if (uvAttr) batch.uv.push(uvAttr.getX(i), uvAttr.getY(i));
    else batch.uv.push(_p.x * 0.5, _p.z * 0.5);
  }
  if (index) {
    for (let i = 0; i < index.count; i++) batch.idx.push(base + index.getX(i));
  } else {
    for (let i = 0; i < pAttr.count; i++) batch.idx.push(base + i);
  }
  geo.dispose();
}

function pushBox(batch: GeoBatch, x: number, y: number, z: number, sx: number, sy: number, sz: number, colorHex: string, rotY = 0) {
  const geo = new THREE.BoxGeometry(sx, sy, sz);
  _q.setFromAxisAngle(_yAxis, rotY);
  _m.compose(_p.set(x, y, z), _q, new THREE.Vector3(1, 1, 1));
  pushGeo(batch, geo, colorHex, _m);
}

function finalizeBatch(batch: GeoBatch, material: THREE.Material, name: string): THREE.Mesh {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(batch.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(batch.norm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(batch.col, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(batch.uv, 2));
  geo.setAttribute('piece', new THREE.Float32BufferAttribute(batch.piece, 4));
  geo.setAttribute('pieceTop', new THREE.Float32BufferAttribute(batch.pieceTop, 1));
  geo.setIndex(batch.idx);
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  return mesh;
}

interface FoldingWall {
  mesh: THREE.Mesh;
  /** Panes of this wall. They go when the wall goes, or they would hang in the air. */
  glass: THREE.Mesh | null;
  mat: THREE.MeshLambertNodeMaterial;
  z0: number;
  z1: number;
  x0: number;
  x1: number;
  isHoriz: boolean;
  floor: HouseFloorId;
  curOpacity: number;
}

/** Adds a thin detail slab flush against the face side `side` of `t`, oriented strictly by `docs/house.json`. */
function pushFacePanel(
  batch: GeoBatch,
  t: HouseThing,
  side: 'front' | 'back' | 'left' | 'right',
  uOffset: number,
  yCenter: number,
  width: number,
  height: number,
  depth: number,
  col: string,
  outset = 0.012,
) {
  const cx = (t.min[0] + t.max[0]) * 0.5;
  const cz = (t.min[1] + t.max[1]) * 0.5;
  const sx = t.max[0] - t.min[0];
  const sz = t.max[1] - t.min[1];
  const dir = faceDir(side);
  const px = side === 'left' || side === 'right'
    ? cx + dir.dx * (sx * 0.5 + outset)
    : cx + uOffset;
  const pz = side === 'front' || side === 'back'
    ? cz + dir.dz * (sz * 0.5 + outset)
    : cz + uOffset;
  const boxW = side === 'left' || side === 'right' ? depth : width;
  const boxD = side === 'left' || side === 'right' ? width : depth;
  pushBox(batch, px, yCenter, pz, boxW, height, boxD, col);
}

/**
 * Builds the **child-sized (~1.0 m across) fluffy pastel rainbow dumpling** sitting on the long seat
 * of the sofa: plump round layered rainbow dome, **two long fluffy arms**, and **two long fluffy legs
 * hanging over the front edge of the sofa seat** (NOT an octopus!). Soft decor: NO collider!
 */
function pushRainbowDumpling(batch: GeoBatch, t: HouseThing) {
  const cx = (t.min[0] + t.max[0]) * 0.5;
  const cz = (t.min[1] + t.max[1]) * 0.5;
  const face = normalizeFaces(t.faces)[0] ?? 'front';
  const dir = faceDir(face);
  const tx = -dir.dz;
  const tz = dir.dx;
  const baseY = t.base;

  // Big round child-sized ~1.0 m pastel rainbow plush dome!
  const bands: Array<[number, number, number, string]> = [
    [0.20, 0.46, 0.34, '#f8b8d0'],
    [0.34, 0.48, 0.30, '#ffd2a8'],
    [0.48, 0.45, 0.28, '#fff0a8'],
    [0.62, 0.39, 0.26, '#bce8c8'],
    [0.75, 0.31, 0.22, '#b8dcfa'],
    [0.86, 0.20, 0.18, '#d6c2f4'],
  ];
  for (const [dy, r, h, col] of bands) {
    const g = new THREE.SphereGeometry(r, 16, 12);
    _m.compose(_p.set(cx, baseY + dy, cz), _q.identity(), _s.set(1.06, (h / (r * 2)) * 1.4, 1.0));
    pushGeo(batch, g, col, _m);
  }
  _s.set(1, 1, 1);

  // Two LONG fluffy arms draping gently over the front edge (`NOT an octopus` — strictly 2 arms!)
  for (const side of [-1, 1]) {
    const arm = new THREE.CapsuleGeometry(0.088, 0.38, 6, 10);
    _q.setFromEuler(new THREE.Euler(0.65, 0, side * -0.35));
    _m.compose(_p.set(cx + tx * side * 0.49 + dir.dx * 0.14, baseY + 0.36, cz + tz * side * 0.49 + dir.dz * 0.14), _q, _s);
    pushGeo(batch, arm, side < 0 ? '#ffd2a8' : '#b8dcfa', _m);
  }
  // Two LONG fluffy legs dangling right over the front edge of the sofa seat (strictly 2 legs!)
  for (const side of [-1, 1]) {
    const leg = new THREE.CapsuleGeometry(0.095, 0.42, 6, 10);
    _q.setFromEuler(new THREE.Euler(1.18, 0, side * -0.10));
    _m.compose(_p.set(cx + tx * side * 0.20 + dir.dx * 0.40, baseY - 0.04, cz + tz * side * 0.20 + dir.dz * 0.40), _q, _s);
    pushGeo(batch, leg, side < 0 ? '#f4a4c4' : '#c6b4f0', _m);
    const foot = new THREE.SphereGeometry(0.105, 10, 8);
    _m.compose(_p.set(cx + tx * side * 0.22 + dir.dx * 0.56, baseY - 0.22, cz + tz * side * 0.22 + dir.dz * 0.56), _q.identity(), _s.set(0.95, 0.72, 1.15));
    pushGeo(batch, foot, side < 0 ? '#ffd2a8' : '#bce8c8', _m);
  }
  _q.identity();
  _s.set(1, 1, 1);

  for (const side of [-1, 1]) {
    pushBox(batch, cx + tx * side * 0.14 + dir.dx * 0.44, baseY + 0.56, cz + tz * side * 0.14 + dir.dz * 0.44, 0.048, 0.058, 0.030, '#2b1e24');
    pushBox(batch, cx + tx * side * 0.22 + dir.dx * 0.42, baseY + 0.48, cz + tz * side * 0.22 + dir.dz * 0.42, 0.072, 0.038, 0.025, '#f28eb0');
  }
  pushBox(batch, cx + dir.dx * 0.455, baseY + 0.48, cz + dir.dz * 0.455, 0.088, 0.026, 0.024, '#8c4c5c');
}

/** Builds a rich layered evergreen Christmas tree with radial branch boughs (no plain cones!), lights, ornaments & wrapped gifts. */
function pushBranchedTree(batch: GeoBatch, glowBatch: GeoBatch, x: number, baseY: number, z: number, height: number, tintHex: string) {
  const ornCols = ['#f4c44e', '#e55c8a', '#59a8e8', '#d94838', '#f0a838'];
  const baseCol = new THREE.Color(tintHex);
  const trunk = new THREE.CylinderGeometry(0.065, 0.095, height * 0.24, 7);
  _m.makeTranslation(x, baseY + height * 0.12, z);
  pushGeo(batch, trunk, '#4d3626', _m);
  // 6 staggered whorls of drooping radial branch sprays
  const tiers = 6;
  for (let tier = 0; tier < tiers; tier++) {
    const f = tier / (tiers - 1);
    const y = baseY + height * (0.22 + f * 0.68);
    const reach = height * 0.30 * (1 - f * 0.72) + 0.06;
    const branches = tier < 2 ? 9 : tier < 4 ? 7 : 5;
    const shade = baseCol.clone().offsetHSL(0, 0, (tier % 2 === 0 ? -0.025 : 0.03) + f * 0.04).getStyle();
    for (let b = 0; b < branches; b++) {
      const a = (b / branches) * Math.PI * 2 + tier * 0.57;
      // Tapered drooping bough wedge + side twig fork!
      const bough = new THREE.BoxGeometry(reach * 0.92, 0.055 + (1 - f) * 0.035, 0.14 * (1 - f * 0.45));
      _q.setFromEuler(new THREE.Euler(0, -a, -0.32 - f * 0.08));
      _m.compose(_p.set(x + Math.cos(a) * reach * 0.44, y - reach * 0.09, z + Math.sin(a) * reach * 0.44), _q, _s);
      pushGeo(batch, bough, b % 2 === 0 ? shade : tintHex, _m);
      // Warm fairy-light bulb at outer tip on alternating branches
      if ((b + tier) % 2 === 0) {
        const bulb = new THREE.SphereGeometry(0.026, 5, 4);
        _m.makeTranslation(x + Math.cos(a) * reach * 0.80, y - reach * 0.16, z + Math.sin(a) * reach * 0.80);
        pushGeo(glowBatch, bulb, '#ffe492', _m);
      } else if (tier < 5) {
        const orn = new THREE.SphereGeometry(0.036, 6, 5);
        _m.makeTranslation(x + Math.cos(a) * reach * 0.72, y - reach * 0.19, z + Math.sin(a) * reach * 0.72);
        pushGeo(batch, orn, ornCols[(tier + b) % ornCols.length], _m);
      }
    }
  }
  _q.identity();
  // Top spire + glowing gold star
  const tip = new THREE.ConeGeometry(0.075, height * 0.16, 6);
  _m.makeTranslation(x, baseY + height * 0.90, z);
  pushGeo(batch, tip, tintHex, _m);
  const star = new THREE.OctahedronGeometry(0.082);
  _m.makeTranslation(x, baseY + height * 1.0, z);
  pushGeo(glowBatch, star, '#ffe078', _m);
  // Two wrapped gift boxes beneath the boughs
  for (const [gx, gz, gw, gh, col, rib] of [
    [-0.24, 0.22, 0.24, 0.16, '#c93a32', '#f4c852'],
    [0.24, 0.18, 0.20, 0.20, '#3a6ba8', '#faf2e6'],
  ] as const) {
    pushBox(batch, x + gx, baseY + gh * 0.5, z + gz, gw, gh, gw * 0.88, col);
    pushBox(batch, x + gx, baseY + gh * 0.5 + 0.005, z + gz, 0.03, gh + 0.015, gw * 0.90, rib);
    pushBox(batch, x + gx, baseY + gh * 0.5 + 0.005, z + gz, gw + 0.015, gh + 0.015, 0.03, rib);
  }
}

/** Real handcrafted furniture (`things`) oriented strictly by `docs/house.json` `faces`! */
function pushThing(batch: GeoBatch, stoneBatch: GeoBatch, glowBatch: GeoBatch, t: HouseThing) {
  const name = t.name.toLowerCase();
  if (name.includes('dumpling')) {
    pushRainbowDumpling(batch, t);
    return;
  }

  const cx = (t.min[0] + t.max[0]) * 0.5;
  const cz = (t.min[1] + t.max[1]) * 0.5;
  const sx = t.max[0] - t.min[0];
  const sz = t.max[1] - t.min[1];
  const h = t.top - t.base;
  const faces = normalizeFaces(t.faces);
  const face = faces[0];
  const opp: Record<'front' | 'back' | 'left' | 'right', 'front' | 'back' | 'left' | 'right'> = {
    front: 'back', back: 'front', left: 'right', right: 'left',
  };

  // Sculpted pink snack truck: front cab nose (street side `+z`), serving window w/ striped awning (`+x`), 4 round wheels!
  if (name.includes('snack truck')) {
    const bodyCol = '#f298be';
    const cream = '#faf4ea';
    const stripe = '#e0588c';
    // Main cargo box (raised off ground for wheels!)
    pushBox(batch, cx, 0.82, cz - 0.14, sx * 0.96, 1.18, sz * 0.72, bodyCol);
    // Rounded cream roof cap + cheerful roof sign
    pushBox(batch, cx, 1.44, cz - 0.14, sx * 1.0, 0.10, sz * 0.76, cream);
    pushBox(batch, cx, 1.62, cz - 0.14, sx * 0.58, 0.24, 0.08, '#f4c44e');
    // Front cab nose facing street (`+z`) with windshield, hood, chrome bumper & round headlights!
    pushBox(batch, cx, 0.58, cz + sz * 0.34, sx * 0.92, 0.62, sz * 0.34, bodyCol);
    pushBox(batch, cx, 1.04, cz + sz * 0.24, sx * 0.84, 0.36, sz * 0.12, '#9ec4dc'); // windshield
    pushBox(batch, cx, 0.34, cz + sz * 0.52, sx * 0.96, 0.10, 0.08, '#dce2e8'); // bumper
    for (const side of [-1, 1]) {
      pushBox(batch, cx + side * sx * 0.34, 0.56, cz + sz * 0.52, 0.12, 0.12, 0.05, '#ffe89c'); // headlight
      // 4 real cylindrical rubber tires w/ cream rims!
      for (const wz of [-0.30, 0.32]) {
        const tire = new THREE.CylinderGeometry(0.18, 0.18, 0.10, 14);
        _q.setFromEuler(new THREE.Euler(0, 0, Math.PI / 2));
        _m.compose(_p.set(cx + side * (sx * 0.46), 0.18, cz + wz * sz), _q, _s);
        pushGeo(batch, tire, '#24242a', _m);
        const rim = new THREE.CylinderGeometry(0.10, 0.10, 0.12, 10);
        pushGeo(batch, rim, cream, _m);
      }
    }
    _q.identity();
    // Serving window recessed on the RIGHT side (`+x`) + counter shelf + pink/cream striped awning!
    pushBox(batch, cx + sx * 0.49, 0.98, cz - 0.14, 0.04, 0.44, sz * 0.54, '#fff2d8');
    pushBox(batch, cx + sx * 0.54, 0.74, cz - 0.14, 0.16, 0.05, sz * 0.58, cream);
    for (let i = 0; i < 6; i++) {
      const az = cz - 0.14 + ((i - 2.5) * sz * 0.58) / 6;
      const awn = new THREE.BoxGeometry(0.24, 0.05, (sz * 0.58) / 6.1);
      _q.setFromEuler(new THREE.Euler(0, 0, -0.35));
      _m.compose(_p.set(cx + sx * 0.59, 1.24, az), _q, _s);
      pushGeo(batch, awn, i % 2 === 0 ? stripe : cream, _m);
    }
    _q.identity();
    return;
  }

  // Gingerbread bear wearing a red hat!
  if (name.includes('gingerbread')) {
    const brown = '#b5743c';
    const body = new THREE.SphereGeometry(0.14, 10, 8);
    _m.makeTranslation(cx, 0.24, cz);
    pushGeo(batch, body, brown, _m);
    const head = new THREE.SphereGeometry(0.11, 10, 8);
    _m.makeTranslation(cx, 0.46, cz);
    pushGeo(batch, head, brown, _m);
    for (const sxE of [-0.08, 0.08]) {
      const ear = new THREE.SphereGeometry(0.042, 8, 6);
      _m.makeTranslation(cx + sxE, 0.54, cz);
      pushGeo(batch, ear, brown, _m);
    }
    const hat = new THREE.ConeGeometry(0.09, 0.18, 10);
    _m.makeTranslation(cx, 0.64, cz);
    pushGeo(batch, hat, '#c93322', _m);
    return;
  }

  // Tables & chairs with slim legs (never solid bricks!)
  if (name.includes('chair')) {
    pushBox(batch, cx, t.base + 0.42, cz, sx * 0.88, 0.07, sz * 0.88, t.color);
    for (const lx of [-0.36, 0.36]) for (const lz of [-0.36, 0.36]) {
      pushBox(batch, cx + lx * sx, t.base + 0.21, cz + lz * sz, 0.055, 0.42, 0.055, t.color);
    }
    if (face) pushFacePanel(batch, t, opp[face], 0, t.base + 0.72, (face === 'left' || face === 'right' ? sz : sx) * 0.86, 0.56, 0.06, t.color, -0.02);
    return;
  }
  if (name.includes('long table')) {
    // Silvery-white tablecloth draped softly over the edges, silver turned legs, 6 gray cushioned high-backed chairs & ring lamp!
    pushBox(batch, cx, t.top - 0.03, cz, sx + 0.08, 0.06, sz + 0.08, '#eef0f3');
    // Subtle overhanging cloth drape skirts on all four edges
    pushBox(batch, cx, t.top - 0.14, cz - sz * 0.5 - 0.03, sx + 0.08, 0.20, 0.025, '#e2e5ea');
    pushBox(batch, cx, t.top - 0.14, cz + sz * 0.5 + 0.03, sx + 0.08, 0.20, 0.025, '#e2e5ea');
    pushBox(batch, cx - sx * 0.5 - 0.03, t.top - 0.14, cz, 0.025, 0.20, sz + 0.08, '#e6e9ee');
    pushBox(batch, cx + sx * 0.5 + 0.03, t.top - 0.14, cz, 0.025, 0.20, sz + 0.08, '#e6e9ee');
    // Four silver turned legs (`CylinderGeometry` profiles)
    for (const lx of [-0.40, 0.40]) for (const lz of [-0.40, 0.40]) {
      const xL = cx + lx * sx;
      const zL = cz + lz * sz;
      const shaft = new THREE.CylinderGeometry(0.032, 0.026, h - 0.08, 10);
      _m.makeTranslation(xL, (t.base + t.top - 0.08) * 0.5, zL);
      pushGeo(batch, shaft, '#c8cfd6', _m);
      const knob = new THREE.SphereGeometry(0.048, 8, 6);
      _m.makeTranslation(xL, t.base + (h - 0.08) * 0.56, zL);
      pushGeo(batch, knob, '#d6dde4', _m);
    }
    // Six gray cushioned high-backed chairs (3 west, 3 east facing the table!)
    const longZ = sz >= sx;
    for (let i = 0; i < 3; i++) {
      for (const side of [-1, 1]) {
        const u = (i - 1) * (longZ ? sz * 0.30 : sx * 0.30);
        const chx = longZ ? cx + side * (sx * 0.5 + 0.26) : cx + u;
        const chz = longZ ? cz + u : cz + side * (sz * 0.5 + 0.26);
        // Cushioned seat
        pushBox(batch, chx, t.base + 0.45, chz, 0.42, 0.08, 0.42, '#8b8f94');
        // Slim dark legs
        for (const ox of [-0.17, 0.17]) for (const oz of [-0.17, 0.17]) {
          pushBox(batch, chx + ox, t.base + 0.21, chz + oz, 0.04, 0.42, 0.04, '#565a60');
        }
        // High cushioned gray backrest facing inward
        const bx = longZ ? chx + side * 0.18 : chx;
        const bz = longZ ? chz : chz + side * 0.18;
        pushBox(batch, bx, t.base + 0.78, bz, longZ ? 0.07 : 0.42, 0.60, longZ ? 0.42 : 0.07, '#7e8389');
      }
    }
    // Round chandelier / lamp of thin metal rings suspended above the table!
    for (const [rRing, yRing] of [[0.46, 2.08], [0.30, 1.98], [0.16, 1.90]] as const) {
      const ring = new THREE.TorusGeometry(rRing, 0.014, 6, 24);
      _q.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
      _m.compose(_p.set(cx, yRing, cz), _q, _s);
      pushGeo(glowBatch, ring, '#e8d8b0', _m);
    }
    _q.identity();
    const rod = new THREE.CylinderGeometry(0.01, 0.01, 0.55, 6);
    _m.makeTranslation(cx, 2.34, cz);
    pushGeo(batch, rod, '#b8bec6', _m);
    return;
  }
  if (name.includes('family table')) {
    pushBox(batch, cx, t.top - 0.04, cz, sx, 0.08, sz, t.color);
    for (const lx of [-0.42, 0.42]) for (const lz of [-0.42, 0.42]) {
      pushBox(batch, cx + lx * sx, (t.base + t.top - 0.08) * 0.5, cz + lz * sz, 0.075, h - 0.08, 0.075, '#5c3424');
    }
    return;
  }

  // Two stacked fish tanks with glowing cyan water!
  if (name.includes('fish tanks')) {
    pushBox(batch, cx, 0.34, cz, sx * 0.96, 0.68, sz * 0.96, '#5c3a28'); // wooden stand
    pushBox(batch, cx, 0.84, cz, sx * 0.90, 0.30, sz * 0.82, '#4ba8d8');
    pushBox(batch, cx, 1.18, cz, sx * 0.90, 0.26, sz * 0.82, '#62bae6');
    for (const fx of [-0.18, 0.06, 0.22]) {
      pushBox(batch, cx + fx, 0.86, cz + 0.02, 0.05, 0.03, 0.02, '#ff9848');
      pushBox(batch, cx - fx * 0.8, 1.18, cz + 0.02, 0.045, 0.028, 0.02, '#f6d24c');
    }
    return;
  }

  // Two glowing warm lamps on the bay-window table
  if (name.startsWith('lamp ')) {
    const base = new THREE.CylinderGeometry(0.06, 0.08, h * 0.55, 8);
    _m.makeTranslation(cx, t.base + h * 0.275, cz);
    pushGeo(batch, base, '#b8b2a6', _m);
    const shade = new THREE.CylinderGeometry(0.09, 0.14, h * 0.40, 10);
    _m.makeTranslation(cx, t.base + h * 0.74, cz);
    pushGeo(glowBatch, shade, '#fff0c0', _m);
    return;
  }

  pushBox(batch, cx, (t.base + t.top) * 0.5, cz, sx, h, sz, t.color);
  if (!face) return;

  if (name === 'fridge') {
    // Detailed rear service panel facing default south camera (vents, cord loop, vertical seam!)
    pushFacePanel(batch, t, opp[face], 0, t.base + h * 0.5, sx * 0.94, h * 0.96, 0.012, '#8b929a', 0.006);
    pushFacePanel(batch, t, opp[face], 0, t.base + 0.24, sx * 0.80, 0.34, 0.022, '#5a6068', 0.010);
    for (let v = 0; v < 4; v++) {
      pushFacePanel(batch, t, opp[face], 0, t.base + 0.12 + v * 0.075, sx * 0.68, 0.022, 0.026, '#3c4046', 0.014);
    }
    pushFacePanel(batch, t, opp[face], -sx * 0.32, t.base + h * 0.52, 0.02, h * 0.86, 0.016, '#6e757e', 0.012);
    pushFacePanel(batch, t, opp[face], sx * 0.32, t.base + h * 0.52, 0.02, h * 0.86, 0.016, '#6e757e', 0.012);
    pushFacePanel(batch, t, opp[face], 0, t.top - 0.18, sx * 0.82, 0.08, 0.018, '#666d76', 0.010);
    return;
  }

  if (name === 'television') {
    const fw = face === 'left' || face === 'right' ? sz : sx;
    // Vented back on opposite side; animated gecko CanvasTexture mesh attaches to living room TV front!
    pushFacePanel(batch, t, opp[face], 0, t.base + h * 0.48, fw * 0.58, h * 0.36, 0.016, '#2b2d34', 0.008);
    if (t.room !== 'living') {
      pushFacePanel(batch, t, face, 0, t.base + h * 0.52, fw * 0.88, h * 0.80, 0.018, '#365878', 0.011);
    }
    return;
  }

  if (name === 'plant table') {
    pushFacePanel(batch, t, face, 0, t.top - 0.12, sx * 0.86, 0.14, 0.020, '#4c3a32', 0.010);
    pushFacePanel(batch, t, face, -sx * 0.22, t.top - 0.12, 0.04, 0.04, 0.025, '#e2be68', 0.020);
    pushFacePanel(batch, t, face, sx * 0.22, t.top - 0.12, 0.04, 0.04, 0.025, '#e2be68', 0.020);
    for (let i = 0; i < 4; i++) {
      const px = t.min[0] + (sx * (i + 0.5)) / 4;
      const pot = new THREE.CylinderGeometry(0.065, 0.052, 0.14, 8);
      _m.makeTranslation(px, t.top + 0.07, cz);
      pushGeo(batch, pot, i % 2 === 0 ? '#b86c4e' : '#e6dfd4', _m);
      const leaf = new THREE.SphereGeometry(0.09, 8, 6);
      _m.makeTranslation(px, t.top + 0.20, cz);
      pushGeo(batch, leaf, i % 2 === 0 ? '#4e8452' : '#64985a', _m);
    }
    return;
  }

  const span = face === 'left' || face === 'right' ? sz : sx;
  if (name.includes('sofa')) {
    // Plush backrest cushions, seat cushions & colorful throw pillows!
    pushFacePanel(batch, t, opp[face], 0, t.top + 0.08, span * 0.96, h * 0.52, 0.18, '#5a5a62', -0.06);
    pushFacePanel(batch, t, face, 0, t.base + h * 0.44, span * 0.90, h * 0.26, 0.032, '#868690', 0.012);
    if (span > 2.2) {
      pushBox(batch, cx - 1.1, t.top + 0.16, cz + 0.08, 0.34, 0.28, 0.14, '#e56c9c', 0.25);
      pushBox(batch, cx + 0.2, t.top + 0.16, cz + 0.08, 0.34, 0.28, 0.14, '#f4c44e', -0.18);
    }
  } else if (name.includes('bed')) {
    pushFacePanel(batch, t, opp[face], 0, t.top + 0.08, span * 0.72, 0.15, 0.36, '#fbf8f4', -0.22);
    pushFacePanel(batch, t, face, 0, t.top + 0.015, span * 0.96, 0.05, 0.78, t.room === 'ella' ? '#f3b8d0' : '#96a6b8', -0.45);
  } else if (name.includes('fireplace')) {
    // Carved white mantel, warm glowing firebox, 4 plain white stockings & wide silver mirror above!
    pushFacePanel(batch, t, face, 0, t.top + 0.04, span * 1.06, 0.09, 0.34, '#f8f6f2', 0.08);
    pushFacePanel(batch, t, face, 0, t.base + h * 0.38, span * 0.52, h * 0.56, 0.03, '#261e1a', 0.012);
    // Warm glowing ember logs & animated hearth light (`glowBatch`, zero extra dynamic lights!)
    pushFacePanel(glowBatch, t, face, 0, t.base + h * 0.22, span * 0.34, h * 0.28, 0.028, '#f58832', 0.024);
    pushFacePanel(glowBatch, t, face, 0, t.base + h * 0.18, span * 0.20, h * 0.18, 0.032, '#ffd066', 0.030);
    // 4 plain white stockings hanging along the mantel!
    for (let i = 0; i < 4; i++) {
      const u = (i - 1.5) * 0.34;
      pushFacePanel(batch, t, face, u, t.top - 0.14, 0.12, 0.24, 0.045, '#faf8f4', 0.12);
      pushFacePanel(batch, t, face, u + 0.03, t.top - 0.25, 0.16, 0.08, 0.045, '#f6f2ea', 0.12);
    }
    // Wide silver-framed mirror mounted above the mantel!
    pushFacePanel(batch, t, face, 0, t.top + 0.60, span * 0.74, 0.78, 0.05, '#d6dce2', -0.02);
    pushFacePanel(batch, t, face, 0, t.top + 0.60, span * 0.66, 0.68, 0.03, '#c8d8e6', 0.01);
  } else if (name.includes('island')) {
    // Textured cream quartz stone countertop overhang + recessed shaker cabinet doors & brass pulls!
    pushBox(stoneBatch, cx, t.top + 0.03, cz, sx + 0.14, 0.065, sz + 0.16, '#ffffff');
    for (const u of [-0.46, 0, 0.46]) {
      pushFacePanel(batch, t, face, u, t.base + h * 0.46, 0.38, h * 0.72, 0.02, '#443638', 0.012);
      pushFacePanel(batch, t, face, u, t.base + h * 0.68, 0.08, 0.028, 0.026, '#e2c06c', 0.022);
      // Matching back-side panel seams so default south view never looks plain!
      pushFacePanel(batch, t, opp[face], u, t.base + h * 0.46, 0.40, h * 0.76, 0.016, '#483a3c', 0.010);
      pushFacePanel(batch, t, opp[face], u + 0.21, t.base + h * 0.46, 0.018, h * 0.80, 0.020, '#1e1617', 0.012);
    }
  } else if (name.includes('counter')) {
    // Textured quartz stone countertop overhang + lower shaker doors, center seam lines & brass pulls!
    pushBox(stoneBatch, cx, t.top + 0.028, cz, sx + 0.06, 0.058, sz + 0.06, '#ffffff');
    const doors = Math.max(2, Math.round(span / 0.52));
    for (let i = 0; i < doors; i++) {
      const u = ((i + 0.5) / doors - 0.5) * (span - 0.08);
      pushFacePanel(batch, t, face, u, t.base + h * 0.46, (span / doors) - 0.08, h * 0.76, 0.016, '#403435', 0.010);
      pushFacePanel(batch, t, face, u, t.base + h * 0.68, 0.06, 0.025, 0.024, '#e2c06c', 0.020);
      if (i > 0) pushFacePanel(batch, t, face, u - (span / doors) * 0.5, t.base + h * 0.46, 0.018, h * 0.82, 0.020, '#1e1617', 0.012);
    }
  } else if (name.includes('glass cabinet')) {
    // Tall dining cupboard with recessed glass mullion doors, shelves & lower panelled drawers!
    const doors = 2;
    for (let i = 0; i < doors; i++) {
      const u = (i === 0 ? -0.25 : 0.25) * span;
      pushFacePanel(batch, t, face, u, t.base + h * 0.66, span * 0.42, h * 0.52, 0.020, '#a8c2d2', 0.012);
      pushFacePanel(batch, t, face, u, t.base + h * 0.66, span * 0.42, 0.03, 0.026, '#4a2820', 0.016);
      pushFacePanel(batch, t, face, u, t.base + h * 0.22, span * 0.42, h * 0.34, 0.020, '#44241c', 0.012);
      pushFacePanel(batch, t, face, u + (i === 0 ? 0.14 : -0.14), t.base + h * 0.28, 0.032, 0.075, 0.028, '#e2c06c', 0.022);
    }
    pushFacePanel(batch, t, face, 0, t.base + h * 0.5, 0.022, h * 0.92, 0.022, '#2a1612', 0.014);
  } else if (name.includes('wall cabinet')) {
    // Upper kitchen cabinets with shaker door seams, handles & small green Christmas wreaths with red bows!
    const wreathCount = span > 1.8 ? 3 : span > 1.0 ? 2 : 1;
    for (let i = 0; i < wreathCount; i++) {
      const u = wreathCount === 1 ? 0 : ((i / (wreathCount - 1)) - 0.5) * (span - 0.55);
      pushFacePanel(batch, t, face, u, t.base + h * 0.5, Math.min(0.46, span / wreathCount - 0.1), h * 0.78, 0.018, '#3f3436', 0.010);
      if (i > 0) pushFacePanel(batch, t, face, u - (span / wreathCount) * 0.5, t.base + h * 0.5, 0.018, h * 0.88, 0.020, '#1e1617', 0.012);
      pushFacePanel(batch, t, face, u + 0.14, t.base + h * 0.22, 0.028, 0.08, 0.024, '#e2c06c', 0.018);
      const wDir = faceDir(face);
      const wx = face === 'left' || face === 'right' ? cx + wDir.dx * (sx * 0.5 + 0.035) : cx + u;
      const wz = face === 'front' || face === 'back' ? cz + wDir.dz * (sz * 0.5 + 0.035) : cz + u;
      const ring = new THREE.TorusGeometry(0.11, 0.035, 6, 12);
      _q.setFromAxisAngle(_yAxis, face === 'left' || face === 'right' ? Math.PI / 2 : 0);
      _m.compose(_p.set(wx, t.base + h * 0.52, wz), _q, _s);
      pushGeo(batch, ring, '#3d7c46', _m);
      pushBox(batch, wx, t.base + h * 0.40, wz, 0.06, 0.05, 0.04, '#cc332a');
    }
    _q.identity();
  } else if (name.includes('television cabinet')) {
    // Gray patterned cabinet doors + tiny family picture frames standing on top!
    for (const u of [-0.42, 0, 0.42]) {
      pushFacePanel(batch, t, face, u, t.base + h * 0.5, 0.34, h * 0.72, 0.02, '#c8c2b8', 0.012);
      pushFacePanel(batch, t, face, u, t.base + h * 0.52, 0.06, 0.06, 0.024, '#e2be68', 0.022);
    }
    for (const [fx, col] of [[-0.45, '#f2d8d0'], [0.0, '#d8e4f0'], [0.44, '#e6e0c8']] as const) {
      pushBox(batch, cx + fx, t.top + 0.14, cz, 0.18, 0.24, 0.03, '#4c382e');
      pushBox(batch, cx + fx, t.top + 0.14, cz - 0.02, 0.13, 0.18, 0.02, col);
    }
  } else if (name.includes('mirror')) {
    pushFacePanel(batch, t, face, 0, t.base + h * 0.5, span * 0.82, h * 0.84, 0.018, '#c8d6e2', 0.012);
  } else if (faces.length === 2 || name.includes('cabinet') || name.includes('drawer') || name.includes('dresser') || name.includes('shelf') || name.includes('counter')) {
    for (const f of faces) {
      const fSpan = f === 'left' || f === 'right' ? sz : sx;
      pushFacePanel(batch, t, f, 0, t.base + h * 0.5, fSpan * 0.86, h * 0.72, 0.018, '#dfd7ca', 0.010);
      if (fSpan >= 0.6) {
        pushFacePanel(batch, t, f, -fSpan * 0.12, t.base + h * 0.55, 0.036, 0.036, 0.026, '#d8b65c', 0.020);
        pushFacePanel(batch, t, f, fSpan * 0.12, t.base + h * 0.55, 0.036, 0.036, 0.026, '#d8b65c', 0.020);
      }
    }
  }
}

function buildFloorMesh(
  floor: HouseFloorId,
  data: HouseFloorData,
  mats: {
    solid: THREE.Material;
    carpet: THREE.Material;
    tile: THREE.Material;
    stone: THREE.Material;
    lawn: THREE.Material;
    glass: THREE.Material;
    glow: THREE.Material;
  },
  foldList: FoldingWall[],
): THREE.Group {
  const group = new THREE.Group();
  group.name = `house-floor-${floor}`;
  const staticBatch = newBatch();
  const carpetBatch = newBatch();
  const tileBatch = newBatch();
  const stoneBatch = newBatch();
  const lawnBatch = newBatch();
  const glassBatch = newBatch();
  const glowBatch = newBatch();
  const ceil = HOUSE_DATA.ceiling;
  const th = HOUSE_DATA.wall;
  const doorH = HOUSE_DATA.doorHeight;

  // Room floors strictly match `r.floor` in `docs/house.json` (`carpet`, `tile`, `concrete`, `closet`). Zero wood floors!
  for (const r of data.rooms) {
    const kind = resolveHouseFloorKind(r.floor);
    if (!kind) continue;
    const shape = new THREE.Shape(r.outline.map((p) => new THREE.Vector2(p[0], -p[1])));
    const sGeo = new THREE.ShapeGeometry(shape);
    sGeo.rotateX(-Math.PI / 2);
    if (kind === 'carpet') {
      pushGeo(carpetBatch, sGeo, '#ffffff');
    } else if (kind === 'tile') {
      pushGeo(tileBatch, sGeo, '#ffffff');
    } else {
      pushGeo(staticBatch, sGeo, FLOOR_COLORS[kind]);
    }
    if (r.accent) {
      const xs = r.outline.map((p) => p[0]);
      const zs = r.outline.map((p) => p[1]);
      const maxX = Math.max(...xs);
      const minZ = Math.min(...zs);
      const maxZ = Math.max(...zs);
      const midZ = (minZ + maxZ) * 0.5;
      const spanZ = Math.max(0.2, maxZ - minZ - 0.14);
      // Smooth painted accent wall with a crisp low white baseboard (NO panels, chair rails, or crowns!).
      pushBox(staticBatch, maxX - 0.095, ceil * 0.5, midZ, 0.025, ceil - 0.04, spanZ, r.accent.color);
      pushBox(staticBatch, maxX - 0.112, 0.06, midZ, 0.022, 0.12, spanZ, '#f2eee8');
    }
  }

  // Walls: horizontal walls get opaque baseboard trim + independent soft-fade upper wall material!
  for (const w of data.walls) {
    const [px, pz] = w.from;
    const [qx, qz] = w.to;
    const len = Math.hypot(qx - px, qz - pz);
    if (len < 0.01) continue;
    const rot = -Math.atan2(qz - pz, qx - px);
    const isHoriz = Math.abs(qz - pz) < 0.05;
    const isVert = Math.abs(qx - px) < 0.05;
    // Fade interior/south horizontal AND vertical partition walls cleanly if between camera & Ella (never cut hollow!).
    const isExteriorNorth = isHoriz && Math.min(pz, qz) < 0.4;
    const canFade = (isHoriz && !isExteriorNorth) || (isVert && Math.min(px, qx) > 0.4 && Math.max(px, qx) < 12.2);
    const wallBatch = canFade ? newBatch() : staticBatch;
    const wallGlass = canFade ? newBatch() : glassBatch;
    const wCol = '#f6f4ef';
    const isFrontEntryWall = floor === 'first' && w.openings.some((o) => o.kind === 'sidelight');

    const put = (s: number, e: number, b: number, t: number, col: string, isGlass = false, targetOverride?: GeoBatch) => {
      if (e - s < 0.01) return;
      const top = Math.min(t, ceil);
      if (top <= b) return;
      const d = (s + e) * 0.5 / len;
      const wx = px + (qx - px) * d;
      const wz = pz + (qz - pz) * d;
      const target = targetOverride ?? (isGlass ? wallGlass : wallBatch);
      const sx = e - s + (s <= 0 ? 0.02 : 0) + (e >= len ? 0.02 : 0);
      pushBox(target, wx, (b + top) * 0.5, wz, sx, top - b, th, col, rot);
    };

    const sorted = [...w.openings].sort((a, b) => a.from - b.from);
    let at = 0;
    for (const o of sorted) {
      if (isHoriz) {
        put(at, o.from, 0, 0.12, '#ebe5da', false, staticBatch);
        put(at, o.from, 0.12, ceil, wCol);
      } else {
        put(at, o.from, 0, 0.11, '#e6e0d4', false, staticBatch);
        put(at, o.from, 0.11, ceil, wCol);
      }
      at = Math.max(at, o.to);
      if (o.kind === 'rail') {
        for (let i = o.from; i <= o.to; i += 0.14) put(i, i + 0.035, 0, 0.9, '#3a2320', false, staticBatch);
        put(o.from, o.to, 0.9, 0.97, '#3a2320', false, staticBatch);
      } else if (o.kind === 'window') {
        put(o.from, o.to, 0, 0.78, wCol);
        // Window sash frame + center mullion move cleanly with their wall batch (no stray posts!).
        put(o.from, o.to, 0.75, 0.81, '#e8e2d8');
        put(o.from, o.to, 0.78, 2.02, '#a7cce2', true);
        put((o.from + o.to) * 0.5 - 0.02, (o.from + o.to) * 0.5 + 0.02, 0.78, 2.02, '#f2eee8');
        put(o.from, o.to, 2.02, ceil, wCol);
        // Warm string fairy lights draped across exterior-side bay windows!
        if (floor === 'first' && o.to - o.from > 1.2) {
          const bulbs = 7;
          for (let b = 0; b < bulbs; b++) {
            const d = (o.from + 0.15 + ((o.to - o.from - 0.3) * b) / (bulbs - 1)) / len;
            const bx = px + (qx - px) * d;
            const bz = pz + (qz - pz) * d;
            const dip = Math.sin((b / (bulbs - 1)) * Math.PI) * 0.14;
            const bulb = new THREE.SphereGeometry(0.032, 6, 5);
            _m.makeTranslation(bx, 1.96 - dip, bz + (bz < 1 ? 0.10 : -0.10));
            // Bulbs on a wall that can fade belong to that wall, or they would hang in the air without it.
            pushGeo(canFade ? wallBatch : glowBatch, bulb, '#ffe49c', _m);
          }
        }
      } else if (o.kind === 'glassdoor' || o.kind === 'sidelight') {
        put(o.from, o.from + 0.05, 0.02, doorH, '#e8e2d8');
        put(o.to - 0.05, o.to, 0.02, doorH, '#e8e2d8');
        put(o.from, o.to, 0.02, doorH, '#b8d7ea', true);
        put(o.from, o.to, doorH, ceil, wCol);
      } else if (o.kind === 'lockeddoor') {
        // Storage room door stays completely plain and unremarkable, fading cleanly with its wall.
        put(o.from, o.to, 0.02, doorH, '#ebe7e0');
        put(o.from, o.to, doorH, ceil, wCol);
      } else if (o.kind === 'garagedoor') {
        put(o.from, o.to, 0.02, 2.1, '#f0ede7');
        for (let row = 1; row <= 3; row++) put(o.from, o.to, row * 0.52, row * 0.52 + 0.025, '#dcd6cc');
        put(o.from, o.to, 2.1, ceil, wCol);
      } else if (o.kind === 'slidingdoor') {
        put(o.from, o.to, doorH, ceil, wCol);
      } else {
        // Framed doors fade cleanly as a whole unit with their wall — ZERO stray door posts standing alone!
        if (o.kind === 'door') {
          put(o.from - 0.04, o.from + 0.04, 0, doorH + 0.06, '#e8e2d8');
          put(o.to - 0.04, o.to + 0.04, 0, doorH + 0.06, '#e8e2d8');
          put(o.from - 0.04, o.to + 0.04, doorH, doorH + 0.07, '#e8e2d8');
          if (isFrontEntryWall) {
            put(o.from + 0.03, o.to - 0.03, 0.02, doorH, '#a4232c');
            put(o.from + 0.14, o.to - 0.14, 0.20, 0.86, '#871a22');
            put(o.from + 0.14, o.to - 0.14, 1.06, 1.82, '#871a22');
            put(o.to - 0.20, o.to - 0.12, 0.96, 1.04, '#e2be68');
          } else {
            put(o.from + 0.03, o.from + 0.14, 0.02, doorH, '#ede8df');
          }
        }
        put(o.from, o.to, doorH, ceil, wCol);
      }
    }
    if (isHoriz) {
      put(at, len, 0, 0.12, '#ebe5da', false, staticBatch);
      put(at, len, 0.12, ceil, wCol);
    } else {
      put(at, len, 0, 0.11, '#e6e0d4', false, staticBatch);
      put(at, len, 0.11, ceil, wCol);
    }

    if (canFade && wallBatch.idx.length > 0) {
      const mat = new THREE.MeshLambertNodeMaterial({
        vertexColors: true,
        side: THREE.FrontSide,
        transparent: true,
        opacity: 1,
        depthWrite: true,
      });
      const m = finalizeBatch(wallBatch, mat, `house-hwall-${floor}-${foldList.length}`);
      group.add(m);
      const glass = wallGlass.idx.length > 0 ? finalizeBatch(wallGlass, mats.glass, `house-hglass-${floor}-${foldList.length}`) : null;
      if (glass) group.add(glass);
      foldList.push({
        mesh: m,
        glass,
        mat,
        z0: Math.min(pz, qz),
        z1: Math.max(pz, qz),
        x0: Math.min(px, qx),
        x1: Math.max(px, qx),
        isHoriz,
        floor,
        curOpacity: 1,
      });
    }
  }

  // Railings
  if (data.railings && floor === 'upper') {
    for (const r of data.railings) {
      const [px, pz] = r.from;
      const [qx, qz] = r.to;
      const len = Math.hypot(qx - px, qz - pz);
      const rot = -Math.atan2(qz - pz, qx - px);
      for (let i = 0; i <= len; i += 0.16) {
        pushBox(staticBatch, px + ((qx - px) * i) / len, 0.45, pz + ((qz - pz) * i) / len, 0.035, 0.9, 0.035, '#3a2320');
      }
      pushBox(staticBatch, (px + qx) * 0.5, 0.93, (pz + qz) * 0.5, len, 0.07, 0.07, '#3a2320', rot);
    }
  }

  // Measured furniture (`things`) oriented strictly by `docs/house.json` `faces`!
  // Each one is a whole piece: if it stands between the camera and Ella it folds down to the floor (`foldAway`).
  for (const t of data.things) {
    asPiece(t.min, t.max, t.top, () => pushThing(staticBatch, stoneBatch, glowBatch, t));
  }

  // Layered branched Christmas trees (`trees` — NO plain cones!) with warm fairy lights, ornaments & gifts!
  const landingH = HOUSE_DATA.first.stairs.landing.height;
  for (const t of data.trees) {
    const baseY = t.room === 'stairs' ? landingH : 0;
    const push = () => pushBranchedTree(staticBatch, glowBatch, t.at[0], baseY, t.at[1], t.height, t.color);
    // The tree on the landing goes with the landing, so it never hangs in the air.
    const landing = HOUSE_DATA.first.stairs.landing;
    if (t.room === 'stairs') asPiece(landing.min, landing.max, baseY + t.height, push);
    else asPiece([t.at[0] - 0.3, t.at[1] - 0.3], [t.at[0] + 0.3, t.at[1] + 0.3], t.height, push);
  }

  // Carpeted stairs (`docs/house.json`: carpet upstairs & on the stairs!)
  if (floor === 'first') {
    const st = HOUSE_DATA.first.stairs;
    const S = HOUSE_DATA.story;
    const n = st.lower.steps;
    const dz = (st.lower.max[1] - st.lower.min[1]) / n;
    const xm = (st.lower.min[0] + st.lower.max[0]) * 0.5;
    const ww = st.lower.max[0] - st.lower.min[0];
    asPiece(st.lower.min, st.lower.max, st.landing.height, () => {
      for (let i = 0; i < n; i++) {
        const top = (st.landing.height * (i + 1)) / (n + 1);
        pushBox(carpetBatch, xm, top * 0.5, st.lower.max[1] - dz * (i + 0.5), ww, top, dz, '#ffffff');
      }
    });
    const treeTop = Math.max(0, ...data.trees.filter((t) => t.room === 'stairs').map((t) => t.height));
    asPiece(st.landing.min, st.landing.max, st.landing.height + treeTop, () => pushBox(
      carpetBatch,
      (st.landing.min[0] + st.landing.max[0]) * 0.5,
      st.landing.height - 0.1,
      (st.landing.min[1] + st.landing.max[1]) * 0.5,
      ww,
      0.2,
      st.landing.max[1] - st.landing.min[1],
      '#ffffff',
    ));
    const k = st.upper.steps;
    const dx = (st.upper.max[0] - st.upper.min[0]) / k;
    asPiece(st.upper.min, st.upper.max, S, () => {
      for (let i = 0; i < k; i++) {
        const top = st.landing.height + ((S - st.landing.height) * (i + 1)) / k;
        pushBox(carpetBatch, st.upper.max[0] - dx * (i + 0.5), top - 0.15, (st.upper.min[1] + st.upper.max[1]) * 0.5, dx, 0.3, st.upper.max[1] - st.upper.min[1], '#ffffff');
      }
    });
    // Close sky gap under & beside the stairs with solid subfloor + warm plaster bulkhead!
    pushBox(staticBatch, 6.4, -0.025, 4.9, 13.4, 0.04, 10.6, '#d9d0c2');
    asPiece(st.upper.min, st.upper.max, S, () => pushBox(
      staticBatch,
      (st.upper.min[0] + st.upper.max[0]) * 0.5,
      st.landing.height * 0.5,
      (st.upper.min[1] + st.upper.max[1]) * 0.5,
      st.upper.max[0] - st.upper.min[0],
      st.landing.height,
      st.upper.max[1] - st.upper.min[1],
      '#e6dfd4',
    ));
    asPiece(st.landing.min, st.landing.max, st.landing.height + treeTop, () => pushBox(
      staticBatch,
      (st.landing.min[0] + st.landing.max[0]) * 0.5,
      st.landing.height * 0.5,
      (st.landing.min[1] + st.landing.max[1]) * 0.5,
      ww,
      st.landing.height,
      st.landing.max[1] - st.landing.min[1],
      '#e6dfd4',
    ));

    // Outside porch, driveway, herb bed, textured frosty lawns (wide enough that edges never show!), wooden privacy fence & winter pines!
    const out = HOUSE_DATA.outside;
    pushBox(lawnBatch, 6.2, -0.06, 2.0, 68, 0.08, 56.0, '#ffffff');
    pushBox(staticBatch, (out.porch.min[0] + out.porch.max[0]) * 0.5, 0.04, (out.porch.min[1] + out.porch.max[1]) * 0.5, out.porch.max[0] - out.porch.min[0], 0.12, out.porch.max[1] - out.porch.min[1], '#c9c2b6');
    pushBox(staticBatch, (out.driveway.min[0] + out.driveway.max[0]) * 0.5, 0.01, (out.driveway.min[1] + out.driveway.max[1]) * 0.5, out.driveway.max[0] - out.driveway.min[0], 0.04, out.driveway.max[1] - out.driveway.min[1], '#9a9894');
    pushBox(staticBatch, (out.herbs.min[0] + out.herbs.max[0]) * 0.5, out.herbs.height * 0.5, (out.herbs.min[1] + out.herbs.max[1]) * 0.5, out.herbs.max[0] - out.herbs.min[0], out.herbs.height, out.herbs.max[1] - out.herbs.min[1], '#4e6c4e');
    // Backyard wooden privacy fence (posts, top/bottom rails & vertical slats)
    const fz = -9.6;
    pushBox(staticBatch, 6.2, 0.35, fz, 25.0, 0.09, 0.08, '#7a5c44');
    pushBox(staticBatch, 6.2, 1.48, fz, 25.0, 0.09, 0.08, '#7a5c44');
    for (let fx = -6; fx <= 18.4; fx += 0.44) {
      pushBox(staticBatch, fx, 0.90, fz + 0.04, 0.38, 1.80, 0.04, (Math.round(fx * 2) % 2 === 0) ? '#8d6c50' : '#806046');
    }
    for (let pxPost = -6; pxPost <= 18; pxPost += 3.0) {
      pushBox(staticBatch, pxPost, 0.96, fz - 0.02, 0.14, 1.92, 0.14, '#5e4430');
    }
    // Distant winter yard pines behind the fence
    for (const [tx, tz, thT] of [[-2.4, -10.8, 3.6], [3.6, -11.2, 4.1], [11.2, -10.9, 3.8], [15.8, -11.3, 3.5]] as const) {
      pushBranchedTree(staticBatch, glowBatch, tx, 0, tz, thT, '#3c5a46');
    }
    // Front bare ornament tree
    const ft = out.frontTree;
    const trunk = new THREE.CylinderGeometry(0.16, 0.24, ft.height * 0.5, 8);
    _m.makeTranslation(ft.at[0], ft.height * 0.25, ft.at[1]);
    pushGeo(staticBatch, trunk, '#4e3c32', _m);
  }

  if (floor === 'upper') {
    // Solid floor backing under stairwell void so sky never peeks through from upstairs!
    pushBox(staticBatch, 6.4, -0.06, 4.9, 13.6, 0.06, 10.6, '#3a3430');
  }

  group.add(finalizeBatch(staticBatch, mats.solid, `house-static-${floor}`));
  if (carpetBatch.idx.length > 0) group.add(finalizeBatch(carpetBatch, mats.carpet, `house-carpet-${floor}`));
  if (tileBatch.idx.length > 0) group.add(finalizeBatch(tileBatch, mats.tile, `house-tile-${floor}`));
  if (stoneBatch.idx.length > 0) group.add(finalizeBatch(stoneBatch, mats.stone, `house-stone-${floor}`));
  if (lawnBatch.idx.length > 0) group.add(finalizeBatch(lawnBatch, mats.lawn, `house-lawn-${floor}`));
  if (glassBatch.idx.length > 0) group.add(finalizeBatch(glassBatch, mats.glass, `house-glass-${floor}`));
  if (glowBatch.idx.length > 0) group.add(finalizeBatch(glowBatch, mats.glow, `house-glow-${floor}`));
  return group;
}

interface RoomDimVeil {
  id: string;
  floor: HouseFloorId;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  mesh: THREE.Mesh;
}

export class HouseView {
  readonly group = new THREE.Group();
  readonly firstGroup: THREE.Group;
  readonly upperGroup: THREE.Group;
  private readonly foldWalls: FoldingWall[] = [];
  private readonly viewElla = uniform(new THREE.Vector3());
  private readonly viewToCamera = uniform(new THREE.Vector2(0, 1));
  private readonly viewLength = uniform(4.8);
  private readonly viewOpen = uniform(0);
  private readonly dimVeils: RoomDimVeil[] = [];
  private readonly solidMat: THREE.MeshLambertNodeMaterial;
  private readonly carpetMat: THREE.MeshLambertNodeMaterial;
  private readonly tileMat: THREE.MeshLambertNodeMaterial;
  private readonly stoneMat: THREE.MeshLambertNodeMaterial;
  private readonly lawnMat: THREE.MeshLambertNodeMaterial;
  private readonly glowMat: THREE.MeshBasicNodeMaterial;
  private readonly glassMat: THREE.MeshBasicNodeMaterial;
  private readonly dimMat: THREE.MeshBasicNodeMaterial;
  private readonly glowPoolMat: THREE.MeshBasicNodeMaterial;
  private readonly lakeTex: THREE.Texture;
  private readonly glowPoolTex: THREE.Texture;
  private readonly skyTex: ReturnType<typeof createSkyBackdropTexture>;
  private readonly carpetTex: THREE.Texture;
  private readonly tileTex: THREE.Texture;
  private readonly stoneTex: THREE.Texture;
  private readonly lawnTex: THREE.Texture;
  private readonly fridgeMagTex: ReturnType<typeof createFridgeMagnetsTexture>;
  private readonly geckoTvTex: ReturnType<typeof createGeckoTvTexture>;
  private lastLearnedKey = '';
  private lastTvTick = -1;
  private readonly ringMesh: THREE.Mesh;
  private readonly dotGroup = new THREE.Group();
  private activeFloor: HouseFloorId = 'first';
  private timeOfDay: 'morning' | 'evening' = 'morning';

  /**
   * A piece that stands between the camera and Ella, and is tall enough to hide more than her legs, sinks to the
   * floor as a whole. It costs no extra draw and no transparency, and nothing is ever cut open.
   */
  private foldAway(mat: THREE.MeshLambertNodeMaterial | THREE.MeshBasicNodeMaterial) {
    const piece = attribute<'vec4'>('piece', 'vec4');
    const top = attribute<'float'>('pieceTop', 'float');
    const dir = this.viewToCamera;
    const away = piece.xy.sub(this.viewElla.xz);
    const nearEdge = away.dot(dir).sub(dir.x.abs().mul(piece.z)).sub(dir.y.abs().mul(piece.w));
    const sideGap = away.x.mul(dir.y).sub(away.y.mul(dir.x)).abs().sub(dir.y.abs().mul(piece.z)).sub(dir.x.abs().mul(piece.w));
    // The line of sight to her waist rises toward the camera. What stays below it may stand.
    const sight = this.viewElla.y.add(0.75).add(max(nearEdge, 0).mul(0.33));
    const hides = smoothstep(-0.25, 0.05, nearEdge)
      .mul(float(1).sub(smoothstep(this.viewLength.sub(0.2), this.viewLength.add(0.3), nearEdge)))
      .mul(float(1).sub(smoothstep(0.3, 0.6, sideGap)))
      .mul(smoothstep(0, 0.12, top.sub(sight)));
    const stands = varying(clamp(float(1).sub(hides.mul(this.viewOpen)), 0, 1));
    mat.positionNode = vec3(positionGeometry.x, positionGeometry.y.mul(stands), positionGeometry.z);
    mat.maskNode = stands.greaterThan(0.06);
  }

  constructor() {
    this.group.name = 'mo-measured-house';
    this.group.visible = false;

    this.carpetTex = createCarpetTexture();
    this.tileTex = createTileFloorTexture();
    this.stoneTex = createStoneCounterTexture();
    this.lawnTex = createWinterLawnTexture();
    this.lakeTex = createEveningLakePaintingTexture();
    this.glowPoolTex = createWarmGlowPoolTexture();
    this.skyTex = createSkyBackdropTexture();

    // Zero polygonOffset stippling — clean geometric separations eliminate corner shimmer!
    // Whole walls fade out; whole pieces of furniture fold down. Nothing is ever cut open.
    this.solidMat = new THREE.MeshLambertNodeMaterial({ vertexColors: true, side: THREE.FrontSide });
    this.carpetMat = new THREE.MeshLambertNodeMaterial({ map: this.carpetTex, side: THREE.FrontSide });
    this.tileMat = new THREE.MeshLambertNodeMaterial({ map: this.tileTex, side: THREE.FrontSide });
    this.stoneMat = new THREE.MeshLambertNodeMaterial({ map: this.stoneTex, side: THREE.FrontSide });
    this.lawnMat = new THREE.MeshLambertNodeMaterial({ map: this.lawnTex, side: THREE.FrontSide });
    this.glowMat = new THREE.MeshBasicNodeMaterial({ vertexColors: true });
    this.glassMat = new THREE.MeshBasicNodeMaterial({ vertexColors: true, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });
    this.dimMat = new THREE.MeshBasicNodeMaterial({ color: 0x262e3e, transparent: true, opacity: 0.36, side: THREE.DoubleSide, depthWrite: false });
    this.glowPoolMat = new THREE.MeshBasicNodeMaterial({ map: this.glowPoolTex, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false });

    for (const mat of [this.solidMat, this.carpetMat, this.stoneMat, this.glowMat]) this.foldAway(mat);

    const mats = {
      solid: this.solidMat,
      carpet: this.carpetMat,
      tile: this.tileMat,
      stone: this.stoneMat,
      lawn: this.lawnMat,
      glass: this.glassMat,
      glow: this.glowMat,
    };

    // Lights are owned and retuned by `MoRenderer` (reusing the 3 scene lights avoids 3↔5 light shader recompiles).
    this.firstGroup = buildFloorMesh('first', HOUSE_DATA.first, mats, this.foldWalls);
    this.upperGroup = buildFloorMesh('upper', HOUSE_DATA.upper, mats, this.foldWalls);
    this.upperGroup.visible = false;
    this.group.add(this.firstGroup, this.upperGroup);

    // One large black-framed evening lake painting (no people!) hung on the smooth red dining wall.
    const diningRoom = HOUSE_DATA.first.rooms.find((r) => r.id === 'dining');
    if (diningRoom) {
      const maxX = Math.max(...diningRoom.outline.map((p) => p[0]));
      const minZ = Math.min(...diningRoom.outline.map((p) => p[1]));
      const maxZ = Math.max(...diningRoom.outline.map((p) => p[1]));
      const artZ = minZ + (maxZ - minZ) * 0.34;
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 1.08, 1.78),
        new THREE.MeshLambertNodeMaterial({ color: 0x1a181c }),
      );
      frame.position.set(maxX - 0.135, 1.56, artZ);
      const art = new THREE.Mesh(
        new THREE.PlaneGeometry(1.62, 0.94),
        new THREE.MeshBasicNodeMaterial({ map: this.lakeTex }),
      );
      art.position.set(maxX - 0.168, 1.56, artZ);
      art.rotation.y = -Math.PI / 2;
      this.firstGroup.add(frame, art);
    }

    // Soft warm glow pools around the living room fireplace & two bay-window lamps (warm what is around them in Evening!).
    const fp = HOUSE_DATA.first.things.find((th) => th.name.includes('fireplace'));
    if (fp) {
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.0), this.glowPoolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(fp.max[0] + 0.95, 0.024, (fp.min[1] + fp.max[1]) * 0.5);
      this.firstGroup.add(pool);
    }
    for (const lp of HOUSE_DATA.first.things.filter((th) => th.name.startsWith('lamp '))) {
      const pool = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 2.1), this.glowPoolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set((lp.min[0] + lp.max[0]) * 0.5, 0.024, (lp.min[1] + lp.max[1]) * 0.5 + 0.35);
      this.firstGroup.add(pool);
    }

    // Tiny `depthWrite:false` transparent Lambert probe inside camera frustum so WebGPU prewarm compiles the faded-wall pipeline (`compiledAfterStart = 0`).
    const fadeProbe = new THREE.Mesh(
      new THREE.BoxGeometry(0.001, 0.001, 0.001),
      new THREE.MeshLambertNodeMaterial({ vertexColors: true, side: THREE.FrontSide, transparent: true, opacity: 0.2, depthWrite: false }),
    );
    fadeProbe.position.set(0, 1.3, 0);
    fadeProbe.frustumCulled = false;
    fadeProbe.name = 'house-fade-probe';
    this.firstGroup.add(fadeProbe);

    // Winter sky backdrop planes visible outside the bay window, patio door & north/south horizons!
    const skyMat = new THREE.MeshBasicNodeMaterial({ map: this.skyTex.texture, side: THREE.DoubleSide });
    const skyN = new THREE.Mesh(new THREE.PlaneGeometry(48, 16), skyMat);
    skyN.position.set(6.2, 6.2, -13.0);
    const skyS = new THREE.Mesh(new THREE.PlaneGeometry(48, 16), skyMat);
    skyS.position.set(6.2, 6.2, 22.0);
    this.firstGroup.add(skyN, skyS);

    // Dynamic magnetic **letters** on the fridge front (`faces: "back"` = window side `-z`!)
    this.fridgeMagTex = createFridgeMagnetsTexture();
    const fridgeThing = HOUSE_DATA.first.things.find((th) => th.name === 'fridge');
    if (fridgeThing) {
      const fw = fridgeThing.max[0] - fridgeThing.min[0];
      const fh = fridgeThing.top - fridgeThing.base;
      const magMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(fw * 0.96, fh * 0.96),
        new THREE.MeshBasicNodeMaterial({ map: this.fridgeMagTex.texture }),
      );
      magMesh.position.set((fridgeThing.min[0] + fridgeThing.max[0]) * 0.5, fridgeThing.base + fh * 0.5, fridgeThing.min[1] - 0.015);
      magMesh.rotation.y = Math.PI;
      this.firstGroup.add(magMesh);
    }

    // Animated soft gecko family CanvasTexture on the living room TV screen (`faces: "back"` = `-z`!)
    this.geckoTvTex = createGeckoTvTexture();
    const tvThing = HOUSE_DATA.first.things.find((th) => th.room === 'living' && th.name === 'television');
    if (tvThing) {
      const tw = tvThing.max[0] - tvThing.min[0];
      const thH = tvThing.top - tvThing.base;
      const tvMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(tw * 0.90, thH * 0.84),
        new THREE.MeshBasicNodeMaterial({ map: this.geckoTvTex.texture }),
      );
      tvMesh.position.set((tvThing.min[0] + tvThing.max[0]) * 0.5, tvThing.base + thH * 0.52, tvThing.min[1] - 0.015);
      tvMesh.rotation.y = Math.PI;
      this.firstGroup.add(tvMesh);
    }

    // Per-room dim veils so ONLY the room Ella stands in shines at full brightness!
    for (const [fId, fData] of [['first', HOUSE_DATA.first], ['upper', HOUSE_DATA.upper]] as const) {
      const targetParent = fId === 'first' ? this.firstGroup : this.upperGroup;
      for (const r of fData.rooms) {
        const xs = r.outline.map((p) => p[0]);
        const zs = r.outline.map((p) => p[1]);
        const minX = Math.min(...xs), maxX = Math.max(...xs);
        const minZ = Math.min(...zs), maxZ = Math.max(...zs);
        const shape = new THREE.Shape(r.outline.map((p) => new THREE.Vector2(p[0], -p[1])));
        const vGeo = new THREE.ShapeGeometry(shape);
        vGeo.rotateX(-Math.PI / 2);
        const mesh = new THREE.Mesh(vGeo, this.dimMat);
        mesh.position.y = 0.035;
        targetParent.add(mesh);
        this.dimVeils.push({ id: r.id, floor: fId, minX, maxX, minZ, maxZ, mesh });
      }
    }

    // Subtle soft gold glow ring under nearest interactive object
    this.ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.44, 32),
      new THREE.MeshBasicNodeMaterial({ color: 0xf4c44e, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.ringMesh.rotation.x = -Math.PI / 2;
    this.ringMesh.visible = false;
    this.group.add(this.ringMesh);

    // Single InstancedMesh of tiny warm gold indicator pips above interactive spots
    const pipGeo = new THREE.OctahedronGeometry(0.085);
    const pipMat = new THREE.MeshBasicNodeMaterial({ color: 0xf6cf68 });
    const pipCount = HOUSE_INTERACTIVES.length;
    const pipIM = new THREE.InstancedMesh(pipGeo, pipMat, pipCount);
    pipIM.name = 'house-interact-pips';
    this.dotGroup.add(pipIM);
    this.dotGroup.userData.pipIM = pipIM;
    this.group.add(this.dotGroup);
  }

  setVisible(v: boolean) {
    this.group.visible = v;
  }

  setTimeOfDay(mode: 'morning' | 'evening') {
    if (this.timeOfDay === mode) return;
    this.timeOfDay = mode;
    this.skyTex.draw(mode);
    this.dimMat.color.setHex(mode === 'evening' ? 0x0e1424 : 0x262e3e);
    this.dimMat.opacity = mode === 'evening' ? 0.44 : 0.32;
    this.glassMat.color.setHex(mode === 'evening' ? 0x9abbe4 : 0xffffff);
    this.glassMat.opacity = mode === 'evening' ? 0.42 : 0.30;
    this.glowPoolMat.opacity = mode === 'evening' ? 0.78 : 0.16;
  }

  getTimeOfDay(): 'morning' | 'evening' {
    return this.timeOfDay;
  }

  updateFridgeMagnets(learnedWords: readonly string[]) {
    const key = learnedWords.join(',');
    if (key === this.lastLearnedKey) return;
    this.lastLearnedKey = key;
    this.fridgeMagTex.draw(learnedWords);
  }

  sync(ellaX: number, ellaY: number, ellaZ: number, floor: HouseFloorId, nearestX: number | null, nearestZ: number | null, elapsed: number, dt: number, camZ = ellaZ + 6.4) {
    this.activeFloor = floor;
    this.firstGroup.visible = floor === 'first';
    this.upperGroup.visible = floor === 'upper';
    // Animate gecko family on the living room TV smoothly at ~12 Hz (cheap on phone!).
    const tvStep = Math.floor(elapsed * 12);
    if (floor === 'first' && tvStep !== this.lastTvTick) {
      this.lastTvTick = tvStep;
      this.geckoTvTex.draw(elapsed);
    }

    // Only the room Ella currently stands in renders at full brightness; other rooms softly dim!
    for (const v of this.dimVeils) {
      if (v.floor !== floor) { v.mesh.visible = false; continue; }
      const inside = ellaX >= v.minX && ellaX <= v.maxX && ellaZ >= v.minZ && ellaZ <= v.maxZ;
      v.mesh.visible = !inside;
    }

    // Softly fade horizontal & vertical partition walls sitting strictly between camera and Ella (zero stray posts!).
    const minCZ = Math.min(ellaZ, camZ);
    const maxCZ = Math.max(ellaZ, camZ);
    for (const fw of this.foldWalls) {
      if (fw.floor !== floor) continue;
      let shouldFade = false;
      if (fw.isHoriz) {
        const zMid = (fw.z0 + fw.z1) * 0.5;
        const inSpan = ellaX > fw.x0 - 1.2 && ellaX < fw.x1 + 1.2;
        shouldFade = inSpan && zMid > minCZ + 0.15 && zMid < maxCZ - 0.15;
      } else {
        const xMid = (fw.x0 + fw.x1) * 0.5;
        const nearX = Math.abs(xMid - ellaX) < 1.8;
        const inZ = fw.z1 > minCZ + 0.3 && fw.z0 < maxCZ - 0.15 && fw.z1 > ellaZ + 0.15;
        shouldFade = nearX && inZ;
      }
      const target = shouldFade ? 0.0 : 1.0;
      fw.curOpacity += (target - fw.curOpacity) * (dt === 0 ? 1 : Math.min(1, dt * 10));
      fw.mat.opacity = fw.curOpacity;
      fw.mat.depthWrite = true;
      fw.mesh.visible = fw.curOpacity > 0.03;
      if (fw.glass) fw.glass.visible = fw.curOpacity > 0.5;
    }

    if (nearestX !== null && nearestZ !== null) {
      this.ringMesh.visible = true;
      this.ringMesh.position.set(nearestX, ellaY * 0 + 0.04, nearestZ);
      const pulse = 1 + Math.sin(elapsed * 4.5) * 0.08;
      this.ringMesh.scale.setScalar(pulse);
    } else {
      this.ringMesh.visible = false;
    }

    const pipIM = this.dotGroup.userData.pipIM as THREE.InstancedMesh;
    const dummy = new THREE.Object3D();
    for (let i = 0; i < HOUSE_INTERACTIVES.length; i++) {
      const it = HOUSE_INTERACTIVES[i];
      if (it.floor !== floor) {
        dummy.position.set(0, -100, 0);
        dummy.scale.setScalar(0.001);
      } else {
        dummy.position.set(it.x, 1.32 + Math.sin(elapsed * 2.6 + i) * 0.05, it.z);
        dummy.scale.setScalar(1);
      }
      dummy.rotation.y = elapsed * 1.4 + i * 0.4;
      dummy.updateMatrix();
      pipIM.setMatrixAt(i, dummy.matrix);
    }
    pipIM.instanceMatrix.needsUpdate = true;
  }

  /** Where Ella stands and where the camera is. Pieces between the two fold away (`foldAway`). */
  setView(ellaX: number, ellaY: number, ellaZ: number, camX: number, camZ: number, open: boolean) {
    this.viewElla.value.set(ellaX, ellaY, ellaZ);
    const vx = camX - ellaX;
    const vz = camZ - ellaZ;
    const vLen = Math.hypot(vx, vz) || 1;
    const dx = vx / vLen;
    const dz = vz / vLen;
    this.viewToCamera.value.set(dx, dz);
    this.viewLength.value = vLen;
    this.viewOpen.value = open ? 1 : 0;
  }

  get floor(): HouseFloorId {
    return this.activeFloor;
  }

  dispose() {
    this.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        (o as THREE.Mesh).geometry.dispose();
      }
    });
    this.solidMat.dispose();
    this.carpetMat.dispose();
    this.tileMat.dispose();
    this.stoneMat.dispose();
    this.lawnMat.dispose();
    this.glowMat.dispose();
    this.glassMat.dispose();
    this.dimMat.dispose();
    this.glowPoolMat.dispose();
    for (const fw of this.foldWalls) fw.mat.dispose();
    this.carpetTex.dispose();
    this.tileTex.dispose();
    this.stoneTex.dispose();
    this.lawnTex.dispose();
    this.lakeTex.dispose();
    this.glowPoolTex.dispose();
    this.skyTex.texture.dispose();
    this.fridgeMagTex.texture.dispose();
    this.geckoTvTex.texture.dispose();
  }
}
