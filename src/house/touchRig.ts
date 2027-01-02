/**
 * In-room animated visuals for Job 226 Batches 1 + 2 (`src/house/touchRig.ts`).
 *
 * Strictly zero new dynamic lights (glow pools + emissive overlays only) and zero runtime shader
 * compiles (every mesh & InstancedMesh is built once inside `HouseView` constructor and prewarmed).
 * All Batch-2 props and swinging interior doors share two per-floor InstancedMeshes (`b2SolidIM` &
 * `b2GlowIM`) so draw calls stay <= 70 per floor even with the kitchen fridge open!
 */
import * as THREE from 'three/webgpu';
import { HOUSE_DATA, type HouseFloorId } from './data';
import { isClosedDoor } from './geometry';
import type { HouseTouchState, TouchBox } from './interactions';

export interface HouseTouchRig {
  readonly firstGroup: THREE.Group;
  readonly upperGroup: THREE.Group;
  readonly outlineMesh: THREE.Mesh;
  readonly mirrorTex: THREE.CanvasTexture;
  drawMirrorStroke(u0: number, v0: number, u1: number, v1: number): void;
  clearMirrorStrokes(): void;
  sync(
    floor: HouseFloorId,
    state: HouseTouchState,
    activeBox: TouchBox | null,
    timeOfDay: 'morning' | 'evening',
    elapsed: number,
    dt: number,
    activeRoomId: string,
    ellaX: number,
    ellaZ: number,
    camX: number,
    camZ: number,
    /** The way from her to the camera, seen from above (length 1). */
    dirX: number,
    dirZ: number,
    openView: boolean,
    onDoorSwing?: () => void,
    /** Where the family is on this floor. The doors open for them too. */
    walkers?: ReadonlyArray<readonly [number, number]>,
  ): void;
  /** The fish tanks have folded down. */
  readonly tankAway: boolean;
  dispose(): void;
}

function makeMirrorSteamCanvas(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
} {
  if (typeof document === 'undefined') {
    const data = new Uint8Array([220, 232, 240, 0]);
    const tex = new THREE.DataTexture(data, 1, 1) as unknown as THREE.CanvasTexture;
    return { canvas: null as unknown as HTMLCanvasElement, ctx: null as unknown as CanvasRenderingContext2D, tex };
  }
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, tex };
}

function mergeColoredParts(parts: Array<{ geo: THREE.BufferGeometry; color: number }>): THREE.BufferGeometry {
  let totalVerts = 0;
  const nonIdx = parts.map(({ geo, color }) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    totalVerts += g.attributes.position.count;
    return { g, c: new THREE.Color(color) };
  });
  const pos = new Float32Array(totalVerts * 3);
  const col = new Float32Array(totalVerts * 3);
  let cursor = 0;
  for (const { g, c } of nonIdx) {
    const p = g.attributes.position.array as Float32Array;
    const count = g.attributes.position.count;
    pos.set(p, cursor * 3);
    for (let i = 0; i < count; i++) {
      const k = (cursor + i) * 3;
      col[k] = c.r; col[k + 1] = c.g; col[k + 2] = c.b;
    }
    cursor += count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return out;
}

interface SwingDoorDef {
  floor: HouseFloorId;
  hx: number;
  hz: number;
  mx: number;
  mz: number;
  nx: number;
  nz: number;
  width: number;
  wallAng: number;
  open: boolean;
  angle: number;
  dir: number;
}

function collectSwingDoors(floor: HouseFloorId): SwingDoorDef[] {
  const out: SwingDoorDef[] = [];
  for (const w of HOUSE_DATA[floor].walls) {
    const dx = w.to[0] - w.from[0];
    const dz = w.to[1] - w.from[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.01) continue;
    const ux = dx / len;
    const uz = dz / len;
    for (const o of w.openings) {
      if (o.kind !== 'door' || isClosedDoor(floor, w, o)) continue;
      const hx = w.from[0] + ux * o.from;
      const hz = w.from[1] + uz * o.from;
      const mid = (o.from + o.to) * 0.5;
      out.push({
        floor,
        hx,
        hz,
        mx: w.from[0] + ux * mid,
        mz: w.from[1] + uz * mid,
        nx: -uz,
        nz: ux,
        width: o.to - o.from,
        wallAng: -Math.atan2(dz, dx),
        open: false,
        angle: 0,
        dir: 1,
      });
    }
  }
  return out;
}

