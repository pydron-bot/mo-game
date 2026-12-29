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
import { HOUSE_DATA, HOUSE_INTERACTIVES, type HouseFloorData, type HouseFloorId } from './data';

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

  // Measured furniture (`things`)
  for (const t of data.things) {
    pushBox(
      staticBatch,
      (t.min[0] + t.max[0]) * 0.5,
      (t.base + t.top) * 0.5,
      (t.min[1] + t.max[1]) * 0.5,
      t.max[0] - t.min[0],
      t.top - t.base,
      t.max[1] - t.min[1],
      t.color,
    );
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

    const key = new THREE.DirectionalLight(0xfff1dc, 1.45);
    key.position.set(1.5, 11, 14);
    const hemi = new THREE.HemisphereLight(0xf6ede0, 0x5c4f44, 1.25);
    this.group.add(key, hemi);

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

  sync(ellaX: number, ellaY: number, ellaZ: number, floor: HouseFloorId, nearestX: number | null, nearestZ: number | null, elapsed: number, dt: number) {
    this.activeFloor = floor;
    this.firstGroup.visible = floor === 'first';
    this.upperGroup.visible = floor === 'upper';

    // Only the room Ella currently stands in renders at full brightness; other rooms softly dim!
    for (const v of this.dimVeils) {
      if (v.floor !== floor) { v.mesh.visible = false; continue; }
      const inside = ellaX >= v.minX && ellaX <= v.maxX && ellaZ >= v.minZ && ellaZ <= v.maxZ;
      v.mesh.visible = !inside;
    }

    // Smoothly fold south-facing horizontal walls sitting between camera and Ella down to baseboards!
    for (const fw of this.foldWalls) {
      if (fw.floor !== floor) continue;
      const inSpan = ellaX > fw.x0 - 1.2 && ellaX < fw.x1 + 1.2;
      const shouldFold = inSpan && fw.z > ellaZ + 0.15 && fw.z < ellaZ + 5.8;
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
