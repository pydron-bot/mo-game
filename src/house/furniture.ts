/**
 * Sculpted house furniture, layered evergreen trees, and build-time ambient occlusion
 * (`src/house/furniture.ts`, Job 224).
 *
 * Strictly anchored to `docs/house.json` coordinates & `faces` — zero invented text,
 * zero brands, zero dynamic lights. Every foldable piece tags `piece`/`pieceTop` via
 * `asPiece` so baked self-AO folds away cleanly with the piece.
 *
 * Commit 1 upgrades Living Room, Ella's Room, Kitchen, Christmas trees (all rooms),
 * dollhouse wall-top caps, and build-time vertex AO across both floors.
 */
import * as THREE from 'three/webgpu';
import type { HouseFloorData, HouseThing } from './data';
import { faceDir, normalizeFaces } from './faces';
import { pushExtraRoomThing } from './furnitureRooms';

export interface GeoBatch {
  pos: number[];
  norm: number[];
  col: number[];
  uv: number[];
  idx: number[];
  /** Whole piece bounding box for vertex-shader `foldAway`: cx, cz, hx, hz. */
  piece: number[];
  /** Piece height; zero means it never folds away. */
  pieceTop: number[];
}

export function newBatch(): GeoBatch {
  return { pos: [], norm: [], col: [], uv: [], idx: [], piece: [], pieceTop: [] };
}

/** Active piece tag. Everything pushed inside `asPiece` folds down together. */
export const currentPiece = { cx: 0, cz: 0, hx: 0, hz: 0, top: 0 };

