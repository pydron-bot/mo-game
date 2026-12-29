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
import { HOUSE_DATA, HOUSE_INTERACTIVES, type HouseFloorData, type HouseFloorId, type HouseThing } from './data';
import { faceDir, normalizeFaces } from './faces';

const FLOOR_COLORS: Record<string, string> = {
  carpet: '#d5c4ac',
  tile: '#9f9488',
  closet: '#c7b69e',
  concrete: '#b4b0aa',
};

interface GeoBatch {
  pos: number[];
  norm: number[];
  col: number[];
  idx: number[];
}

function newBatch(): GeoBatch {
  return { pos: [], norm: [], col: [], idx: [] };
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
  geo.setIndex(batch.idx);
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  return mesh;
}

interface FoldingWall {
  mesh: THREE.Mesh;
  z: number;
  x0: number;
  x1: number;
  floor: HouseFloorId;
  curScale: number;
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
 * Builds the fluffy pastel **rainbow dumpling** plushie sitting on the long seat of the sofa:
 * round plump layered rainbow body, **two cute stubby arms**, **two cute stubby legs** (NOT an octopus!),
 * tiny happy eyes & rosy cheeks facing `t.faces`. Soft decor: NO collider!
 */
function pushRainbowDumpling(batch: GeoBatch, t: HouseThing) {
  const cx = (t.min[0] + t.max[0]) * 0.5;
  const cz = (t.min[1] + t.max[1]) * 0.5;
  const face = normalizeFaces(t.faces)[0] ?? 'front';
  const dir = faceDir(face);
  const tx = -dir.dz;
  const tz = dir.dx;
  const baseY = t.base;

  const bands: Array<[number, number, number, string]> = [
    [0.14, 0.25, 0.27, '#f8b8d0'],
    [0.24, 0.26, 0.25, '#ffd2a8'],
    [0.34, 0.24, 0.23, '#fff0a8'],
    [0.44, 0.21, 0.20, '#bce8c8'],
    [0.53, 0.16, 0.15, '#b8dcfa'],
    [0.61, 0.10, 0.11, '#d6c2f4'],
  ];
  for (const [dy, r, h, col] of bands) {
    const g = new THREE.SphereGeometry(r, 14, 10);
    _m.compose(_p.set(cx, baseY + dy, cz), _q.identity(), _s.set(1.06, (h / (r * 2)) * 1.35, 1.02));
    pushGeo(batch, g, col, _m);
  }
  _s.set(1, 1, 1);

  for (const side of [-1, 1]) {
    const arm = new THREE.SphereGeometry(0.075, 10, 8);
    _m.compose(_p.set(cx + tx * side * 0.27 + dir.dx * 0.04, baseY + 0.30, cz + tz * side * 0.27 + dir.dz * 0.04), _q.identity(), _s.set(1.15, 0.85, 0.92));
    pushGeo(batch, arm, side < 0 ? '#ffd2a8' : '#b8dcfa', _m);
  }
  for (const side of [-1, 1]) {
    const leg = new THREE.SphereGeometry(0.08, 10, 8);
    _m.compose(_p.set(cx + tx * side * 0.12 + dir.dx * 0.14, baseY + 0.07, cz + tz * side * 0.12 + dir.dz * 0.14), _q.identity(), _s.set(0.95, 0.72, 1.2));
    pushGeo(batch, leg, side < 0 ? '#f4a4c4' : '#c6b4f0', _m);
  }
  _s.set(1, 1, 1);

  for (const side of [-1, 1]) {
    pushBox(batch, cx + tx * side * 0.085 + dir.dx * 0.245, baseY + 0.39, cz + tz * side * 0.085 + dir.dz * 0.245, 0.032, 0.038, 0.025, '#2b1e24');
    pushBox(batch, cx + tx * side * 0.135 + dir.dx * 0.235, baseY + 0.34, cz + tz * side * 0.135 + dir.dz * 0.235, 0.045, 0.026, 0.022, '#f294b4');
  }
  pushBox(batch, cx + dir.dx * 0.248, baseY + 0.34, cz + dir.dz * 0.248, 0.052, 0.018, 0.020, '#8c4c5c');
}

/** Measured furniture (`things`) oriented strictly by `docs/house.json` `faces`! */
function pushThing(batch: GeoBatch, t: HouseThing) {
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

  pushBox(batch, cx, (t.base + t.top) * 0.5, cz, sx, h, sz, t.color);
  if (!face) return;

  if (name === 'fridge') {
    pushFacePanel(batch, t, face, -sx * 0.24, t.base + h * 0.66, sx * 0.45, h * 0.60, 0.022, '#cfd5dc');
    pushFacePanel(batch, t, face, sx * 0.24, t.base + h * 0.66, sx * 0.45, h * 0.60, 0.022, '#cfd5dc');
    pushFacePanel(batch, t, face, 0, t.base + h * 0.19, sx * 0.92, h * 0.30, 0.022, '#c5cbd4');
    pushFacePanel(batch, t, face, 0, t.base + h * 0.66, 0.022, h * 0.60, 0.026, '#565c64', 0.015);
    pushFacePanel(batch, t, face, -0.06, t.base + h * 0.62, 0.026, 0.34, 0.042, '#f0f3f7', 0.028);
    pushFacePanel(batch, t, face, 0.06, t.base + h * 0.62, 0.026, 0.34, 0.042, '#f0f3f7', 0.028);
    pushFacePanel(batch, t, face, 0, t.base + h * 0.31, sx * 0.54, 0.028, 0.042, '#f0f3f7', 0.028);
    const magCols = ['#e56c9c', '#4a92d8', '#f4c44e', '#6cb878', '#e86848', '#a878d8'];
    for (let i = 0; i < 9; i++) {
      const mx = ((i % 3) - 1) * 0.16 + (i > 5 ? 0.05 : -0.04);
      const my = t.base + h * (0.49 + Math.floor(i / 3) * 0.13);
      pushFacePanel(batch, t, face, mx, my, 0.055, 0.058, 0.018, magCols[i % magCols.length], 0.026);
    }
    pushFacePanel(batch, t, opp[face], 0, t.base + 0.24, sx * 0.78, 0.34, 0.018, '#545860', 0.008);
    return;
  }

  if (name === 'television') {
    const fw = face === 'left' || face === 'right' ? sz : sx;
    pushFacePanel(batch, t, face, 0, t.base + h * 0.52, fw * 0.88, h * 0.80, 0.018, '#365878', 0.011);
    pushFacePanel(batch, t, face, -fw * 0.18, t.base + h * 0.54, fw * 0.18, h * 0.42, 0.012, '#6ea8c8', 0.018);
    pushFacePanel(batch, t, face, 0, t.base + h * 0.06, fw * 0.18, 0.025, 0.016, '#58c878', 0.014);
    pushFacePanel(batch, t, opp[face], 0, t.base + h * 0.48, fw * 0.58, h * 0.36, 0.016, '#2b2d34', 0.008);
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
    pushFacePanel(batch, t, opp[face], 0, t.top + 0.04, span * 0.96, h * 0.42, 0.14, '#545459', -0.05);
    pushFacePanel(batch, t, face, 0, t.base + h * 0.42, span * 0.88, h * 0.22, 0.024, '#7d7d84', 0.010);
  } else if (name.includes('bed')) {
    pushFacePanel(batch, t, opp[face], 0, t.top + 0.06, span * 0.68, 0.12, 0.34, '#f8f4ee', -0.22);
  } else if (name.includes('fireplace')) {
    pushFacePanel(batch, t, face, 0, t.base + h * 0.38, span * 0.52, h * 0.56, 0.026, '#261e1a', 0.010);
    pushFacePanel(batch, t, face, 0, t.base + h * 0.24, span * 0.28, h * 0.24, 0.022, '#e87838', 0.018);
  } else if (name.includes('mirror')) {
    pushFacePanel(batch, t, face, 0, t.base + h * 0.5, span * 0.82, h * 0.84, 0.018, '#b8cad8', 0.010);
  } else if (faces.length === 2 || name.includes('cabinet') || name.includes('drawer') || name.includes('dresser') || name.includes('shelf') || name.includes('counter') || name.includes('island')) {
    for (const f of faces) {
      const fSpan = f === 'left' || f === 'right' ? sz : sx;
      pushFacePanel(batch, t, f, 0, t.base + h * 0.5, fSpan * 0.86, h * 0.72, 0.018, '#cfc4b2', 0.008);
      if (fSpan >= 0.6) {
        pushFacePanel(batch, t, f, -fSpan * 0.12, t.base + h * 0.55, 0.036, 0.036, 0.026, '#d8b65c', 0.018);
        pushFacePanel(batch, t, f, fSpan * 0.12, t.base + h * 0.55, 0.036, 0.036, 0.026, '#d8b65c', 0.018);
      }
    }
  }
}

function buildFloorMesh(
  floor: HouseFloorId,
  data: HouseFloorData,
  solidMat: THREE.Material,
  glassMat: THREE.Material,
  wallMat: THREE.Material,
  foldList: FoldingWall[],
): THREE.Group {
  const group = new THREE.Group();
  group.name = `house-floor-${floor}`;
  const staticBatch = newBatch();
  const glassBatch = newBatch();
  const ceil = HOUSE_DATA.ceiling;
  const th = HOUSE_DATA.wall;
  const doorH = HOUSE_DATA.doorHeight;

  // Room floors from measured outlines (`docs/house.json`)
  for (const r of data.rooms) {
    const col = FLOOR_COLORS[r.floor];
    if (!col) continue;
    const shape = new THREE.Shape(r.outline.map((p) => new THREE.Vector2(p[0], -p[1])));
    const sGeo = new THREE.ShapeGeometry(shape);
    sGeo.rotateX(-Math.PI / 2);
    pushGeo(staticBatch, sGeo, col);
    if (r.accent) {
      const xs = r.outline.map((p) => p[0]);
      const zs = r.outline.map((p) => p[1]);
      const maxX = Math.max(...xs);
      const minZ = Math.min(...zs);
      const maxZ = Math.max(...zs);
      // Offset 0.085 m off wall plane (th/2=0.06) to prevent ANY coplanar wall z-fight speckles!
      pushBox(staticBatch, maxX - 0.095, ceil * 0.5, (minZ + maxZ) * 0.5, 0.025, ceil - 0.04, Math.max(0.2, maxZ - minZ - 0.14), r.accent.color);
    }
  }

  // Walls: horizontal south-facing walls become individually foldable; others merge!
  for (const w of data.walls) {
    const [px, pz] = w.from;
    const [qx, qz] = w.to;
    const len = Math.hypot(qx - px, qz - pz);
    if (len < 0.01) continue;
    const rot = -Math.atan2(qz - pz, qx - px);
    const isHoriz = Math.abs(qz - pz) < 0.05;
    const wallBatch = isHoriz ? newBatch() : staticBatch;
    const wallGlass = glassBatch;
    const wCol = '#ece6dc';

    const put = (s: number, e: number, b: number, t: number, col: string, isGlass = false) => {
      if (e - s < 0.01) return;
      const top = Math.min(t, ceil);
      if (top <= b) return;
      const d = (s + e) * 0.5 / len;
      const wx = px + (qx - px) * d;
      const wz = pz + (qz - pz) * d;
      const target = isGlass ? wallGlass : wallBatch;
      const sx = e - s + (s <= 0 ? 0.02 : 0) + (e >= len ? 0.02 : 0);
      pushBox(target, wx, (b + top) * 0.5, wz, sx, top - b, th, col, rot);
    };

    const sorted = [...w.openings].sort((a, b) => a.from - b.from);
    let at = 0;
    for (const o of sorted) {
      put(at, o.from, 0, ceil, wCol);
      at = Math.max(at, o.to);
      if (o.kind === 'rail') {
        for (let i = o.from; i <= o.to; i += 0.14) put(i, i + 0.035, 0, 0.9, '#3a2320');
        put(o.from, o.to, 0.9, 0.97, '#3a2320');
      } else if (o.kind === 'window') {
        put(o.from, o.to, 0, 0.78, wCol);
        put(o.from, o.to, 0.78, 2.02, '#a7cce2', true);
        put(o.from, o.to, 2.02, ceil, wCol);
      } else if (o.kind === 'glassdoor' || o.kind === 'sidelight') {
        put(o.from, o.to, 0.02, doorH, '#b8d7ea', true);
        put(o.from, o.to, doorH, ceil, wCol);
      } else if (o.kind === 'lockeddoor') {
        // Storage room door stays shut forever — plain white panel with no knob highlight!
        put(o.from, o.to, 0.02, doorH, '#ebe7e0');
        put(o.from, o.to, doorH, ceil, wCol);
      } else if (o.kind === 'garagedoor') {
        put(o.from, o.to, 0.02, 2.1, '#f0ede7');
        put(o.from, o.to, 2.1, ceil, wCol);
      } else if (o.kind === 'slidingdoor') {
        put(o.from, o.to, doorH, ceil, wCol);
      } else {
        // Walkable `door` / `open`
        put(o.from, o.to, doorH, ceil, wCol);
      }
    }
    put(at, len, 0, ceil, wCol);

    if (isHoriz && wallBatch.idx.length > 0) {
      const m = finalizeBatch(wallBatch, wallMat, `house-hwall-${floor}-${foldList.length}`);
      group.add(m);
      foldList.push({
        mesh: m,
        z: (pz + qz) * 0.5,
        x0: Math.min(px, qx),
        x1: Math.max(px, qx),
        floor,
        curScale: 1,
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
  for (const t of data.things) {
    pushThing(staticBatch, t);
  }

  // Christmas trees inside every room (`trees`)
  const landingH = HOUSE_DATA.first.stairs.landing.height;
  for (const t of data.trees) {
    const baseY = t.room === 'stairs' ? landingH : 0;
    for (let i = 0; i < 4; i++) {
      const cone = new THREE.ConeGeometry(0.40 * (t.height * 0.5) * (1 - i * 0.19), t.height * 0.36, 10);
      _m.makeTranslation(t.at[0], baseY + t.height * (0.22 + i * 0.19), t.at[1]);
      pushGeo(staticBatch, cone, t.color, _m);
    }
    // Tiny warm gold star on top
    const star = new THREE.OctahedronGeometry(0.08);
    _m.makeTranslation(t.at[0], baseY + t.height * 0.98, t.at[1]);
    pushGeo(staticBatch, star, '#f6c854', _m);
  }

  // Stairs (on first floor, leading up to landing & upper hall)
  if (floor === 'first') {
    const st = HOUSE_DATA.first.stairs;
    const S = HOUSE_DATA.story;
    const n = st.lower.steps;
    const dz = (st.lower.max[1] - st.lower.min[1]) / n;
    const xm = (st.lower.min[0] + st.lower.max[0]) * 0.5;
    const ww = st.lower.max[0] - st.lower.min[0];
    for (let i = 0; i < n; i++) {
      const top = (st.landing.height * (i + 1)) / (n + 1);
      pushBox(staticBatch, xm, top * 0.5, st.lower.max[1] - dz * (i + 0.5), ww, top, dz, '#d5c4ac');
    }
    pushBox(
      staticBatch,
      (st.landing.min[0] + st.landing.max[0]) * 0.5,
      st.landing.height - 0.1,
      (st.landing.min[1] + st.landing.max[1]) * 0.5,
      ww,
      0.2,
      st.landing.max[1] - st.landing.min[1],
      '#d5c4ac',
    );
    const k = st.upper.steps;
    const dx = (st.upper.max[0] - st.upper.min[0]) / k;
    for (let i = 0; i < k; i++) {
      const top = st.landing.height + ((S - st.landing.height) * (i + 1)) / k;
      pushBox(staticBatch, st.upper.max[0] - dx * (i + 0.5), top - 0.15, (st.upper.min[1] + st.upper.max[1]) * 0.5, dx, 0.3, st.upper.max[1] - st.upper.min[1], '#d5c4ac');
    }

    // Outside porch, driveway, herb bed, front tree, & frosted backyard lawn (`docs/house.json`)
    const out = HOUSE_DATA.outside;
    pushBox(staticBatch, 6.2, -0.06, -4.2, 22, 0.08, 8.8, '#536455'); // frosty backyard lawn
    pushBox(staticBatch, 6.2, -0.06, 13.5, 22, 0.08, 9.0, '#6c756c'); // front lawn
    pushBox(staticBatch, (out.porch.min[0] + out.porch.max[0]) * 0.5, 0.04, (out.porch.min[1] + out.porch.max[1]) * 0.5, out.porch.max[0] - out.porch.min[0], 0.12, out.porch.max[1] - out.porch.min[1], '#c9c2b6');
    pushBox(staticBatch, (out.driveway.min[0] + out.driveway.max[0]) * 0.5, 0.01, (out.driveway.min[1] + out.driveway.max[1]) * 0.5, out.driveway.max[0] - out.driveway.min[0], 0.04, out.driveway.max[1] - out.driveway.min[1], '#9a9894');
    pushBox(staticBatch, (out.herbs.min[0] + out.herbs.max[0]) * 0.5, out.herbs.height * 0.5, (out.herbs.min[1] + out.herbs.max[1]) * 0.5, out.herbs.max[0] - out.herbs.min[0], out.herbs.height, out.herbs.max[1] - out.herbs.min[1], '#4e6c4e');
    // Bare front ornament tree
    const ft = out.frontTree;
    const trunk = new THREE.CylinderGeometry(0.16, 0.24, ft.height * 0.5, 8);
    _m.makeTranslation(ft.at[0], ft.height * 0.25, ft.at[1]);
    pushGeo(staticBatch, trunk, '#4e3c32', _m);
  }

  group.add(finalizeBatch(staticBatch, solidMat, `house-static-${floor}`));
  if (glassBatch.idx.length > 0) group.add(finalizeBatch(glassBatch, glassMat, `house-glass-${floor}`));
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
  private readonly dimVeils: RoomDimVeil[] = [];
  private readonly solidMat: THREE.MeshLambertNodeMaterial;
  private readonly wallMat: THREE.MeshLambertNodeMaterial;
  private readonly glassMat: THREE.MeshBasicNodeMaterial;
  private readonly dimMat: THREE.MeshBasicNodeMaterial;
  private readonly ringMesh: THREE.Mesh;
  private readonly dotGroup = new THREE.Group();
  private activeFloor: HouseFloorId = 'first';

  constructor() {
    this.group.name = 'mo-measured-house';
    this.group.visible = false;

    this.solidMat = new THREE.MeshLambertNodeMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    this.wallMat = new THREE.MeshLambertNodeMaterial({ vertexColors: true, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    this.glassMat = new THREE.MeshBasicNodeMaterial({ vertexColors: true, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false });
    this.dimMat = new THREE.MeshBasicNodeMaterial({ color: 0x1a202c, transparent: true, opacity: 0.52, side: THREE.DoubleSide, depthWrite: false });

    // Lights are owned and retuned by `MoRenderer` (reusing the 3 scene lights avoids 3↔5 light shader recompiles).
    this.firstGroup = buildFloorMesh('first', HOUSE_DATA.first, this.solidMat, this.glassMat, this.wallMat, this.foldWalls);
    this.upperGroup = buildFloorMesh('upper', HOUSE_DATA.upper, this.solidMat, this.glassMat, this.wallMat, this.foldWalls);
    this.upperGroup.visible = false;
    this.group.add(this.firstGroup, this.upperGroup);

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

  sync(ellaX: number, ellaY: number, ellaZ: number, floor: HouseFloorId, nearestX: number | null, nearestZ: number | null, elapsed: number, dt: number, camZ = ellaZ + 6.4) {
    this.activeFloor = floor;
    this.firstGroup.visible = floor === 'first';
    this.upperGroup.visible = floor === 'upper';

    // Only the room Ella currently stands in renders at full brightness; other rooms softly dim!
    for (const v of this.dimVeils) {
      if (v.floor !== floor) { v.mesh.visible = false; continue; }
      const inside = ellaX >= v.minX && ellaX <= v.maxX && ellaZ >= v.minZ && ellaZ <= v.maxZ;
      v.mesh.visible = !inside;
    }

    // Smoothly fold horizontal walls sitting between active camera and Ella (works from BOTH south and window sides!).
    const minCZ = Math.min(ellaZ, camZ);
    const maxCZ = Math.max(ellaZ, camZ);
    for (const fw of this.foldWalls) {
      if (fw.floor !== floor) continue;
      const inSpan = ellaX > fw.x0 - 1.2 && ellaX < fw.x1 + 1.2;
      const shouldFold = inSpan && fw.z > minCZ + 0.15 && fw.z < maxCZ - 0.15;
      const target = shouldFold ? 0.06 : 1.0;
      fw.curScale += (target - fw.curScale) * Math.min(1, dt * 10);
      fw.mesh.scale.y = fw.curScale;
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
    this.wallMat.dispose();
    this.glassMat.dispose();
    this.dimMat.dispose();
  }
}