export function createHouseTouchRig(
  fridgeMagMesh: THREE.Mesh | null,
  glowPoolTex: THREE.Texture,
): HouseTouchRig {
  const firstGroup = new THREE.Group();
  firstGroup.name = 'house-touch-first';
  const upperGroup = new THREE.Group();
  upperGroup.name = 'house-touch-upper';

  const disposables: Array<{ dispose(): void }> = [];
  const track = <T extends { dispose(): void }>(x: T): T => { disposables.push(x); return x; };

  const darkMat = track(new THREE.MeshBasicNodeMaterial({ color: 0x161920 }));
  const warmMat = track(new THREE.MeshBasicNodeMaterial({ color: 0xffe4a0 }));
  const poolMat = track(new THREE.MeshBasicNodeMaterial({
    map: glowPoolTex, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false,
  }));
  const cyanMat = track(new THREE.MeshBasicNodeMaterial({
    color: 0x3eb4f6, transparent: true, opacity: 0.88, side: THREE.DoubleSide, depthWrite: false,
  }));
  const puffMat = track(new THREE.MeshBasicNodeMaterial({
    color: 0xeef4f8, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false,
  }));
  // Shared instanced materials for Batch-2 solids + swinging doors (lit so they match house walls!) & bulbs/puffs.
  const solidIMMat = track(new THREE.MeshLambertNodeMaterial({ color: 0xffffff }));
  const glowIMMat = track(new THREE.MeshBasicNodeMaterial({ color: 0xffffff }));

  // ---- Soft whisper-thin gold outline on the nearest interactive object itself ----
  const outlineMat = track(new THREE.MeshBasicNodeMaterial({
    color: 0xffd978, transparent: true, opacity: 0.04, depthWrite: false, side: THREE.FrontSide,
  }));
  const outlineMesh = new THREE.Mesh(track(new THREE.BoxGeometry(1, 1, 1)), outlineMat);
  outlineMesh.name = 'house-touch-outline';
  outlineMesh.visible = false;
  const edgeMat = track(new THREE.LineBasicNodeMaterial({
    color: 0xffe48f, transparent: true, opacity: 0.62,
  }));
  const outlineEdges = new THREE.LineSegments(track(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1))), edgeMat);
  outlineMesh.add(outlineEdges);

  // ---- Batched per-floor InstancedMeshes (`<= 2` draws for doors + lamps + curtains + drawers + scooter + etc.!) ----
  const unitBox = track(new THREE.BoxGeometry(1, 1, 1));
  const unitSphere = track(new THREE.SphereGeometry(1, 8, 6));
  const b2SolidFirst = new THREE.InstancedMesh(unitBox, solidIMMat, 64);
  const b2SolidUpper = new THREE.InstancedMesh(unitBox, solidIMMat, 48);
  const b2GlowFirst = new THREE.InstancedMesh(unitSphere, glowIMMat, 64);
  const b2GlowUpper = new THREE.InstancedMesh(unitSphere, glowIMMat, 48);
  b2SolidFirst.frustumCulled = b2SolidUpper.frustumCulled = false;
  b2GlowFirst.frustumCulled = b2GlowUpper.frustumCulled = false;
  firstGroup.add(b2SolidFirst, b2GlowFirst);
  upperGroup.add(b2SolidUpper, b2GlowUpper);

  // ---- 1. TV off overlay (living room `television`) ----
  const tvThing = HOUSE_DATA.first.things.find((t) => t.room === 'living' && t.name === 'television');
  const tvOffMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(1, 1)), darkMat);
  if (tvThing) {
    const tw = tvThing.max[0] - tvThing.min[0];
    const th = tvThing.top - tvThing.base;
    tvOffMesh.position.set((tvThing.min[0] + tvThing.max[0]) * 0.5, tvThing.base + th * 0.52, tvThing.min[1] - 0.022);
    tvOffMesh.scale.set(tw * 0.92, th * 0.86, 1);
    tvOffMesh.rotation.y = Math.PI;
  }
  tvOffMesh.visible = false;
  firstGroup.add(tvOffMesh);

  // Soft extra warm pool around upstairs bedside lamps when ON (0 extra lights!)
  const poolQuad = track(new THREE.PlaneGeometry(1.75, 1.75));
  poolQuad.rotateX(-Math.PI / 2);
  const upperLampPoolsIM = new THREE.InstancedMesh(poolQuad, poolMat, 3);
  upperLampPoolsIM.frustumCulled = false;
  upperGroup.add(upperLampPoolsIM);

  // ---- 3. Bathroom tap running stream + rising steam puffs + finger-drawn mirror (`hallbath`) ----
  const tapStream = new THREE.Mesh(track(new THREE.CylinderGeometry(0.024, 0.032, 0.26, 8)), cyanMat);
  tapStream.position.set(10.04, 0.85, 4.14);
  tapStream.visible = false;
  upperGroup.add(tapStream);

  const puffGeo = track(new THREE.CircleGeometry(0.16, 10));
  const steamPuffsIM = new THREE.InstancedMesh(puffGeo, puffMat, 4);
  steamPuffsIM.frustumCulled = false;
  upperGroup.add(steamPuffsIM);

  const mirrorData = makeMirrorSteamCanvas();
  disposables.push(mirrorData.tex);
  const mirrorSteamMat = track(new THREE.MeshBasicNodeMaterial({
    map: mirrorData.tex, transparent: true, depthWrite: false,
  }));
  const mirrorSteamMesh = new THREE.Mesh(track(new THREE.PlaneGeometry(0.78, 0.62)), mirrorSteamMat);
  mirrorSteamMesh.position.set(10.04, 1.44, 3.925);
  mirrorSteamMesh.visible = false;
  upperGroup.add(mirrorSteamMesh);

  let mirrorStrokes: Array<[number, number, number, number]> = [];
  let lastSteamDrawn = -1;
  const redrawMirror = (level: number) => {
    if (!mirrorData.ctx) return;
    const { ctx, canvas } = mirrorData;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (level <= 0.02) { mirrorData.tex.needsUpdate = true; return; }
    ctx.fillStyle = `rgba(226, 236, 244, ${(level * 0.78).toFixed(3)})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = 8;
    for (const [u0, v0, u1, v1] of mirrorStrokes) {
      ctx.beginPath(); ctx.moveTo(u0 * canvas.width, v0 * canvas.height); ctx.lineTo(u1 * canvas.width, v1 * canvas.height); ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    mirrorData.tex.needsUpdate = true;
  };

  // ---- 4. Washing machine spinning clothes drum inside front-loader glass (`laundry`) ----
  const washerPivot = new THREE.Group();
  washerPivot.position.set(1.046, 0.48, 4.70);
  const drumMat = track(new THREE.MeshBasicNodeMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
  const dCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  let drumTex: THREE.Texture | null = null;
  if (dCanvas) {
    dCanvas.width = dCanvas.height = 128;
    const ctx = dCanvas.getContext('2d')!;
    ctx.fillStyle = '#243a4d';
    ctx.beginPath(); ctx.arc(64, 64, 62, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#5a6672'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(64, 64, 57, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#ff6ca8'; ctx.beginPath(); ctx.ellipse(42, 44, 24, 15, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#36a2ff'; ctx.beginPath(); ctx.ellipse(86, 56, 22, 14, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff2a0'; ctx.beginPath(); ctx.ellipse(58, 88, 24, 13, 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.88)'; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.arc(64, 64, 42, 0.4, 1.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(64, 64, 34, 3.2, 4.9); ctx.stroke();
    drumTex = track(new THREE.CanvasTexture(dCanvas));
    drumTex.colorSpace = THREE.SRGBColorSpace;
    drumMat.map = drumTex;
  }
  const washerDisc = new THREE.Mesh(track(new THREE.CircleGeometry(0.225, 22)), drumMat);
  washerDisc.rotation.y = Math.PI / 2;
  washerPivot.add(washerDisc);
  washerPivot.visible = false;
  firstGroup.add(washerPivot);

  // ---- 5. Kitchen fridge hinged door + warm lit interior cavity (merged: 2 draws total!) ----
  const fridgeThing = HOUSE_DATA.first.things.find((t) => t.room === 'kitchen' && t.name === 'fridge');
  const fridgeDoorPivot = new THREE.Group();
  const fridgeInteriorGroup = new THREE.Group();
  let fridgeAngle = 0;
  if (fridgeThing) {
    const fw = fridgeThing.max[0] - fridgeThing.min[0];
    const fh = fridgeThing.top - fridgeThing.base;
    const fz = fridgeThing.min[1];
    const fcx = (fridgeThing.min[0] + fridgeThing.max[0]) * 0.5;
    const fcy = fridgeThing.base + fh * 0.5;
    const vcMat = track(new THREE.MeshBasicNodeMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    const cav = new THREE.PlaneGeometry(fw * 0.88, fh * 0.90);
    cav.rotateY(Math.PI); cav.translate(fcx, fcy, fz - 0.008);
    const leftTrim = new THREE.BoxGeometry(0.05, fh * 0.96, 0.14); leftTrim.translate(fridgeThing.min[0] + 0.025, fcy, fz - 0.06);
    const rightTrim = new THREE.BoxGeometry(0.05, fh * 0.96, 0.14); rightTrim.translate(fridgeThing.max[0] - 0.025, fcy, fz - 0.06);
    const topTrim = new THREE.BoxGeometry(fw, 0.06, 0.14); topTrim.translate(fcx, fridgeThing.top - 0.03, fz - 0.06);
    const botTrim = new THREE.BoxGeometry(fw, 0.06, 0.14); botTrim.translate(fcx, fridgeThing.base + 0.03, fz - 0.06);
    const s1 = new THREE.BoxGeometry(fw * 0.88, 0.03, 0.14); s1.translate(fcx, 0.52, fz - 0.06);
    const s2 = new THREE.BoxGeometry(fw * 0.88, 0.03, 0.14); s2.translate(fcx, 0.95, fz - 0.06);
    const s3 = new THREE.BoxGeometry(fw * 0.88, 0.03, 0.14); s3.translate(fcx, 1.38, fz - 0.06);
    const milk = new THREE.BoxGeometry(0.10, 0.24, 0.10); milk.translate(9.84, 1.10, fz - 0.06);
    const oranges = new THREE.SphereGeometry(0.068, 8, 6); oranges.translate(10.12, 1.04, fz - 0.06);
    fridgeInteriorGroup.add(new THREE.Mesh(track(mergeColoredParts([
      { geo: cav, color: 0xffe4a0 }, { geo: leftTrim, color: 0x7b838b }, { geo: rightTrim, color: 0x7b838b },
      { geo: topTrim, color: 0x7b838b }, { geo: botTrim, color: 0x7b838b },
      { geo: s1, color: 0xe6eef4 }, { geo: s2, color: 0xe6eef4 }, { geo: s3, color: 0xe6eef4 },
      { geo: milk, color: 0xf4f8ff }, { geo: oranges, color: 0xf49838 },
    ])), vcMat));
    fridgeInteriorGroup.visible = false;
    firstGroup.add(fridgeInteriorGroup);

    fridgeDoorPivot.position.set(fridgeThing.max[0] - 0.02, fcy, fz - 0.015);
    const doorSlab = new THREE.BoxGeometry(fw * 0.98, fh * 0.96, 0.045); doorSlab.translate(-fw * 0.48, 0, -0.01);
    const handle = new THREE.BoxGeometry(0.026, 0.34, 0.038); handle.translate(-fw * 0.90, 0.04, -0.046);
    fridgeDoorPivot.add(new THREE.Mesh(track(mergeColoredParts([
      { geo: doorSlab, color: 0xbac2c9 }, { geo: handle, color: 0x626a72 },
    ])), vcMat));
    if (fridgeMagMesh) {
      fridgeMagMesh.parent?.remove(fridgeMagMesh);
      fridgeMagMesh.position.set(-fw * 0.48, 0, -0.036);
      fridgeMagMesh.rotation.y = Math.PI;
      fridgeDoorPivot.add(fridgeMagMesh);
    }
    firstGroup.add(fridgeDoorPivot);
  }

  // ---- 6. Snack truck glow window & headlights (shutter moved into `b2SolidFirst`!) ----
  const truckThing = HOUSE_DATA.first.things.find((t) => t.room === 'living' && t.name === 'pink snack truck');
  const truckGlowWindow = new THREE.Mesh(track(new THREE.PlaneGeometry(0.62, 0.44)), warmMat);
  const truckHeadlights = new THREE.Mesh(track(new THREE.PlaneGeometry(1.15, 0.95)), poolMat);
  truckHeadlights.rotation.x = -Math.PI / 2;
  let truckLift = 0;
  if (truckThing) {
    const tcx = (truckThing.min[0] + truckThing.max[0]) * 0.5;
    const tcz = (truckThing.min[1] + truckThing.max[1]) * 0.5;
    truckGlowWindow.position.set(truckThing.max[0] - 0.01, 1.04, tcz - 0.14);
    truckGlowWindow.rotation.y = Math.PI / 2;
    truckHeadlights.position.set(tcx, 0.028, truckThing.max[1] + 0.56);
  }
  truckGlowWindow.visible = false;
  truckHeadlights.visible = false;
  firstGroup.add(truckGlowWindow, truckHeadlights);

  // ---- 7. Live swimming fish inside both stacked aquariums (`living`) ----
  const fishGeo = track(new THREE.SphereGeometry(0.024, 8, 6));
  fishGeo.scale(1.5, 0.72, 0.5);
  const tankThing = HOUSE_DATA.first.things.find((t) => t.name === 'two fish tanks, one above the other');
  let tankAway = false;
  const fishIM = new THREE.InstancedMesh(fishGeo, track(new THREE.MeshBasicNodeMaterial({ color: 0xffaa44 })), 6);
  fishIM.frustumCulled = false;
  const fishPos = [
    // Three in the small tank on the lower shelf, three in the large one on the stand.
    { x: -0.12, y: 0.24, phase: 0.0, mid: -0.08, span: 0.15, z: 0.468 }, { x: 0.0, y: 0.21, phase: 1.7, mid: -0.08, span: 0.13, z: 0.472 }, { x: 0.05, y: 0.28, phase: 3.1, mid: -0.08, span: 0.14, z: 0.466 },
    { x: -0.18, y: 0.93, phase: 0.8, mid: 0, span: 0.28, z: 0.502 }, { x: 0.08, y: 0.99, phase: 2.3, mid: 0, span: 0.26, z: 0.506 }, { x: 0.24, y: 0.87, phase: 4.1, mid: 0, span: 0.28, z: 0.5 },
  ];
  firstGroup.add(fishIM);

  // ---- Swinging interior doors state ----
  const swingDoorsFirst = collectSwingDoors('first');
  const swingDoorsUpper = collectSwingDoors('upper');

  // Batch-2 smooth interpolation values
  const drawerSlide = { parents: 0, ella: 0, guest: 0, laundry: 0 };
  const curtainOpen = { table: 0, ella: 0 };
  let potLift = 0;
  const toiletAng = { down: 0, up: 0, hallbath: 0 };

  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpP = new THREE.Vector3();
  const tmpS = new THREE.Vector3(1, 1, 1);
  const tmpC = new THREE.Color();
  const yAxis = new THREE.Vector3(0, 1, 0);
  const xAxis = new THREE.Vector3(1, 0, 0);
  const zAxis = new THREE.Vector3(0, 0, 1);
  const qAux = new THREE.Quaternion();

  const pushBoxIM = (
    im: THREE.InstancedMesh, idx: number,
    px: number, py: number, pz: number,
    sx: number, sy: number, sz: number,
    hex: number, rotY = 0, rotX = 0, rotZ = 0,
  ) => {
    if (idx >= im.instanceMatrix.count) return idx;
    tmpQ.setFromAxisAngle(yAxis, rotY);
    if (rotX) { qAux.setFromAxisAngle(xAxis, rotX); tmpQ.multiply(qAux); }
    if (rotZ) { qAux.setFromAxisAngle(zAxis, rotZ); tmpQ.multiply(qAux); }
    tmpM.compose(tmpP.set(px, py, pz), tmpQ, tmpS.set(sx, sy, sz));
    im.setMatrixAt(idx, tmpM);
    im.setColorAt(idx, tmpC.setHex(hex));
    return idx + 1;
  };

  const pushOrbIM = (
    im: THREE.InstancedMesh, idx: number,
    px: number, py: number, pz: number,
    rx: number, ry: number, rz: number,
    hex: number,
  ) => {
    if (idx >= im.instanceMatrix.count) return idx;
    tmpM.compose(tmpP.set(px, py, pz), tmpQ.identity(), tmpS.set(rx, ry, rz));
    im.setMatrixAt(idx, tmpM);
    im.setColorAt(idx, tmpC.setHex(hex));
    return idx + 1;
  };

  const flushIM = (im: THREE.InstancedMesh, count: number) => {
    im.count = count;
    im.visible = count > 0;
    if (count > 0) {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
    }
  };

  return {
    get tankAway() { return tankAway; },
    firstGroup,
    upperGroup,
    outlineMesh,
    mirrorTex: mirrorData.tex,
    drawMirrorStroke(u0, v0, u1, v1) {
      mirrorStrokes.push([u0, v0, u1, v1]);
      if (mirrorStrokes.length > 260) mirrorStrokes = mirrorStrokes.slice(-260);
      lastSteamDrawn = -1;
    },
    clearMirrorStrokes() {
      mirrorStrokes = [];
      lastSteamDrawn = -1;
    },
    sync(floor, state, activeBox, timeOfDay, elapsed, dt, activeRoomId, ellaX, ellaZ, camX, camZ, dirX, dirZ, openView, onDoorSwing, walkers = []) {
      firstGroup.visible = floor === 'first';
      upperGroup.visible = floor === 'upper';
      const kLerp = dt === 0 ? 1 : Math.min(1, dt * 9);

      const isFolded = (minX: number, minZ: number, maxX: number, maxZ: number, top: number): boolean => {
        if (!openView) return false;
        const vx = camX - ellaX; const vz = camZ - ellaZ;
        const vLen = Math.hypot(vx, vz) || 1;
        const dx = vx / vLen; const dz = vz / vLen;
        const cx = (minX + maxX) * 0.5; const cz = (minZ + maxZ) * 0.5;
        const hx = (maxX - minX) * 0.5; const hz = (maxZ - minZ) * 0.5;
        const ax = cx - ellaX; const az = cz - ellaZ;
        const nearEdge = ax * dx + az * dz - Math.abs(dx) * hx - Math.abs(dz) * hz;
        const sideGap = Math.abs(ax * dz - az * dx) - Math.abs(dz) * hx - Math.abs(dx) * hz;
        const sight = 0.75 + Math.max(nearEdge, 0) * 0.33;
        return nearEdge > -0.15 && nearEdge < vLen - 0.1 && sideGap < 0.45 && top > sight;
      };

      // Soft breathing outline right around the nearest interactive thing
      if (activeBox) {
        outlineMesh.visible = true;
        const cx = (activeBox.min[0] + activeBox.max[0]) * 0.5;
        // Where the thing has folded down, only its place on the floor is marked.
        const away = isFolded(activeBox.min[0], activeBox.min[1], activeBox.max[0], activeBox.max[1], activeBox.top);
        const cy = away ? 0.03 : (activeBox.base + activeBox.top) * 0.5;
        const cz = (activeBox.min[1] + activeBox.max[1]) * 0.5;
        const sx = (activeBox.max[0] - activeBox.min[0]) + 0.04;
        const sy = away ? 0.02 : (activeBox.top - activeBox.base) + 0.04;
        const sz = (activeBox.max[1] - activeBox.min[1]) + 0.04;
        outlineMesh.position.set(cx, cy, cz);
        outlineMesh.scale.set(sx, sy, sz);
        outlineMat.opacity = 0.03 + Math.sin(elapsed * 4.2) * 0.015;
        edgeMat.opacity = 0.48 + Math.sin(elapsed * 4.2) * 0.18;
      } else {
        outlineMesh.visible = false;
      }

      // Helper to step & emit swinging interior doors into `b2Solid*` (fading cleanly with folded walls!)
      let sFirst = 0; let sUpper = 0;
      let gFirst = 0; let gUpper = 0;
      const ahead = (x: number, z: number) => (x - ellaX) * dirX + (z - ellaZ) * dirZ;
      const emitDoors = (defs: SwingDoorDef[], im: THREE.InstancedMesh, cur: number): number => {
        for (const d of defs) {
          const herDist = Math.hypot(ellaX - d.mx, ellaZ - d.mz);
          let dist = herDist, whoX = ellaX, whoZ = ellaZ;
          for (const [x, z] of walkers) {
            const far = Math.hypot(x - d.mx, z - d.mz);
            if (far < dist) { dist = far; whoX = x; whoZ = z; }
          }
          const wantOpen = herDist < 1.25 || dist < 0.95;
          if (wantOpen && !d.open) {
            const side = (whoX - d.mx) * d.nx + (whoZ - d.mz) * d.nz;
            d.dir = side >= 0 ? -1 : 1;
            if (herDist < 4) onDoorSwing?.();
          }
          d.open = wantOpen;
          const target = wantOpen ? d.dir * 1.32 : 0;
          d.angle += (target - d.angle) * (dt === 0 ? 1 : Math.min(1, dt * 8));
          // Fold door leaf down cleanly whenever it sits on the camera side of Ella (matching `foldWalls`!).
          if (openView && ahead(d.mx, d.mz) > -0.15) continue;
          const yaw = d.wallAng + d.angle;
          const cx = d.hx + Math.cos(yaw) * (d.width * 0.5);
          const cz = d.hz - Math.sin(yaw) * (d.width * 0.5);
          cur = pushBoxIM(im, cur, cx, 1.02, cz, d.width - 0.04, 2.02, 0.046, 0xe8e0d4, yaw);
        }
        return cur;
      };

      const emitTreeGlow = (timer: number, tx: number, tz: number, h: number, hex: number, im: THREE.InstancedMesh, cur: number): number => {
        if (timer <= 0) return cur;
        for (let b = 0; b < 6; b++) {
          const a = elapsed * 5.0 + b * 1.05;
          const u = b / 5;
          const r = (1 - u * 0.65) * 0.36;
          const pulse = 0.042 + 0.025 * Math.abs(Math.sin(elapsed * 9 + b));
          cur = pushOrbIM(im, cur, tx + Math.cos(a) * r, 0.36 + u * (h * 0.68), tz + Math.sin(a) * r, pulse, pulse, pulse, hex);
        }
        return cur;
      };

      if (floor === 'first') {
        sFirst = emitDoors(swingDoorsFirst, b2SolidFirst, sFirst);

        // Batch 1 · TV off
        const tvFolded = tvThing ? isFolded(tvThing.min[0], tvThing.min[1], tvThing.max[0], tvThing.max[1], tvThing.top) : true;
        tvOffMesh.visible = !state.tvOn && !tvFolded;

        // Batch 1 · Living lamps off covers (merged into `b2SolidFirst`!)
        if (!state.lamps.living) {
          sFirst = pushBoxIM(b2SolidFirst, sFirst, 1.768, 1.24, -0.173, 0.24, 0.22, 0.24, 0x3b3835);
          sFirst = pushBoxIM(b2SolidFirst, sFirst, 3.123, 1.24, -0.173, 0.24, 0.22, 0.24, 0x3b3835);
        }
        // Batch 1 · String lights (`b2GlowFirst`!)
        // They hang on the back wall and go with it (`wallGivesWay`).
        const backWallDown = openView && ellaZ > 0.07 && (-dirZ > 0.35 || -4.8 * dirZ > ellaZ - 0.22);
        if (state.stringMode !== 'off' && !backWallDown) {
          for (let b = 0; b < 7; b++) {
            const u = b / 6;
            const sc = state.stringMode === 'twinkle' ? (0.022 + Math.abs(Math.sin(elapsed * 5 + b * 0.9)) * 0.04) : 0.044;
            gFirst = pushOrbIM(b2GlowFirst, gFirst, 6.08 + u * 1.62, 1.96 - Math.sin(u * Math.PI) * 0.14, 0.10, sc, sc, sc, 0xffe4a0);
          }
        }
        // Batch 1 · Washer drum
        washerPivot.visible = activeRoomId === 'laundry';
        if (state.washerMode !== 'off') washerPivot.rotation.x += (state.washerMode === 'fast' ? 11.5 : 4.2) * dt;

        // Batch 1 · Fridge door + interior (also fold closed door slab with camera-side view!)
        const fridgeFolded = fridgeThing ? isFolded(fridgeThing.min[0], fridgeThing.min[1], fridgeThing.max[0], fridgeThing.max[1], fridgeThing.top) : true;
        const fridgeFront = fridgeThing ? ahead(dirX > 0 ? fridgeThing.min[0] : fridgeThing.max[0], dirZ > 0 ? fridgeThing.min[1] : fridgeThing.max[1]) : 0;
        const fridgeCulled = fridgeFolded || (openView && !(state.fridgeOpen && state.looksInFridge) && fridgeFront > 0.8);
        fridgeAngle += ((state.fridgeOpen ? -1.82 : 0) - fridgeAngle) * kLerp;
        fridgeDoorPivot.rotation.y = fridgeAngle;
        fridgeDoorPivot.visible = !fridgeCulled;
        fridgeInteriorGroup.visible = !fridgeCulled && Math.abs(fridgeAngle) > 0.05;

        // Batch 1 · Snack truck shutter (in `b2SolidFirst`!) + glow window + headlights
        const truckFolded = truckThing ? isFolded(truckThing.min[0], truckThing.min[1], truckThing.max[0], truckThing.max[1], truckThing.top) : true;
        truckLift += ((state.truckOpen ? 0.36 : 0) - truckLift) * kLerp;
        if (truckThing && !truckFolded) {
          const tcz = (truckThing.min[1] + truckThing.max[1]) * 0.5;
          sFirst = pushBoxIM(b2SolidFirst, sFirst, truckThing.max[0] + 0.01, 1.04 + truckLift, tcz - 0.14, 0.04, 0.46, 0.64, 0xe66898);
        }
        truckGlowWindow.visible = !truckFolded && (state.truckOpen || truckLift > 0.05);
        truckHeadlights.visible = !truckFolded && state.truckOpen;

        // Batch 1 · Live swimming fish
        const tankCx = 5.286;
        for (let i = 0; i < fishPos.length; i++) {
          const f = fishPos[i];
          const homeX = f.mid + Math.sin(elapsed * 0.65 + f.phase) * f.span;
          const targetX = state.fishCallTimer > 0 ? f.mid + state.fishTargetX * f.span * 0.75 + (i % 3 - 1) * f.span * 0.25 : homeX;
          f.x += (targetX - f.x) * (dt === 0 ? 1 : Math.min(1, dt * (state.fishCallTimer > 0 ? 4.5 : 1.5)));
          const swirlY = state.fishSwirlTimer > 0 ? Math.sin(elapsed * 8.0 + f.phase) * 0.075 : Math.sin(elapsed * 2.1 + f.phase) * 0.018;
          tmpQ.setFromAxisAngle(yAxis, targetX >= f.x ? 0 : Math.PI);
          tmpM.compose(tmpP.set(tankCx + f.x, f.y + swirlY * (i < 3 ? 0.55 : 1), f.z), tmpQ, tmpS.set(1, 1, 1));
          fishIM.setMatrixAt(i, tmpM);
        }
        fishIM.instanceMatrix.needsUpdate = true;
        tankAway = tankThing ? isFolded(tankThing.min[0], tankThing.min[1], tankThing.max[0], tankThing.max[1], tankThing.top) : false;
        fishIM.visible = !tankAway;

      // Also skip drawers/curtains behind the camera when their wall is folded (`frontDist > -0.15`).
        // Batch 2 · Sliding curtains (family table glass door)
        curtainOpen.table += ((state.curtains.table ? 1 : 0) - curtainOpen.table) * kLerp;
        if (curtainOpen.table > 0.02 && !(openView && (0.14 - ellaZ) * dirZ > -0.15)) {
          const shift = curtainOpen.table * 0.42;
          sFirst = pushBoxIM(b2SolidFirst, sFirst, 6.26 - shift, 1.08, 0.14, 0.32, 2.08, 0.06, 0xf2ede4);
          sFirst = pushBoxIM(b2SolidFirst, sFirst, 7.56 + shift, 1.08, 0.14, 0.32, 2.08, 0.06, 0xf2ede4);
        }

        // Batch 2 · Laundry wall cupboard door
        drawerSlide.laundry += ((state.drawers.laundry ? 1 : 0) - drawerSlide.laundry) * kLerp;
        if (drawerSlide.laundry > 0.02) {
          sFirst = pushBoxIM(b2SolidFirst, sFirst, 0.58 + drawerSlide.laundry * 0.22, 1.78, 5.10, 0.05, 0.56, 0.58, 0xe8e2d8, drawerSlide.laundry * 1.15);
        }

        // Batch 2 · Stockings wave along fireplace mantel (`x=0.45, z=1.3..2.9`)
        if (state.stockingWave > 0.02) {
          for (let i = 0; i < 6; i++) {
            const amp = Math.min(1, state.stockingWave) * 0.34;
            const sway = Math.sin(elapsed * 8.5 - i * 0.65) * amp;
            sFirst = pushBoxIM(b2SolidFirst, sFirst, 0.46, 1.10, 1.40 + i * 0.28, 0.05, 0.34, 0.12, 0xf7e9d4, 0, sway, 0);
          }
        }

        // Batch 2 · Books pulled out in living room
        if (state.booksOut.living) {
          sFirst = pushBoxIM(b2SolidFirst, sFirst, 0.56, 0.78, 0.78, 0.22, 0.24, 0.05, 0xe05870);
        }

        // Batch 2 · Pot lid & steam puffs on kitchen stove
        potLift += ((state.potLidOpen ? 0.22 : 0) - potLift) * kLerp;
        sFirst = pushBoxIM(b2SolidFirst, sFirst, 11.78, 0.99, 2.30, 0.26, 0.09, 0.26, 0xd8dee4);
        sFirst = pushBoxIM(b2SolidFirst, sFirst, 11.78, 1.05 + potLift, 2.30, 0.28, 0.028, 0.28, 0xb6bec6);
        if (state.potLidOpen) {
          for (let i = 0; i < 3; i++) {
            const age = (elapsed * 0.65 + i * 0.33) % 1;
            const r = 0.05 + age * 0.08;
            gFirst = pushOrbIM(b2GlowFirst, gFirst, 11.78 + Math.sin(elapsed * 2 + i) * 0.05, 1.12 + age * 0.45, 2.30, r, r * 0.85, r, 0xf2f6fa);
          }
        }

        // Batch 2 · Office chair spin indicator cushion tabs (turns with `chairSpin`!)
        sFirst = pushBoxIM(b2SolidFirst, sFirst, 6.15, 0.51, 0.79, 0.36, 0.06, 0.12, 0x3b4858, state.chairSpin.left);
        sFirst = pushBoxIM(b2SolidFirst, sFirst, 7.71, 0.51, 0.79, 0.36, 0.06, 0.12, 0x3b4858, state.chairSpin.right);

        // Batch 2 · Downstairs bathroom toilet lid
        toiletAng.down += ((state.toiletOpen.down ? 1.45 : 0) - toiletAng.down) * kLerp;
        sFirst = pushBoxIM(b2SolidFirst, sFirst, 3.92 + Math.sin(toiletAng.down) * 0.14, 0.46 + Math.sin(toiletAng.down) * 0.16, 5.63, 0.36, 0.04, 0.30, 0xfafafa, 0, 0, -toiletAng.down);

        // Batch 2 · Shoe rack playful crooked sneaker
        sFirst = pushBoxIM(b2SolidFirst, sFirst, 1.42, 0.14, 4.38, 0.16, 0.09, 0.10, 0xe86898, state.shoesTidy ? 0 : 0.65);

        // Batch 2 · Plush friends hug bounce / tossed orb
        if (state.plush.dumpling === 'hug' && (state.plushTimer.dumpling ?? 0) > 0) {
          gFirst = pushOrbIM(b2GlowFirst, gFirst, 3.56, 1.24 + Math.sin(elapsed * 8) * 0.05, 1.98, 0.075, 0.075, 0.075, 0xff9ec2);
        } else if (state.plush.dumpling === 'tossed') {
          const hop = Math.max(0, Math.sin((state.plushTimer.dumpling ?? 0) * Math.PI));
          gFirst = pushOrbIM(b2GlowFirst, gFirst, 2.75, 0.22 + hop * 0.45, 2.68, 0.22, 0.18, 0.22, 0xf4c4d8);
        }
        if (state.plush.ginger === 'hug' && (state.plushTimer.ginger ?? 0) > 0) {
          gFirst = pushOrbIM(b2GlowFirst, gFirst, 8.58, 0.88 + Math.sin(elapsed * 8) * 0.05, 2.33, 0.065, 0.065, 0.065, 0xff9ec2);
        } else if (state.plush.ginger === 'tossed') {
          const hop = Math.max(0, Math.sin((state.plushTimer.ginger ?? 0) * Math.PI));
          gFirst = pushOrbIM(b2GlowFirst, gFirst, 7.98, 0.16 + hop * 0.35, 2.55, 0.14, 0.14, 0.14, 0xd48e58);
        }

        // Batch 2 · Ringing Christmas tree bulb ripples
        gFirst = emitTreeGlow(state.treeTimers.tree_living_pink ?? 0, 0.64, 3.57, 2.1, 0xffc6da, b2GlowFirst, gFirst);
        gFirst = emitTreeGlow(state.treeTimers.tree_kitchen ?? 0, 8.29, 0.41, 1.9, 0xffe49c, b2GlowFirst, gFirst);
        gFirst = emitTreeGlow(state.treeTimers.tree_backhall ?? 0, 6.50, 5.72, 1.9, 0xd6ecff, b2GlowFirst, gFirst);
        gFirst = emitTreeGlow(state.treeTimers.tree_dining ?? 0, 10.31, 9.18, 2.3, 0xffdf7a, b2GlowFirst, gFirst);
      } else {
        sUpper = emitDoors(swingDoorsUpper, b2SolidUpper, sUpper);

        // Batch 1 · Upstairs bedside lamps off covers + pools
        let uPool = 0;
        const addUpperLamp = (on: boolean, lx: number, lz: number, room: string) => {
          if (activeRoomId !== room && activeRoomId !== '') return;
          if (!on) {
            sUpper = pushBoxIM(b2SolidUpper, sUpper, lx, 0.85, lz, 0.21, 0.20, 0.21, 0x3b3835);
          } else {
            const pScale = timeOfDay === 'evening' ? 1.15 : 0.65;
            tmpM.compose(tmpP.set(lx, 0.032, lz), tmpQ.identity(), tmpS.set(pScale, 1, pScale));
            upperLampPoolsIM.setMatrixAt(uPool++, tmpM);
          }
        };
        addUpperLamp(state.lamps.parents, 1.11, 0.33, 'parents');
        addUpperLamp(state.lamps.parents, 3.40, 0.33, 'parents');
        addUpperLamp(state.lamps.ella, 11.91, 2.36, 'ella');
        upperLampPoolsIM.count = uPool;
        upperLampPoolsIM.visible = uPool > 0;
        if (uPool > 0) upperLampPoolsIM.instanceMatrix.needsUpdate = true;

        // Batch 1 · Bathroom tap, steam & mirror (strictly inside hallbath!)
        const inHallBath = activeRoomId === 'hallbath';
        tapStream.visible = inHallBath && state.tapOn;
        if (tapStream.visible) tapStream.scale.set(0.9 + Math.sin(elapsed * 22) * 0.15, 1, 0.9 + Math.cos(elapsed * 19) * 0.15);
        let puffCount = 0;
        if (inHallBath && (state.tapOn || state.steamLevel > 0.2)) {
          for (let i = 0; i < 4; i++) {
            const age = (elapsed * 0.55 + i * 0.25) % 1;
            tmpM.compose(
              tmpP.set(10.04 + Math.sin(elapsed * 1.8 + i) * 0.14, 0.92 + age * 0.68, 4.02 + age * 0.08),
              tmpQ.identity(), tmpS.setScalar(0.45 + age * 1.0),
            );
            steamPuffsIM.setMatrixAt(puffCount++, tmpM);
          }
        }
        steamPuffsIM.count = puffCount;
        steamPuffsIM.visible = puffCount > 0;
        if (puffCount > 0) steamPuffsIM.instanceMatrix.needsUpdate = true;

        mirrorSteamMesh.visible = inHallBath && state.steamLevel > 0.02;
        const quantSteam = Math.round(state.steamLevel * 20);
        if (quantSteam !== lastSteamDrawn) {
          lastSteamDrawn = quantSteam;
          redrawMirror(state.steamLevel);
        }

        // Batch 2 · Ella's window curtains
        curtainOpen.ella += ((state.curtains.ella ? 1 : 0) - curtainOpen.ella) * kLerp;
        if (curtainOpen.ella > 0.02 && activeRoomId === 'ella') {
          const shift = curtainOpen.ella * 0.28;
          sUpper = pushBoxIM(b2SolidUpper, sUpper, 9.16 - shift, 1.32, 0.16, 0.28, 1.56, 0.06, 0xa8acb4);
          sUpper = pushBoxIM(b2SolidUpper, sUpper, 9.80 + shift, 1.32, 0.16, 0.28, 1.56, 0.06, 0xa8acb4);
        }

        // Batch 2 · Drawers sliding out
        drawerSlide.parents += ((state.drawers.parents ? 1 : 0) - drawerSlide.parents) * kLerp;
        if (drawerSlide.parents > 0.02) {
          sUpper = pushBoxIM(b2SolidUpper, sUpper, 0.45 + drawerSlide.parents * 0.18, 0.78, 1.26, 0.28, 0.20, 0.62, 0x8f745c);
        }
        drawerSlide.ella += ((state.drawers.ella ? 1 : 0) - drawerSlide.ella) * kLerp;
        if (drawerSlide.ella > 0.02) {
          sUpper = pushBoxIM(b2SolidUpper, sUpper, 9.18 + drawerSlide.ella * 0.18, 0.72, 1.24, 0.28, 0.19, 0.74, 0xf2eef0);
        }
        drawerSlide.guest += ((state.drawers.guest ? 1 : 0) - drawerSlide.guest) * kLerp;
        if (drawerSlide.guest > 0.02) {
          sUpper = pushBoxIM(b2SolidUpper, sUpper, 8.82 + drawerSlide.guest * 0.18, 0.54, 6.92, 0.28, 0.18, 0.44, 0x2e2e34);
        }

        // Batch 2 · Books pulled out in upper hall
        if (state.booksOut.upperhall) {
          sUpper = pushBoxIM(b2SolidUpper, sUpper, 8.30, 0.86, 2.82, 0.05, 0.22, 0.20, 0x5ca4e4);
        }

        // Batch 2 · Toilet lids upstairs
        toiletAng.up += ((state.toiletOpen.up ? 1.45 : 0) - toiletAng.up) * kLerp;
        if (activeRoomId === 'toilet') {
          sUpper = pushBoxIM(b2SolidUpper, sUpper, 4.18 + Math.sin(toiletAng.up) * 0.14, 0.46 + Math.sin(toiletAng.up) * 0.16, 4.80, 0.36, 0.04, 0.30, 0xfafafa, 0, 0, -toiletAng.up);
        }
        toiletAng.hallbath += ((state.toiletOpen.hallbath ? 1.45 : 0) - toiletAng.hallbath) * kLerp;
        if (activeRoomId === 'hallbath') {
          sUpper = pushBoxIM(b2SolidUpper, sUpper, 10.99, 0.46 + Math.sin(toiletAng.hallbath) * 0.16, 4.24 - Math.sin(toiletAng.hallbath) * 0.14, 0.30, 0.04, 0.36, 0xfafafa, 0, toiletAng.hallbath, 0);
        }

        // Batch 2 · Ella plush pile hug / toss
        if (state.plush.ella === 'hug' && (state.plushTimer.ella ?? 0) > 0) {
          gUpper = pushOrbIM(b2GlowUpper, gUpper, 11.55, 0.96 + Math.sin(elapsed * 8) * 0.05, 0.44, 0.07, 0.07, 0.07, 0xff9ec2);
        } else if (state.plush.ella === 'tossed') {
          const hop = Math.max(0, Math.sin((state.plushTimer.ella ?? 0) * Math.PI));
          gUpper = pushOrbIM(b2GlowUpper, gUpper, 10.92, 0.15 + hop * 0.35, 1.02, 0.14, 0.13, 0.14, 0xf2b8d0);
        }

        // Batch 2 · Ringing Christmas trees upstairs
        gUpper = emitTreeGlow(state.treeTimers.tree_parents ?? 0, 0.32, 0.44, 1.8, 0xffe49c, b2GlowUpper, gUpper);
        gUpper = emitTreeGlow(state.treeTimers.tree_upperhall ?? 0, 5.09, 5.09, 1.72, 0xffe9f0, b2GlowUpper, gUpper);
        gUpper = emitTreeGlow(state.treeTimers.tree_ella ?? 0, 9.05, 0.32, 1.7, 0xffb8d4, b2GlowUpper, gUpper);
        gUpper = emitTreeGlow(state.treeTimers.tree_guest ?? 0, 8.69, 8.86, 1.6, 0xf8d288, b2GlowUpper, gUpper);
      }

      flushIM(b2SolidFirst, sFirst);
      flushIM(b2SolidUpper, sUpper);
      flushIM(b2GlowFirst, gFirst);
      flushIM(b2GlowUpper, gUpper);
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
