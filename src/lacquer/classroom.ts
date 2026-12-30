/**
 * Level 3 · Endless Classroom lacquer environment (`src/lacquer/classroom.ts`, Job 225).
 *
 * Craft target: `docs/art/roll-call.jpg` & `docs/art/perfect-score.jpg` alongside Level 1 & 2 lacquer style.
 *   - Worn honey-oak plank floorboards (`CanvasTexture` w/ explicit TSL `uv().mul(...)` repeat — never flat brown!)
 *     with baked ambient shade near baseboards & desk edges, kept calm mid-toned under Ella & troubles.
 *   - Tall mullioned moonlit windows flanking the hall + transom gallery revealing deeper vanishing desk rows
 *     dissolving into velvet indigo-umber haze (`#0b0e18`) — zero hard wall cutoff!
 *   - Detailed folding wooden desks (`InstancedMesh`, 1 draw): beveled desktop, cubby, dark tubular steel legs,
 *     chair, open ivory notebook, resting red-and-gold pencil (`roll-call.jpg` motif), and hanging satchel bag.
 *     Outer far rows turn subtly askew/larger so the endless classroom feels quietly uncanny.
 *   - Loose test papers (`InstancedMesh`, 1 draw) framing the near third and edges; they flutter and lift
 *     skyward whenever Ella dashes past!
 *   - Cream round clock WITHOUT hands (12 ticks, callback to home's back-hall clock).
 *   - Animated dark-green lacquer chalkboards with geometric ruled rows, `roll-call.jpg` circles, and circled `100`.
 *   - Zero readable English words, zero extra dynamic lights, zero runtime shader compiles.
 */
import * as THREE from 'three/webgpu';
import { texture, uv, vec2 } from 'three/tsl';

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

function pushGeo(batch: GeoBatch, geo: THREE.BufferGeometry, colorHex: string, mat4?: THREE.Matrix4, shadeBot = 1.0, shadeTop = 1.0) {
  _c.set(colorHex);
  const pa = geo.getAttribute('position') as THREE.BufferAttribute;
  const na = geo.getAttribute('normal') as THREE.BufferAttribute;
  const idx = geo.getIndex();
  const base = batch.pos.length / 3;
  const nMat = mat4 ? new THREE.Matrix3().getNormalMatrix(mat4) : null;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pa.count; i++) {
    const yy = pa.getY(i);
    if (yy < minY) minY = yy;
    if (yy > maxY) maxY = yy;
  }
  const span = Math.max(0.001, maxY - minY);
  for (let i = 0; i < pa.count; i++) {
    _p.fromBufferAttribute(pa, i);
    const t = (_p.y - minY) / span;
    const ao = shadeBot + (shadeTop - shadeBot) * t;
    _n.fromBufferAttribute(na, i);
    if (mat4) {
      _p.applyMatrix4(mat4);
      _n.applyMatrix3(nMat!).normalize();
    }
    batch.pos.push(_p.x, _p.y, _p.z);
    batch.norm.push(_n.x, _n.y, _n.z);
    batch.col.push(_c.r * ao, _c.g * ao, _c.b * ao);
  }
  if (idx) for (let i = 0; i < idx.count; i++) batch.idx.push(base + idx.getX(i));
  else for (let i = 0; i < pa.count; i++) batch.idx.push(base + i);
  geo.dispose();
}

function pushBox(batch: GeoBatch, x: number, y: number, z: number, sx: number, sy: number, sz: number, col: string, rotY = 0, aoBot = 1.0, aoTop = 1.0) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  _q.setFromAxisAngle(_yAxis, rotY);
  _m.compose(_p.set(x, y, z), _q, _s);
  pushGeo(batch, g, col, _m, aoBot, aoTop);
}

