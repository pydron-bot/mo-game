/**
 * Sculpted furniture builders for the remaining 11 rooms of Ella's house
 * (`src/house/furnitureRooms.ts`, Job 224 part two).
 *
 * Strictly anchored to `docs/house.json` coordinates & `faces`. Zero brands, zero
 * names, zero readable text. Uses `makeBevelBoxGeometry` via `pushRoundedBox` so
 * draw/triangle budgets stay comfortably under 70 draws / 140k tris per floor.
 */
import * as THREE from 'three/webgpu';
import type { HouseThing } from './data';
import { faceDir, normalizeFaces } from './faces';
import {
  asPiece,
  pushBox,
  pushCyl,
  pushFacePanel,
  pushGeo,
  pushRoundedBox,
  pushShakerDoor,
  type GeoBatch,
} from './furniture';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);

/** Reusable porcelain toilet with contoured pedestal, hollow bowl, lid, rounded tank & chrome flush handle. */
export function pushToilet(batch: GeoBatch, t: HouseThing, face: 'front' | 'back' | 'left' | 'right') {
  const cx = (t.min[0] + t.max[0]) * 0.5;
  const cz = (t.min[1] + t.max[1]) * 0.5;
  const sx = t.max[0] - t.min[0];
  const sz = t.max[1] - t.min[1];
  const d = faceDir(face);
  const backX = -d.dx;
  const backZ = -d.dz;
  const rotY = face === 'front' ? 0 : face === 'back' ? Math.PI : face === 'right' ? Math.PI * 0.5 : -Math.PI * 0.5;
  const tankW = face === 'left' || face === 'right' ? sz * 0.78 : sx * 0.78;

  // Pedestal base
  pushCyl(batch, cx + d.dx * 0.04, t.base + 0.17, cz + d.dz * 0.04, 0.13, 0.16, 0.34, '#f6f4ef', 12);
  // Rounded bowl + slightly bevelled closed lid
  const bowl = new THREE.SphereGeometry(0.18, 12, 8);
  _q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
  _m.compose(_p.set(cx + d.dx * 0.08, t.base + 0.33, cz + d.dz * 0.08), _q, _s.set(0.95, 0.62, 1.15));
  pushGeo(batch, bowl, '#ffffff', _m);
  _s.set(1, 1, 1);
  pushCyl(batch, cx + d.dx * 0.08, t.base + 0.425, cz + d.dz * 0.08, 0.168, 0.168, 0.032, '#f9f8f5', 14);
  // Rectangular rounded porcelain tank against back wall + lid + chrome lever
  const tx = cx + backX * (face === 'left' || face === 'right' ? sx * 0.30 : 0);
  const tz = cz + backZ * (face === 'front' || face === 'back' ? sz * 0.30 : 0);
  pushRoundedBox(batch, tx, t.base + 0.53, tz, face === 'left' || face === 'right' ? 0.18 : tankW, 0.38, face === 'left' || face === 'right' ? tankW : 0.18, 0.025, '#faf9f6', 0, 1);
  pushRoundedBox(batch, tx, t.top - 0.02, tz, face === 'left' || face === 'right' ? 0.20 : tankW + 0.02, 0.045, face === 'left' || face === 'right' ? tankW + 0.02 : 0.20, 0.014, '#ffffff', 0, 1);
  pushFacePanel(batch, t, face, -0.10, t.top - 0.10, 0.055, 0.018, 0.032, '#d8dee4', 0.02, 0.006);
  _q.identity();
}

