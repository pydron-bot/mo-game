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
  pushGarland,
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

  // ---------------- HALL BATHROOM (`hallbath`) ----------------
  if (t.room === 'hallbath' && name === 'sink cabinet') {
    pushVanityWithSinks(batch, stoneBatch, t, 'front', 1);
    return true;
  }

  if (t.room === 'hallbath' && name === 'tub') {
    pushHollowTub(batch, t, 'left');
    return true;
  }

  // ---------------- PARENTS' ROOM (`parents`) ----------------
  if (t.room === 'parents' && name === 'bed') {
    const legH = 0.08;
    for (const lx of [-0.46, 0.46]) for (const lz of [-0.45, 0.45]) {
      pushCyl(batch, cx + lx * sx, t.base + legH * 0.5, cz + lz * sz, 0.036, 0.028, legH, '#3f383a', 8);
    }
    pushRoundedBox(batch, cx, t.base + legH + 0.11, cz, sx, 0.22, sz, 0.032, '#4f4648', 0, 1);
    pushRoundedBox(batch, cx, t.top - 0.14, cz + 0.02, sx - 0.06, 0.26, sz - 0.06, 0.065, '#faf6f0', 0, 1);
    // Cozy taupe/cream folded quilt over lower 70% (`+z`) + crisp rolled top sheet cuff
    pushRoundedBox(batch, cx, t.top - 0.05, cz + sz * 0.15, sx + 0.04, 0.18, sz * 0.70, 0.06, '#d9d0c4', 0, 1);
    pushRoundedBox(batch, cx, t.top - 0.01, cz - sz * 0.17, sx + 0.02, 0.10, 0.18, 0.04, '#f8f5ef', 0, 1);
    // 4 plump pillows resting near headboard (`-z`)
    for (const [pxOff, pzOff, col] of [[-0.42, -0.34, '#fffdf9'], [0.42, -0.34, '#fffdf9'], [-0.36, -0.22, '#cfc6bc'], [0.36, -0.22, '#cfc6bc']] as const) {
      pushRoundedBox(batch, cx + pxOff, t.top + 0.07, cz + pzOff * sz, 0.62, 0.15, 0.34, 0.06, col, 0, 1, 0.22);
    }
    return true;
  }

  if (t.room === 'parents' && name.includes('tall headboard')) {
    pushRoundedBox(batch, cx, (t.base + t.top) * 0.5, cz, sx, h, sz, 0.055, '#51474a', 0, 2);
    // Vertical tufted channel bolsters
    for (let i = 0; i < 6; i++) {
      const ux = t.min[0] + ((i + 0.5) / 6) * sx;
      pushRoundedBox(batch, ux, t.base + 0.88, cz + sz * 0.44, sx / 6 - 0.025, 0.92, 0.08, 0.032, '#5c5255', 0, 1);
    }
    // Delicate garland of green boughs & red bows draped over the high headboard
    pushGarland(batch, t.min[0] + 0.12, cz + sz * 0.52, t.max[0] - 0.12, cz + sz * 0.52, t.top - 0.06, 0.05, false);
    return true;
  }

  if (t.room === 'parents' && name.startsWith('nightstand')) {
    const legH = 0.08;
    for (const lx of [-0.40, 0.40]) for (const lz of [-0.40, 0.40]) {
      pushCyl(batch, cx + lx * sx, t.base + legH * 0.5, cz + lz * sz, 0.024, 0.018, legH, '#888c92', 8);
    }
    pushRoundedBox(batch, cx, t.base + legH + (h - legH - 0.03) * 0.5, cz, sx, h - legH - 0.03, sz, 0.016, '#b9bcc2', 0, 1);
    pushRoundedBox(batch, cx, t.top - 0.018, cz, sx + 0.025, 0.036, sz + 0.025, 0.012, '#cfd3d8', 0, 1);
    for (const dy of [-0.11, 0.11]) {
      pushShakerDoor(batch, t, 'front', 0, t.base + legH + (h - legH) * 0.46 + dy, sx * 0.82, 0.19, '#d6dce2', '#c8ced6', '#7a8088', '#e0be6c', 'knob');
    }
    // Glowing golden bedside lamp
    pushCyl(batch, cx, t.top + 0.09, cz, 0.048, 0.064, 0.18, '#c8b27c', 10);
    pushCyl(glowBatch, cx, t.top + 0.25, cz, 0.082, 0.118, 0.18, '#fff0c0', 12);
    return true;
  }

  if (t.room === 'parents' && name === 'chest of drawers') {
    pushBox(batch, cx, t.base + 0.04, cz, sx - 0.04, 0.08, sz - 0.04, '#8b857c');
    pushRoundedBox(batch, cx, t.base + 0.08 + (h - 0.12) * 0.5, cz, sx, h - 0.12, sz, 0.016, '#b9b3a8', 0, 1);
    pushRoundedBox(batch, cx, t.top - 0.02, cz, sx + 0.025, 0.04, sz + 0.025, 0.012, '#cbc5ba', 0, 1);
    for (let r = 0; r < 4; r++) {
      pushShakerDoor(batch, t, 'right', 0, t.base + 0.22 + r * 0.23, sz * 0.86, 0.20, '#d8dfe4', '#c9cfd4', '#868078', '#e0be6c', 'knob', -0.14);
      pushFacePanel(batch, t, 'right', 0.14, t.base + 0.22 + r * 0.23, 0.026, 0.026, 0.024, '#e0be6c', 0.025, 0.008);
    }
    return true;
  }

  if (t.room === 'parents' && name.includes('dressing table')) {
    // Vanity desk on 4 slender legs + two slim drawers + sculpted heart-shaped silver mirror!
    for (const lx of [-0.42, 0.42]) for (const lz of [-0.44, 0.44]) {
      pushCyl(batch, cx + lx * sx, t.base + (h - 0.14) * 0.5, cz + lz * sz, 0.022, 0.016, h - 0.14, '#b8bcc2', 8);
    }
    pushRoundedBox(batch, cx, t.top - 0.075, cz, sx, 0.13, sz, 0.016, '#cfd3d8', 0, 1);
    pushRoundedBox(batch, cx, t.top - 0.016, cz, sx + 0.03, 0.032, sz + 0.03, 0.012, '#dfe3e8', 0, 1);
    for (const s of [-1, 1]) {
      pushShakerDoor(batch, t, 'right', s * sz * 0.23, t.top - 0.075, sz * 0.40, 0.09, '#e0e4e8', '#cfd4da', '#8e949c', '#e0be6c', 'knob');
    }
    // Heart-shaped mirror (`2 rounded upper lobes + angled diamond lower tip` against west wall `-x`)
    const mx = t.min[0] + 0.055;
    const my = t.top + 0.34;
    for (const s of [-1, 1]) {
      const lobe = new THREE.CylinderGeometry(0.14, 0.14, 0.032, 14);
      lobe.rotateZ(Math.PI / 2);
      pushGeo(batch, lobe, '#dce2e8', new THREE.Matrix4().makeTranslation(mx, my + 0.11, cz + s * 0.11));
      const gLobe = new THREE.CylinderGeometry(0.11, 0.11, 0.036, 14);
      gLobe.rotateZ(Math.PI / 2);
      pushGeo(batch, gLobe, '#c4d6e4', new THREE.Matrix4().makeTranslation(mx + 0.008, my + 0.11, cz + s * 0.11));
    }
    pushRoundedBox(batch, mx, my - 0.03, cz, 0.034, 0.28, 0.28, 0.012, '#dce2e8', 0, 1, Math.PI * 0.25);
    pushBox(batch, mx + 0.010, my - 0.03, cz, 0.034, 0.21, 0.21, '#c4d6e4', 0);
    // Tiny cushioned vanity stool
    pushCyl(batch, cx + 0.32, 0.22, cz, 0.14, 0.14, 0.40, '#e8e4dc', 12);
    return true;
  }

  if (t.room === 'parents' && name.includes('photographs')) {
    pushBox(batch, cx, t.base + 0.04, cz, sx - 0.04, 0.08, sz - 0.04, '#7d766e');
    pushRoundedBox(batch, cx, t.base + 0.08 + (h - 0.12) * 0.5, cz, sx, h - 0.12, sz, 0.016, '#a39c94', 0, 1);
    pushRoundedBox(batch, cx, t.top - 0.02, cz, sx + 0.03, 0.04, sz + 0.03, 0.012, '#b8b0a6', 0, 1);
    for (let r = 0; r < 2; r++) for (let cIdx = 0; cIdx < 3; cIdx++) {
      pushShakerDoor(batch, t, 'left', (cIdx - 1) * (sz * 0.30), t.base + 0.28 + r * 0.30, sz * 0.27, 0.26, '#c2bbb2', '#b0a9a0', '#706a62', '#d8b65c', 'knob');
    }
    // Two tiny blank framed sepia photo cards standing upright on top (zero faces/words!)
    for (const pz of [-0.34, 0.26]) {
      pushRoundedBox(batch, cx + 0.04, t.top + 0.11, cz + pz, 0.03, 0.20, 0.16, 0.008, '#4c382c', 0, 1);
      pushBox(batch, cx + 0.022, t.top + 0.11, cz + pz, 0.012, 0.15, 0.12, '#d8c4a4');
    }
    return true;
  }

  if (t.room === 'parents' && name.includes('television cabinet')) {
    const legH = 0.08;
    for (const lx of [-0.46, 0.46]) for (const lz of [-0.38, 0.38]) {
      pushCyl(batch, cx + lx * sx, t.base + legH * 0.5, cz + lz * sz, 0.028, 0.022, legH, '#665c54', 8);
    }
    pushRoundedBox(batch, cx, t.base + legH + (h - legH - 0.04) * 0.5, cz, sx, h - legH - 0.04, sz, 0.018, '#a39c94', 0, 1);
    pushRoundedBox(batch, cx, t.top - 0.022, cz, sx + 0.03, 0.044, sz + 0.03, 0.012, '#b8b0a6', 0, 1);
    for (let i = 0; i < 4; i++) {
      const u = ((i + 0.5) / 4 - 0.5) * (sx - 0.08);
      pushShakerDoor(batch, t, 'back', u, t.base + legH + (h - legH) * 0.46, sx / 4 - 0.05, h - legH - 0.14, '#c8c2b8', '#b8b0a6', '#6d665e', '#d8b65c', 'knob');
      pushFacePanel(batch, t, 'front', u, t.base + legH + (h - legH) * 0.46, sx / 4 - 0.06, h - legH - 0.18, 0.014, '#928b83', 0.008);
    }
    return true;
  }

  if (t.room === 'parents' && name === 'television') {
    pushRoundedBox(batch, cx, (t.base + t.top) * 0.5, cz, sx, h, sz, 0.014, '#1b1c22', 0, 1);
    pushFacePanel(batch, t, 'back', 0, t.base + h * 0.52, sx * 0.90, h * 0.82, 0.016, '#283644', 0.010);
    pushFacePanel(batch, t, 'front', 0, t.base + h * 0.48, sx * 0.58, h * 0.38, 0.018, '#2d3038', 0.008);
    return true;
  }

  // ---------------- GUEST ROOM (`guest`) ----------------
  if (t.room === 'guest' && name === 'bed') {
    const legH = 0.08;
    for (const lx of [-0.46, 0.46]) for (const lz of [-0.44, 0.44]) {
      pushCyl(batch, cx + lx * sx, t.base + legH * 0.5, cz + lz * sz, 0.032, 0.024, legH, '#eae6de', 8);
    }
    pushRoundedBox(batch, cx, t.base + legH + 0.10, cz, sx, 0.20, sz, 0.024, '#f6f3ee', 0, 1);
    pushRoundedBox(batch, cx - 0.02, t.top - 0.14, cz, sx - 0.06, 0.26, sz - 0.06, 0.062, '#fdfbf8', 0, 1);
    // Gray striped cover draped neatly over lower 72% (`-x`)!
    const qW = sx * 0.72;
    pushRoundedBox(batch, cx - sx * 0.14, t.top - 0.055, cz, qW, 0.18, sz + 0.03, 0.058, '#6b6b73', 0, 1);
    for (let i = 0; i < 4; i++) {
      pushBox(batch, cx - sx * 0.14 - qW * 0.34 + i * (qW * 0.22), t.top + 0.036, cz, 0.075, 0.012, sz + 0.01, '#9a9ca4');
    }
    // Two plump pillows near headboard (`+x`)
    for (const pz of [-0.26, 0.26]) {
      pushRoundedBox(batch, cx + sx * 0.34, t.top + 0.07, cz + pz * sz, 0.34, 0.14, sz * 0.38, 0.06, '#fffdf9', 0, 1, 0, -0.18);
    }
    return true;
  }

  if (t.room === 'guest' && name.includes('crystal buttons')) {
    pushRoundedBox(batch, cx, (t.base + t.top) * 0.5, cz, sx, h, sz, 0.042, '#fbfaf7', 0, 2);
    // Sparkling pale-silver crystal button tuft dots facing `-x`
    for (let r = 0; r < 3; r++) for (let cIdx = 0; cIdx < 5; cIdx++) {
      const btn = new THREE.SphereGeometry(0.018, 6, 5);
      _m.makeTranslation(t.min[0] - 0.008, t.base + 0.56 + r * 0.22, cz + (cIdx - 2) * 0.28);
      pushGeo(batch, btn, '#dce8f4', _m);
    }
    return true;
  }

  if (t.room === 'guest' && name.includes('white shelf desk')) {
    for (const s of [-1, 1]) pushBox(batch, cx, (t.base + t.top) * 0.5, cz + s * (sz * 0.5 - 0.022), sx, h, 0.044, '#ffffff');
    pushBox(batch, cx - sx * 0.44, (t.base + t.top) * 0.5, cz, 0.03, h, sz, '#ede9e2');
    pushRoundedBox(batch, cx, t.top - 0.022, cz, sx + 0.03, 0.044, sz + 0.03, 0.012, '#ffffff', 0, 1);
    pushBox(batch, cx, t.base + 0.28, cz, sx - 0.04, 0.024, sz - 0.06, '#f4f0ea');
    return true;
  }

  if (t.room === 'guest' && name === 'television') {
    pushRoundedBox(batch, cx, t.base + 0.02, cz, 0.14, 0.025, 0.28, 0.008, '#282a30', 0, 1);
    pushBox(batch, cx, t.base + 0.07, cz, 0.04, 0.10, 0.08, '#24262c');
    pushRoundedBox(batch, cx, t.base + 0.08 + (h - 0.08) * 0.5, cz, sx, h - 0.08, sz, 0.014, '#1b1c22', 0, 1);
    pushFacePanel(batch, t, 'right', 0, t.base + 0.08 + (h - 0.08) * 0.5, sz * 0.88, (h - 0.08) * 0.80, 0.016, '#2b4054', 0.010);
    return true;
  }

  if (t.room === 'guest' && name === 'small black drawers') {
    pushBox(batch, cx, t.base + 0.04, cz, sx - 0.04, 0.08, sz - 0.04, '#18181d');
    pushRoundedBox(batch, cx, t.base + 0.08 + (h - 0.12) * 0.5, cz, sx, h - 0.12, sz, 0.014, '#26262b', 0, 1);
    pushRoundedBox(batch, cx, t.top - 0.02, cz, sx + 0.025, 0.04, sz + 0.025, 0.010, '#323238', 0, 1);
    for (let r = 0; r < 3; r++) {
      pushShakerDoor(batch, t, 'right', 0, t.base + 0.19 + r * 0.19, sz * 0.86, 0.16, '#34343b', '#28282e', '#141418', '#e0be6c', 'knob');
    }
    return true;
  }

  if (t.room === 'guest' && name.includes('pink drawer carts')) {
    // Two separate rolling pink craft carts on tiny caster wheels (`faces: "back"`)
    const cw = sx * 0.46;
    for (const s of [-1, 1]) {
      const cartX = cx + s * (sx * 0.26);
      for (const wx of [-0.36, 0.36]) for (const wz of [-0.36, 0.36]) {
        pushCyl(batch, cartX + wx * cw, 0.028, cz + wz * sz, 0.026, 0.026, 0.024, '#36363c', 8, 0, 0, Math.PI / 2);
      }
      pushRoundedBox(batch, cartX, 0.056 + (h - 0.08) * 0.5, cz, cw, h - 0.08, sz, 0.014, '#e79ab8', 0, 1);
      pushRoundedBox(batch, cartX, t.top - 0.018, cz, cw + 0.02, 0.036, sz + 0.02, 0.010, '#f2bdd0', 0, 1);
      const subT: HouseThing = { ...t, min: [cartX - cw * 0.5, t.min[1]], max: [cartX + cw * 0.5, t.max[1]] };
      for (let r = 0; r < 4; r++) {
        pushShakerDoor(batch, subT, 'back', 0, 0.16 + r * 0.16, cw * 0.84, 0.135, '#f2b0ca', '#e59ab8', '#b86c88', '#dce2e8', 'hbar');
      }
    }
    return true;
  }

  if (t.room === 'guest' && name === 'tall mirror') {
    // Hangs against guest south fading wall (`z = 9.767`) — attached in `renderer.ts` so it fades cleanly WITH the wall!
    return true;
  }

  if (t.room === 'guest' && name.includes('wrapping paper')) {
    // Round woven holder basket + 5 slim upright wrapping paper rolls (no text/brands!)
    pushCyl(batch, cx, t.base + 0.22, cz, Math.min(sx, sz) * 0.48, Math.min(sx, sz) * 0.40, 0.44, '#d8d0c4', 12);
    const rolls: Array<[number, number, number, string]> = [
      [-0.05, -0.04, 0.96, '#c4405f'],
      [0.05, -0.05, 0.88, '#e8a8b8'],
      [0.0, 0.05, 0.92, '#d8b454'],
      [-0.06, 0.04, 0.84, '#faf4ea'],
      [0.06, 0.04, 0.98, '#5a94a8'],
    ];
    for (const [rx, rz, rh, rCol] of rolls) {
      pushCyl(batch, cx + rx, rh * 0.5, cz + rz, 0.032, 0.032, rh, rCol, 10);
    }
    return true;
  }

  // ---------------- MOM'S CLOSET (`momcloset`) ----------------
  if (t.room === 'momcloset' && (name.includes('coats') || name.includes('dresses'))) {
    const alongX = sx >= sz;
    const span = alongX ? sx : sz;
    const count = Math.max(4, Math.round(span / 0.22));
    const gCols = ['#8a4a5a', '#4a5a78', '#c8b8a8', '#526856', '#a87886', '#f2e8e0', '#6a5068'];
    // Chrome closet rod + top storage shelf box
    pushBox(batch, cx, t.top - 0.04, cz, sx, 0.04, sz, '#eae4dc');
    if (alongX) {
      pushCyl(batch, cx, t.top - 0.14, cz, 0.014, 0.014, sx - 0.08, '#cfd5dc', 8, 0, 0, Math.PI / 2);
      for (let i = 0; i < count; i++) {
        const gx = t.min[0] + ((i + 0.5) / count) * sx;
        const gh = 0.82 + (i % 3) * 0.16;
        pushRoundedBox(batch, gx, t.top - 0.20 - gh * 0.5, cz, 0.14, gh, sz * 0.82, 0.042, gCols[i % gCols.length], 0, 1);
      }
    } else {
      pushCyl(batch, cx, t.top - 0.14, cz, 0.014, 0.014, sz - 0.08, '#cfd5dc', 8, Math.PI / 2);
      for (let i = 0; i < count; i++) {
        const gz = t.min[1] + ((i + 0.5) / count) * sz;
        const gh = 0.96 + (i % 3) * 0.14;
        pushRoundedBox(batch, cx, t.top - 0.20 - gh * 0.5, gz, sx * 0.82, gh, 0.14, 0.042, gCols[(i + 2) % gCols.length], 0, 1);
      }
    }
    return true;
  }

  // ---------------- FRONT HALL (`hall`) ----------------
  if (t.room === 'hall' && name === 'red doormat') {
    pushRoundedBox(batch, cx, t.top * 0.5, cz, sx, t.top, sz, 0.008, '#b82428', 0, 1);
    pushBox(batch, cx, t.top + 0.001, cz, sx - 0.10, 0.004, sz - 0.10, '#d8cab8');
    pushBox(batch, cx, t.top + 0.002, cz, sx - 0.16, 0.004, sz - 0.16, '#c4262c');
    return true;
  }

  // ---------------- DINING ROOM (`dining`) ----------------
  if (t.room === 'dining' && name === 'glass cabinet') {
    pushBox(batch, cx, t.base + 0.04, cz, sx - 0.04, 0.08, sz - 0.04, '#3c1e18');
    pushRoundedBox(batch, cx, t.base + 0.08 + (h - 0.14) * 0.5, cz, sx, h - 0.14, sz, 0.014, '#5a3127', 0, 1);
    pushRoundedBox(batch, cx, t.top - 0.03, cz, sx + 0.05, 0.06, sz + 0.05, 0.014, '#66382c', 0, 1);
    for (let i = 0; i < 2; i++) {
      const u = (i === 0 ? -0.25 : 0.25) * sx;
      // Upper frosted-glass display doors showing inner shelf + stacked pale blue/white plates
      pushFacePanel(batch, t, 'front', u, t.base + h * 0.66, sx * 0.42, h * 0.52, 0.016, '#b0c8d6', 0.010, 0.008);
      pushFacePanel(batch, t, 'front', u, t.base + h * 0.66, sx * 0.42, 0.026, 0.026, '#4a2820', 0.016);
      pushFacePanel(batch, t, 'front', u, t.base + h * 0.66, 0.026, h * 0.52, 0.026, '#4a2820', 0.016);
      pushFacePanel(batch, t, 'front', u - 0.12, t.base + h * 0.58, 0.14, 0.06, 0.018, '#f6f8fa', 0.014, 0.006);
      pushFacePanel(batch, t, 'front', u + 0.12, t.base + h * 0.72, 0.14, 0.06, 0.018, '#7aa4c8', 0.014, 0.006);
      // Lower shaker panelled drawers/doors
      pushShakerDoor(batch, t, 'front', u, t.base + h * 0.22, sx * 0.42, h * 0.30, '#62362c', '#4d2820', '#2b1612', '#e2c06c', 'knob', i === 0 ? 0.14 : -0.14, 0.05);
    }
    return true;
  }

  if (t.room === 'dining' && name === 'small cart') {
    // Kept plain & honest (plan leaves contents/type unspecified — zero invented clutter!)
    for (const lx of [-0.42, 0.42]) for (const lz of [-0.40, 0.40]) {
      pushCyl(batch, cx + lx * sx, 0.024, cz + lz * sz, 0.022, 0.022, 0.022, '#3a3c42', 8, 0, 0, Math.PI / 2);
      pushCyl(batch, cx + lx * sx, 0.048 + (h - 0.06) * 0.5, cz + lz * sz, 0.014, 0.014, h - 0.06, '#a8aeb6', 8);
    }
    pushRoundedBox(batch, cx, t.base + 0.22, cz, sx, 0.036, sz, 0.010, '#b9bcc2', 0, 1);
    pushRoundedBox(batch, cx, t.top - 0.02, cz, sx, 0.040, sz, 0.010, '#c6cad0', 0, 1);
    return true;
  }

  if (t.room === 'dining' && name === 'dark bench') {
    for (const lx of [-0.38, 0.38]) for (const lz of [-0.44, 0.44]) {
      pushCyl(batch, cx + lx * sx, t.base + (h - 0.10) * 0.5, cz + lz * sz, 0.026, 0.018, h - 0.10, '#26262c', 8);
    }
    pushBox(batch, cx, t.base + 0.14, cz, 0.032, 0.032, sz - 0.18, '#26262c');
    pushRoundedBox(batch, cx, t.top - 0.055, cz, sx, 0.11, sz, 0.036, '#383840', 0, 1);
    return true;
  }

  if (t.room === 'dining' && name.includes('home altar')) {
    // Reverent, calm, simple warm-wood shelf & cabinet (no faces, words, or caricatures!)
    pushBox(batch, cx, t.base + 0.04, cz, sx - 0.04, 0.08, sz - 0.04, '#5a3822');
    pushRoundedBox(batch, cx, t.base + 0.08 + (h - 0.12) * 0.5, cz, sx, h - 0.12, sz, 0.014, '#8a5a3c', 0, 1);
    pushRoundedBox(batch, cx, t.top - 0.022, cz, sx + 0.03, 0.044, sz + 0.03, 0.012, '#9a6846', 0, 1);
    pushShakerDoor(batch, t, 'back', -sx * 0.22, t.base + 0.56, sx * 0.40, 0.72, '#986646', '#7c4e32', '#4a2e1c', '#d8b65c', 'knob', 0.10);
    pushShakerDoor(batch, t, 'back', sx * 0.22, t.base + 0.56, sx * 0.40, 0.72, '#986646', '#7c4e32', '#4a2e1c', '#d8b65c', 'knob', -0.10);
    // Small brass candle holders with gentle warm glow
    for (const dx of [-0.18, 0.18]) {
      pushCyl(batch, cx + dx, t.top + 0.06, cz, 0.020, 0.032, 0.12, '#d6b058', 8);
      pushCyl(batch, cx + dx, t.top + 0.15, cz, 0.012, 0.012, 0.07, '#faf4e6', 6);
      const flame = new THREE.SphereGeometry(0.018, 6, 5);
      _m.makeTranslation(cx + dx, t.top + 0.20, cz);
      pushGeo(glowBatch, flame, '#ffe48c', _m);
    }
    // Simple upright wooden cross & quiet blank photo frame above shelf
    pushBox(batch, cx, t.top + 0.44, cz + 0.05, 0.028, 0.28, 0.020, '#5a3822');
    pushBox(batch, cx, t.top + 0.48, cz + 0.05, 0.16, 0.028, 0.020, '#5a3822');
    pushRoundedBox(batch, cx, t.top + 0.12, cz + 0.04, 0.14, 0.19, 0.024, 0.006, '#5a3822', 0, 1);
    pushBox(batch, cx, t.top + 0.12, cz + 0.026, 0.10, 0.14, 0.010, '#e6dcc8');
    return true;
  }

  // ---------------- LAUNDRY (`laundry`) ----------------
  if (t.room === 'laundry' && (name === 'washing machine' || name === 'dryer')) {
    const isWasher = name === 'washing machine';
    pushRoundedBox(batch, cx, (t.base + t.top) * 0.5, cz, sx, h, sz, 0.028, '#f4f5f6', 0, 2);
    // Top angled/recessed control panel band facing `+x`
    pushFacePanel(batch, t, 'right', 0, t.top - 0.10, sz * 0.90, 0.15, 0.022, '#e4e8ec', 0.010, 0.008);
    // Center control dial + blank tiny LED bar (zero text/brands!)
    pushCyl(batch, t.max[0] + 0.024, t.top - 0.10, cz, 0.036, 0.036, 0.026, '#c8d0d8', 12, 0, 0, Math.PI / 2);
    pushFacePanel(batch, t, 'right', sz * 0.24, t.top - 0.10, 0.14, 0.045, 0.016, '#262b32', 0.016);
    if (isWasher) {
      pushFacePanel(batch, t, 'right', -sz * 0.28, t.top - 0.10, 0.16, 0.09, 0.018, '#eef1f4', 0.014, 0.006);
    }
    // Large round chrome-framed front-loader glass door!
    const doorX = t.max[0] + 0.016;
    const doorY = t.base + 0.44;
    const rim = new THREE.TorusGeometry(0.21, 0.026, 8, 22);
    rim.rotateY(Math.PI / 2);
    pushGeo(batch, rim, '#bcc4cc', new THREE.Matrix4().makeTranslation(doorX, doorY, cz));
    const glass = new THREE.CylinderGeometry(0.195, 0.195, 0.024, 20);
    glass.rotateZ(Math.PI / 2);
    pushGeo(batch, glass, isWasher ? '#3a4b58' : '#2f343a', new THREE.Matrix4().makeTranslation(doorX - 0.006, doorY, cz));
    return true;
  }

  if (t.room === 'laundry' && name.includes('wall cabinets')) {
    pushRoundedBox(batch, cx, (t.base + t.top) * 0.5, cz, sx, h, sz, 0.012, '#2f2526', 0, 1);
    const doors = 3;
    for (let i = 0; i < doors; i++) {
      const u = ((i + 0.5) / doors - 0.5) * (sz - 0.06);
      pushShakerDoor(batch, t, 'right', u, t.base + h * 0.5, sz / doors - 0.05, h - 0.08, '#3f3436', '#322829', '#191314', '#e2c06c', 'vbar', i % 2 === 0 ? 0.12 : -0.12, -0.14);
    }
    return true;
  }

  if (t.room === 'laundry' && name.includes('shoe rack')) {
    // 2-tier slim slatted shoe bench + small rounded pairs of shoes + coat pegs above
    for (const lx of [-0.46, 0.46]) for (const lz of [-0.40, 0.40]) {
      pushCyl(batch, cx + lx * sx, t.base + 0.28, cz + lz * sz, 0.016, 0.014, 0.56, '#48454c', 8);
    }
    pushRoundedBox(batch, cx, t.base + 0.14, cz, sx, 0.028, sz, 0.008, '#7d7a82', 0, 1);
    pushRoundedBox(batch, cx, t.base + 0.40, cz, sx, 0.028, sz, 0.008, '#8d8a92', 0, 1);
    const shoeCols = ['#3c4e68', '#c86a88', '#eae4dc', '#52525a'];
    for (let i = 0; i < 4; i++) {
      const sxPos = t.min[0] + ((i + 0.5) / 4) * sx;
      pushRoundedBox(batch, sxPos, t.base + 0.185, cz + 0.02, 0.09, 0.055, 0.18, 0.02, shoeCols[i], 0, 1);
    }
    // Simple wooden coat peg rail near top of rack
    pushRoundedBox(batch, cx, t.top - 0.06, t.min[1] + 0.03, sx, 0.09, 0.04, 0.010, '#6e5846', 0, 1);
    for (let i = 0; i < 4; i++) {
      pushCyl(batch, t.min[0] + ((i + 0.5) / 4) * sx, t.top - 0.06, t.min[1] + 0.06, 0.014, 0.014, 0.05, '#c8b288', 6, Math.PI / 2);
    }
    return true;
  }

  // ---------------- DOWNSTAIRS BATHROOM (`bathroom`) ----------------
  if (t.room === 'bathroom' && name === 'sink cabinet') {
    pushVanityWithSinks(batch, stoneBatch, t, 'right', 1);
    // Tiny pink rose guest soap dish resting beside the sink (`docs/house.md`!)
    pushCyl(batch, cx + 0.06, t.top + 0.058, t.max[1] - 0.12, 0.048, 0.040, 0.018, '#f8f6f2', 10);
    pushRoundedBox(batch, cx + 0.06, t.top + 0.078, t.max[1] - 0.12, 0.046, 0.028, 0.046, 0.012, '#e888a8', 0, 1);
    return true;
  }

  void glowBatch;
  void asPiece;
  return false;
}
