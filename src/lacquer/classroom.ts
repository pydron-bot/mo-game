/**
 * Level 3 · Endless Classroom lacquer environment (`src/lacquer/classroom.ts`, Job 212):
 *   - Rows of wooden school desks stretching toward the horizon in ONE `InstancedMesh` draw
 *   - Large chalkboard wall with self-writing animated chalk strokes (CanvasTexture, updated cleanly)
 *   - Cream round clock WITHOUT hands hanging above the chalkboard (callback to home's back-hall clock)
 *   - Signature moment: **rows of desks folding flat like paper** in a ripple wave when a stamp/shockwave hits!
 *   - Soft slanted dusty moonlight rays along the floorboards (additive radial/beam CanvasTexture)
 *   - Strictly level horizon, `78 m` wide classroom walls so far west/east dashes never hit empty void
 *
 * Zero imports from game rules; zero extra GPU materials beyond shared vertex-color + basic maps.
 */
import * as THREE from 'three/webgpu';

interface GeoBatch {
  pos: number[];
  norm: number[];
  col: number[];
  idx: number[];
}

const _c = new THREE.Color();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3(1, 1, 1);
const _p = new THREE.Vector3();
const _n = new THREE.Vector3();
const _euler = new THREE.Euler();
const _yAxis = new THREE.Vector3(0, 1, 0);

function pushGeo(batch: GeoBatch, geo: THREE.BufferGeometry, colorHex: string, mat4?: THREE.Matrix4) {
  _c.set(colorHex);
  const pa = geo.getAttribute('position') as THREE.BufferAttribute;
  const na = geo.getAttribute('normal') as THREE.BufferAttribute;
  const idx = geo.getIndex();
  const base = batch.pos.length / 3;
  const nMat = mat4 ? new THREE.Matrix3().getNormalMatrix(mat4) : null;
  for (let i = 0; i < pa.count; i++) {
    _p.fromBufferAttribute(pa, i);
    _n.fromBufferAttribute(na, i);
    if (mat4) {
      _p.applyMatrix4(mat4);
      _n.applyMatrix3(nMat!).normalize();
    }
    batch.pos.push(_p.x, _p.y, _p.z);
    batch.norm.push(_n.x, _n.y, _n.z);
    batch.col.push(_c.r, _c.g, _c.b);
  }
  if (idx) for (let i = 0; i < idx.count; i++) batch.idx.push(base + idx.getX(i));
  else for (let i = 0; i < pa.count; i++) batch.idx.push(base + i);
  geo.dispose();
}

function pushBox(batch: GeoBatch, x: number, y: number, z: number, sx: number, sy: number, sz: number, col: string, rotY = 0) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  _q.setFromAxisAngle(_yAxis, rotY);
  _m.compose(_p.set(x, y, z), _q, _s);
  pushGeo(batch, g, col, _m);
}

function buildGeometry(batch: GeoBatch): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(batch.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(batch.norm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(batch.col, 3));
  g.setIndex(batch.idx);
  return g;
}

interface DeskSlot {
  x: number;
  z: number;
  fold: number;      // 0 = upright, 1 = folded flat like paper
  foldVel: number;
  targetHold: number;
}

export class ClassroomEnv {
  readonly group = new THREE.Group();
  readonly desksIM: THREE.InstancedMesh;
  private readonly desks: DeskSlot[] = [];
  private readonly solidMat: THREE.MeshLambertNodeMaterial;
  private readonly glowMat: THREE.MeshBasicNodeMaterial;
  private readonly chalkCanvas: HTMLCanvasElement;
  private readonly chalkCtx: CanvasRenderingContext2D;
  private readonly chalkTex: THREE.CanvasTexture;
  private readonly chalkMat: THREE.MeshBasicNodeMaterial;
  private readonly beamMat: THREE.MeshBasicNodeMaterial;
  private elapsed = 0;
  private lastChalkStep = -1;
  private waveOriginX = 0;
  private waveOriginZ = -3;
  private waveAge = 99;
  private waveStrength = 0;