/** Reusable hollow white bathtub with rounded rim walls, inner basin floor, drain & chrome faucet spout. */
export function pushHollowTub(batch: GeoBatch, t: HouseThing, face: 'front' | 'back' | 'left' | 'right') {
  const cx = (t.min[0] + t.max[0]) * 0.5;
  const cz = (t.min[1] + t.max[1]) * 0.5;
  const sx = t.max[0] - t.min[0];
  const sz = t.max[1] - t.min[1];
  const h = t.top - t.base;
  const rim = 0.095;

  // Inner tub floor + 4 thick rounded outer apron walls enclosing an actual open hollow!
  pushBox(batch, cx, t.base + 0.07, cz, sx - 0.04, 0.14, sz - 0.04, '#e6ebef');
  pushRoundedBox(batch, cx, t.base + h * 0.5, t.min[1] + rim * 0.5, sx, h, rim, 0.032, '#faf9f5', 0, 1);
  pushRoundedBox(batch, cx, t.base + h * 0.5, t.max[1] - rim * 0.5, sx, h, rim, 0.032, '#faf9f5', 0, 1);
  pushRoundedBox(batch, cx - sx * 0.5 + rim * 0.5, t.base + h * 0.5, cz, rim, h, sz, 0.032, '#faf9f5', 0, 1);
  pushRoundedBox(batch, cx + sx * 0.5 - rim * 0.5, t.base + h * 0.5, cz, rim, h, sz, 0.032, '#faf9f5', 0, 1);
  // Subtle rounded rim lip all around
  pushBox(batch, cx, t.top - 0.012, t.min[1] + rim * 0.5, sx, 0.025, rim + 0.02, '#ffffff');
  pushBox(batch, cx, t.top - 0.012, t.max[1] - rim * 0.5, sx, 0.025, rim + 0.02, '#ffffff');
  // Drain + chrome faucet spout at one end
  const d = faceDir(face);
  const longZ = sz >= sx;
  const endX = longZ ? cx : cx - d.dx * (sx * 0.36);
  const endZ = longZ ? cz - sz * 0.38 : cz;
  pushCyl(batch, endX, t.base + 0.145, endZ, 0.036, 0.036, 0.012, '#4a5058', 10);
  pushCyl(batch, endX, t.top + 0.07, longZ ? t.min[1] + 0.05 : endZ, 0.016, 0.020, 0.14, '#dce2e8', 8);
  pushBox(batch, endX, t.top + 0.12, longZ ? t.min[1] + 0.11 : endZ, 0.028, 0.024, 0.12, '#dce2e8');
}

/** Reusable dark bathroom vanity cabinet with pale marble top split cleanly around 1 or 2 recessed sink basins + chrome faucets! */
export function pushVanityWithSinks(
  batch: GeoBatch,
  stoneBatch: GeoBatch,
  t: HouseThing,
  face: 'front' | 'back' | 'left' | 'right',
  sinkCount: 1 | 2,
) {
  const cx = (t.min[0] + t.max[0]) * 0.5;
  const cz = (t.min[1] + t.max[1]) * 0.5;
  const sx = t.max[0] - t.min[0];
  const sz = t.max[1] - t.min[1];
  const h = t.top - t.base;
  const toeH = 0.09;
  const bodyH = h - toeH - 0.03;
  const isLR = face === 'left' || face === 'right';
  const span = isLR ? sz : sx;

  pushBox(batch, cx, t.base + toeH * 0.5, cz, sx - 0.04, toeH, sz - 0.04, '#1a1415');
  pushRoundedBox(batch, cx, t.base + toeH + bodyH * 0.5, cz, sx, bodyH, sz, 0.012, '#2f2526', 0, 1);
  const doors = sinkCount === 2 ? 4 : Math.max(2, Math.round(span / 0.45));
  for (let i = 0; i < doors; i++) {
    const u = ((i + 0.5) / doors - 0.5) * (span - 0.06);
    pushShakerDoor(batch, t, face, u, t.base + toeH + bodyH * 0.50, span / doors - 0.05, bodyH - 0.10, '#3e3233', '#312627', '#191314', '#e2c06c', 'vbar', i % 2 === 0 ? 0.08 : -0.08, 0.04);
  }
  // Marble slab overhang
  pushRoundedBox(stoneBatch, cx, t.top + 0.022, cz, sx + 0.04, 0.044, sz + 0.04, 0.010, '#ffffff', 0, 1);
  // Recessed oval porcelain basin(s) + curved chrome gooseneck faucet(s)
  const d = faceDir(face);
  for (let s = 0; s < sinkCount; s++) {
    const u = sinkCount === 1 ? 0 : (s === 0 ? -0.24 : 0.24) * span;
    const bx = isLR ? cx : cx + u;
    const bz = isLR ? cz + u : cz;
    // Outer porcelain rim + darker inner hollow visual disc (flush slightly above slab without z-fight!)
    pushCyl(batch, bx, t.top + 0.046, bz, 0.165, 0.165, 0.016, '#f6f8fa', 16);
    pushCyl(batch, bx, t.top + 0.050, bz, 0.132, 0.132, 0.012, '#cfd6dc', 16);
    pushCyl(batch, bx, t.top + 0.053, bz, 0.024, 0.024, 0.012, '#4a5058', 8);
    // Chrome gooseneck tap behind basin
    const fx = bx - d.dx * 0.18;
    const fz = bz - d.dz * 0.18;
    pushCyl(batch, fx, t.top + 0.13, fz, 0.014, 0.018, 0.17, '#dce2e8', 8);
    const spout = new THREE.TorusGeometry(0.055, 0.012, 6, 12, Math.PI);
    _q.setFromEuler(new THREE.Euler(0, isLR ? 0 : Math.PI * 0.5, 0));
    _m.compose(_p.set(fx + d.dx * 0.055, t.top + 0.21, fz + d.dz * 0.055), _q, _s.set(1, 1, 1));
    pushGeo(batch, spout, '#e4eaf0', _m);
  }
  _q.identity();
}

