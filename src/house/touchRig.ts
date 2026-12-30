/**
 * In-room animated visuals for Job 226 Batch 1 (`src/house/touchRig.ts`).
 *
 * Strictly zero new dynamic lights (glow pools + emissive overlays only) and zero runtime shader
 * compiles (every mesh & InstancedMesh is built once inside `HouseView` constructor and prewarmed).
 */
import * as THREE from 'three/webgpu';
import { HOUSE_DATA, type HouseFloorId } from './data';
import type { HouseTouchState, TouchBox } from './interactions';

export interface HouseTouchRig {
  readonly firstGroup: THREE.Group;
  readonly upperGroup: THREE.Group;
  readonly outlineMesh: THREE.Mesh;
  readonly mirrorTex: THREE.CanvasTexture;
  /** Record a finger stroke directly onto the 3D steamed bathroom mirror texture (normalized 0..1). */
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
    openView: boolean,
  ): void;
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
      col[k] = c.r;
      col[k + 1] = c.g;
      col[k + 2] = c.b;
    }
    cursor += count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('color', new THREE.BufferAttribute(col, 3));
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
    map: glowPoolTex,
    transparent: true,
    opacity: 0.45,
    side: THREE.DoubleSide,
    depthWrite: false,
  }));
  const cyanMat = track(new THREE.MeshBasicNodeMaterial({
    color: 0x3eb4f6,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  }));
  const puffMat = track(new THREE.MeshBasicNodeMaterial({
    color: 0xeef4f8,
    transparent: true,
    opacity: 0.38,
    side: THREE.DoubleSide,
    depthWrite: false,
  }));

  // ---- Soft whisper-thin gold outline on the nearest interactive object itself (zero hazy shell!) ----
  const outlineMat = track(new THREE.MeshBasicNodeMaterial({
    color: 0xffd978,
    transparent: true,
    opacity: 0.04,
    depthWrite: false,
    side: THREE.FrontSide,
  }));
  const outlineMesh = new THREE.Mesh(track(new THREE.BoxGeometry(1, 1, 1)), outlineMat);
  outlineMesh.name = 'house-touch-outline';
  outlineMesh.visible = false;
  const edgeMat = track(new THREE.LineBasicNodeMaterial({
    color: 0xffe48f,
    transparent: true,
    opacity: 0.62,
  }));
  const outlineEdges = new THREE.LineSegments(track(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1))), edgeMat);
  outlineMesh.add(outlineEdges);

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

  // ---- 2. Lamps & string lights (zero dynamic lights: dark off covers + glowing pools!) ----
  const offCoverGeo = track(new THREE.CylinderGeometry(0.095, 0.145, 0.22, 12));
  const offCoverMat = track(new THREE.MeshBasicNodeMaterial({ color: 0x3b3835 }));
  const lampOffFirstIM = new THREE.InstancedMesh(offCoverGeo, offCoverMat, 2);
  const lampOffUpperIM = new THREE.InstancedMesh(offCoverGeo, offCoverMat, 3);
  lampOffFirstIM.frustumCulled = lampOffUpperIM.frustumCulled = false;
  firstGroup.add(lampOffFirstIM);
  upperGroup.add(lampOffUpperIM);

  // Soft extra warm pool around upstairs bedside lamps when ON (0 extra lights!)
  const poolQuad = track(new THREE.PlaneGeometry(1.75, 1.75));
  poolQuad.rotateX(-Math.PI / 2);
  const upperLampPoolsIM = new THREE.InstancedMesh(poolQuad, poolMat, 3);
  upperLampPoolsIM.frustumCulled = false;
  upperGroup.add(upperLampPoolsIM);

  // First-floor living window string lights overlay (7 bulbs — twinkle wave on 3rd press!)
  const bulbGeo = track(new THREE.SphereGeometry(0.044, 7, 6));
  const stringBulbsIM = new THREE.InstancedMesh(bulbGeo, warmMat, 7);
  stringBulbsIM.frustumCulled = false;
  firstGroup.add(stringBulbsIM);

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
    map: mirrorData.tex,
    transparent: true,
    depthWrite: false,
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
    if (level <= 0.02) {
      mirrorData.tex.needsUpdate = true;
      return;
    }
    ctx.fillStyle = `rgba(226, 236, 244, ${(level * 0.78).toFixed(3)})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    // Wipe finger strokes clear through the steam!
    ctx.globalCompositeOperation = 'destination-out';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 8;
    for (const [u0, v0, u1, v1] of mirrorStrokes) {
      ctx.beginPath();
      ctx.moveTo(u0 * canvas.width, v0 * canvas.height);
      ctx.lineTo(u1 * canvas.width, v1 * canvas.height);
      ctx.stroke();
    }
    ctx.globalCompositeOperation = 'source-over';
    mirrorData.tex.needsUpdate = true;
  };

  // ---- 4. Washing machine spinning clothes drum inside front-loader glass (`laundry`) ----
  const washerPivot = new THREE.Group();
  washerPivot.position.set(1.018, 0.48, 4.70);
  const drumMat = track(new THREE.MeshBasicNodeMaterial({ color: 0xffffff, side: THREE.DoubleSide }));
  const dCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  let drumTex: THREE.Texture | null = null;
  if (dCanvas) {
    dCanvas.width = dCanvas.height = 128;
    const ctx = dCanvas.getContext('2d')!;
    ctx.fillStyle = '#243a4d';
    ctx.beginPath(); ctx.arc(64, 64, 62, 0, Math.PI * 2); ctx.fill();
    // Crisp dark rubber bezel ring around the glass door so it pops cleanly!
    ctx.strokeStyle = '#5a6672'; ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(64, 64, 57, 0, Math.PI * 2); ctx.stroke();
    // Colorful tumbling clothes + bright white soap foam swirl (no brands/words!)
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
    cav.rotateY(Math.PI);
    cav.translate(fcx, fcy, fz - 0.008);
    const leftTrim = new THREE.BoxGeometry(0.05, fh * 0.96, 0.14);
    leftTrim.translate(fridgeThing.min[0] + 0.025, fcy, fz - 0.06);
    const rightTrim = new THREE.BoxGeometry(0.05, fh * 0.96, 0.14);
    rightTrim.translate(fridgeThing.max[0] - 0.025, fcy, fz - 0.06);
    const topTrim = new THREE.BoxGeometry(fw, 0.06, 0.14);
    topTrim.translate(fcx, fridgeThing.top - 0.03, fz - 0.06);
    const botTrim = new THREE.BoxGeometry(fw, 0.06, 0.14);
    botTrim.translate(fcx, fridgeThing.base + 0.03, fz - 0.06);
    const s1 = new THREE.BoxGeometry(fw * 0.88, 0.03, 0.14); s1.translate(fcx, 0.52, fz - 0.06);
    const s2 = new THREE.BoxGeometry(fw * 0.88, 0.03, 0.14); s2.translate(fcx, 0.95, fz - 0.06);
    const s3 = new THREE.BoxGeometry(fw * 0.88, 0.03, 0.14); s3.translate(fcx, 1.38, fz - 0.06);
    const milk = new THREE.BoxGeometry(0.10, 0.24, 0.10); milk.translate(9.84, 1.10, fz - 0.06);
    const oranges = new THREE.SphereGeometry(0.068, 8, 6); oranges.translate(10.12, 1.04, fz - 0.06);
    const interiorGeo = track(mergeColoredParts([
      { geo: cav, color: 0xffe4a0 },
      { geo: leftTrim, color: 0x7b838b },
      { geo: rightTrim, color: 0x7b838b },
      { geo: topTrim, color: 0x7b838b },
      { geo: botTrim, color: 0x7b838b },
      { geo: s1, color: 0xe6eef4 },
      { geo: s2, color: 0xe6eef4 },
      { geo: s3, color: 0xe6eef4 },
      { geo: milk, color: 0xf4f8ff },
      { geo: oranges, color: 0xf49838 },
    ]));
    fridgeInteriorGroup.add(new THREE.Mesh(interiorGeo, vcMat));
    fridgeInteriorGroup.visible = false;
    firstGroup.add(fridgeInteriorGroup);

    // Hinge on the +X side (`max[0]`) so the door swings wide outward LEFT (away from Ella on -X!).
    fridgeDoorPivot.position.set(fridgeThing.max[0] - 0.02, fcy, fz - 0.015);
    const doorSlab = new THREE.BoxGeometry(fw * 0.98, fh * 0.96, 0.045);
    doorSlab.translate(-fw * 0.48, 0, -0.01);
    const handle = new THREE.BoxGeometry(0.026, 0.34, 0.038);
    handle.translate(-fw * 0.90, 0.04, -0.046);
    const doorGeo = track(mergeColoredParts([
      { geo: doorSlab, color: 0xbac2c9 },
      { geo: handle, color: 0x626a72 },
    ]));
    fridgeDoorPivot.add(new THREE.Mesh(doorGeo, vcMat));
    if (fridgeMagMesh) {
      fridgeMagMesh.parent?.remove(fridgeMagMesh);
      fridgeMagMesh.position.set(-fw * 0.48, 0, -0.036);
      fridgeMagMesh.rotation.y = Math.PI;
      fridgeDoorPivot.add(fridgeMagMesh);
    }
    firstGroup.add(fridgeDoorPivot);
  }

  // ---- 6. Snack truck serving shutter, interior warm glow & headlights (`living`) ----
  const truckThing = HOUSE_DATA.first.things.find((t) => t.room === 'living' && t.name === 'pink snack truck');
  const truckShutter = new THREE.Mesh(
    track(new THREE.BoxGeometry(0.04, 0.46, 0.64)),
    track(new THREE.MeshBasicNodeMaterial({ color: 0xe66898 })),
  );
  const truckGlowWindow = new THREE.Mesh(track(new THREE.PlaneGeometry(0.62, 0.44)), warmMat);
  const truckHeadlights = new THREE.Mesh(track(new THREE.PlaneGeometry(1.15, 0.95)), poolMat);
  truckHeadlights.rotation.x = -Math.PI / 2;
  let truckLift = 0;
  if (truckThing) {
    const tcx = (truckThing.min[0] + truckThing.max[0]) * 0.5;
    const tcz = (truckThing.min[1] + truckThing.max[1]) * 0.5;
    truckShutter.position.set(truckThing.max[0] + 0.01, 1.04, tcz - 0.14);
    truckGlowWindow.position.set(truckThing.max[0] - 0.01, 1.04, tcz - 0.14);
    truckGlowWindow.rotation.y = Math.PI / 2;
    truckHeadlights.position.set(tcx, 0.028, truckThing.max[1] + 0.56);
  }
  truckGlowWindow.visible = false;
  truckHeadlights.visible = false;
  firstGroup.add(truckShutter, truckGlowWindow, truckHeadlights);

  // ---- 7. Live swimming fish inside both stacked aquariums (`living`) ----
  const fishGeo = track(new THREE.SphereGeometry(0.036, 7, 5));
  fishGeo.scale(1.5, 0.72, 0.5);
  const fishMat = track(new THREE.MeshBasicNodeMaterial({ color: 0xffaa44 }));
  const fishIM = new THREE.InstancedMesh(fishGeo, fishMat, 6);
  fishIM.frustumCulled = false;
  const fishPos = [
    { x: -0.22, y: 0.84, tank: 0, phase: 0.0 },
    { x: 0.04, y: 0.80, tank: 0, phase: 1.7 },
    { x: 0.25, y: 0.88, tank: 0, phase: 3.1 },
    { x: -0.18, y: 1.15, tank: 1, phase: 0.8 },
    { x: 0.08, y: 1.18, tank: 1, phase: 2.3 },
    { x: 0.24, y: 1.12, tank: 1, phase: 4.1 },
  ];
  firstGroup.add(fishIM);

  const tmpM = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpP = new THREE.Vector3();
  const tmpS = new THREE.Vector3(1, 1, 1);

  return {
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
    sync(floor, state, activeBox, timeOfDay, elapsed, dt, activeRoomId, ellaX, ellaZ, camX, camZ, openView) {
      firstGroup.visible = floor === 'first';
      upperGroup.visible = floor === 'upper';

      // Match `HouseView.foldAway` so animated parts never float when their furniture folds down!
      const isFolded = (minX: number, minZ: number, maxX: number, maxZ: number, top: number): boolean => {
        if (!openView) return false;
        const vx = camX - ellaX;
        const vz = camZ - ellaZ;
        const vLen = Math.hypot(vx, vz) || 1;
        const dx = vx / vLen;
        const dz = vz / vLen;
        const cx = (minX + maxX) * 0.5;
        const cz = (minZ + maxZ) * 0.5;
        const hx = (maxX - minX) * 0.5;
        const hz = (maxZ - minZ) * 0.5;
        const ax = cx - ellaX;
        const az = cz - ellaZ;
        const nearEdge = ax * dx + az * dz - Math.abs(dx) * hx - Math.abs(dz) * hz;
        const sideGap = Math.abs(ax * dz - az * dx) - Math.abs(dz) * hx - Math.abs(dx) * hz;
        const sight = 0.75 + Math.max(nearEdge, 0) * 0.33;
        return nearEdge > -0.15 && nearEdge < vLen - 0.1 && sideGap < 0.45 && top > sight;
      };

      // Soft breathing outline right around the nearest interactive thing (replaces floating diamond!)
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

      // 1. TV on/off (hide overlay if TV is folded away!)
      const tvFolded = tvThing ? isFolded(tvThing.min[0], tvThing.min[1], tvThing.max[0], tvThing.max[1], tvThing.top) : true;
      tvOffMesh.visible = !state.tvOn && !tvFolded;

      // 2. Lamps & string lights (zero dynamic lights!)
      let fOff = 0;
      if (!state.lamps.living) {
        for (const [lx, lz] of [[1.768, -0.173], [3.123, -0.173]] as const) {
          tmpM.compose(tmpP.set(lx, 1.24, lz), tmpQ.identity(), tmpS.set(1, 1, 1));
          lampOffFirstIM.setMatrixAt(fOff++, tmpM);
        }
      }
      lampOffFirstIM.count = fOff;
      lampOffFirstIM.visible = fOff > 0;
      if (fOff > 0) lampOffFirstIM.instanceMatrix.needsUpdate = true;

      let uOff = 0;
      let uPool = 0;
      const addUpperLamp = (on: boolean, lx: number, lz: number, room: string) => {
        if (activeRoomId !== room && activeRoomId !== '') return;
        if (!on) {
          tmpM.compose(tmpP.set(lx, 0.85, lz), tmpQ.identity(), tmpS.set(0.88, 0.82, 0.88));
          lampOffUpperIM.setMatrixAt(uOff++, tmpM);
        } else {
          const pScale = timeOfDay === 'evening' ? 1.15 : 0.65;
          tmpM.compose(tmpP.set(lx, 0.032, lz), tmpQ.identity(), tmpS.set(pScale, 1, pScale));
          upperLampPoolsIM.setMatrixAt(uPool++, tmpM);
        }
      };
      addUpperLamp(state.lamps.parents, 1.11, 0.33, 'parents');
      addUpperLamp(state.lamps.parents, 3.40, 0.33, 'parents');
      addUpperLamp(state.lamps.ella, 11.91, 2.36, 'ella');
      lampOffUpperIM.count = uOff;
      lampOffUpperIM.visible = uOff > 0;
      if (uOff > 0) lampOffUpperIM.instanceMatrix.needsUpdate = true;
      upperLampPoolsIM.count = uPool;
      upperLampPoolsIM.visible = uPool > 0;
      if (uPool > 0) upperLampPoolsIM.instanceMatrix.needsUpdate = true;

      let sCount = 0;
      if (state.stringMode !== 'off') {
        for (let b = 0; b < 7; b++) {
          const u = b / 6;
          const bx = 6.08 + u * 1.62;
          const by = 1.96 - Math.sin(u * Math.PI) * 0.14;
          const sc = state.stringMode === 'twinkle' ? (0.45 + Math.abs(Math.sin(elapsed * 5.0 + b * 0.9)) * 0.95) : 1.0;
          tmpM.compose(tmpP.set(bx, by, 0.10), tmpQ.identity(), tmpS.setScalar(sc));
          stringBulbsIM.setMatrixAt(sCount++, tmpM);
        }
      }
      stringBulbsIM.count = sCount;
      stringBulbsIM.visible = sCount > 0;
      if (sCount > 0) stringBulbsIM.instanceMatrix.needsUpdate = true;

      // 3. Bathroom tap, steam & mirror (strictly shown ONLY inside hallbath so nothing floats in Ella's room!)
      const inHallBath = activeRoomId === 'hallbath';
      tapStream.visible = inHallBath && state.tapOn;
      if (tapStream.visible) {
        tapStream.scale.set(0.9 + Math.sin(elapsed * 22) * 0.15, 1, 0.9 + Math.cos(elapsed * 19) * 0.15);
      }
      let puffCount = 0;
      if (inHallBath && (state.tapOn || state.steamLevel > 0.2)) {
        for (let i = 0; i < 4; i++) {
          const age = (elapsed * 0.55 + i * 0.25) % 1;
          tmpM.compose(
            tmpP.set(10.04 + Math.sin(elapsed * 1.8 + i) * 0.14, 0.92 + age * 0.68, 4.02 + age * 0.08),
            tmpQ.identity(),
            tmpS.setScalar(0.45 + age * 1.0),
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

      // 4. Washer drum spinning
      const spinning = state.washerMode !== 'off';
      washerPivot.visible = activeRoomId === 'laundry';
      if (spinning) {
        const rate = state.washerMode === 'fast' ? 11.5 : 4.2;
        washerPivot.rotation.x += rate * dt;
      }

      // 5. Fridge hinged door swinging wide OUT into kitchen away from Ella!
      const fridgeFolded = fridgeThing ? isFolded(fridgeThing.min[0], fridgeThing.min[1], fridgeThing.max[0], fridgeThing.max[1], fridgeThing.top) : true;
      const targetAngle = state.fridgeOpen ? -1.82 : 0;
      fridgeAngle += (targetAngle - fridgeAngle) * (dt === 0 ? 1 : Math.min(1, dt * 9));
      fridgeDoorPivot.rotation.y = fridgeAngle;
      fridgeDoorPivot.visible = !fridgeFolded;
      fridgeInteriorGroup.visible = !fridgeFolded && Math.abs(fridgeAngle) > 0.05;

      // 6. Snack truck serving shutter & lights (follow truck fold state!)
      const truckFolded = truckThing ? isFolded(truckThing.min[0], truckThing.min[1], truckThing.max[0], truckThing.max[1], truckThing.top) : true;
      const liftTarget = state.truckOpen ? 0.36 : 0;
      truckLift += (liftTarget - truckLift) * (dt === 0 ? 1 : Math.min(1, dt * 10));
      if (truckThing) {
        truckShutter.position.y = 1.04 + truckLift;
      }
      truckShutter.visible = !truckFolded;
      truckGlowWindow.visible = !truckFolded && (state.truckOpen || truckLift > 0.05);
      truckHeadlights.visible = !truckFolded && state.truckOpen;

      // 7. Live fish swimming toward Ella / finger!
      const tankCx = 5.286;
      const tankCz = 0.545;
      for (let i = 0; i < fishPos.length; i++) {
        const f = fishPos[i];
        const homeX = Math.sin(elapsed * 0.65 + f.phase) * 0.30;
        const targetX = state.fishCallTimer > 0 ? state.fishTargetX * 0.30 + (i % 3 - 1) * 0.08 : homeX;
        f.x += (targetX - f.x) * (dt === 0 ? 1 : Math.min(1, dt * (state.fishCallTimer > 0 ? 4.5 : 1.5)));
        const swirlY = state.fishSwirlTimer > 0 ? Math.sin(elapsed * 8.0 + f.phase) * 0.075 : Math.sin(elapsed * 2.1 + f.phase) * 0.018;
        const facing = targetX >= f.x ? 0 : Math.PI;
        tmpQ.setFromAxisAngle(new THREE.Vector3(0, 1, 0), facing);
        tmpM.compose(tmpP.set(tankCx + f.x, f.y + swirlY, tankCz), tmpQ, tmpS.set(1, 1, 1));
        fishIM.setMatrixAt(i, tmpM);
      }
      fishIM.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