function pushCyl(batch: GeoBatch, x: number, y: number, z: number, rTop: number, rBot: number, h: number, segs: number, col: string, rotX = 0, rotZ = 0) {
  const g = new THREE.CylinderGeometry(rTop, rBot, h, segs);
  _euler.set(rotX, 0, rotZ);
  _q.setFromEuler(_euler);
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

/** Procedural worn honey-oak plank floorboards (`CanvasTexture`, mid-toned calm so Ella & enemies pop first!). */
function makeWoodFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#4e3928';
  ctx.fillRect(0, 0, 512, 512);
  const rows = 8;
  const rowH = 512 / rows;
  const tones = ['#5a422e', '#533c29', '#614833', '#4b3625', '#57402c', '#5e4530'];
  for (let r = 0; r < rows; r++) {
    const y = r * rowH;
    const off = (r % 3) * 140 + (r * 57) % 90;
    for (let k = -1; k < 4; k++) {
      const x = k * 256 + off % 256;
      ctx.fillStyle = tones[(r * 3 + k + 6) % tones.length];
      ctx.fillRect(x, y + 1.5, 253, rowH - 3);
      // Soft wood grain streaks
      ctx.strokeStyle = 'rgba(30, 18, 10, 0.22)';
      ctx.lineWidth = 1.6;
      for (let g = 0; g < 4; g++) {
        const gy = y + 10 + g * 13 + ((r + k) % 2) * 3;
        ctx.beginPath();
        ctx.moveTo(x + 6, gy);
        ctx.bezierCurveTo(x + 80, gy + ((g % 2) * 5 - 2.5), x + 170, gy - 2, x + 246, gy + 1);
        ctx.stroke();
      }
      // Faint pale worn plank edge highlight
      ctx.fillStyle = 'rgba(214, 174, 128, 0.08)';
      ctx.fillRect(x + 2, y + 2, 249, 4);
      // Plank butt joint + tiny darker iron nails
      ctx.fillStyle = 'rgba(24, 14, 8, 0.52)';
      ctx.fillRect(x + 252, y, 3, rowH);
      ctx.fillRect(x + 8, y + 10, 3, 3);
      ctx.fillRect(x + 8, y + rowH - 13, 3, 3);
    }
    ctx.fillStyle = 'rgba(22, 13, 8, 0.60)';
    ctx.fillRect(0, y, 512, 2.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Layered velvet lacquer night-hall backdrop beyond tall windows (no flat blue sky!). */
function makeEndlessBackdropTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#090c16');
  grad.addColorStop(0.55, '#1b2436');
  grad.addColorStop(1, '#312622');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);
  // Distant warm amber-blue moon halo
  const halo = ctx.createRadialGradient(256, 76, 8, 256, 76, 132);
  halo.addColorStop(0, 'rgba(242, 226, 184, 0.34)');
  halo.addColorStop(0.5, 'rgba(136, 168, 212, 0.14)');
  halo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 512, 256);
  // Fine gold lacquer dust motes
  for (let i = 0; i < 42; i++) {
    const x = (i * 97 + 19) % 512;
    const y = (i * 43 + 11) % 190;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(244, 206, 122, 0.30)' : 'rgba(218, 232, 250, 0.20)';
    ctx.fillRect(x, y, 2, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

interface DeskSlot {
  x: number;
  z: number;
  baseTiltZ: number;
  baseScale: number;
  baseYaw: number;
  fold: number;
  foldVel: number;
  targetHold: number;
}

interface PaperSlot {
  x: number;
  z: number;
  y: number;
  vy: number;
  rx: number;
  rz: number;
  ry: number;
  spin: number;
}

export class ClassroomEnv {
  readonly group = new THREE.Group();
  readonly desksIM: THREE.InstancedMesh;
  readonly papersIM: THREE.InstancedMesh;
  readonly dustIM: THREE.InstancedMesh;
  private readonly desks: DeskSlot[] = [];
  private readonly papers: PaperSlot[] = [];
  readonly solidMat: THREE.MeshLambertNodeMaterial;
  readonly glowMat: THREE.MeshBasicNodeMaterial;
  private readonly floorTex: THREE.CanvasTexture;
  private readonly floorMat: THREE.MeshBasicNodeMaterial;
  private readonly backTex: THREE.CanvasTexture;
  private readonly backMat: THREE.MeshBasicNodeMaterial;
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

    // 1. Worn honey-oak plank floorboards (`CanvasTexture` w/ EXPLICIT TSL `uv().mul(...)` repeat!)
    this.floorTex = makeWoodFloorTexture();
    const fMat = new THREE.MeshBasicNodeMaterial();
    fMat.colorNode = texture(this.floorTex, uv().mul(vec2(14.0, 9.0)));
    this.floorMat = fMat;
    const floorGeo = new THREE.PlaneGeometry(84, 56);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMesh = new THREE.Mesh(floorGeo, this.floorMat);
    floorMesh.position.y = -0.008;
    floorMesh.name = 'classroom-planks';
    this.group.add(floorMesh);

    // Delicate inlaid brass runner hairlines so the worn honey-oak planks show straight across the aisle!
    pushBox(staticB, -2.22, 0.002, 1.5, 0.06, 0.010, 22, '#9a7545');
    pushBox(staticB, 2.22, 0.002, 1.5, 0.06, 0.010, 22, '#9a7545');

    // Distant velvet lacquer backdrop (`z = -18`) so arched windows & clerestory reveal infinite moody depth
    this.backTex = makeEndlessBackdropTexture();
    this.backMat = new THREE.MeshBasicNodeMaterial({ map: this.backTex });
    const backPlane = new THREE.Mesh(new THREE.PlaneGeometry(92, 22), this.backMat);
    backPlane.position.set(0, 7.6, -15.5);
    this.group.add(backPlane);

    // 2. North chalkboard wall (`z = -6.2`): slate-blue plaster, rich oak wainscoting, pilasters & tall window gallery
    const northZ = -6.2;
    pushBox(staticB, 0, 2.15, northZ, 78, 4.3, 0.4, '#3d4a5b', 0, 0.72, 1.04);
    pushBox(staticB, 0, 0.56, northZ + 0.24, 78, 1.12, 0.14, '#734d33', 0, 0.68, 1.05);
    pushBox(staticB, 0, 1.14, northZ + 0.29, 78, 0.10, 0.18, '#a0724c');
    // Gold lacquer dado hairline trim
    pushBox(staticB, 0, 1.21, northZ + 0.30, 78, 0.028, 0.06, '#b88f46');

    for (const bx of [-22, -11, 0, 11, 22]) {
      // Dark oak chalkboard frames, chalk trays, erasers & pastel chalk pieces
      pushBox(staticB, bx, 2.55, northZ + 0.24, 8.6, 2.38, 0.14, '#513624', 0, 0.85, 1.04);
      pushBox(staticB, bx, 1.38, northZ + 0.34, 8.9, 0.12, 0.30, '#6c4930');
      pushBox(staticB, bx + 2.2, 1.48, northZ + 0.38, 0.38, 0.10, 0.14, '#3c2c24'); // felt eraser
      pushBox(brightB, bx - 1.8, 1.48, northZ + 0.38, 0.26, 0.05, 0.05, '#f5efe4');
      pushBox(brightB, bx - 1.35, 1.48, northZ + 0.38, 0.22, 0.05, 0.05, '#f29bc0');
      pushBox(brightB, bx - 0.95, 1.48, northZ + 0.38, 0.22, 0.05, 0.05, '#f6d67a');

      // Tall wooden pilasters + glowing amber brass sconces between chalkboards
      if (bx < 22) {
        const px = bx + 5.5;
        pushBox(staticB, px, 2.6, northZ + 0.28, 0.56, 5.2, 0.28, '#4e3525', 0, 0.72, 1.02);
        pushBox(staticB, px, 2.95, northZ + 0.44, 0.16, 0.34, 0.14, '#9a7842');
        pushBox(brightB, px, 3.22, northZ + 0.48, 0.34, 0.48, 0.18, '#ffd996');
      }
    }

    // Upper mullioned clerestory windows above the boards glowing with cool moonlit slate-blue
    for (const wx of [-27.5, -16.5, -5.5, 5.5, 16.5, 27.5]) {
      pushBox(staticB, wx, 4.46, northZ + 0.24, 3.2, 0.76, 0.12, '#3a2b22');
      pushBox(brightB, wx, 4.46, northZ + 0.28, 2.86, 0.58, 0.06, '#a9c8e8');
      pushBox(staticB, wx, 4.46, northZ + 0.31, 0.07, 0.58, 0.06, '#3a2b22');
      pushBox(staticB, wx - 0.72, 4.46, northZ + 0.31, 0.05, 0.58, 0.05, '#3a2b22');
      pushBox(staticB, wx + 0.72, 4.46, northZ + 0.31, 0.05, 0.58, 0.05, '#3a2b22');
    }

    // Left & right flanking tall mullioned classroom windows casting moonlight across the floor
    for (const sx of [-16.8, 16.8]) {
      for (const wz of [-3.6, 0.8, 5.2]) {
        pushBox(staticB, sx, 2.35, wz, 0.28, 3.4, 2.4, '#3f2e24');
        pushBox(brightB, sx + (sx < 0 ? 0.12 : -0.12), 2.35, wz, 0.08, 3.0, 2.04, '#96bce2');
        pushBox(staticB, sx + (sx < 0 ? 0.16 : -0.16), 2.35, wz, 0.06, 3.0, 0.08, '#3f2e24');
        pushBox(staticB, sx + (sx < 0 ? 0.16 : -0.16), 2.35, wz, 0.06, 0.08, 2.04, '#3f2e24');
      }
    }

    // Cream round **clock WITHOUT hands** hanging above the center chalkboard!
    pushCyl(staticB, 0, 4.38, northZ + 0.36, 0.72, 0.72, 0.12, 24, '#5e412e', Math.PI / 2);
    pushCyl(brightB, 0, 4.38, northZ + 0.40, 0.60, 0.60, 0.06, 24, '#d9cbb0', Math.PI / 2);
    for (let h = 0; h < 12; h++) {
      const a = (h / 12) * Math.PI * 2;
      const tickLen = h % 3 === 0 ? 0.12 : 0.065;
      pushBox(staticB, Math.cos(a) * 0.47, 4.38 + Math.sin(a) * 0.47, northZ + 0.44, tickLen, 0.032, 0.03, '#2b201c', 0);
    }

    // Near-third wooden low floor-rail trim & giant resting red-and-gold pencil prop at edge (callback to `roll-call.jpg`!)
    for (const ex of [-9.2, 9.2]) {
      pushCyl(staticB, ex, 0.07, 6.2, 0.07, 0.07, 2.2, 8, '#a82a2a', 0, Math.PI / 2);
      pushCyl(staticB, ex + (ex < 0 ? 1.24 : -1.24), 0.07, 6.2, 0.02, 0.07, 0.34, 8, '#e8c488', 0, ex < 0 ? -Math.PI / 2 : Math.PI / 2);
      pushBox(staticB, ex + (ex < 0 ? -1.16 : 1.16), 0.07, 6.2, 0.22, 0.14, 0.14, '#e68c9c');
    }

    // Subtle baseboard soft shadow apron along north wall
    pushBox(staticB, 0, 0.008, northZ + 0.62, 78, 0.012, 0.85, '#2b1f17');

    // South wall far behind camera so nothing clips to void
    pushBox(staticB, 0, 1.4, 15.5, 78, 2.8, 0.4, '#261f1b');

    const staticMesh = new THREE.Mesh(buildGeometry(staticB), this.solidMat);
    staticMesh.name = 'classroom-static';
    const brightMesh = new THREE.Mesh(buildGeometry(brightB), this.glowMat);
    brightMesh.name = 'classroom-bright';
    this.group.add(staticMesh, brightMesh);

    // 3. Self-writing animated chalkboard (`roll-call.jpg` grid & spiral circles + `perfect-score.jpg` `100` motif!)
    this.chalkCanvas = document.createElement('canvas');
    this.chalkCanvas.width = 512;
    this.chalkCanvas.height = 160;
    this.chalkCtx = this.chalkCanvas.getContext('2d')!;
    this.chalkTex = new THREE.CanvasTexture(this.chalkCanvas);
    this.chalkMat = new THREE.MeshBasicNodeMaterial({ map: this.chalkTex });
    this.drawChalk(0.75);

    const boardGeo = new THREE.PlaneGeometry(8.1, 2.02);
    for (const bx of [-11, 0, 11]) {
      const bm = new THREE.Mesh(boardGeo, this.chalkMat);
      bm.position.set(bx, 2.56, northZ + 0.34);
      this.group.add(bm);
    }

    // 4. Slanted cool silver-blue moonlight pools falling softly over the honey-oak planks
    const bCanvas = document.createElement('canvas');
    bCanvas.width = bCanvas.height = 128;
    const bCtx = bCanvas.getContext('2d')!;
    const bg = bCtx.createRadialGradient(64, 64, 6, 64, 64, 64);
    bg.addColorStop(0, 'rgba(176, 214, 255, 0.28)');
    bg.addColorStop(0.55, 'rgba(148, 194, 245, 0.12)');
    bg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    bCtx.fillStyle = bg;
    bCtx.fillRect(0, 0, 128, 128);
    const beamTex = new THREE.CanvasTexture(bCanvas);
    this.beamMat = new THREE.MeshBasicNodeMaterial({
      map: beamTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const beamGeo = new THREE.CircleGeometry(3.8, 20);
    beamGeo.rotateX(-Math.PI / 2);
    for (const wx of [-16.5, -5.5, 5.5, 16.5]) {
      const pool = new THREE.Mesh(beamGeo, this.beamMat);
      pool.position.set(wx, 0.014, -2.6);
      pool.scale.set(1.15, 1, 1.55);
      this.group.add(pool);
    }

    // 5. Detailed folding wooden school desks (`InstancedMesh`, 1 draw!)
    // Includes open notebook, red-and-gold pencil (`roll-call.jpg`), cubby, steel legs & hanging satchel bag!
    const dB: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
    pushBox(dB, 0, 0.72, 0, 1.22, 0.075, 0.64, '#d2985e', 0, 0.86, 1.06); // beveled desktop
    pushBox(dB, 0, 0.76, -0.27, 1.18, 0.024, 0.06, '#a87240'); // pencil groove ledge
    pushBox(dB, 0, 0.59, 0.02, 1.06, 0.15, 0.52, '#9a683c', 0, 0.76, 1.0); // book cubby
    for (const lx of [-0.50, 0.50]) {
      for (const lz of [-0.22, 0.22]) {
        pushBox(dB, lx, 0.36, lz, 0.06, 0.72, 0.06, '#363232', 0, 0.68, 1.0); // tubular legs
      }
    }
    pushBox(dB, 0, 0.42, 0.53, 0.70, 0.06, 0.44, '#9a6a3f'); // chair seat
    pushBox(dB, 0, 0.64, 0.72, 0.70, 0.34, 0.055, '#b27c4a'); // curved chair back
    // Open ivory notebook on every desktop + red-and-gold pencil + coral satchel bag on side hook!
    pushBox(dB, -0.14, 0.77, -0.02, 0.42, 0.024, 0.28, '#f5ecd9');
    pushBox(dB, -0.14, 0.785, -0.02, 0.022, 0.012, 0.28, '#c29268'); // spine gutter
    pushBox(dB, 0.26, 0.77, -0.06, 0.24, 0.026, 0.032, '#c83a36', 0.35); // red pencil
    pushBox(dB, 0.39, 0.77, -0.10, 0.05, 0.024, 0.024, '#e6b84c', 0.35); // gold tip
    pushBox(dB, 0.66, 0.44, 0.02, 0.14, 0.34, 0.28, '#3f5b78', 0, 0.75, 1.05); // hanging school satchel bag
    pushBox(dB, 0.68, 0.53, 0.02, 0.12, 0.12, 0.24, '#cf6a88'); // flap stripe

    const deskGeo = buildGeometry(dB);
    const rowZs = [-4.6, -2.5, -0.4, 1.7, 3.8, 5.9];
    for (const rz of rowZs) {
      for (let x = -22; x <= 22; x += 2.6) {
        // Keep central arena clear for Ella & troubles; frame edges & near-third richly!
        if (rz < 5.0 && Math.abs(x) < 4.9) continue;
        if (rz >= 5.0 && Math.abs(x) < 6.4) continue;
        const farFactor = Math.max(0, (Math.abs(x) - 8) / 14);
        // Far outer rows grow slightly askew & larger ("rows turn slowly strange")!
        const weirdSign = ((Math.round(x * 10) + Math.round(rz * 10)) % 2 === 0 ? 1 : -1);
        this.desks.push({
          x, z: rz,
          baseTiltZ: weirdSign * farFactor * 0.085,
          baseScale: 1 + farFactor * 0.12,
          baseYaw: weirdSign * farFactor * 0.14,
          fold: 0, foldVel: 0, targetHold: 0,
        });
      }
    }
    this.desksIM = new THREE.InstancedMesh(deskGeo, this.solidMat, this.desks.length);
    this.desksIM.name = 'classroom-folding-desks';
    this.desksIM.frustumCulled = false;
    this.group.add(this.desksIM);
    this.writeDeskMatrices();

    // 6. Loose test papers (`InstancedMesh`, 1 draw!) that scatter & lift upward whenever Ella dashes!
    const pGeo = new THREE.PlaneGeometry(0.32, 0.42);
    pGeo.rotateX(-Math.PI / 2);
    const pMat = new THREE.MeshBasicNodeMaterial({ color: 0xf6eedb, side: THREE.DoubleSide });
    for (let i = 0; i < 36; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const px = i < 12 ? (side * (1.2 + (i * 0.72) % 6.2)) : (side * (3.6 + (i * 1.13) % 10.5));
      const pz = i < 12 ? (3.2 + (i * 0.55) % 3.6) : (-4.2 + (i * 0.87) % 10.2);
      this.papers.push({
        x: px, z: pz, y: 0.022 + (i % 3) * 0.004, vy: 0,
        rx: 0, rz: 0, ry: (i * 1.37) % (Math.PI * 2), spin: 0,
      });
    }
    this.papersIM = new THREE.InstancedMesh(pGeo, pMat, this.papers.length);
    this.papersIM.name = 'classroom-loose-papers';
    this.papersIM.frustumCulled = false;
    this.group.add(this.papersIM);
    this.writePaperMatrices();

    // 7. Gentle floating chalk-and-gold dust motes inside the moonlight (`InstancedMesh`, 1 draw!)
    const dGeo = new THREE.SphereGeometry(0.032, 5, 4);
    const dMat = new THREE.MeshBasicNodeMaterial({ color: 0xf6e6b8, transparent: true, opacity: 0.55 });
    this.dustIM = new THREE.InstancedMesh(dGeo, dMat, 22);
    this.dustIM.name = 'classroom-dust';
    this.dustIM.frustumCulled = false;
    this.group.add(this.dustIM);
    this.writeDustMatrices();
  }

  triggerFoldWave(originX: number, originZ: number, strength = 1.0) {
    this.waveOriginX = originX;
    this.waveOriginZ = originZ;
    this.waveAge = 0;
    this.waveStrength = Math.max(0.3, Math.min(1.5, strength));
    // Also lift nearby loose test papers in the wave!
    for (const pp of this.papers) {
      const dist = Math.hypot(pp.x - originX, pp.z - originZ);
      if (dist < 6.5) {
        pp.vy = Math.max(pp.vy, 1.4 + (1 - dist / 6.5) * 1.8);
        pp.spin = (Math.random() - 0.5) * 5.0;
      }
    }
  }

  setVisible(v: boolean) {
    this.group.visible = v;
  }

  private drawChalk(phase: number) {
    const ctx = this.chalkCtx;
    ctx.fillStyle = '#1b3128';
    ctx.fillRect(0, 0, 512, 160);
    ctx.fillStyle = 'rgba(255,255,255,0.035)';
    ctx.fillRect(16, 20, 480, 120);

    // Ruled horizontal lines & open notebook circles echoing `docs/art/roll-call.jpg` (zero words!)
    ctx.strokeStyle = 'rgba(220,235,225,0.18)';
    ctx.lineWidth = 1;
    for (let y = 34; y <= 134; y += 20) {
      ctx.beginPath(); ctx.moveTo(20, y); ctx.lineTo(492, y); ctx.stroke();
    }

    const p = Math.min(1, Math.max(0, phase));
    const cols = Math.floor(p * 12);
    ctx.strokeStyle = 'rgba(248, 245, 232, 0.86)';
    ctx.lineWidth = 2.0;
    for (let i = 0; i < cols; i++) {
      const cx = 42 + (i % 6) * 52;
      for (let r = 0; r < 4; r++) {
        ctx.beginPath();
        ctx.arc(cx, 44 + r * 24, 6.2, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Friendly pink chalk `100` circle motif matching `perfect-score.jpg`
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
      const f = d.fold;
      const tilt = f * (Math.PI * 0.47);
      _euler.set(-tilt, d.baseYaw, d.baseTiltZ * (1 - f));
      _q.setFromEuler(_euler);
      _s.set(d.baseScale * (1 + f * 0.05), d.baseScale * (1 - f * 0.86), d.baseScale);
      _m.compose(_p.set(d.x, 0, d.z), _q, _s);
      this.desksIM.setMatrixAt(i, _m);
    }
    this.desksIM.instanceMatrix.needsUpdate = true;
  }

  private writePaperMatrices() {
    for (let i = 0; i < this.papers.length; i++) {
      const pp = this.papers[i];
      _euler.set(pp.rx, pp.ry, pp.rz);
      _q.setFromEuler(_euler);
      _m.compose(_p.set(pp.x, pp.y, pp.z), _q, _s.set(1, 1, 1));
      this.papersIM.setMatrixAt(i, _m);
    }
    this.papersIM.instanceMatrix.needsUpdate = true;
  }

  private writeDustMatrices() {
    for (let i = 0; i < 22; i++) {
      const dx = -12 + ((i * 5.7) % 24) + Math.sin(this.elapsed * 0.45 + i) * 0.8;
      const dy = 0.8 + ((i * 1.1) % 3.4) + Math.sin(this.elapsed * 0.7 + i * 1.7) * 0.25;
      const dz = -4.8 + ((i * 2.3) % 9.5);
      const sc = 0.6 + 0.5 * Math.abs(Math.sin(this.elapsed * 1.3 + i));
      _m.compose(_p.set(dx, dy, dz), _q.identity(), _s.setScalar(sc));
      this.dustIM.setMatrixAt(i, _m);
    }
    this.dustIM.instanceMatrix.needsUpdate = true;
  }

  getFoldedCount(): number {
    let n = 0;
    for (const d of this.desks) if (d.fold > 0.25) n++;
    return n;
  }

  sync(dt: number, calm: boolean, ellaX = 0, ellaZ = 0, dashing = false) {
    this.elapsed += dt;
    const chalkPhase = ((this.elapsed * 0.14 + 0.75) % 1.25);
    const step = Math.floor(chalkPhase * 24);
    if (step !== this.lastChalkStep) {
      this.lastChalkStep = step;
      this.drawChalk(chalkPhase);
    }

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
    let dirtyDesks = false;
    for (const d of this.desks) {
      if (d.targetHold > 0) d.targetHold = Math.max(0, d.targetHold - dt);
      const target = d.targetHold > 0 ? 1 : 0;
      const force = (target - d.fold) * (target > 0 ? 28 : 11) - d.foldVel * 5.8;
      d.foldVel += force * dt;
      const next = Math.max(0, Math.min(1, d.fold + d.foldVel * dt));
      if (Math.abs(next - d.fold) > 0.001) dirtyDesks = true;
      d.fold = next;
    }
    if (dirtyDesks) this.writeDeskMatrices();

    // Lift loose test papers whenever Ella dashes nearby!
    let dirtyPapers = false;
    for (const pp of this.papers) {
      if (dashing && Math.hypot(pp.x - ellaX, pp.z - ellaZ) < 2.6 && pp.y < 0.25) {
        pp.vy = 2.1;
        pp.spin = 3.2;
      }
      if (pp.y > 0.028 || pp.vy !== 0) {
        pp.vy -= 3.6 * dt;
        pp.y += pp.vy * dt;
        pp.ry += pp.spin * dt;
        pp.rx = Math.sin(this.elapsed * 9 + pp.ry) * 0.45 * Math.min(1, pp.y);
        pp.rz = Math.cos(this.elapsed * 7 + pp.ry) * 0.35 * Math.min(1, pp.y);
        if (pp.y <= 0.024) {
          pp.y = 0.024;
          pp.vy = 0;
          pp.rx = pp.rz = 0;
          pp.spin = 0;
        }
        dirtyPapers = true;
      }
    }
    if (dirtyPapers) this.writePaperMatrices();
    if (dt > 0) this.writeDustMatrices();
  }

  dispose() {
    this.desksIM.geometry.dispose();
    this.papersIM.geometry.dispose();
    (this.papersIM.material as THREE.Material).dispose();
    this.dustIM.geometry.dispose();
    (this.dustIM.material as THREE.Material).dispose();
    this.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh && o !== this.desksIM && o !== this.papersIM && o !== this.dustIM) {
        (o as THREE.Mesh).geometry.dispose();
      }
    });
    this.floorTex.dispose();
    this.floorMat.dispose();
    this.backTex.dispose();
    this.backMat.dispose();
    this.chalkTex.dispose();
    this.chalkMat.dispose();
    this.beamMat.dispose();
  }
}