export function asPiece(min: readonly number[], max: readonly number[], top: number, push: () => void) {
  Object.assign(currentPiece, {
    cx: (min[0] + max[0]) * 0.5,
    cz: (min[1] + max[1]) * 0.5,
    hx: (max[0] - min[0]) * 0.5,
    hz: (max[1] - min[1]) * 0.5,
    top,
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
const _nMat = new THREE.Matrix3();

export function pushGeo(batch: GeoBatch, geo: THREE.BufferGeometry, colorHex: string, mat4?: THREE.Matrix4) {
  _c.set(colorHex);
  const pAttr = geo.getAttribute('position') as THREE.BufferAttribute;
  const nAttr = geo.getAttribute('normal') as THREE.BufferAttribute;
  const uvAttr = geo.getAttribute('uv') as THREE.BufferAttribute | undefined;
  const index = geo.getIndex();
  const base = batch.pos.length / 3;
  if (mat4) _nMat.getNormalMatrix(mat4);
  for (let i = 0; i < pAttr.count; i++) {
    _p.fromBufferAttribute(pAttr, i);
    _n.fromBufferAttribute(nAttr, i);
    if (mat4) {
      _p.applyMatrix4(mat4);
      _n.applyMatrix3(_nMat).normalize();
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

export function pushBox(
  batch: GeoBatch,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  colorHex: string,
  rotY = 0,
) {
  const geo = new THREE.BoxGeometry(sx, sy, sz);
  _q.setFromAxisAngle(_yAxis, rotY);
  _m.compose(_p.set(x, y, z), _q, _s.set(1, 1, 1));
  pushGeo(batch, geo, colorHex, _m);
}

/**
 * Compact 24-vertex, 44-triangle indexed smooth-bevelled box (37× fewer vertices than
 * `RoundedBoxGeometry(seg=2)` while keeping soft rounded Lambert edge shading!).
 */
function makeBevelBoxGeometry(sx: number, sy: number, sz: number, radius: number): THREE.BufferGeometry {
  const hx = sx * 0.5;
  const hy = sy * 0.5;
  const hz = sz * 0.5;
  const r = Math.max(0.002, Math.min(radius, Math.min(sx, sy, sz) * 0.42));
  const ix = Math.max(0, hx - r);
  const iy = Math.max(0, hy - r);
  const iz = Math.max(0, hz - r);

  // 24 shared vertices: for each octant (a,b,c in {-1,+1}), 3 vertices lying on X, Y, Z faces.
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  const vid = (a: number, b: number, c: number, axis: 0 | 1 | 2) =>
    ((a > 0 ? 4 : 0) + (b > 0 ? 2 : 0) + (c > 0 ? 1 : 0)) * 3 + axis;

  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) {
    const pts: Array<[number, number, number]> = [
      [a * hx, b * iy, c * iz],
      [a * ix, b * hy, c * iz],
      [a * ix, b * iy, c * hz],
    ];
    for (const [px, py, pz] of pts) {
      pos.push(px, py, pz);
      const dx = px - a * ix;
      const dy = py - b * iy;
      const dz = pz - c * iz;
      const l = Math.hypot(dx, dy, dz) || 1;
      norm.push(dx / l, dy / l, dz / l);
      uv.push(px + hx, pz + hz);
    }
  }

  const idx: number[] = [];
  const quad = (v0: number, v1: number, v2: number, v3: number) => {
    idx.push(v0, v1, v2, v0, v2, v3);
  };
  // Winding helper: ensure triangle normal points along (ox, oy, oz).
  const pushOrientedQuad = (v0: number, v1: number, v2: number, v3: number, ox: number, oy: number, oz: number) => {
    const ax = pos[v1 * 3] - pos[v0 * 3];
    const ay = pos[v1 * 3 + 1] - pos[v0 * 3 + 1];
    const az = pos[v1 * 3 + 2] - pos[v0 * 3 + 2];
    const bx = pos[v2 * 3] - pos[v0 * 3];
    const by = pos[v2 * 3 + 1] - pos[v0 * 3 + 1];
    const bz = pos[v2 * 3 + 2] - pos[v0 * 3 + 2];
    const dot = (ay * bz - az * by) * ox + (az * bx - ax * bz) * oy + (ax * by - ay * bx) * oz;
    if (dot >= 0) quad(v0, v1, v2, v3);
    else quad(v0, v3, v2, v1);
  };
  const pushOrientedTri = (v0: number, v1: number, v2: number, ox: number, oy: number, oz: number) => {
    const ax = pos[v1 * 3] - pos[v0 * 3];
    const ay = pos[v1 * 3 + 1] - pos[v0 * 3 + 1];
    const az = pos[v1 * 3 + 2] - pos[v0 * 3 + 2];
    const bx = pos[v2 * 3] - pos[v0 * 3];
    const by = pos[v2 * 3 + 1] - pos[v0 * 3 + 1];
    const bz = pos[v2 * 3 + 2] - pos[v0 * 3 + 2];
    const dot = (ay * bz - az * by) * ox + (az * bx - ax * bz) * oy + (ax * by - ay * bx) * oz;
    if (dot >= 0) idx.push(v0, v1, v2);
    else idx.push(v0, v2, v1);
  };

  // 6 flat faces
  for (const s of [-1, 1]) {
    pushOrientedQuad(vid(s, -1, -1, 0), vid(s, -1, 1, 0), vid(s, 1, 1, 0), vid(s, 1, -1, 0), s, 0, 0);
    pushOrientedQuad(vid(-1, s, -1, 1), vid(1, s, -1, 1), vid(1, s, 1, 1), vid(-1, s, 1, 1), 0, s, 0);
    pushOrientedQuad(vid(-1, -1, s, 2), vid(1, -1, s, 2), vid(1, 1, s, 2), vid(-1, 1, s, 2), 0, 0, s);
  }
  // 12 bevelled edge strips
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    pushOrientedQuad(vid(a, b, -1, 0), vid(a, b, 1, 0), vid(a, b, 1, 1), vid(a, b, -1, 1), a, b, 0);
    pushOrientedQuad(vid(a, -1, b, 0), vid(a, 1, b, 0), vid(a, 1, b, 2), vid(a, -1, b, 2), a, 0, b);
    pushOrientedQuad(vid(-1, a, b, 1), vid(1, a, b, 1), vid(1, a, b, 2), vid(-1, a, b, 2), 0, a, b);
  }
  // 8 bevelled corner triangles
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) {
    pushOrientedTri(vid(a, b, c, 0), vid(a, b, c, 1), vid(a, b, c, 2), a, b, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}

export function pushRoundedBox(
  batch: GeoBatch,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  radius: number,
  colorHex: string,
  rotY = 0,
  _segments = 1,
  rotX = 0,
  rotZ = 0,
) {
  const geo = makeBevelBoxGeometry(sx, sy, sz, radius);
  _q.setFromEuler(new THREE.Euler(rotX, rotY, rotZ));
  _m.compose(_p.set(x, y, z), _q, _s.set(1, 1, 1));
  pushGeo(batch, geo, colorHex, _m);
  _q.identity();
}

export function pushCyl(
  batch: GeoBatch,
  x: number,
  y: number,
  z: number,
  rTop: number,
  rBot: number,
  h: number,
  colorHex: string,
  radialSegments = 10,
  rotX = 0,
  rotY = 0,
  rotZ = 0,
) {
  const geo = new THREE.CylinderGeometry(rTop, rBot, h, radialSegments);
  _q.setFromEuler(new THREE.Euler(rotX, rotY, rotZ));
  _m.compose(_p.set(x, y, z), _q, _s.set(1, 1, 1));
  pushGeo(batch, geo, colorHex, _m);
  _q.identity();
}

/** Flush face panel oriented strictly by `docs/house.json` `faces`. */
export function pushFacePanel(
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
  rounded = 0,
) {
  const cx = (t.min[0] + t.max[0]) * 0.5;
  const cz = (t.min[1] + t.max[1]) * 0.5;
  const sx = t.max[0] - t.min[0];
  const sz = t.max[1] - t.min[1];
  const dir = faceDir(side);
  const px = side === 'left' || side === 'right' ? cx + dir.dx * (sx * 0.5 + outset) : cx + uOffset;
  const pz = side === 'front' || side === 'back' ? cz + dir.dz * (sz * 0.5 + outset) : cz + uOffset;
  const boxW = side === 'left' || side === 'right' ? depth : width;
  const boxD = side === 'left' || side === 'right' ? width : depth;
  if (rounded > 0) pushRoundedBox(batch, px, yCenter, pz, boxW, height, boxD, rounded, col, 0, 1);
  else pushBox(batch, px, yCenter, pz, boxW, height, boxD, col);
}

/** Builds a dark recessed drawer or cabinet door panel with subtle gap border and brass/gold pull. */
export function pushShakerDoor(
  batch: GeoBatch,
  t: HouseThing,
  side: 'front' | 'back' | 'left' | 'right',
  u: number,
  yCenter: number,
  w: number,
  h: number,
  frameCol: string,
  insetCol: string,
  gapCol: string,
  handleCol: string,
  handleKind: 'knob' | 'vbar' | 'hbar',
  handleOffsetU = 0,
  handleOffsetY = 0,
) {
  pushFacePanel(batch, t, side, u, yCenter, w, h, 0.012, gapCol, 0.004);
  pushFacePanel(batch, t, side, u, yCenter, w - 0.022, h - 0.022, 0.018, frameCol, 0.010, 0.008);
  if (w > 0.14 && h > 0.12) {
    pushFacePanel(batch, t, side, u, yCenter, w - 0.075, h - 0.075, 0.012, insetCol, 0.015);
  }
  if (handleKind === 'knob') {
    pushFacePanel(batch, t, side, u + handleOffsetU, yCenter + handleOffsetY, 0.026, 0.026, 0.026, handleCol, 0.025, 0.008);
  } else if (handleKind === 'vbar') {
    pushFacePanel(batch, t, side, u + handleOffsetU, yCenter + handleOffsetY, 0.018, 0.095, 0.026, handleCol, 0.026, 0.006);
  } else {
    pushFacePanel(batch, t, side, u + handleOffsetU, yCenter + handleOffsetY, 0.095, 0.018, 0.026, handleCol, 0.026, 0.006);
  }
}

/** Child-sized (~1.0 m across) fluffy pastel rainbow dumpling — 2 arms, 2 legs, NOT an octopus! */
function pushRainbowDumpling(batch: GeoBatch, t: HouseThing) {
  const cx = (t.min[0] + t.max[0]) * 0.5;
  const cz = (t.min[1] + t.max[1]) * 0.5;
  const face = normalizeFaces(t.faces)[0] ?? 'front';
  const dir = faceDir(face);
  const tx = -dir.dz;
  const tz = dir.dx;
  const baseY = t.base;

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

  for (const side of [-1, 1]) {
    const arm = new THREE.CapsuleGeometry(0.088, 0.38, 6, 10);
    _q.setFromEuler(new THREE.Euler(0.65, 0, side * -0.35));
    _m.compose(_p.set(cx + tx * side * 0.49 + dir.dx * 0.14, baseY + 0.36, cz + tz * side * 0.49 + dir.dz * 0.14), _q, _s);
    pushGeo(batch, arm, side < 0 ? '#ffd2a8' : '#b8dcfa', _m);
  }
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
    pushRoundedBox(batch, cx + tx * side * 0.14 + dir.dx * 0.44, baseY + 0.56, cz + tz * side * 0.14 + dir.dz * 0.44, 0.048, 0.058, 0.030, 0.012, '#2b1e24', 0, 1);
    pushRoundedBox(batch, cx + tx * side * 0.22 + dir.dx * 0.42, baseY + 0.48, cz + tz * side * 0.22 + dir.dz * 0.42, 0.072, 0.038, 0.025, 0.012, '#f28eb0', 0, 1);
  }
  pushRoundedBox(batch, cx + dir.dx * 0.455, baseY + 0.48, cz + dir.dz * 0.455, 0.088, 0.026, 0.024, 0.010, '#8c4c5c', 0, 1);
}

/**
 * Rich layered evergreen Christmas tree with fine drooping multi-fork branch sprays
 * (NO flat boards and NO solid cones!). Preserves exact `docs/house.json` positions & colors.
 */
export function pushBranchedTree(
  batch: GeoBatch,
  glowBatch: GeoBatch,
  x: number,
  baseY: number,
  z: number,
  height: number,
  tintHex: string,
) {
  const ornCols = ['#f4c44e', '#e55c8a', '#59a8e8', '#d94838', '#f5f0e8'];
  const baseCol = new THREE.Color(tintHex);
  const darkCol = baseCol.clone().offsetHSL(0, 0.02, -0.09).getStyle();
  const midCol = baseCol.clone().getStyle();
  const tipCol = baseCol.clone().offsetHSL(0, -0.03, 0.075).getStyle();

  // Sturdy wooden tree stand & tapered trunk
  pushCyl(batch, x, baseY + 0.03, z, 0.20, 0.23, 0.06, '#3b2c24', 10);
  pushCyl(batch, x, baseY + height * 0.16, z, 0.048, 0.088, height * 0.32, '#4d3626', 8);

  // 8 staggered whorls of drooping feathery needle fronds (central stem + 2 angled drooping side twigs)
  const tiers = 8;
  for (let tier = 0; tier < tiers; tier++) {
    const f = tier / (tiers - 1);
    const y = baseY + height * (0.17 + f * 0.74);
    const reach = height * 0.31 * Math.pow(1 - f * 0.78, 0.92) + 0.055;
    const branches = tier < 2 ? 11 : tier < 5 ? 9 : tier < 7 ? 7 : 5;
    const frondCol = tier % 2 === 0 ? midCol : darkCol;

    for (let b = 0; b < branches; b++) {
      const a = (b / branches) * Math.PI * 2 + tier * 0.43 + (b % 2) * 0.09;
      const ca = Math.cos(a), sa = Math.sin(a);
      const droop = 0.38 + (1 - f) * 0.16;
      const rVar = reach * (0.88 + ((b * 17 + tier * 13) % 5) * 0.055);
      const wBase = 0.072 * (1 - f * 0.42) + 0.02;

      // Primary drooping needle spray: +Y tip rotates outward & DOWNWARD (`-Math.PI * 0.5 - droop`)!
      const spray = new THREE.CylinderGeometry(0.012, wBase * 1.24, rVar * 0.94, 4, 1, true);
      _q.setFromEuler(new THREE.Euler(0, -a, -(Math.PI * 0.5 + droop)));
      _m.compose(
        _p.set(x + ca * rVar * 0.44, y - rVar * 0.14, z + sa * rVar * 0.44),
        _q,
        _s.set(0.42, 1.0, 1.22),
      );
      pushGeo(batch, spray, frondCol, _m);

      // Two feathered side twig sprays fanning outward & gently downward for soft layered silhouette!
      if (tier < 7) {
        for (const side of [-1, 1]) {
          const saAngle = a + side * 0.40;
          const tLen = rVar * 0.58;
          const twig = new THREE.CylinderGeometry(0.008, wBase * 0.90, tLen, 4, 1, true);
          _q.setFromEuler(new THREE.Euler(side * 0.12, -saAngle, -(Math.PI * 0.5 + droop + 0.08)));
          _m.compose(
            _p.set(
              x + ca * rVar * 0.40 + Math.cos(saAngle) * tLen * 0.34,
              y - rVar * 0.19,
              z + sa * rVar * 0.40 + Math.sin(saAngle) * tLen * 0.34,
            ),
            _q,
            _s.set(0.38, 1.0, 1.15),
          );
          pushGeo(batch, twig, b % 2 === 0 ? tipCol : midCol, _m);
        }
      }

      // Warm fairy lights & ornaments tucked naturally along outer drooping tips
      if ((b + tier) % 2 === 0) {
        const bulb = new THREE.SphereGeometry(0.022, 5, 4);
        _m.makeTranslation(x + ca * rVar * 0.74, y - rVar * 0.25, z + sa * rVar * 0.74);
        pushGeo(glowBatch, bulb, '#ffe492', _m);
      } else if (tier < 6) {
        const orn = new THREE.SphereGeometry(0.032, 6, 5);
        _m.makeTranslation(x + ca * rVar * 0.68, y - rVar * 0.28, z + sa * rVar * 0.68);
        pushGeo(batch, orn, ornCols[(tier + b) % ornCols.length], _m);
      }
    }
  }
  _q.identity();
  _s.set(1, 1, 1);

  // Soft wispy crown tip + glowing gold star
  const tip = new THREE.ConeGeometry(0.055, height * 0.14, 6);
  _m.makeTranslation(x, baseY + height * 0.92, z);
  pushGeo(batch, tip, tipCol, _m);
  const star = new THREE.OctahedronGeometry(0.078);
  _m.makeTranslation(x, baseY + height * 1.01, z);
  pushGeo(glowBatch, star, '#ffe078', _m);

  // Two soft-edged wrapped gift boxes with crossed ribbon & bow beneath the lower boughs
  for (const [gx, gz, gw, gh, col, rib] of [
    [-0.24, 0.22, 0.23, 0.15, '#c93a32', '#f4c852'],
    [0.24, 0.18, 0.19, 0.19, '#3a6ba8', '#faf2e6'],
  ] as const) {
    pushRoundedBox(batch, x + gx, baseY + gh * 0.5, z + gz, gw, gh, gw * 0.88, 0.014, col, 0.18, 1);
    pushBox(batch, x + gx, baseY + gh * 0.5 + 0.004, z + gz, 0.028, gh + 0.012, gw * 0.90, rib, 0.18);
    pushBox(batch, x + gx, baseY + gh * 0.5 + 0.004, z + gz, gw + 0.012, gh + 0.012, 0.028, rib, 0.18);
    pushRoundedBox(batch, x + gx, baseY + gh + 0.018, z + gz, 0.068, 0.032, 0.042, 0.012, rib, 0.18, 1);
  }
}

/** Delicate evergreen (or gold!) wreath with optional hanging red ribbon & bow. */
export function pushWreath(
  batch: GeoBatch,
  x: number,
  y: number,
  z: number,
  radius: number,
  rotY: number,
  gold = false,
  ribbonTopY: number | null = null,
) {
  const ringCol = gold ? '#cfa844' : '#356f3f';
  const hiCol = gold ? '#f0cf72' : '#4f9254';
  const bowCol = gold ? '#e2be58' : '#cc332a';
  const nx = Math.sin(rotY);
  const nz = Math.cos(rotY);

  if (ribbonTopY !== null && ribbonTopY > y + radius * 0.5) {
    const rLen = ribbonTopY - (y + radius * 0.6);
    pushBox(batch, x - nx * 0.008, y + radius * 0.6 + rLen * 0.5, z - nz * 0.008, radius * 0.16, rLen, radius * 0.06, '#b82428', rotY);
  }

  const ring = new THREE.TorusGeometry(radius, radius * 0.21, 6, 14);
  _q.setFromAxisAngle(_yAxis, rotY);
  _m.compose(_p.set(x, y, z), _q, _s.set(1, 1, 1));
  pushGeo(batch, ring, ringCol, _m);
  const inner = new THREE.TorusGeometry(radius * 0.94, radius * 0.11, 5, 12);
  pushGeo(batch, inner, hiCol, _m);
  pushRoundedBox(batch, x + nx * radius * 0.22, y - radius * 0.96, z + nz * radius * 0.22, radius * 0.56, radius * 0.30, radius * 0.22, 0.010, bowCol, rotY, 1);
  for (const s of [-1, 1]) {
    pushBox(batch, x + nx * radius * 0.22 + nz * s * radius * 0.14, y - radius * 1.24, z + nz * radius * 0.22 - nx * s * radius * 0.14, radius * 0.14, radius * 0.34, radius * 0.08, gold ? '#c99f3c' : '#b82822', rotY);
  }
  _q.identity();
}

/** Lush scalloped green garland with red berries draped from (x0,y,z0) to (x1,y,z1). */
export function pushGarland(
  batch: GeoBatch,
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y: number,
  sag = 0.06,
  bigRedBowAtCenter = false,
) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const steps = Math.max(4, Math.round(len / 0.18));
  const rotY = -Math.atan2(z1 - z0, x1 - x0);
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const gx = x0 + (x1 - x0) * f;
    const gz = z0 + (z1 - z0) * f;
    const swag = Math.abs(Math.sin(f * Math.PI * Math.max(1, Math.round(len / 0.9)))) * sag;
    const gy = y - swag;
    const tuft = new THREE.SphereGeometry(0.062 + (i % 2) * 0.014, 7, 5);
    _m.compose(_p.set(gx, gy, gz), _q.identity(), _s.set(1.25, 0.85, 0.95));
    pushGeo(batch, tuft, i % 2 === 0 ? '#2f6a3a' : '#3f7f48', _m);
    if (i % 2 === 0) {
      const berry = new THREE.SphereGeometry(0.020, 5, 4);
      _m.makeTranslation(gx, gy + 0.015, gz + 0.048);
      pushGeo(batch, berry, '#c82428', _m);
    }
  }
  _s.set(1, 1, 1);
  if (bigRedBowAtCenter) {
    const mx = (x0 + x1) * 0.5;
    const mz = (z0 + z1) * 0.5 + 0.065;
    pushRoundedBox(batch, mx, y - 0.02, mz, 0.09, 0.09, 0.06, 0.02, '#8d1620', rotY, 1);
    for (const s of [-1, 1]) {
      pushRoundedBox(batch, mx + Math.cos(rotY) * s * 0.13, y, mz - Math.sin(rotY) * s * 0.13, 0.17, 0.11, 0.055, 0.022, '#9e1b24', rotY, 1, 0, s * -0.18);
      pushBox(batch, mx + Math.cos(rotY) * s * 0.06, y - 0.19, mz - Math.sin(rotY) * s * 0.06, 0.065, 0.28, 0.022, '#82141d', rotY);
    }
  }
}

/** Layered white & gold paper rosette flower (for Ella's smooth gold east wall). */
export function pushPaperFlower(batch: GeoBatch, x: number, y: number, z: number, radius: number, primaryHex: string, centerHex: string, rotY: number) {
  const nx = Math.sin(rotY);
  const nz = Math.cos(rotY);
  const shade = `#${new THREE.Color(primaryHex).multiplyScalar(0.72).getHexString()}`;
  // Three rings of separate pointed petals, each ring smaller, turned and closer to the room than the one behind it.
  for (const [count, reach, size, lift, turn, col] of [
    [8, 0.62, 0.40, 0, 0, shade],
    [7, 0.42, 0.34, 0.16, 0.4, primaryHex],
    [5, 0.20, 0.24, 0.30, 0.2, shade],
  ] as const) {
    for (let i = 0; i < count; i++) {
      const a = turn + (i / count) * Math.PI * 2;
      const petal = new THREE.OctahedronGeometry(radius * size, 1);
      _q.setFromEuler(new THREE.Euler(0, rotY, a, 'YXZ'));
      const u = Math.cos(a) * radius * reach;
      _m.compose(
        _p.set(x + nz * u + nx * radius * lift, y + Math.sin(a) * radius * reach, z - nx * u + nz * radius * lift),
        _q,
        _s.set(1, 0.62, 0.3),
      );
      pushGeo(batch, petal, col, _m);
    }
  }
  _q.setFromAxisAngle(_yAxis, rotY);
  _m.compose(_p.set(x + nx * radius * 0.4, y, z + nz * radius * 0.4), _q, _s.set(1, 1, 0.6));
  pushGeo(batch, new THREE.SphereGeometry(radius * 0.13, 7, 5), centerHex, _m);
  _q.identity();
}

/** Small plush toy creature (exported so wall shelves inside `renderer.ts` can place plushies on fading walls!). */
export function pushPlush(
  batch: GeoBatch,
  x: number,
  y: number,
  z: number,
  r: number,
  bodyCol: string,
  earKind: 'bear' | 'bunny' | 'round',
  rotY: number,
) {
  const body = new THREE.SphereGeometry(r, 10, 8);
  _q.setFromAxisAngle(_yAxis, rotY);
  _m.compose(_p.set(x, y, z), _q, _s.set(1.0, 0.88, 0.96));
  pushGeo(batch, body, bodyCol, _m);
  const head = new THREE.SphereGeometry(r * 0.72, 10, 8);
  _m.compose(_p.set(x, y + r * 0.92, z), _q, _s.set(1.0, 0.92, 0.94));
  pushGeo(batch, head, bodyCol, _m);
  const fx = Math.sin(rotY), fz = Math.cos(rotY);
  const rx = Math.cos(rotY), rz = -Math.sin(rotY);
  if (earKind === 'bear') {
    for (const s of [-1, 1]) {
      const ear = new THREE.SphereGeometry(r * 0.25, 7, 6);
      _m.makeTranslation(x + rx * s * r * 0.48, y + r * 1.48, z + rz * s * r * 0.48);
      pushGeo(batch, ear, bodyCol, _m);
    }
  } else if (earKind === 'bunny') {
    for (const s of [-1, 1]) {
      const ear = new THREE.CapsuleGeometry(r * 0.14, r * 0.56, 4, 6);
      _q.setFromEuler(new THREE.Euler(0.18, rotY, s * -0.22));
      _m.compose(_p.set(x + rx * s * r * 0.28, y + r * 1.72, z + rz * s * r * 0.28), _q, _s.set(1, 1, 1));
      pushGeo(batch, ear, bodyCol, _m);
    }
  }
  for (const s of [-1, 1]) {
    pushBox(
      batch,
      x + fx * r * 0.62 + rx * s * r * 0.22,
      y + r * 0.96,
      z + fz * r * 0.62 + rz * s * r * 0.22,
      0.018,
      0.022,
      0.018,
      '#281d22',
    );
  }
  _q.identity();
  _s.set(1, 1, 1);
}

/** Real handcrafted furniture (`things`) oriented strictly by `docs/house.json` `faces`! */
export function pushHouseThing(batch: GeoBatch, stoneBatch: GeoBatch, glowBatch: GeoBatch, t: HouseThing) {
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
    front: 'back',
    back: 'front',
    left: 'right',
    right: 'left',
  };

  // ---------------- LIVING ROOM ----------------
  if (t.room === 'living' && name.includes('fireplace')) {
    const dir = faceDir(face ?? 'right');
    // Outer white surround frame with slight bevelled edges
    pushRoundedBox(batch, cx, (t.base + t.top) * 0.5, cz, sx, h, sz, 0.025, '#f2ede6', 0, 2);
    // Warm brick inner firebox surround + recessed dark soot chamber
    pushFacePanel(batch, t, face ?? 'right', 0, t.base + h * 0.36, sz * 0.62, h * 0.62, 0.032, '#826458', 0.008, 0.008);
    pushFacePanel(batch, t, face ?? 'right', 0, t.base + h * 0.34, sz * 0.50, h * 0.52, 0.038, '#261d19', 0.015);
    // Iron grate bars + charred crossed logs + glowing embers (`glowBatch`)
    pushFacePanel(batch, t, face ?? 'right', 0, t.base + 0.19, sz * 0.34, 0.045, 0.055, '#3b281f', 0.032, 0.012);
    pushFacePanel(glowBatch, t, face ?? 'right', 0, t.base + h * 0.21, sz * 0.30, h * 0.24, 0.028, '#f58832', 0.030, 0.010);
    pushFacePanel(glowBatch, t, face ?? 'right', 0, t.base + h * 0.17, sz * 0.18, h * 0.16, 0.030, '#ffd066', 0.038, 0.008);
    // Molded rounded mantel shelf overhang
    pushRoundedBox(batch, cx + dir.dx * 0.055, t.top + 0.04, cz, sx + 0.16, 0.085, sz + 0.14, 0.02, '#faf7f2', 0, 2);
    // 6 plain cream stockings hanging close together along the mantel (blank — no names!)
    for (let i = 0; i < 6; i++) {
      const u = (i - 2.5) * 0.215;
      pushFacePanel(batch, t, face ?? 'right', u, t.top - 0.04, 0.10, 0.05, 0.048, '#e8dfd0', 0.118, 0.010);
      pushFacePanel(batch, t, face ?? 'right', u, t.top - 0.155, 0.095, 0.19, 0.044, '#f5efe0', 0.118, 0.016);
      pushFacePanel(batch, t, face ?? 'right', u + 0.024, t.top - 0.24, 0.135, 0.072, 0.044, '#f0e8d6', 0.118, 0.020);
    }
    // Wide bevelled silver-framed mirror + GOLD wreath mounted ABOVE the mirror (never on the glass!)
    pushRoundedBox(batch, cx + dir.dx * 0.02, t.top + 0.35, cz, 0.055, 0.52, sz * 0.74, 0.018, '#dce2e8', 0, 2);
    pushBox(batch, cx + dir.dx * 0.042, t.top + 0.35, cz, 0.024, 0.40, sz * 0.65, '#c4d4e4');
    pushWreath(batch, cx + dir.dx * 0.068, t.top + 0.84, cz, 0.165, Math.PI / 2, true);
    return;
  }

  if (t.room === 'living' && name === 'hearth') {
    pushRoundedBox(batch, cx, (t.base + t.top) * 0.5, cz, sx, h, sz, 0.022, '#918983', 0, 2);
    // Subtle stone joint lines across hearth top
    for (let i = -2; i <= 2; i++) {
      pushBox(batch, cx, t.top - 0.004, cz + i * 0.34, sx * 0.94, 0.012, 0.018, '#756f69');
    }
    return;
  }

  if (t.room === 'living' && name.includes('narrow table')) {
    // Plain clean console table (plan leaves drawers vs open unspecified — no invented clutter/words!)
    pushRoundedBox(batch, cx, t.top - 0.028, cz, sx, 0.056, sz, 0.016, t.color, 0, 2);
    pushBox(batch, cx, t.base + 0.14, cz, sx - 0.12, 0.028, sz - 0.06, '#a9acb2');
    for (const lx of [-0.46, 0.46]) for (const lz of [-0.36, 0.36]) {
      pushCyl(batch, cx + lx * sx, t.base + (h - 0.04) * 0.5, cz + lz * sz, 0.022, 0.018, h - 0.04, '#a2a5ab', 8);
    }
    return;
  }

  if (name.startsWith('lamp ')) {
    // Turned ceramic urn base + brushed brass collar + glowing tapered linen drum shade
    pushCyl(batch, cx, t.base + 0.022, cz, 0.072, 0.082, 0.044, '#c4b89c', 12);
    const urn = new THREE.SphereGeometry(0.082, 12, 10);
    _m.compose(_p.set(cx, t.base + h * 0.30, cz), _q.identity(), _s.set(0.95, 1.35, 0.95));
    pushGeo(batch, urn, '#dfd8cc', _m);
    _s.set(1, 1, 1);
    pushCyl(batch, cx, t.base + h * 0.50, cz, 0.022, 0.028, h * 0.14, '#c8b078', 8);
    pushCyl(glowBatch, cx, t.base + h * 0.74, cz, 0.098, 0.148, h * 0.38, '#fff0c4', 14);
    pushCyl(batch, cx, t.base + h * 0.94, cz, 0.099, 0.099, 0.012, '#d8ccb8', 14);
    return;
  }

  if (t.room === 'living' && name === 'rug') {
    pushRoundedBox(batch, cx, t.top * 0.5, cz, sx, t.top, sz, 0.008, '#cec8c0', 0, 1);
    pushBox(batch, cx, t.top + 0.001, cz, sx - 0.18, 0.004, sz - 0.18, '#e0dad2');
    pushBox(batch, cx, t.top + 0.002, cz, sx - 0.32, 0.004, sz - 0.32, '#c5bfb7');
    return;
  }

  if (t.room === 'living' && name.includes('sofa')) {
    const isLong = spanIsX(sx, sz);
    const f = face ?? 'front';
    const footH = 0.06;
    const seatTop = 0.44;
    const plinthH = 0.18;
    // 4 short walnut feet
    for (const lx of [-0.46, 0.46]) for (const lz of [-0.40, 0.40]) {
      pushCyl(batch, cx + lx * sx, t.base + footH * 0.5, cz + lz * sz, 0.032, 0.026, footH, '#4a3528', 8);
    }
    // Recessed sofa plinth frame
    pushRoundedBox(batch, cx, t.base + footH + plinthH * 0.5, cz, sx - 0.03, plinthH, sz - 0.03, 0.025, '#54545a', 0, 1);

    if (isLong) {
      // Main bay-window sofa (`faces: "front"` = +z)
      const cushCount = 4;
      const innerW = sx - 0.36;
      const cushW = innerW / cushCount;
      // Back frame panel along `-z`
      pushRoundedBox(batch, cx, t.base + 0.47, cz - sz * 0.36, sx, 0.72, 0.18, 0.055, '#5a5a60', 0, 2);
      // Left rounded armrest
      pushRoundedBox(batch, cx - sx * 0.5 + 0.09, t.base + 0.40, cz, 0.18, 0.56, sz - 0.02, 0.06, '#616167', 0, 2);
      // Separate plump seat cushions & slightly tilted backrest cushions with dark crease gaps!
      for (let i = 0; i < cushCount; i++) {
        const u = cx - sx * 0.5 + 0.18 + (i + 0.5) * cushW;
        pushRoundedBox(batch, u, seatTop - 0.09, cz + 0.06, cushW - 0.025, 0.17, sz - 0.22, 0.052, '#6f6f76', 0, 2);
        pushRoundedBox(batch, u, t.base + 0.64, cz - sz * 0.20, cushW - 0.03, 0.38, 0.19, 0.058, '#66666d', 0, 2, -0.14);
      }
      // Cozy throw pillows tucked naturally at angles
      pushRoundedBox(batch, cx - 1.15, t.base + 0.60, cz + 0.02, 0.32, 0.28, 0.12, 0.048, '#e56c9c', 0.35, 2, -0.18);
      pushRoundedBox(batch, cx - 0.40, t.base + 0.58, cz - 0.01, 0.30, 0.26, 0.11, 0.045, '#f4c44e', -0.18, 2, -0.22);
      pushRoundedBox(batch, cx + 0.85, t.base + 0.60, cz + 0.01, 0.31, 0.27, 0.12, 0.048, '#9eb4c8', -0.28, 2, -0.16);
    } else {
      // Side chaise / long-seat sofa (`faces: "left"` = -x) — open front edge so rainbow dumpling legs drape cleanly!
      pushRoundedBox(batch, cx + sx * 0.35, t.base + 0.46, cz, 0.19, 0.68, sz, 0.055, '#5a5a60', 0, 2);
      // 2 long-seat plump cushions with subtle stitched crease gap
      const cushCount = 2;
      const cushD = sz / cushCount;
      for (let i = 0; i < cushCount; i++) {
        const uz = cz - sz * 0.5 + (i + 0.5) * cushD;
        pushRoundedBox(batch, cx - 0.06, seatTop - 0.09, uz, sx - 0.22, 0.17, cushD - 0.025, 0.052, '#6f6f76', 0, 2);
        pushRoundedBox(batch, cx + sx * 0.19, t.base + 0.62, uz, 0.19, 0.36, cushD - 0.032, 0.058, '#66666d', 0, 2, 0, 0.14);
      }
      void f;
      pushRoundedBox(batch, cx + 0.04, t.base + 0.59, cz - 0.42, 0.12, 0.27, 0.30, 0.046, '#e56c9c', 0.25, 2, 0, 0.18);
    }
    return;
  }

  if (t.room === 'living' && name.includes('footstool')) {
    const footH = 0.065;
    for (const lx of [-0.42, 0.42]) for (const lz of [-0.38, 0.38]) {
      pushCyl(batch, cx + lx * sx, t.base + footH * 0.5, cz + lz * sz, 0.032, 0.025, footH, '#4a3528', 8);
    }
    pushRoundedBox(batch, cx, t.base + footH + 0.12, cz, sx - 0.03, 0.22, sz - 0.03, 0.035, '#5d5d63', 0, 2);
    pushRoundedBox(batch, cx, t.top - 0.085, cz, sx, 0.17, sz, 0.068, '#76767d', 0, 2);
    // Subtle tufted cushion dimple creases (2×3)
    for (const dx of [-0.28, 0, 0.28]) for (const dz of [-0.14, 0.14]) {
      pushCyl(batch, cx + dx * sx, t.top - 0.002, cz + dz * sz, 0.024, 0.018, 0.012, '#55555c', 8);
    }
    pushBox(batch, cx, t.top - 0.001, cz, sx * 0.72, 0.008, 0.010, '#5e5e65');
    return;
  }

  if (t.room === 'living' && name.includes('white bookshelf')) {
    // Open recessed white bookshelf (`faces: "right"` = +x) with colorful wordless books & small toy boxes!
    pushBox(batch, cx - sx * 0.44, (t.base + t.top) * 0.5, cz, 0.035, h, sz, '#e8e4dc'); // back
    pushRoundedBox(batch, cx, t.top - 0.022, cz, sx + 0.02, 0.044, sz + 0.02, 0.012, '#ffffff', 0, 1); // top
    pushBox(batch, cx, t.base + 0.04, cz, sx, 0.08, sz, '#f0ece4'); // plinth
    for (const s of [-1, 1]) {
      pushBox(batch, cx, (t.base + t.top) * 0.5, cz + s * (sz * 0.5 - 0.02), sx, h, 0.04, '#faf8f4');
    }
    const bookCols = ['#c85662', '#3c6e8c', '#d8a642', '#52805e', '#866094', '#ebe3d5', '#c87042'];
    for (let sh = 0; sh < 3; sh++) {
      const sy = t.base + 0.12 + sh * 0.30;
      if (sh > 0) pushBox(batch, cx, sy, cz, sx - 0.02, 0.026, sz - 0.04, '#f8f5f0');
      // Row of wordless colorful books facing `+x`
      let bz = cz - sz * 0.40;
      for (let b = 0; b < 5 && bz < cz + sz * 0.34; b++) {
        const bw = 0.045 + ((sh * 3 + b) % 3) * 0.012;
        const bh = 0.16 + ((b * 7 + sh) % 4) * 0.022;
        pushRoundedBox(batch, cx + 0.03, sy + 0.013 + bh * 0.5, bz + bw * 0.5, sx * 0.68, bh, bw, 0.006, bookCols[(sh * 5 + b) % bookCols.length], 0, 1);
        bz += bw + 0.014;
      }
      // Small pastel keepsake box on end
      if (sh === 0) {
        pushRoundedBox(batch, cx + 0.04, sy + 0.09, cz + sz * 0.25, sx * 0.62, 0.15, 0.14, 0.014, '#ecc2d2', 0, 1);
      }
    }
    return;
  }

  if (t.room === 'living' && name.includes('toy shelf')) {
    // Open 2×2 white cubby shelf (`faces: "left"` = -x) with pastel bins, wooden blocks & ball!
    pushBox(batch, cx + sx * 0.42, (t.base + t.top) * 0.5, cz, 0.03, h, sz, '#e8e4dc'); // back
    pushRoundedBox(batch, cx, t.top - 0.02, cz, sx + 0.02, 0.04, sz + 0.02, 0.012, '#ffffff', 0, 1);
    pushBox(batch, cx, t.base + 0.04, cz, sx, 0.08, sz, '#f0ece4');
    for (const s of [-1, 1]) pushBox(batch, cx, (t.base + t.top) * 0.5, cz + s * (sz * 0.5 - 0.018), sx, h, 0.036, '#faf8f4');
    pushBox(batch, cx, t.base + h * 0.52, cz, sx - 0.02, 0.024, sz - 0.04, '#faf8f4'); // mid shelf
    pushBox(batch, cx, (t.base + t.top) * 0.5, cz, sx - 0.02, h - 0.08, 0.024, '#faf8f4'); // mid divider
    // Two soft pastel cubby bins (bottom) + blocks & round toy ball (top)
    pushRoundedBox(batch, cx - 0.02, t.base + 0.19, cz - sz * 0.22, sx * 0.72, 0.20, sz * 0.36, 0.02, '#efc2d4', 0, 1);
    pushRoundedBox(batch, cx - 0.02, t.base + 0.19, cz + sz * 0.22, sx * 0.72, 0.20, sz * 0.36, 0.02, '#a8c8e2', 0, 1);
    pushRoundedBox(batch, cx - 0.02, t.base + 0.57, cz - sz * 0.22, 0.09, 0.09, 0.09, 0.01, '#e8a842', 0.25, 1);
    pushRoundedBox(batch, cx - 0.02, t.base + 0.66, cz - sz * 0.22, 0.08, 0.08, 0.08, 0.01, '#c85862', -0.2, 1);
    const ball = new THREE.SphereGeometry(0.075, 10, 8);
    _m.makeTranslation(cx - 0.02, t.base + 0.575, cz + sz * 0.22);
    pushGeo(batch, ball, '#6eb48e', _m);
    return;
  }

  if (t.room === 'living' && name.includes('television cabinet')) {
    // Low feet, rounded wood top, 3 shaker patterned doors facing `back` (`-z`), finished back facing `+z`
    const legH = 0.08;
    for (const lx of [-0.45, 0.45]) for (const lz of [-0.38, 0.38]) {
      pushCyl(batch, cx + lx * sx, t.base + legH * 0.5, cz + lz * sz, 0.028, 0.022, legH, '#665c54', 8);
    }
    pushRoundedBox(batch, cx, t.base + legH + (h - legH - 0.04) * 0.5, cz, sx, h - legH - 0.04, sz, 0.018, t.color, 0, 2);
    pushRoundedBox(batch, cx, t.top - 0.024, cz, sx + 0.04, 0.048, sz + 0.04, 0.014, '#b8b0a4', 0, 2);
    const f = face ?? 'back';
    for (const u of [-0.44, 0, 0.44]) {
      pushShakerDoor(batch, t, f, u, t.base + legH + (h - legH) * 0.46, 0.39, h - legH - 0.14, '#d2cbc0', '#bfb8ac', '#6d665e', '#d8b65c', 'knob', 0, 0.02);
      // Decorative panel seam on opposite side (street view)
      pushFacePanel(batch, t, opp[f], u, t.base + legH + (h - legH) * 0.46, 0.40, h - legH - 0.18, 0.014, '#928b83', 0.008);
    }
    // 3 small framed abstract pictures standing on top (no faces/words!)
    for (const [fx, col] of [[-0.45, '#e8c8c0'], [0.0, '#c8dce8'], [0.44, '#e0dac0']] as const) {
      pushRoundedBox(batch, cx + fx, t.top + 0.12, cz + 0.04, 0.18, 0.24, 0.032, 0.008, '#4c382e', 0, 1);
      pushBox(batch, cx + fx, t.top + 0.12, cz + 0.022, 0.13, 0.18, 0.012, col);
      pushBox(batch, cx + fx, t.top + 0.09, cz + 0.015, 0.08, 0.07, 0.008, '#8a9ca8');
    }
    return;
  }

  if (t.room === 'living' && name === 'television') {
    const f = face ?? 'back';
    pushRoundedBox(batch, cx, (t.base + t.top) * 0.5, cz, sx, h, sz, 0.016, '#1c1d22', 0, 2);
    pushFacePanel(batch, t, opp[f], 0, t.base + h * 0.48, sx * 0.56, h * 0.36, 0.022, '#2d3038', 0.010, 0.008);
    pushBox(batch, cx, t.base + h * 0.45, cz + 0.06, 0.26, 0.22, 0.08, '#383a42');
    return;
  }

  if (t.room === 'living' && name.includes('snack truck')) {
    const bodyCol = '#f298be';
    const cream = '#faf4ea';
    const stripe = '#e0588c';
    pushRoundedBox(batch, cx, 0.82, cz - 0.14, sx * 0.96, 1.18, sz * 0.72, 0.065, bodyCol, 0, 2);
    pushRoundedBox(batch, cx, 1.44, cz - 0.14, sx * 1.0, 0.11, sz * 0.76, 0.045, cream, 0, 2);
    pushRoundedBox(batch, cx, 1.60, cz - 0.14, sx * 0.54, 0.22, 0.09, 0.032, '#f4c44e', 0, 2);
    // Front cab nose facing street (`+z`) with windshield, bumper & round glowing headlights
    pushRoundedBox(batch, cx, 0.58, cz + sz * 0.34, sx * 0.92, 0.62, sz * 0.34, 0.06, bodyCol, 0, 2);
    pushRoundedBox(batch, cx, 1.04, cz + sz * 0.24, sx * 0.82, 0.36, sz * 0.12, 0.03, '#9ec4dc', 0, 2);
    pushRoundedBox(batch, cx, 0.34, cz + sz * 0.52, sx * 0.96, 0.10, 0.08, 0.025, '#dce2e8', 0, 2);
    for (const side of [-1, 1]) {
      pushCyl(glowBatch, cx + side * sx * 0.34, 0.56, cz + sz * 0.52, 0.062, 0.062, 0.045, '#ffe89c', 10, Math.PI / 2);
      for (const wz of [-0.30, 0.32]) {
        pushCyl(batch, cx + side * (sx * 0.46), 0.18, cz + wz * sz, 0.18, 0.18, 0.11, '#24242a', 14, 0, 0, Math.PI / 2);
        pushCyl(batch, cx + side * (sx * 0.46), 0.18, cz + wz * sz, 0.10, 0.10, 0.125, cream, 12, 0, 0, Math.PI / 2);
      }
    }
    // Serving window recessed on the RIGHT side (`+x`) + counter shelf + rounded striped awning!
    pushRoundedBox(batch, cx + sx * 0.48, 0.98, cz - 0.14, 0.05, 0.44, sz * 0.54, 0.02, '#fff2d8', 0, 1);
    pushRoundedBox(batch, cx + sx * 0.54, 0.74, cz - 0.14, 0.17, 0.055, sz * 0.58, 0.018, cream, 0, 1);
    for (let i = 0; i < 6; i++) {
      const az = cz - 0.14 + ((i - 2.5) * sz * 0.58) / 6;
      pushRoundedBox(batch, cx + sx * 0.59, 1.24, az, 0.25, 0.055, (sz * 0.58) / 6.0, 0.018, i % 2 === 0 ? stripe : cream, 0, 1, 0, -0.35);
    }
    return;
  }

  if (t.room === 'living' && name.includes('fish tanks')) {
    pushRoundedBox(batch, cx, 0.34, cz, sx * 0.96, 0.68, sz * 0.96, 0.018, '#543626', 0, 2);
    for (const u of [-0.22, 0.22]) {
      pushShakerDoor(batch, t, face ?? 'front', u, 0.34, sx * 0.40, 0.52, '#644230', '#4d3224', '#2c1c14', '#d8b65c', 'knob', u < 0 ? 0.12 : -0.12);
    }
    // Stacked black-rimmed aquariums with lit cyan water, pebbles & tiny fish
    for (const [ty, th, waterCol] of [[0.84, 0.28, '#4ba8d8'], [1.16, 0.24, '#62bae6']] as const) {
      pushRoundedBox(batch, cx, ty, cz, sx * 0.92, th + 0.04, sz * 0.84, 0.012, '#22242a', 0, 1);
      pushBox(glowBatch, cx, ty, cz, sx * 0.86, th - 0.02, sz * 0.86, waterCol);
      pushBox(batch, cx, ty - th * 0.40, cz, sx * 0.86, 0.035, sz * 0.80, '#a89a84');
      for (const fx of [-0.20, 0.05, 0.24]) {
        pushBox(batch, cx + fx, ty + 0.02, cz + sz * 0.42, 0.052, 0.030, 0.020, fx > 0 ? '#ff9848' : '#f6d24c');
      }
    }
    return;
  }

  // ---------------- ELLA'S ROOM ----------------
  if (t.room === 'ella' && name === 'bed') {
    const legH = 0.08;
    // White bed frame & legs
    for (const lx of [-0.46, 0.46]) for (const lz of [-0.44, 0.44]) {
      pushCyl(batch, cx + lx * sx, t.base + legH * 0.5, cz + lz * sz, 0.034, 0.026, legH, '#f2eee8', 8);
    }
    pushRoundedBox(batch, cx, t.base + legH + 0.09, cz, sx, 0.18, sz, 0.022, '#faf8f4', 0, 2);
    // Plump rounded cream mattress
    pushRoundedBox(batch, cx - 0.02, t.top - 0.14, cz, sx - 0.06, 0.26, sz - 0.06, 0.065, '#fffdf9', 0, 2);
    // Soft draped pink blanket/quilt folded smoothly over 70% toward footboard (`-x`)
    const qW = sx * 0.72;
    pushRoundedBox(batch, cx - sx * 0.14, t.top - 0.06, cz, qW, 0.18, sz + 0.03, 0.062, '#f2bfd0', 0, 2);
    // Rolled white/blush top sheet cuff along fold edge
    pushRoundedBox(batch, cx + qW * 0.31, t.top - 0.015, cz, 0.16, 0.11, sz + 0.02, 0.045, '#fff8fb', 0, 2);
    // Two plump rounded pillows leaning gently near headboard (`+x`)
    for (const pz of [-0.28, 0.28]) {
      pushRoundedBox(batch, cx + sx * 0.34, t.top + 0.06, cz + pz * sz, 0.34, 0.14, sz * 0.40, 0.062, '#fffaf6', 0, 2, 0, -0.18);
    }
    return;
  }

  if (t.room === 'ella' && name.includes('white headboard')) {
    const endZ = sz * 0.5 - 0.05;
    for (const s of [-1, 1]) {
      pushRoundedBox(batch, cx, (t.base + t.top) * 0.5, cz + s * endZ, sx, h, 0.10, 0.025, '#ffffff', 0, 2);
      const knob = new THREE.SphereGeometry(0.06, 10, 8);
      _m.makeTranslation(cx, t.top + 0.05, cz + s * endZ);
      pushGeo(batch, knob, '#f6f3ef', _m);
    }
    // Lower/upper arched rails + crisp white vertical slats
    pushRoundedBox(batch, cx, t.top - 0.09, cz, sx * 0.85, 0.11, sz - 0.14, 0.032, '#ffffff', 0, 2);
    pushRoundedBox(batch, cx, t.base + 0.45, cz, sx * 0.85, 0.09, sz - 0.14, 0.025, '#f8f6f2', 0, 1);
    const slats = 7;
    for (let i = 0; i < slats; i++) {
      const zS = cz + ((i / (slats - 1)) - 0.5) * (sz - 0.30);
      pushBox(batch, cx, t.base + 0.82, zS, sx * 0.60, 0.66, 0.075, '#faf8f4');
    }
    return;
  }

  if (t.room === 'ella' && name === 'nightstand') {
    const legH = 0.07;
    for (const lx of [-0.42, 0.42]) for (const lz of [-0.42, 0.42]) {
      pushCyl(batch, cx + lx * sx, t.base + legH * 0.5, cz + lz * sz, 0.024, 0.018, legH, '#ece8e0', 8);
    }
    pushRoundedBox(batch, cx, t.base + legH + (h - legH - 0.035) * 0.5, cz, sx, h - legH - 0.035, sz, 0.018, '#faf8f4', 0, 2);
    pushRoundedBox(batch, cx, t.top - 0.02, cz, sx + 0.03, 0.04, sz + 0.03, 0.014, '#ffffff', 0, 2);
    for (const dy of [-0.11, 0.11]) {
      pushShakerDoor(batch, t, face ?? 'left', 0, t.base + legH + (h - legH) * 0.46 + dy, sz * 0.82, 0.19, '#ffffff', '#f2eee8', '#b8b2a8', '#e0be6c', 'knob');
    }
    // Small cozy bedside lamp
    pushCyl(batch, cx, t.top + 0.06, cz, 0.045, 0.062, 0.12, '#f2d4df', 10);
    pushCyl(glowBatch, cx, t.top + 0.19, cz, 0.072, 0.105, 0.16, '#fff0c8', 12);
    return;
  }

  if (t.room === 'ella' && name.includes('stuffed animals')) {
    // Cozy layered pile of sculpted plushies strictly within `min..max`!
    pushPlush(batch, cx - 0.22, t.base + 0.14, cz + 0.08, 0.14, '#c9a3cf', 'bear', 0.25);
    pushPlush(batch, cx + 0.12, t.base + 0.16, cz + 0.06, 0.15, '#f6d6e2', 'bunny', -0.2);
    pushPlush(batch, cx + 0.26, t.base + 0.13, cz - 0.08, 0.12, '#f4e6d2', 'bear', 0.1);
    pushPlush(batch, cx - 0.06, t.base + 0.15, cz - 0.10, 0.14, '#b8d8f0', 'round', -0.35);
    pushPlush(batch, cx - 0.14, t.base + 0.36, cz - 0.02, 0.12, '#ffd6b4', 'bear', 0.15);
    pushPlush(batch, cx + 0.10, t.base + 0.38, cz + 0.01, 0.125, '#bce4c8', 'bunny', -0.15);
    pushPlush(batch, cx - 0.02, t.base + 0.56, cz - 0.02, 0.105, '#e9b7d6', 'bear', 0.05);
    return;
  }

  if (t.room === 'ella' && name.includes('desk shelf')) {
    // Clean honest open white shelf-desk (plan leaves exact style open — no words/decals!)
    pushBox(batch, cx, (t.base + t.top) * 0.5, cz - sz * 0.44, sx, h, 0.025, '#ede9e2');
    for (const s of [-1, 1]) pushBox(batch, cx + s * (sx * 0.5 - 0.022), (t.base + t.top) * 0.5, cz, 0.044, h, sz, '#ffffff');
    pushRoundedBox(batch, cx, t.base + 0.52, cz + 0.01, sx + 0.02, 0.036, sz + 0.02, 0.010, '#faf8f4', 0, 1);
    pushRoundedBox(batch, cx, t.top - 0.02, cz, sx + 0.02, 0.04, sz, 0.010, '#ffffff', 0, 1);
    pushBox(batch, cx, t.base + 0.24, cz - 0.02, sx - 0.04, 0.024, sz - 0.06, '#f4f0ea');
    // Plain colorful notebooks & pencil cup on upper ledge
    const cols = ['#e58ab0', '#78aad4', '#f2c868', '#98c49e'];
    for (let i = 0; i < 4; i++) {
      pushRoundedBox(batch, cx - sx * 0.28 + i * 0.065, t.base + 0.65, cz - 0.02, 0.045, 0.20, 0.18, 0.008, cols[i], 0, 1);
    }
    pushCyl(batch, cx + sx * 0.26, t.base + 0.59, cz + 0.02, 0.042, 0.038, 0.10, '#f4c6d8', 10);
    return;
  }

  if (t.room === 'ella' && name.includes('white dresser')) {
    pushBox(batch, cx, t.base + 0.04, cz, sx - 0.04, 0.08, sz - 0.04, '#e6e1d8'); // plinth
    pushRoundedBox(batch, cx, t.base + 0.08 + (h - 0.12) * 0.5, cz, sx, h - 0.12, sz, 0.018, '#faf8f4', 0, 2);
    pushRoundedBox(batch, cx, t.top - 0.022, cz, sx + 0.03, 0.044, sz + 0.03, 0.014, '#ffffff', 0, 2);
    // 3 rows × 2 columns of recessed white drawer fronts facing `right` (`+x`) with brass knobs
    for (let row = 0; row < 3; row++) {
      const dy = t.base + 0.21 + row * 0.24;
      for (const s of [-1, 1]) {
        pushShakerDoor(batch, t, face ?? 'right', s * sz * 0.24, dy, sz * 0.44, 0.21, '#ffffff', '#f3efe9', '#b8b2a8', '#e0be6c', 'knob');
      }
    }
    return;
  }

  if (t.room === 'ella' && name.includes('ribbon board')) {
    // Ribbon board hangs on Ella's fading south wall — mounted inside `renderer.ts` `attachWallProps` so it fades with the wall!
    return;
  }

  if (t.room === 'ella' && name.includes('round rug')) {
    const r = Math.min(sx, sz) * 0.5;
    pushCyl(batch, cx, t.top * 0.5, cz, r, r, t.top, '#ebb0c6', 28);
    pushCyl(batch, cx, t.top * 0.55, cz, r * 0.86, r * 0.86, t.top, '#f5c6d8', 28);
    pushCyl(batch, cx, t.top * 0.60, cz, r * 0.64, r * 0.64, t.top, '#fae0e9', 28);
    return;
  }

  // ---------------- KITCHEN ----------------
  if (t.room === 'kitchen' && name === 'counter with sink') {
    const toeH = 0.10;
    const bodyH = h - toeH - 0.03;
    const sinkX = 9.80; // aligned directly beneath the north kitchen window!
    const sinkW = 0.64;
    const sinkZ0 = cz - 0.18;
    const sinkZ1 = cz + 0.18;

    // Dark recessed toe-kick & lower shaker cabinets
    pushBox(batch, cx, t.base + toeH * 0.5, cz - 0.04, sx - 0.04, toeH, sz - 0.08, '#1a1415');
    pushRoundedBox(batch, cx, t.base + toeH + bodyH * 0.5, cz, sx, bodyH, sz, 0.012, '#2f2526', 0, 1);
    const doors = Math.max(2, Math.round(sx / 0.52));
    for (let i = 0; i < doors; i++) {
      const u = ((i + 0.5) / doors - 0.5) * (sx - 0.08);
      pushShakerDoor(batch, t, 'front', u, t.base + toeH + bodyH * 0.50, sx / doors - 0.06, bodyH - 0.10, '#3c3031', '#312627', '#191314', '#e2c06c', 'vbar', i % 2 === 0 ? 0.14 : -0.14, 0.06);
    }

    // Quartz countertop split cleanly into 4 slabs around the open stainless sink basin!
    const topY = t.top + 0.028;
    const topH = 0.056;
    const zMin = t.min[1] - 0.02;
    const zMax = t.max[1] + 0.03;
    const xMin = t.min[0] - 0.02;
    const xMax = t.max[0] + 0.02;
    const sxL = sinkX - sinkW * 0.5 - xMin;
    const sxR = xMax - (sinkX + sinkW * 0.5);
    pushBox(stoneBatch, xMin + sxL * 0.5, topY, (zMin + zMax) * 0.5, sxL, topH, zMax - zMin, '#ffffff');
    pushBox(stoneBatch, sinkX + sinkW * 0.5 + sxR * 0.5, topY, (zMin + zMax) * 0.5, sxR, topH, zMax - zMin, '#ffffff');
    pushBox(stoneBatch, sinkX, topY, (zMin + sinkZ0) * 0.5, sinkW, topH, sinkZ0 - zMin, '#ffffff');
    pushBox(stoneBatch, sinkX, topY, (sinkZ1 + zMax) * 0.5, sinkW, topH, zMax - sinkZ1, '#ffffff');

    // Recessed brushed stainless basin + dark drain ring + curved chrome gooseneck faucet!
    pushBox(batch, sinkX, t.top - 0.14, cz, sinkW, 0.03, sinkZ1 - sinkZ0, '#88929c');
    pushBox(batch, sinkX, t.top - 0.05, sinkZ0 + 0.015, sinkW, 0.16, 0.03, '#a0aab4');
    pushBox(batch, sinkX, t.top - 0.05, sinkZ1 - 0.015, sinkW, 0.16, 0.03, '#a0aab4');
    pushBox(batch, sinkX - sinkW * 0.5 + 0.015, t.top - 0.05, cz, 0.03, 0.16, sinkZ1 - sinkZ0, '#96a0aa');
    pushBox(batch, sinkX + sinkW * 0.5 - 0.015, t.top - 0.05, cz, 0.03, 0.16, sinkZ1 - sinkZ0, '#96a0aa');
    pushCyl(batch, sinkX, t.top - 0.122, cz, 0.042, 0.042, 0.012, '#3a3e44', 10);
    // Gooseneck chrome tap + lever handle
    pushCyl(batch, sinkX, t.top + 0.15, sinkZ0 - 0.06, 0.016, 0.020, 0.22, '#dce2e8', 10);
    const spout = new THREE.TorusGeometry(0.08, 0.014, 7, 14, Math.PI);
    _q.setFromEuler(new THREE.Euler(0, Math.PI * 0.5, 0));
    _m.compose(_p.set(sinkX, t.top + 0.26, sinkZ0 + 0.02), _q, _s.set(1, 1, 1));
    pushGeo(batch, spout, '#e4eaf0', _m);
    _q.identity();
    pushCyl(batch, sinkX + 0.08, t.top + 0.09, sinkZ0 - 0.06, 0.012, 0.014, 0.075, '#dce2e8', 8);
    pushBox(batch, sinkX + 0.11, t.top + 0.12, sinkZ0 - 0.04, 0.016, 0.014, 0.065, '#dce2e8');
    return;
  }

  if (t.room === 'kitchen' && name === 'counter') {
    const toeH = 0.10;
    const bodyH = h - toeH - 0.03;
    // Leave clean opening around the stove (`z: 1.919..2.686`) so stove sits flush!
    const segments: Array<[number, number]> = [
      [t.min[1], 1.919],
      [2.686, t.max[1]],
    ];
    for (const [z0, z1] of segments) {
      const len = z1 - z0;
      if (len < 0.05) continue;
      const midZ = (z0 + z1) * 0.5;
      pushBox(batch, cx + 0.04, t.base + toeH * 0.5, midZ, sx - 0.08, toeH, len - 0.02, '#1a1415');
      pushRoundedBox(batch, cx, t.base + toeH + bodyH * 0.5, midZ, sx, bodyH, len, 0.012, '#2f2526', 0, 1);
      pushBox(stoneBatch, cx - 0.015, t.top + 0.028, midZ, sx + 0.05, 0.056, len + 0.02, '#ffffff');
      const doorCount = Math.max(1, Math.round(len / 0.52));
      for (let i = 0; i < doorCount; i++) {
        const uz = z0 + ((i + 0.5) / doorCount) * len;
        const localU = uz - cz;
        pushShakerDoor(batch, t, 'left', localU, t.base + toeH + bodyH * 0.50, len / doorCount - 0.06, bodyH - 0.10, '#3c3031', '#312627', '#191314', '#e2c06c', 'vbar', 0, 0.06);
      }
    }
    return;
  }

  if (t.room === 'kitchen' && name === 'stove') {
    pushRoundedBox(batch, cx, (t.base + t.top) * 0.5, cz, sx, h, sz, 0.018, '#c6cbd0', 0, 2);
    // Dark cooktop glass/grate pan + 4 cast-iron burner grates
    pushBox(batch, cx, t.top + 0.008, cz, sx - 0.06, 0.020, sz - 0.06, '#26282e');
    for (const bx of [-0.14, 0.14]) for (const bz of [-0.18, 0.18]) {
      pushRoundedBox(batch, cx + bx, t.top + 0.026, cz + bz, 0.22, 0.024, 0.24, 0.008, '#1b1d22', 0, 1);
      pushCyl(batch, cx + bx, t.top + 0.022, cz + bz, 0.065, 0.065, 0.018, '#404248', 10);
    }
    // Warm soup pot sitting on front-left burner (matches `kitchen_pot` interactive!)
    pushCyl(batch, cx - 0.14, t.top + 0.105, cz + 0.18, 0.105, 0.098, 0.15, '#c4cad0', 14);
    pushCyl(batch, cx - 0.14, t.top + 0.186, cz + 0.18, 0.108, 0.108, 0.018, '#dce2e8', 14);
    pushRoundedBox(batch, cx - 0.14, t.top + 0.205, cz + 0.18, 0.05, 0.022, 0.022, 0.006, '#282a30', 0, 1);
    // Oven door window + chrome handle + 5 control knobs facing `left` (`-x`)
    pushFacePanel(batch, t, 'left', 0, t.base + 0.44, sz * 0.80, 0.44, 0.025, '#202226', 0.012, 0.012);
    pushFacePanel(batch, t, 'left', 0, t.base + 0.69, sz * 0.72, 0.024, 0.048, '#e8ecf0', 0.036, 0.010);
    pushFacePanel(batch, t, 'left', 0, t.base + 0.12, sz * 0.84, 0.14, 0.02, '#b8bec4', 0.010);
    for (let k = 0; k < 5; k++) {
      pushFacePanel(batch, t, 'left', (k - 2) * 0.11, t.top - 0.08, 0.040, 0.040, 0.032, '#2a2c32', 0.022, 0.014);
    }
    // Low raised rear backsplash lip
    pushRoundedBox(batch, t.max[0] - 0.045, t.top + 0.08, cz, 0.09, 0.16, sz, 0.014, '#cdd2d6', 0, 1);
    // Steel over-the-range microwave mounted right above the stove (`y: 1.50..1.90`)!
    pushRoundedBox(batch, cx + 0.14, 1.70, cz, 0.36, 0.40, sz - 0.02, 0.016, '#cfd5dc', 0, 2);
    pushFacePanel(batch, { ...t, min: [cx - 0.04, t.min[1]], max: [cx + 0.32, t.max[1]] }, 'left', -0.06, 1.70, sz * 0.66, 0.28, 0.02, '#1f2328', 0.010, 0.008);
    pushFacePanel(batch, { ...t, min: [cx - 0.04, t.min[1]], max: [cx + 0.32, t.max[1]] }, 'left', 0.16, 1.70, 0.020, 0.22, 0.036, '#eef2f6', 0.026, 0.006);
    pushFacePanel(batch, { ...t, min: [cx - 0.04, t.min[1]], max: [cx + 0.32, t.max[1]] }, 'left', 0.26, 1.70, 0.12, 0.26, 0.014, '#2f343c', 0.008);
    return;
  }

  if (t.room === 'kitchen' && name.includes('wall cabinet')) {
    const f = face ?? 'front';
    const span = f === 'left' || f === 'right' ? sz : sx;
    // Leave raised clearance over the stove range microwave (`z: 1.919..2.686`) on the stove-side cabinet!
    if (name.includes('stove side')) {
      const segs: Array<[number, number, number]> = [
        [t.min[1], 1.919, t.base],
        [1.919, 2.686, 1.90],
        [2.686, t.max[1], t.base],
      ];
      for (const [z0, z1, segBase] of segs) {
        const segLen = z1 - z0;
        const segH = t.top - segBase;
        const mz = (z0 + z1) * 0.5;
        pushRoundedBox(batch, cx, segBase + segH * 0.5, mz, sx, segH, segLen, 0.012, '#2f2526', 0, 1);
        pushBox(batch, cx, t.top + 0.018, mz, sx + 0.025, 0.036, segLen + 0.025, '#3b2f30');
        const doors = Math.max(1, Math.round(segLen / 0.52));
        for (let i = 0; i < doors; i++) {
          const localU = z0 + ((i + 0.5) / doors) * segLen - cz;
          pushShakerDoor(batch, t, 'left', localU, segBase + segH * 0.5, segLen / doors - 0.05, segH - 0.08, '#3f3436', '#322829', '#191314', '#e2c06c', 'vbar', 0, -Math.min(0.14, segH * 0.22));
        }
      }
      // Wreaths on the two tall end cupboards (hanging from red ribbons!)
      for (const wz of [1.18, 3.08]) {
        pushWreath(batch, t.min[0] - 0.035, t.base + h * 0.52, wz, 0.11, Math.PI / 2, false, t.top);
      }
      // Lush green garland with red berries along the entire top!
      pushGarland(batch, t.min[0] + 0.04, t.min[1] + 0.06, t.min[0] + 0.04, t.max[1] - 0.06, t.top + 0.075, 0.045);
      return;
    }
    pushRoundedBox(batch, cx, (t.base + t.top) * 0.5, cz, sx, h, sz, 0.012, '#2f2526', 0, 1);
    pushBox(batch, cx, t.top + 0.018, cz, sx + 0.025, 0.036, sz + 0.025, '#3b2f30');
    const wreathCount = span > 1.8 ? 3 : span > 1.0 ? 2 : 1;
    const doors = Math.max(wreathCount, Math.round(span / 0.50));
    for (let i = 0; i < doors; i++) {
      const u = ((i + 0.5) / doors - 0.5) * (span - 0.06);
      pushShakerDoor(batch, t, f, u, t.base + h * 0.5, span / doors - 0.05, h - 0.08, '#3f3436', '#322829', '#191314', '#e2c06c', 'vbar', i % 2 === 0 ? 0.12 : -0.12, -0.18);
    }
    for (let i = 0; i < wreathCount; i++) {
      const u = wreathCount === 1 ? 0 : (i / (wreathCount - 1) - 0.5) * (span - 0.55);
      const wDir = faceDir(f);
      const wx = f === 'left' || f === 'right' ? cx + wDir.dx * (sx * 0.5 + 0.035) : cx + u;
      const wz = f === 'front' || f === 'back' ? cz + wDir.dz * (sz * 0.5 + 0.035) : cz + u;
      pushWreath(batch, wx, t.base + h * 0.54, wz, 0.115, f === 'left' || f === 'right' ? Math.PI / 2 : 0, false, t.top);
    }
    // Lush green garland with red berries along top of upper cupboards!
    pushGarland(batch, t.min[0] + 0.06, t.max[1] - 0.04, t.max[0] - 0.06, t.max[1] - 0.04, t.top + 0.075, 0.045);
    return;
  }

  if (t.room === 'kitchen' && name === 'island') {
    const toeH = 0.10;
    const bodyH = h - toeH - 0.03;
    pushBox(batch, cx, t.base + toeH * 0.5, cz, sx - 0.08, toeH, sz - 0.10, '#1a1415');
    pushRoundedBox(batch, cx, t.base + toeH + bodyH * 0.5, cz, sx, bodyH, sz, 0.014, '#2f2526', 0, 1);
    pushRoundedBox(stoneBatch, cx, t.top + 0.030, cz, sx + 0.14, 0.062, sz + 0.16, 0.014, '#ffffff', 0, 1);
    for (const u of [-0.50, 0, 0.50]) {
      pushShakerDoor(batch, t, 'back', u, t.base + toeH + bodyH * 0.36, 0.44, bodyH * 0.62, '#3d3032', '#312627', '#191314', '#e2c06c', 'vbar', 0.14, 0.06);
      pushShakerDoor(batch, t, 'back', u, t.base + toeH + bodyH * 0.82, 0.44, bodyH * 0.22, '#3d3032', '#312627', '#191314', '#e2c06c', 'hbar');
      // Finished decorative panel seams facing street (`front`)
      pushShakerDoor(batch, t, 'front', u, t.base + toeH + bodyH * 0.50, 0.44, bodyH * 0.78, '#3b2f31', '#312627', '#191314', '#3b2f31', 'knob');
    }
    return;
  }

  if (t.room === 'kitchen' && name === 'fridge') {
    pushRoundedBox(batch, cx, (t.base + t.top) * 0.5, cz, sx, h, sz, 0.032, '#9fa6ac', 0, 2);
    // Top hinge caps
    pushRoundedBox(batch, cx - sx * 0.40, t.top + 0.015, cz - sz * 0.35, 0.08, 0.03, 0.12, 0.008, '#585e64', 0, 1);
    pushRoundedBox(batch, cx + sx * 0.40, t.top + 0.015, cz - sz * 0.35, 0.08, 0.03, 0.12, 0.008, '#585e64', 0, 1);
    // Detailed rear service panel facing default south camera (`front`)
    pushFacePanel(batch, t, 'front', 0, t.base + h * 0.5, sx * 0.94, h * 0.96, 0.012, '#8b929a', 0.006);
    pushFacePanel(batch, t, 'front', 0, t.base + 0.24, sx * 0.80, 0.34, 0.022, '#5a6068', 0.010, 0.008);
    for (let v = 0; v < 4; v++) {
      pushFacePanel(batch, t, 'front', 0, t.base + 0.12 + v * 0.075, sx * 0.68, 0.022, 0.026, '#3c4046', 0.014);
    }
    pushFacePanel(batch, t, 'front', -sx * 0.32, t.base + h * 0.52, 0.02, h * 0.86, 0.016, '#6e757e', 0.012);
    pushFacePanel(batch, t, 'front', sx * 0.32, t.base + h * 0.52, 0.02, h * 0.86, 0.016, '#6e757e', 0.012);
    return;
  }

  if (t.room === 'kitchen' && name.includes('gingerbread')) {
    const brown = '#b5743c';
    const body = new THREE.SphereGeometry(0.135, 10, 8);
    _m.compose(_p.set(cx, 0.24, cz), _q.identity(), _s.set(0.95, 1.15, 0.9));
    pushGeo(batch, body, brown, _m);
    _s.set(1, 1, 1);
    const head = new THREE.SphereGeometry(0.108, 10, 8);
    _m.makeTranslation(cx, 0.45, cz);
    pushGeo(batch, head, brown, _m);
    for (const s of [-1, 1]) {
      pushCyl(batch, cx + s * 0.05, 0.07, cz, 0.042, 0.046, 0.14, brown, 8);
      const arm = new THREE.CapsuleGeometry(0.032, 0.10, 4, 6);
      _q.setFromEuler(new THREE.Euler(0, 0, s * -0.55));
      _m.compose(_p.set(cx, 0.28, cz + s * 0.14), _q, _s);
      pushGeo(batch, arm, brown, _m);
      const ear = new THREE.SphereGeometry(0.038, 8, 6);
      _m.makeTranslation(cx, 0.54, cz + s * 0.08);
      pushGeo(batch, ear, brown, _m);
      pushBox(batch, cx - 0.095, 0.46, cz + s * 0.04, 0.018, 0.020, 0.018, '#261a14');
    }
    _q.identity();
    // White icing buttons + scarf + red pointed hat with white pom-pom
    pushBox(batch, cx - 0.125, 0.29, cz, 0.018, 0.028, 0.028, '#faf6f0');
    pushBox(batch, cx - 0.125, 0.22, cz, 0.018, 0.028, 0.028, '#faf6f0');
    pushCyl(batch, cx, 0.36, cz, 0.092, 0.095, 0.038, '#c93322', 10);
    pushCyl(batch, cx, 0.56, cz, 0.088, 0.095, 0.032, '#faf6f0', 10);
    const hat = new THREE.ConeGeometry(0.086, 0.17, 10);
    _m.makeTranslation(cx, 0.65, cz);
    pushGeo(batch, hat, '#c93322', _m);
    const pom = new THREE.SphereGeometry(0.028, 8, 6);
    _m.makeTranslation(cx, 0.74, cz);
    pushGeo(batch, pom, '#faf6f0', _m);
    return;
  }

  if (t.room === 'kitchen' && name.includes('big plant')) {
    pushCyl(batch, cx, 0.17, cz, 0.12, 0.088, 0.34, '#e6ded2', 12);
    pushCyl(batch, cx, 0.33, cz, 0.128, 0.122, 0.038, '#ded4c6', 12);
    pushCyl(batch, cx, 0.335, cz, 0.105, 0.105, 0.016, '#463428', 10);
    const leaves = [
      [-0.06, 0.54, 0.02, -0.32, 0.35],
      [0.06, 0.58, -0.04, 0.28, -0.25],
      [0.02, 0.66, 0.05, 0.18, 0.42],
      [-0.04, 0.62, -0.06, -0.26, -0.32],
      [0.0, 0.72, 0.0, 0.08, 0.10],
    ] as const;
    for (const [lx, ly, lz, rx, rz] of leaves) {
      pushCyl(batch, cx + lx * 0.5, 0.34 + (ly - 0.34) * 0.5, cz + lz * 0.5, 0.010, 0.013, ly - 0.30, '#3e623c', 6, rx * 0.4, 0, rz * 0.4);
      const lf = new THREE.SphereGeometry(0.088, 8, 6);
      _q.setFromEuler(new THREE.Euler(rx, 0, rz));
      _m.compose(_p.set(cx + lx, ly, cz + lz), _q, _s.set(1.15, 0.28, 0.72));
      pushGeo(batch, lf, ly > 0.64 ? '#5e9258' : '#4a7a48', _m);
    }
    _q.identity();
    _s.set(1, 1, 1);
    return;
  }

  // ---------------- FAMILY TABLE (`room === 'table'`) ----------------
  if (t.room === 'table' && name.includes('gray rug')) {
    pushRoundedBox(batch, cx, t.top * 0.5, cz, sx, t.top, sz, 0.008, '#6b6f73', 0, 1);
    for (let i = -2; i <= 2; i++) {
      pushBox(batch, cx + i * (sx * 0.20), t.top + 0.002, cz, 0.018, 0.004, sz - 0.08, '#ebeef2', 0.45);
      pushBox(batch, cx + i * (sx * 0.20), t.top + 0.002, cz, 0.018, 0.004, sz - 0.08, '#ebeef2', -0.45);
    }
    return;
  }

  if (t.room === 'table' && name.includes('office chair')) {
    const f = face ?? 'right';
    const d = faceDir(f);
    // 5-star caster base + pneumatic stem
    pushCyl(batch, cx, t.base + 0.22, cz, 0.025, 0.032, 0.34, '#24252b', 8);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      pushBox(batch, cx + Math.cos(a) * 0.12, t.base + 0.06, cz + Math.sin(a) * 0.12, 0.22, 0.026, 0.032, '#24252b', -a);
      pushCyl(batch, cx + Math.cos(a) * 0.20, t.base + 0.028, cz + Math.sin(a) * 0.20, 0.024, 0.024, 0.028, '#1a1b20', 8, Math.PI / 2);
    }
    pushRoundedBox(batch, cx, t.base + 0.44, cz, sx * 0.90, 0.08, sz * 0.90, 0.028, '#2b2c32', 0, 1);
    pushRoundedBox(batch, cx - d.dx * (sx * 0.36), t.base + 0.78, cz - d.dz * (sz * 0.36), 0.065, 0.56, sz * 0.80, 0.026, '#23242a', 0, 1);
    for (const s of [-1, 1]) {
      pushBox(batch, cx, t.base + 0.62, cz + s * sz * 0.42, sx * 0.58, 0.032, 0.042, '#2a2b32');
    }
    return;
  }

  if (t.room === 'table' && name.includes('wooden chair')) {
    const f = face ?? 'right';
    pushRoundedBox(batch, cx, t.base + 0.43, cz, sx * 0.90, 0.06, sz * 0.90, 0.018, '#7a4a34', 0, 1);
    for (const lx of [-0.36, 0.36]) for (const lz of [-0.36, 0.36]) {
      pushCyl(batch, cx + lx * sx, t.base + 0.21, cz + lz * sz, 0.024, 0.018, 0.42, '#623a28', 8);
    }
    const backSide = opp[f];
    const spanW = f === 'left' || f === 'right' ? sz : sx;
    pushFacePanel(batch, t, backSide, 0, t.top - 0.04, spanW * 0.88, 0.075, 0.045, '#7a4a34', -0.02, 0.012);
    for (const u of [-0.28, 0, 0.28]) {
      pushFacePanel(batch, t, backSide, u * spanW, t.base + 0.70, 0.048, 0.48, 0.032, '#6e422e', -0.02);
    }
    return;
  }

  if (t.room === 'table' && name.includes('screens and laptop')) {
    // Dual back-to-back monitors (`faces: ['left', 'right']`) + sleek laptop (blank soft screens, no text!)
    for (const [ox, col] of [[-0.08, '#9ec4e0'], [0.08, '#7ca8cc']] as const) {
      pushRoundedBox(batch, cx + ox, t.base + 0.02, cz, 0.14, 0.025, 0.18, 0.008, '#30343a', 0, 1);
      pushBox(batch, cx + ox, t.base + 0.14, cz, 0.028, 0.22, 0.042, '#282c32');
      pushRoundedBox(batch, cx + ox, t.base + 0.28, cz, 0.024, 0.26, 0.34, 0.008, '#1a1c20', 0, 1);
      pushBox(glowBatch, cx + ox + (ox < 0 ? -0.016 : 0.016), t.base + 0.28, cz, 0.008, 0.22, 0.30, col);
    }
    // Small open laptop beside monitor
    pushRoundedBox(batch, cx + 0.20, t.base + 0.014, cz + 0.10, 0.18, 0.018, 0.22, 0.006, '#a8b0b8', 0, 1);
    pushRoundedBox(batch, cx + 0.28, t.base + 0.09, cz + 0.10, 0.014, 0.16, 0.22, 0.006, '#262a30', 0, 1, 0, -0.22);
    return;
  }

  if (t.room === 'table' && name.includes('family table')) {
    pushRoundedBox(batch, cx, t.top - 0.036, cz, sx, 0.072, sz, 0.020, '#85533a', 0, 2);
    pushBox(batch, cx, t.top - 0.088, cz, sx - 0.12, 0.06, sz - 0.12, '#623a28');
    for (const lx of [-0.42, 0.42]) for (const lz of [-0.42, 0.42]) {
      pushCyl(batch, cx + lx * sx, (t.base + t.top - 0.07) * 0.5, cz + lz * sz, 0.038, 0.028, h - 0.07, '#5c3424', 10);
    }
    // Chandelier with candle bulbs & red baubles suspended as its own tall piece (`top = 2.35`)!
    asPiece(t.min, t.max, 2.35, () => {
      pushCyl(batch, cx, 2.22, cz, 0.012, 0.012, 0.48, '#383430', 6);
      const hub = new THREE.SphereGeometry(0.055, 8, 6);
      _m.makeTranslation(cx, 1.96, cz);
      pushGeo(batch, hub, '#463f38', _m);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const rx = cx + Math.cos(a) * 0.28;
        const rz = cz + Math.sin(a) * 0.28;
        pushBox(batch, (cx + rx) * 0.5, 1.98, (cz + rz) * 0.5, 0.28, 0.014, 0.014, '#423c36', -a);
        pushCyl(batch, rx, 2.04, rz, 0.012, 0.012, 0.09, '#f6f2e8', 6);
        const bulb = new THREE.SphereGeometry(0.026, 6, 5);
        _m.makeTranslation(rx, 2.11, rz);
        pushGeo(glowBatch, bulb, '#fff2bc', _m);
        const bauble = new THREE.SphereGeometry(0.034, 7, 5);
        _m.makeTranslation(rx, 1.91, rz);
        pushGeo(batch, bauble, '#b82228', _m);
      }
    });
    return;
  }

  if (t.room === 'table' && name === 'plant table') {
    // Dark brown shelf/sideboard (plan leaves open vs closed unspecified — clean plain shaker silhouette + 4 green plants!)
    pushRoundedBox(batch, cx, (t.base + t.top) * 0.5, cz, sx, h - 0.04, sz, 0.014, '#33292a', 0, 1);
    pushRoundedBox(batch, cx, t.top - 0.022, cz, sx + 0.03, 0.044, sz + 0.03, 0.012, '#443636', 0, 1);
    for (let i = 0; i < 4; i++) {
      const px = t.min[0] + (sx * (i + 0.5)) / 4;
      pushCyl(batch, px, t.top + 0.075, cz, 0.068, 0.050, 0.15, i % 2 === 0 ? '#b86c4e' : '#e6dfd4', 10);
      for (let j = 0; j < 4; j++) {
        const a = (j / 4) * Math.PI * 2 + i * 0.6;
        const leaf = new THREE.SphereGeometry(0.072, 7, 5);
        _q.setFromEuler(new THREE.Euler(0.32, a, 0.25));
        _m.compose(_p.set(px + Math.cos(a) * 0.045, t.top + 0.21 + (j % 2) * 0.04, cz + Math.sin(a) * 0.045), _q, _s.set(1.1, 0.42, 0.72));
        pushGeo(batch, leaf, j % 2 === 0 ? '#4e8452' : '#64985a', _m);
      }
    }
    _q.identity();
    _s.set(1, 1, 1);
    return;
  }

  // ---------------- REMAINING ROOMS ----------------
  if (pushExtraRoomThing(batch, stoneBatch, glowBatch, t)) return;

  if (name.includes('chair')) {
    pushBox(batch, cx, t.base + 0.42, cz, sx * 0.88, 0.07, sz * 0.88, t.color);
    for (const lx of [-0.36, 0.36]) for (const lz of [-0.36, 0.36]) {
      pushBox(batch, cx + lx * sx, t.base + 0.21, cz + lz * sz, 0.055, 0.42, 0.055, t.color);
    }
    if (face) pushFacePanel(batch, t, opp[face], 0, t.base + 0.72, (face === 'left' || face === 'right' ? sz : sx) * 0.86, 0.56, 0.06, t.color, -0.02);
    return;
  }

  if (name.includes('long table')) {
    pushRoundedBox(batch, cx, t.top - 0.03, cz, sx + 0.08, 0.06, sz + 0.08, 0.022, '#eef0f3', 0, 1);
    pushRoundedBox(batch, cx, t.top - 0.14, cz - sz * 0.5 - 0.03, sx + 0.08, 0.20, 0.028, 0.012, '#e2e5ea', 0, 1);
    pushRoundedBox(batch, cx, t.top - 0.14, cz + sz * 0.5 + 0.03, sx + 0.08, 0.20, 0.028, 0.012, '#e2e5ea', 0, 1);
    pushRoundedBox(batch, cx - sx * 0.5 - 0.03, t.top - 0.14, cz, 0.028, 0.20, sz + 0.08, 0.012, '#e6e9ee', 0, 1);
    pushRoundedBox(batch, cx + sx * 0.5 + 0.03, t.top - 0.14, cz, 0.028, 0.20, sz + 0.08, 0.012, '#e6e9ee', 0, 1);
    for (const lx of [-0.40, 0.40]) for (const lz of [-0.40, 0.40]) {
      const xL = cx + lx * sx;
      const zL = cz + lz * sz;
      pushCyl(batch, xL, (t.base + t.top - 0.08) * 0.5, zL, 0.032, 0.026, h - 0.08, '#c8cfd6', 10);
      const knob = new THREE.SphereGeometry(0.048, 8, 6);
      _m.makeTranslation(xL, t.base + (h - 0.08) * 0.56, zL);
      pushGeo(batch, knob, '#d6dde4', _m);
    }
    const longZ = sz >= sx;
    for (let i = 0; i < 3; i++) {
      for (const side of [-1, 1]) {
        const u = (i - 1) * (longZ ? sz * 0.30 : sx * 0.30);
        const chx = longZ ? cx + side * (sx * 0.5 + 0.26) : cx + u;
        const chz = longZ ? cz + u : cz + side * (sz * 0.5 + 0.26);
        pushRoundedBox(batch, chx, t.base + 0.45, chz, 0.42, 0.085, 0.42, 0.028, '#8b8f94', 0, 1);
        for (const ox of [-0.17, 0.17]) for (const oz of [-0.17, 0.17]) {
          pushCyl(batch, chx + ox, t.base + 0.21, chz + oz, 0.022, 0.016, 0.42, '#565a60', 8);
        }
        const bx = longZ ? chx + side * 0.18 : chx;
        const bz = longZ ? chz : chz + side * 0.18;
        pushRoundedBox(batch, bx, t.base + 0.78, bz, longZ ? 0.075 : 0.42, 0.60, longZ ? 0.42 : 0.075, 0.028, '#7e8389', 0, 1);
      }
    }
    // Suspend dining ring chandelier as its own tall piece (`top = 2.35`) so `foldAway` hides it when looking past!
    asPiece(t.min, t.max, 2.35, () => {
      for (const [rRing, yRing] of [[0.46, 2.08], [0.30, 1.98], [0.16, 1.90]] as const) {
        const ring = new THREE.TorusGeometry(rRing, 0.014, 6, 24);
        _q.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0));
        _m.compose(_p.set(cx, yRing, cz), _q, _s.set(1, 1, 1));
        pushGeo(glowBatch, ring, '#e8d8b0', _m);
      }
      _q.identity();
      pushCyl(batch, cx, 2.34, cz, 0.01, 0.01, 0.55, '#b8bec6', 6);
    });
    return;
  }

  if (name.includes('family table')) {
    pushBox(batch, cx, t.top - 0.04, cz, sx, 0.08, sz, t.color);
    for (const lx of [-0.42, 0.42]) for (const lz of [-0.42, 0.42]) {
      pushBox(batch, cx + lx * sx, (t.base + t.top - 0.08) * 0.5, cz + lz * sz, 0.075, h - 0.08, 0.075, '#5c3424');
    }
    return;
  }

  pushBox(batch, cx, (t.base + t.top) * 0.5, cz, sx, h, sz, t.color);
  if (!face) return;

  if (name === 'television') {
    const fw = face === 'left' || face === 'right' ? sz : sx;
    pushFacePanel(batch, t, opp[face], 0, t.base + h * 0.48, fw * 0.58, h * 0.36, 0.016, '#2b2d34', 0.008);
    pushFacePanel(batch, t, face, 0, t.base + h * 0.52, fw * 0.88, h * 0.80, 0.018, '#365878', 0.011);
    return;
  }

  if (name === 'plant table') {
    pushFacePanel(batch, t, face, 0, t.top - 0.12, sx * 0.86, 0.14, 0.020, '#4c3a32', 0.010);
    for (let i = 0; i < 4; i++) {
      const px = t.min[0] + (sx * (i + 0.5)) / 4;
      pushCyl(batch, px, t.top + 0.07, cz, 0.065, 0.052, 0.14, i % 2 === 0 ? '#b86c4e' : '#e6dfd4', 8);
      const leaf = new THREE.SphereGeometry(0.09, 8, 6);
      _m.makeTranslation(px, t.top + 0.20, cz);
      pushGeo(batch, leaf, i % 2 === 0 ? '#4e8452' : '#64985a', _m);
    }
    return;
  }

  const span = face === 'left' || face === 'right' ? sz : sx;
  if (name.includes('bed')) {
    pushFacePanel(batch, t, opp[face], 0, t.top + 0.08, span * 0.72, 0.15, 0.36, '#fbf8f4', -0.22);
    pushFacePanel(batch, t, face, 0, t.top + 0.015, span * 0.96, 0.05, 0.78, '#96a6b8', -0.45);
  } else if (name.includes('glass cabinet')) {
    for (let i = 0; i < 2; i++) {
      const u = (i === 0 ? -0.25 : 0.25) * span;
      pushFacePanel(batch, t, face, u, t.base + h * 0.66, span * 0.42, h * 0.52, 0.020, '#a8c2d2', 0.012);
      pushFacePanel(batch, t, face, u, t.base + h * 0.66, span * 0.42, 0.03, 0.026, '#4a2820', 0.016);
      pushFacePanel(batch, t, face, u, t.base + h * 0.22, span * 0.42, h * 0.34, 0.020, '#44241c', 0.012);
      pushFacePanel(batch, t, face, u + (i === 0 ? 0.14 : -0.14), t.base + h * 0.28, 0.032, 0.075, 0.028, '#e2c06c', 0.022);
    }
  } else if (name.includes('mirror')) {
    pushFacePanel(batch, t, face, 0, t.base + h * 0.5, span * 0.82, h * 0.84, 0.018, '#c8d6e2', 0.012);
  } else if (faces.length === 2 || name.includes('cabinet') || name.includes('drawer') || name.includes('dresser') || name.includes('shelf')) {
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

function spanIsX(sx: number, sz: number): boolean {
  return sx >= sz;
}

function distToSegmentSq2D(px: number, pz: number, x0: number, z0: number, x1: number, z1: number): number {
  const dx = x1 - x0;
  const dz = z1 - z0;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 1e-6) return (px - x0) * (px - x0) + (pz - z0) * (pz - z0);
  const t = Math.max(0, Math.min(1, ((px - x0) * dx + (pz - z0) * dz) / lenSq));
  const cx = x0 + t * dx;
  const cz = z0 + t * dz;
  return (px - cx) * (px - cx) + (pz - cz) * (pz - cz);
}