  constructor(solidMat?: THREE.MeshLambertNodeMaterial, glowMat?: THREE.MeshBasicNodeMaterial) {
    this.group.name = 'mo-endless-classroom';
    this.group.visible = false;
    this.solidMat = solidMat ?? new THREE.MeshLambertNodeMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.glowMat = glowMat ?? new THREE.MeshBasicNodeMaterial({ vertexColors: true, side: THREE.DoubleSide });

    const staticB: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
    const brightB: GeoBatch = { pos: [], norm: [], col: [], idx: [] };

    // Readable warm honey-oak floorboards (`84 × 56 m`) contrasting cold moonlight!
    pushBox(staticB, 0, -0.08, 0, 84, 0.14, 56, '#503b2a');
    for (let z = -22; z <= 14; z += 2.2) {
      pushBox(staticB, 0, -0.005, z, 78, 0.015, 0.08, '#6a4f38');
    }
    // Center pale warm aisle guide strip
    pushBox(staticB, 0, 0.004, 1.5, 4.2, 0.012, 22, '#624833');

    // North chalkboard wall (`z = -6.2`), cool slate plaster over warm oak wainscoting
    const northZ = -6.2;
    pushBox(staticB, 0, 2.2, northZ, 78, 4.4, 0.4, '#4e5d70');
    pushBox(staticB, 0, 0.55, northZ + 0.24, 78, 1.1, 0.12, '#7d5639'); // wainscoting
    pushBox(staticB, 0, 1.12, northZ + 0.28, 78, 0.10, 0.16, '#9e704c'); // chair rail
    // Wide tiled chalkboard frames across the endless classroom wall
    for (const bx of [-22, -11, 0, 11, 22]) {
      pushBox(staticB, bx, 2.55, northZ + 0.24, 8.6, 2.35, 0.14, '#5a3d2a'); // oak frame
      pushBox(staticB, bx, 1.38, northZ + 0.34, 8.8, 0.12, 0.28, '#6e4c34'); // chalk tray
      // Two tiny pastel chalk pieces on each tray
      pushBox(brightB, bx - 1.6, 1.48, northZ + 0.36, 0.28, 0.06, 0.06, '#f4efe6');
      pushBox(brightB, bx - 1.1, 1.48, northZ + 0.36, 0.24, 0.06, 0.06, '#f29bc0');
      // Subtle wall sconces between chalkboards
      if (bx < 22) {
        pushBox(brightB, bx + 5.5, 3.25, northZ + 0.30, 0.36, 0.58, 0.14, '#ffd996');
      }
    }

    // Tall moonlit classroom windows above the wainscoting far left/right + transom strip
    for (const wx of [-27, -16.5, -5.5, 5.5, 16.5, 27]) {
      pushBox(brightB, wx, 4.18, northZ + 0.26, 2.6, 0.42, 0.06, '#c6daf0');
    }

    // Cream round **clock WITHOUT hands** hanging high above the center chalkboard!
    const clockRim = new THREE.CylinderGeometry(0.68, 0.68, 0.10, 24);
    _q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
    _m.compose(_p.set(0, 4.18, northZ + 0.32), _q, _s);
    pushGeo(staticB, clockRim, '#5e412e', _m);
    const clockFace = new THREE.CylinderGeometry(0.58, 0.58, 0.06, 24);
    _m.compose(_p.set(0, 4.18, northZ + 0.36), _q, _s);
    pushGeo(brightB, clockFace, '#cfc1a3', _m);
    // 12 delicate hour ticks — intentionally NO clock hands!
    for (let h = 0; h < 12; h++) {
      const a = (h / 12) * Math.PI * 2;
      const tickLen = h % 3 === 0 ? 0.11 : 0.06;
      const tx = Math.cos(a) * 0.45;
      const ty = 4.18 + Math.sin(a) * 0.45;
      const tg = new THREE.BoxGeometry(tickLen, 0.032, 0.03);
      _q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), a);
      _m.compose(_p.set(tx, ty, northZ + 0.40), _q, _s);
      pushGeo(staticB, tg, '#2c221e', _m);
    }

    // South wall far back so camera never clips
    pushBox(staticB, 0, 1.4, 14.5, 78, 2.8, 0.4, '#2d2520');

    const staticMesh = new THREE.Mesh(buildGeometry(staticB), this.solidMat);
    staticMesh.name = 'classroom-static';
    const brightMesh = new THREE.Mesh(buildGeometry(brightB), this.glowMat);
    brightMesh.name = 'classroom-bright';
    this.group.add(staticMesh, brightMesh);

    // Self-writing animated chalkboard (`CanvasTexture` updated only every ~0.12 s when stroke advances)
    this.chalkCanvas = document.createElement('canvas');
    this.chalkCanvas.width = 512;
    this.chalkCanvas.height = 160;
    this.chalkCtx = this.chalkCanvas.getContext('2d')!;
    this.chalkTex = new THREE.CanvasTexture(this.chalkCanvas);
    this.chalkMat = new THREE.MeshBasicNodeMaterial({ map: this.chalkTex });
    this.drawChalk(0.65); // pre-populate crisp opening strokes

    const boardGeo = new THREE.PlaneGeometry(8.1, 2.02);
    for (const bx of [-11, 0, 11]) {
      const bm = new THREE.Mesh(boardGeo, this.chalkMat);
      bm.position.set(bx, 2.56, northZ + 0.34);
      this.group.add(bm);
    }

    // Cold silver-blue moonlight beams falling clearly onto warm oak floorboards!
    const bCanvas = document.createElement('canvas');
    bCanvas.width = bCanvas.height = 128;
    const bCtx = bCanvas.getContext('2d')!;
    const bg = bCtx.createRadialGradient(64, 64, 6, 64, 64, 64);
    bg.addColorStop(0, 'rgba(176, 214, 255, 0.30)');
    bg.addColorStop(0.55, 'rgba(148, 194, 245, 0.14)');
    bg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    bCtx.fillStyle = bg;
    bCtx.fillRect(0, 0, 128, 128);
    const beamTex = new THREE.CanvasTexture(bCanvas);
    this.beamMat = new THREE.MeshBasicNodeMaterial({
      map: beamTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const beamGeo = new THREE.CircleGeometry(3.4, 20);
    beamGeo.rotateX(-Math.PI / 2);
    for (const wx of [-16.5, -5.5, 5.5, 16.5]) {
      const pool = new THREE.Mesh(beamGeo, this.beamMat);
      pool.position.set(wx, 0.015, -3.2);
      pool.scale.set(1.1, 1, 1.4);
      this.group.add(pool);
    }

    // ---- ONE `InstancedMesh` holding ALL folding school desks (endless rows!) ----
    const dB: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
    // Pivot sits at floor `y = 0` so folding forward hinges neatly flat onto the floorboards like paper!
    pushBox(dB, 0, 0.72, 0, 1.18, 0.07, 0.62, '#d29860'); // warm oak desktop slab
    pushBox(dB, 0, 0.60, 0.02, 1.04, 0.14, 0.50, '#a87243'); // book cubby
    pushBox(dB, -0.48, 0.36, -0.22, 0.07, 0.72, 0.07, '#4a3d36'); // legs
    pushBox(dB, 0.48, 0.36, -0.22, 0.07, 0.72, 0.07, '#4a3d36');
    pushBox(dB, -0.48, 0.36, 0.22, 0.07, 0.72, 0.07, '#4a3d36');
    pushBox(dB, 0.48, 0.36, 0.22, 0.07, 0.72, 0.07, '#4a3d36');
    // Small attached chair behind desktop
    pushBox(dB, 0, 0.42, 0.52, 0.68, 0.06, 0.42, '#9e6e42');
    pushBox(dB, 0, 0.62, 0.71, 0.68, 0.34, 0.05, '#9e6e42');
    // Crisp open notebook resting on top of every desk
    pushBox(dB, -0.12, 0.765, -0.02, 0.36, 0.02, 0.26, '#f4ebd8');

    const deskGeo = buildGeometry(dB);
    // Flanking horizon rows (leaving generous clear fighting center aisle around Ella!)
    const rowZs = [-4.6, -2.5, -0.4, 1.7, 3.8, -10.0, -12.6, -15.4];
    for (const rz of rowZs) {
      for (let x = -22; x <= 22; x += 2.6) {
        // Keep central arena clear around spawn/aisle; desks fill sides & deep horizon!
        if (rz > -5.5 && Math.abs(x) < 4.8) continue;
        // Skip northern horizon rows right behind solid chalkboard wall (`z < -6.2` only shows over edges)
        if (rz < -6.5) continue;
        this.desks.push({ x, z: rz, fold: 0, foldVel: 0, targetHold: 0 });
      }
    }
    this.desksIM = new THREE.InstancedMesh(deskGeo, this.solidMat, this.desks.length);
    this.desksIM.name = 'classroom-folding-desks';
    this.desksIM.frustumCulled = false;
    this.group.add(this.desksIM);
    this.writeDeskMatrices();
  }

  /** Trigger the signature paper-fold ripple wave across all desk rows! */
  triggerFoldWave(originX: number, originZ: number, strength = 1.0) {
    this.waveOriginX = originX;
    this.waveOriginZ = originZ;
    this.waveAge = 0;
    this.waveStrength = Math.max(0.3, Math.min(1.5, strength));
  }

  setVisible(v: boolean) {
    this.group.visible = v;
  }

  private drawChalk(phase: number) {
    const ctx = this.chalkCtx;
    ctx.fillStyle = '#1f362c';
    ctx.fillRect(0, 0, 512, 160);
    // Faint wiped chalk haze
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    ctx.fillRect(18, 22, 476, 118);

    // Neat horizontal writing guides
    ctx.strokeStyle = 'rgba(220,235,225,0.16)';
    ctx.lineWidth = 1;
    for (let y = 36; y <= 132; y += 24) {
      ctx.beginPath();
      ctx.moveTo(20, y);
      ctx.lineTo(492, y);
      ctx.stroke();
    }

    const p = Math.min(1, Math.max(0, phase));
    ctx.strokeStyle = 'rgba(248, 245, 232, 0.88)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.6;

    // Self-writing neat rows of geometric strokes, tally marks, and a circled 100 stamp motif
    const strokes = Math.floor(p * 18);
    for (let i = 0; i < strokes; i++) {
      const row = Math.floor(i / 6);
      const col = i % 6;
      const sx = 38 + col * 58;
      const sy = 44 + row * 34;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.quadraticCurveTo(sx + 18, sy - 8 + (i % 2) * 14, sx + 38, sy + 2);
      ctx.stroke();
    }

    // Friendly pink chalk `100` circle on the right side
    if (p > 0.35) {
      ctx.strokeStyle = 'rgba(242, 155, 192, 0.92)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(432, 82, 34, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, (p - 0.35) / 0.45));
      ctx.stroke();
    }
    if (p > 0.65) {
      ctx.fillStyle = 'rgba(248, 245, 232, 0.92)';
      ctx.font = 'bold 28px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('100', 432, 84);
    }
    this.chalkTex.needsUpdate = true;
  }

  private writeDeskMatrices() {
    for (let i = 0; i < this.desks.length; i++) {
      const d = this.desks[i];
      const f = d.fold; // 0 = upright, 1 = folded completely flat like paper!
      const tilt = f * (Math.PI * 0.47);
      const sy = 1 - f * 0.86;
      const sx = 1 + f * 0.05;
      _p.set(d.x, 0, d.z);
      _euler.set(-tilt, 0, 0);
      _q.setFromEuler(_euler);
      _s.set(sx, sy, 1);
      _m.compose(_p, _q, _s);
      this.desksIM.setMatrixAt(i, _m);
    }
    this.desksIM.instanceMatrix.needsUpdate = true;
  }

  getFoldedCount(): number {
    let n = 0;
    for (const d of this.desks) if (d.fold > 0.25) n++;
    return n;
  }

  sync(dt: number, calm: boolean) {
    this.elapsed += dt;
    // Smooth self-writing chalk loop (~10 s cycle, starts partially drawn so opening frame is rich!)
    const chalkPhase = ((this.elapsed * 0.14 + 0.72) % 1.25);
    const step = Math.floor(chalkPhase * 24);
    if (step !== this.lastChalkStep) {
      this.lastChalkStep = step;
      this.drawChalk(chalkPhase);
    }

    // Advance folding paper-desk wave across the classroom rows!
    if (this.waveAge < 4.0) {
      this.waveAge += dt;
      const frontR = this.waveAge * 13.5;
      for (const d of this.desks) {
        const dist = Math.hypot(d.x - this.waveOriginX, d.z - this.waveOriginZ);
        if (Math.abs(dist - frontR) < 1.35) {
          d.targetHold = Math.max(d.targetHold, calm ? 0.9 : 1.65);
          d.foldVel += 9.5 * this.waveStrength * dt * 6;
        }
      }
    }
    let dirty = false;
    for (const d of this.desks) {
      if (d.targetHold > 0) d.targetHold = Math.max(0, d.targetHold - dt);
      const target = d.targetHold > 0 ? 1 : 0;
      const force = (target - d.fold) * (target > 0 ? 28 : 11) - d.foldVel * 5.8;
      d.foldVel += force * dt;
      const next = Math.max(0, Math.min(1, d.fold + d.foldVel * dt));
      if (Math.abs(next - d.fold) > 0.001) dirty = true;
      d.fold = next;
    }
    if (dirty) this.writeDeskMatrices();
  }

  dispose() {
    this.desksIM.geometry.dispose();
    this.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && o !== this.desksIM) (o as THREE.Mesh).geometry.dispose();
    });
    this.chalkTex.dispose();
    this.chalkMat.dispose();
    this.beamMat.dispose();
  }
}