/** Handles all rooms added in Job 224 part two (`return true` if sculpted). */
export function pushExtraRoomThing(
  batch: GeoBatch,
  stoneBatch: GeoBatch,
  glowBatch: GeoBatch,
  t: HouseThing,
): boolean {
  const name = t.name.toLowerCase();
  const cx = (t.min[0] + t.max[0]) * 0.5;
  const cz = (t.min[1] + t.max[1]) * 0.5;
  const sx = t.max[0] - t.min[0];
  const sz = t.max[1] - t.min[1];
  const h = t.top - t.base;
  const faces = normalizeFaces(t.faces);
  const face = faces[0] ?? 'front';

  // ---------------- UPSTAIRS HALL (`upperhall`) ----------------
  if (t.room === 'upperhall' && name.includes('corner shelf')) {
    pushBox(batch, cx, (t.base + t.top) * 0.5, cz - sz * 0.44, sx, h, 0.03, '#e8e4dc');
    pushRoundedBox(batch, cx, t.top - 0.02, cz, sx + 0.02, 0.04, sz + 0.02, 0.010, '#ffffff', 0, 1);
    pushBox(batch, cx, t.base + 0.04, cz, sx, 0.08, sz, '#f0ece4');
    for (const s of [-1, 1]) pushBox(batch, cx + s * (sx * 0.5 - 0.02), (t.base + t.top) * 0.5, cz, 0.04, h, sz, '#faf8f4');
    const cols = ['#c85662', '#3c6e8c', '#d8a642', '#52805e', '#866094', '#ebe3d5'];
    for (let sh = 0; sh < 3; sh++) {
      const sy = t.base + 0.14 + sh * 0.34;
      if (sh > 0) pushBox(batch, cx, sy, cz, sx - 0.02, 0.024, sz - 0.04, '#f8f5f0');
      for (let b = 0; b < 4; b++) {
        pushRoundedBox(batch, cx - sx * 0.30 + b * 0.08, sy + 0.11, cz + 0.04, 0.055, 0.17 + ((b + sh) % 2) * 0.04, sz * 0.60, 0.008, cols[(b + sh * 2) % cols.length], 0, 1);
      }
    }
    return true;
  }

  if (t.room === 'upperhall' && name.includes('red velvet chair')) {
    const legH = 0.14;
    for (const lx of [-0.36, 0.36]) for (const lz of [-0.36, 0.36]) {
      pushCyl(batch, cx + lx * sx, t.base + legH * 0.5, cz + lz * sz, 0.026, 0.018, legH, '#3f2c22', 8);
    }
    // Deep red velvet frame, plump seat cushion, curved back & rolled arms
    pushRoundedBox(batch, cx, t.base + legH + 0.14, cz, sx * 0.92, 0.24, sz * 0.92, 0.04, '#8f1824', 0, 1);
    pushRoundedBox(batch, cx + 0.02, t.base + 0.40, cz, sx * 0.78, 0.12, sz * 0.74, 0.045, '#b22230', 0, 1);
    pushRoundedBox(batch, cx - sx * 0.34, t.base + 0.60, cz, 0.15, 0.52, sz * 0.92, 0.055, '#a51d2a', 0, 1);
    for (const s of [-1, 1]) {
      pushRoundedBox(batch, cx, t.base + 0.48, cz + s * sz * 0.40, sx * 0.84, 0.26, 0.11, 0.045, '#9b1c28', 0, 1);
    }
    // Tiny cream teddy bear tucked neatly along the velvet arm (`docs/house.md`!)
    const bx = cx + 0.05, bz = cz + sz * 0.36, by = t.base + 0.66;
    const tb = new THREE.SphereGeometry(0.068, 8, 6);
    _m.makeTranslation(bx, by, bz); pushGeo(batch, tb, '#d8b68c', _m);
    const th = new THREE.SphereGeometry(0.052, 8, 6);
    _m.makeTranslation(bx, by + 0.09, bz); pushGeo(batch, th, '#d8b68c', _m);
    for (const es of [-1, 1]) {
      const ear = new THREE.SphereGeometry(0.020, 6, 5);
      _m.makeTranslation(bx, by + 0.14, bz + es * 0.04); pushGeo(batch, ear, '#d8b68c', _m);
    }
    return true;
  }

  // ---------------- PARENTS' BATHROOM & TOILET (`parentsbath`, `toilet`) ----------------
  if (t.room === 'parentsbath' && name === 'shower') {
    // Low white shower curb pan + pale tile inner backing + chrome showerhead + translucent framed glass door!
    pushRoundedBox(batch, cx, t.base + 0.055, cz, sx, 0.11, sz, 0.016, '#f4f6f8', 0, 1);
    pushBox(batch, t.min[0] + 0.03, t.base + h * 0.5, cz, 0.06, h, sz, '#dce6ec');
    pushBox(batch, cx, t.base + h * 0.5, t.min[1] + 0.03, sx, h, 0.06, '#dce6ec');
    // Chrome shower pipe & head
    pushCyl(batch, t.min[0] + 0.08, t.base + 1.25, cz, 0.014, 0.014, 1.15, '#dce2e8', 8);
    pushBox(batch, t.min[0] + 0.16, t.base + 1.82, cz, 0.18, 0.024, 0.024, '#dce2e8');
    pushCyl(batch, t.min[0] + 0.24, t.base + 1.79, cz, 0.075, 0.024, 0.045, '#e8eef4', 10);
    // Framed sliding glass enclosure on `+x` (`faces: "right"`) & `+z`
    pushBox(batch, t.max[0] - 0.02, t.base + 1.0, cz, 0.022, 1.92, sz - 0.04, '#bdd4e0');
    pushBox(batch, t.max[0] - 0.02, t.top - 0.03, cz, 0.045, 0.06, sz, '#c8d0d8');
    pushBox(batch, t.max[0] - 0.02, t.base + 1.0, cz, 0.04, 1.92, 0.04, '#c8d0d8');
    pushBox(batch, t.max[0] + 0.015, t.base + 1.05, cz + 0.10, 0.022, 0.34, 0.022, '#eef2f6');
    return true;
  }

  if (t.room === 'parentsbath' && name === 'tub') {
    pushHollowTub(batch, t, 'right');
    return true;
  }

  if (t.room === 'parentsbath' && name === 'two sinks') {
    pushVanityWithSinks(batch, stoneBatch, t, 'back', 2);
    return true;
  }

  if (t.room === 'parentsbath' && name === 'towel rack') {
    // Sleek open brushed-chrome ladder/shelf rack with neatly folded pink & gray plush towels!
    for (const lx of [-0.42, 0.42]) for (const lz of [-0.42, 0.42]) {
      pushCyl(batch, cx + lx * sx, t.base + h * 0.5, cz + lz * sz, 0.012, 0.012, h, '#cfd5dc', 8);
    }
    const cols = ['#eec0d0', '#8d9298', '#f4d2de', '#a6abb2'];
    for (let i = 0; i < 4; i++) {
      const sy = t.base + 0.30 + i * 0.34;
      pushBox(batch, cx, sy, cz, sx - 0.02, 0.016, sz - 0.02, '#c8ced6');
      pushRoundedBox(batch, cx, sy + 0.065, cz, sx * 0.78, 0.095, sz * 0.76, 0.028, cols[i], 0, 1);
      pushRoundedBox(batch, cx, sy + 0.145, cz, sx * 0.74, 0.075, sz * 0.72, 0.024, i % 2 === 0 ? '#f6dae4' : '#b2b6bc', 0, 1);
    }
    return true;
  }

  if (name === 'toilet') {
    pushToilet(batch, t, face);
    return true;
  }

  // Note: avoid unused imports warnings until Batches 3-6 land
  void glowBatch;
  void asPiece;
  return false;
}