function distToBox2D(px: number, pz: number, minX: number, minZ: number, maxX: number, maxZ: number): number {
  const dx = Math.max(minX - px, 0, px - maxX);
  const dz = Math.max(minZ - pz, 0, pz - maxZ);
  return Math.hypot(dx, dz);
}

/**
 * Computes build-time soft ambient occlusion directly into vertex colors (`batch.col`):
 * - For **foldable pieces** (`pieceTop > 0`): self-AO only (undersides, lower base contact rim, crevices),
 *   so when `foldAway()` sinks a piece to the floor, **its shade moves cleanly with it**!
 * - For **static floor & walls** (`pieceTop === 0`): soft wall-floor crease AO, vertical corner AO,
 *   plus subtle floor AO under low/permanent items (`top < 0.72` or wall-hugging north kitchen counters).
 *
 * Returns `{ min, max }` factor summary for unit tests.
 */
export function bakeFloorAmbientOcclusion(
  data: HouseFloorData,
  batches: readonly GeoBatch[],
): { minFactor: number; maxFactor: number } {
  // Static wall segments
  const walls = data.walls.map((w) => ({
    x0: w.from[0],
    z0: w.from[1],
    x1: w.to[0],
    z1: w.to[1],
  }));

  // Permanent/low occluders (skip rugs/mats and skip tall mid-room foldable pieces so no ghost shadows remain!)
  const permBoxes = data.things.filter(
    (t) => t.base < 0.35 && t.top >= 0.08 && (t.top < 0.72 || t.min[1] < 0.45),
  );

  let minFactor = 1;
  let maxFactor = 0;

  for (const batch of batches) {
    const count = batch.pos.length / 3;
    for (let i = 0; i < count; i++) {
      const x = batch.pos[i * 3];
      const y = batch.pos[i * 3 + 1];
      const z = batch.pos[i * 3 + 2];
      const nx = batch.norm[i * 3];
      const ny = batch.norm[i * 3 + 1];
      const nz = batch.norm[i * 3 + 2];
      const pieceTop = batch.pieceTop[i];

      let ao = 1.0;

      if (pieceTop > 0) {
        // Self-AO moves directly with the piece when folded!
        if (ny < -0.35) ao *= 0.76;
        if (y < 0.24) {
          const t = Math.max(0, Math.min(1, y / 0.24));
          ao *= 0.78 + 0.22 * t;
        }
        // Subtle inward crevice shading relative to piece center
        const cx = batch.piece[i * 4];
        const cz = batch.piece[i * 4 + 1];
        const hx = Math.max(0.05, batch.piece[i * 4 + 2]);
        const hz = Math.max(0.05, batch.piece[i * 4 + 3]);
        const outDot = ((x - cx) / hx) * nx + ((z - cz) / hz) * nz;
        if (outDot < -0.15) ao *= 0.88;
      } else if (x >= -0.8 && x <= 13.0 && z >= -0.9 && z <= 12.6 && y >= -0.02 && y <= 2.42) {
        // Inside house bounds: wall-floor creases & corner occlusion (skip distant lawn/sky)
        let dMin = 99;
        let dSecond = 99;
        for (let w = 0; w < walls.length; w++) {
          const wl = walls[w];
          const d = Math.sqrt(distToSegmentSq2D(x, z, wl.x0, wl.z0, wl.x1, wl.z1));
          if (d < dMin) {
            dSecond = dMin;
            dMin = d;
          } else if (d < dSecond) {
            dSecond = d;
          }
        }
        if (ny > 0.5 && y < 0.08) {
          // Floor near walls & corners
          if (dMin < 0.55) {
            const t = dMin / 0.55;
            ao *= 0.74 + 0.26 * (t * t * (3 - 2 * t));
          }
          if (dSecond < 0.55) {
            const t2 = dSecond / 0.55;
            ao *= 0.88 + 0.12 * t2;
          }
          // Soft shade under low/permanent beds, sofas, hearth, north counters
          for (let b = 0; b < permBoxes.length; b++) {
            const bx = permBoxes[b];
            const distB = distToBox2D(x, z, bx.min[0], bx.min[1], bx.max[0], bx.max[1]);
            if (distB < 0.36) {
              const tb = distB / 0.36;
              ao *= 0.72 + 0.28 * (tb * tb * (3 - 2 * tb));
            }
          }
        } else if (Math.abs(ny) < 0.5) {
          // Vertical wall surface near floor crease & room corners
          if (y < 0.34) {
            const ty = y / 0.34;
            ao *= 0.80 + 0.20 * ty;
          }
          if (dSecond < 0.48) {
            const tc = dSecond / 0.48;
            ao *= 0.82 + 0.18 * tc;
          }
        }
      }

      ao = Math.max(0.56, Math.min(1.0, ao));
      batch.col[i * 3] *= ao;
      batch.col[i * 3 + 1] *= ao;
      batch.col[i * 3 + 2] *= ao;
      if (ao < minFactor) minFactor = ao;
      if (ao > maxFactor) maxFactor = ao;
    }
  }

  return { minFactor, maxFactor };
}
