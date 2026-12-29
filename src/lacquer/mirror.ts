/**
 * Level 5 · The Mirror (`mirror_stage` — *Con Nhà Người Ta*) Vietnamese lacquer environment
 * (`src/lacquer/mirror.ts`):
 *   - Built directly from `docs/art/mirror.jpg` & `docs/demo.md` ("The golden stage, leaf flaking, the dance battle").
 *   - Raised inlaid *sơn mài* slate-indigo & pale-gold dance floor (`22 × 15 m` arena + crisp concentric gold rings
 *     and eggshell radial arcs so Ella and every telegraph read unmistakably).
 *   - Grand arched standing mirror at `z = -8.6` with carved cinnabar/mahogany frame, gold trim, pale champagne
 *     glass, subtle crack lines widening across Phases 1 → 2 → 3, and a stretched warm floor reflection.
 *   - Flanking tall *bình phong* folding lacquer screens closing the horizon (`46 m` wide).
 *   - 72 drifting gold-leaf flakes in ONE `InstancedMesh` draw (accelerating slightly as gold flakes away).
 *   - Sculpted `Mirror Girl` matching `docs/art/mirror.jpg`: high ponytail, gold-leaf *áo dài* over dark trousers,
 *     three cream water ripples at the front hem, bamboo staff shifting from right hand (P1–P2) to left hand
 *     (P3 / `offer_hand`), flaking vermilion lacquer patches, and outstretched open right palm on the offer.
 *
 * Zero imports from game rules; reuses caller's `solidMat` & `glowMat` (+0 GPU materials, +0 shader compiles!).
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

function pushBox(batch: GeoBatch, x: number, y: number, z: number, sx: number, sy: number, sz: number, col: string, rotY = 0, rotZ = 0, rotX = 0) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  _q.setFromEuler(_euler.set(rotX, rotY, rotZ));
  _m.compose(_p.set(x, y, z), _q, _s);
  pushGeo(batch, g, col, _m);
}

function pushFlatRing(batch: GeoBatch, rIn: number, rOut: number, y: number, segs: number, col: string, start = 0, span = Math.PI * 2) {
  const g = new THREE.RingGeometry(rIn, rOut, segs, 1, start, span);
  _q.setFromEuler(_euler.set(-Math.PI / 2, 0, 0));
  _m.compose(_p.set(0, y, 0), _q, _s);
  pushGeo(batch, g, col, _m);
}

function buildGeo(batch: GeoBatch): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(batch.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(batch.norm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(batch.col, 3));
  g.setIndex(batch.idx);
  return g;
}

const FLAKE_COUNT = 72;
const HIT_FLAKE_COUNT = 28;
const TOTAL_FLAKES = FLAKE_COUNT + HIT_FLAKE_COUNT;

interface FlakeSlot {
  x: number;
  y: number;
  z: number;
  vy: number;
  sway: number;
  phase: number;
  rotSpeed: number;
  scale: number;
}

interface HitFlakeSlot {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  rot: number;
  scale: number;
}

/** Creates a soft misty reflection of Ella standing inside the grand arched mirror (zero live RT!). */
function createEllaReflectionTexture(): THREE.Texture {
  if (typeof document === 'undefined') {
    const dt = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
    dt.needsUpdate = true;
    return dt;
  }
  const c = document.createElement('canvas');
  c.width = 192;
  c.height = 320;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, c.width, c.height);
  // Soft vertical glass mist fade
  ctx.save();
  ctx.globalAlpha = 0.42;
  // Hair & soft waving locks
  ctx.fillStyle = '#4c3a36';
  ctx.beginPath(); ctx.ellipse(96, 86, 38, 44, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(66, 128, 16, 46, 0.25, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(126, 128, 16, 46, -0.25, 0, Math.PI * 2); ctx.fill();
  // Face
  ctx.fillStyle = '#f2d8c4';
  ctx.beginPath(); ctx.ellipse(96, 96, 26, 28, 0, 0, Math.PI * 2); ctx.fill();
  // Tiny pink hair bow
  ctx.fillStyle = '#f278a4';
  ctx.beginPath(); ctx.ellipse(116, 68, 11, 6, -0.35, 0, Math.PI * 2); ctx.fill();
  // Pink áo dài silhouette & three cream hem ripples
  ctx.fillStyle = '#eb7aa4';
  ctx.beginPath();
    ctx.moveTo(74, 124); ctx.lineTo(118, 124); ctx.lineTo(132, 232); ctx.lineTo(60, 232);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,244,224,0.85)';
  ctx.lineWidth = 3.5;
  for (let i = 0; i < 3; i++) {
    const ry = 200 + i * 9;
    ctx.beginPath(); ctx.moveTo(72, ry); ctx.quadraticCurveTo(96, ry - 4, 120, ry); ctx.stroke();
  }
  // Navy-blue trousers
  ctx.fillStyle = '#3c527a';
  ctx.fillRect(72, 232, 20, 62);
  ctx.fillRect(100, 232, 20, 62);
  // Subtle bamboo staff gleam
  ctx.strokeStyle = '#d8b468';
  ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(138, 60); ctx.lineTo(136, 296); ctx.stroke();
  // Soft radial fade out at bottom edges
  ctx.globalCompositeOperation = 'destination-in';
  const fade = ctx.createLinearGradient(0, 20, 0, 310);
  fade.addColorStop(0, 'rgba(0,0,0,0.95)');
  fade.addColorStop(0.75, 'rgba(0,0,0,0.65)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface MirrorGirlRig {
  readonly group: THREE.Group;
  readonly staffRight: THREE.Group;
  readonly staffLeft: THREE.Group;
  readonly armRightIdle: THREE.Group;
  readonly armRightOffer: THREE.Group;
  readonly flakesPhase2: THREE.Mesh;
  readonly flakesPhase3: THREE.Mesh;
  sync(phase: number, offerHand: boolean, windup: boolean, hitFlash: boolean): void;
}

export class MirrorStageEnv {
  readonly group = new THREE.Group();
  readonly flakesIM: THREE.InstancedMesh;
  private readonly crackGroupP2: THREE.Mesh;
  private readonly crackGroupP3: THREE.Mesh;
  private readonly ellaReflMesh: THREE.Mesh;
  private readonly ellaReflTex: THREE.Texture;
  private readonly flakes: FlakeSlot[] = [];
  private readonly hitFlakes: HitFlakeSlot[] = [];
  private hitCursor = 0;
  private elapsed = 0;

  constructor(solidMat: THREE.MeshLambertNodeMaterial, glowMat: THREE.MeshBasicNodeMaterial) {
    this.group.name = 'mo-mirror-stage';
    this.group.visible = false;

    const sb: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
    const gb: GeoBatch = { pos: [], norm: [], col: [], idx: [] };

    // ---- 1. Bright readable *sơn mài* slate-indigo & pale-gold dance stage (`22 × 15 m` arena) ----
    // Deep warm-indigo perimeter pool so the raised golden stage floats cleanly without black void.
    pushBox(sb, 0, -0.22, -2, 68, 0.2, 46, '#23283d');
    // Main arena stage platform (clearly readable mid-tone slate-mauve lacquer!)
    pushBox(sb, 0, -0.06, 0, 23.6, 0.12, 16.6, '#3b374c');
    // Subtle lighter inner dance circle catching the grand mirror glow
    const innerDisc = new THREE.CircleGeometry(7.2, 48);
    _q.setFromEuler(_euler.set(-Math.PI / 2, 0, 0));
    _m.compose(_p.set(0, 0.006, -0.6), _q, _s);
    pushGeo(sb, innerDisc, '#4d465a', _m);
    // Raised bevelled cinnabar + gold border curbs on North, West & East (South left open like a stage facing the camera!)
    for (const [bx, bz, sx, sz] of [
      [0, -8.3, 24.4, 0.55],
      [-11.9, 0, 0.55, 17.1],
      [11.9, 0, 0.55, 17.1],
    ] as const) {
      pushBox(sb, bx, 0.14, bz, sx, 0.28, sz, '#6e2e24');
      pushBox(sb, bx, 0.29, bz, sx + 0.08, 0.05, sz + 0.08, '#e3be68');
    }

    // Inlaid gold & eggshell concentric dance rings (clean depth separation from glow pool, zero WebGL shimmer!)
    pushFlatRing(gb, 2.28, 2.38, 0.026, 48, '#e9ca76');
    pushFlatRing(gb, 4.78, 4.86, 0.026, 56, '#d8b460');
    pushFlatRing(gb, 7.12, 7.26, 0.026, 64, '#ecd084');
    // Three eggshell water-ripple arcs in front of the grand mirror (callback to Ella's hem mark!)
    for (let i = 0; i < 3; i++) {
      pushFlatRing(gb, 5.45 + i * 0.52, 5.56 + i * 0.52, 0.029, 32, '#e8e0cc', -Math.PI * 0.72, Math.PI * 0.44);
      pushFlatRing(gb, 5.45 + i * 0.52, 5.56 + i * 0.52, 0.029, 32, '#e8e0cc', Math.PI * 0.28, Math.PI * 0.44);
    }
    // 12 radial inlaid gold sunburst strokes around the dance circle
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      pushBox(gb, Math.cos(a) * 5.95, 0.022, Math.sin(a) * 5.95, 2.0, 0.010, 0.09, '#d6b25e', -a);
    }

    // Soft stepped circular champagne glow pool spilling gently onto the floor from the grand mirror (no harsh doormat!)
    const poolOuter = new THREE.CircleGeometry(4.1, 40);
    _q.setFromEuler(_euler.set(-Math.PI / 2, 0, 0));
    _m.compose(_p.set(0, 0.004, -4.5), _q, _s.set(1.15, 0.82, 1));
    pushGeo(sb, poolOuter, '#5a5368', _m);
    const poolMid = new THREE.CircleGeometry(2.6, 36);
    _m.compose(_p.set(0, 0.007, -5.2), _q, _s.set(1.15, 0.78, 1));
    pushGeo(sb, poolMid, '#706878', _m);
    const poolInner = new THREE.CircleGeometry(1.45, 28);
    _m.compose(_p.set(0, 0.010, -5.8), _q, _s.set(1.18, 0.72, 1));
    pushGeo(sb, poolInner, '#887e84', _m);
    _s.set(1, 1, 1);

    // ---- 2. Grand arched Vietnamese lacquer standing mirror (`z = -8.6`) ----
    // Carved cinnabar-mahogany pedestal & base plinth
    pushBox(sb, 0, 0.42, -8.85, 8.6, 0.84, 1.3, '#58251e');
    pushBox(sb, 0, 0.88, -8.82, 8.9, 0.12, 1.44, '#e6c26a');
    // Tall carved outer frame pillars + sculpted arched crown
    for (const side of [-1, 1]) {
      pushBox(sb, side * 3.55, 3.7, -8.85, 0.62, 5.8, 0.68, '#58251e');
      pushBox(sb, side * 3.22, 3.7, -8.62, 0.18, 5.8, 0.34, '#e6c26a');
      pushBox(sb, side * 3.88, 3.7, -8.65, 0.14, 5.6, 0.28, '#c99f44');
      // Corner lotus finials on the mirror base
      const fin = new THREE.OctahedronGeometry(0.32, 0);
      _m.makeTranslation(side * 4.15, 1.18, -8.55);
      pushGeo(gb, fin, '#f2d074', _m);
    }
    // Arch ring capping the mirror frame
    const archOuter = new THREE.TorusGeometry(3.55, 0.34, 10, 32, Math.PI);
    _m.makeTranslation(0, 6.5, -8.85);
    pushGeo(sb, archOuter, '#58251e', _m);
    const archGold = new THREE.TorusGeometry(3.22, 0.14, 8, 32, Math.PI);
    _m.makeTranslation(0, 6.5, -8.58);
    pushGeo(gb, archGold, '#ecd078', _m);
    // Crown medallion at top of mirror arch
    const crest = new THREE.OctahedronGeometry(0.46, 0);
    _m.makeTranslation(0, 10.22, -8.55);
    pushGeo(gb, crest, '#f4d67c', _m);

    // Pale champagne-silvered mirror glass plate (soft tonal gradient + subtle full-height sheen, no paper strips!)
    pushBox(gb, 0, 3.72, -8.92, 6.28, 5.6, 0.10, '#c0cad8');
    pushBox(gb, 0, 2.02, -8.86, 6.20, 2.2, 0.03, '#b4bfd0');
    pushBox(gb, 0, 4.95, -8.86, 6.20, 3.1, 0.03, '#cdd5e2');
    const archGlass = new THREE.CircleGeometry(3.16, 32, 0, Math.PI);
    _m.makeTranslation(0, 6.48, -8.85);
    pushGeo(gb, archGlass, '#d8dfe9', _m);
    // Soft full-height vertical silver-gold glass reflections tucked right inside the mirror bezel
    pushBox(gb, -2.15, 3.72, -8.83, 1.4, 5.45, 0.02, '#cad2df');
    pushBox(gb, -1.05, 3.72, -8.82, 0.65, 5.45, 0.02, '#d9dfe8');
    pushBox(gb, 1.95, 3.72, -8.83, 1.65, 5.45, 0.02, '#d6d4cf');
    // Subtle gold inner bead border inside the standing mirror frame
    pushBox(gb, 0, 1.02, -8.78, 6.24, 0.09, 0.04, '#e6c26a');

    // ---- 3. Eight tall *bình phong* folding lacquer screens closing the horizon (flush rotated trim!) ----
    const screenColors = ['#46384c', '#54352c', '#3b4156', '#564236'];
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const sx = side * (6.2 + i * 4.45);
        const sz = -8.4 + i * 1.15;
        const rotY = side * (-0.18 - i * 0.12);
        const h = 6.2 - i * 0.32;
        const col = screenColors[i % screenColors.length];
        const nx = Math.sin(rotY);
        const nz = Math.cos(rotY);
        const tx = Math.cos(rotY);
        const tz = -Math.sin(rotY);
        pushBox(sb, sx, h * 0.5, sz, 4.15, h, 0.24, col, rotY);
        // Flush gold border frame (top, bottom, left, right stiles) using exact screen normal!
        pushBox(gb, sx + nx * 0.135, h - 0.11, sz + nz * 0.135, 4.16, 0.13, 0.04, '#dbb65c', rotY);
        pushBox(gb, sx + nx * 0.135, 0.20, sz + nz * 0.135, 4.16, 0.14, 0.04, '#dbb65c', rotY);
        for (const edge of [-1.99, 1.99]) {
          pushBox(gb, sx + tx * edge + nx * 0.135, h * 0.5, sz + tz * edge + nz * 0.135, 0.11, h - 0.18, 0.04, '#c8a048', rotY);
        }
        // Subtle painted lacquer wave/horizon inlay stripes (eggshell + gold)
        pushBox(gb, sx + nx * 0.14, h * 0.28, sz + nz * 0.14, 3.1, 0.08, 0.03, '#e5c878', rotY);
        pushBox(gb, sx + nx * 0.14, h * 0.22, sz + nz * 0.14, 2.3, 0.06, 0.03, '#dcd4c0', rotY);
        // Painted muted vermilion hills behind the waves on every panel
        pushBox(sb, sx - tx * 0.65 + nx * 0.125, 1.0, sz - tz * 0.65 + nz * 0.125, 2.1, 1.4, 0.03, '#6e342c', rotY);
        // Painted golden sun/moon lacquer disc flush on inner screens
        if (i === 1) {
          const disc = new THREE.CircleGeometry(0.68, 22);
          _q.setFromAxisAngle(_yAxis, rotY);
          _m.compose(_p.set(sx + nx * 0.145, h * 0.68, sz + nz * 0.145), _q, _s);
          pushGeo(gb, disc, '#e8c468', _m);
        } else if (i === 0) {
          const ring = new THREE.RingGeometry(0.54, 0.64, 22);
          _q.setFromAxisAngle(_yAxis, rotY);
          _m.compose(_p.set(sx + nx * 0.145, h * 0.66, sz + nz * 0.145), _q, _s);
          pushGeo(gb, ring, '#e8c468', _m);
        }
      }
    }

    // Subtle tall standing lantern pillars on left/right edges of the stage framing the battle
    for (const side of [-1, 1]) {
      for (const lz of [-5.8, -1.0, 3.8]) {
        const px = side * 11.4;
        pushBox(sb, px, 1.3, lz, 0.30, 2.6, 0.30, '#4c2620');
        pushBox(gb, px, 2.68, lz, 0.54, 0.58, 0.54, '#f4d682');
        pushBox(sb, px, 3.06, lz, 0.72, 0.16, 0.72, '#5c2820');
      }
    }

    // ---- 3b. Low stage props to weave around during the dance battle (all y <= 0.62 m for clear sightlines!) ----
    // Two low lotus lantern plinths with warm golden floating candles
    for (const [lx, lz] of [[-5.6, -2.1], [5.6, -2.1]] as const) {
      const base = new THREE.CylinderGeometry(0.68, 0.82, 0.24, 10);
      _m.makeTranslation(lx, 0.12, lz);
      pushGeo(sb, base, '#5e2a22', _m);
      const rim = new THREE.CylinderGeometry(0.72, 0.72, 0.06, 10);
      _m.makeTranslation(lx, 0.25, lz);
      pushGeo(gb, rim, '#e5c268', _m);
      const cup = new THREE.CylinderGeometry(0.24, 0.18, 0.16, 8);
      _m.makeTranslation(lx, 0.34, lz);
      pushGeo(gb, cup, '#f4e8c8', _m);
      const flame = new THREE.OctahedronGeometry(0.10, 0);
      _m.makeTranslation(lx, 0.50, lz);
      pushGeo(gb, flame, '#ffdf78', _m);
    }
    // Two low carved cinnabar-and-gold lacquer benches flanking the south-west & south-east floor
    for (const [bx, bz, ry] of [[-6.4, 2.8, 0.38], [6.4, 2.8, -0.38]] as const) {
      pushBox(sb, bx, 0.26, bz, 2.0, 0.12, 0.68, '#582620', ry);
      pushBox(gb, bx, 0.33, bz, 1.94, 0.04, 0.60, '#d8b45c', ry);
      for (const leg of [-0.72, 0.72]) {
        const dx = Math.cos(ry) * leg;
        const dz = -Math.sin(ry) * leg;
        pushBox(sb, bx + dx, 0.11, bz + dz, 0.18, 0.22, 0.58, '#461e1a', ry);
      }
    }
    // Four low flat eggshell stepping stones around the dance ring
    for (const [sx, sz] of [[-3.4, 2.6], [3.4, 2.6], [-3.8, -4.4], [3.8, -4.4]] as const) {
      const stone = new THREE.CylinderGeometry(0.48, 0.52, 0.09, 12);
      _m.makeTranslation(sx, 0.045, sz);
      pushGeo(sb, stone, '#cdc4b0', _m);
      const inlay = new THREE.RingGeometry(0.28, 0.36, 16);
      _q.setFromEuler(_euler.set(-Math.PI / 2, 0, 0));
      _m.compose(_p.set(sx, 0.094, sz), _q, _s);
      pushGeo(gb, inlay, '#e6c26a', _m);
    }

    const solidMesh = new THREE.Mesh(buildGeo(sb), solidMat);
    solidMesh.name = 'mirror-stage-solid';
    const glowMesh = new THREE.Mesh(buildGeo(gb), glowMat);
    glowMesh.name = 'mirror-stage-glow';
    this.group.add(solidMesh, glowMesh);

    // ---- 4. Growing branching lacquer cracks across the grand mirror (Phase 2 & Phase 3!) ----
    const c2: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
    pushBox(c2, -1.55, 2.15, -8.78, 0.055, 1.9, 0.025, '#2b1918', 0, -0.32);
    pushBox(c2, -0.92, 3.65, -8.78, 0.050, 1.65, 0.025, '#2b1918', 0, -0.62);
    pushBox(c2, -0.32, 4.85, -8.78, 0.045, 1.35, 0.025, '#2b1918', 0, -0.18);
    pushBox(c2, -1.15, 3.92, -8.78, 0.036, 1.15, 0.025, '#4c2420', 0, 0.85);
    pushBox(c2, 1.35, 2.35, -8.78, 0.050, 1.85, 0.025, '#9a2820', 0, 0.28);
    pushBox(c2, 1.68, 3.85, -8.78, 0.040, 1.45, 0.025, '#9a2820', 0, -0.45);
    this.crackGroupP2 = new THREE.Mesh(buildGeo(c2), glowMat);
    this.crackGroupP2.visible = false;
    this.group.add(this.crackGroupP2);

    const c3: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
    pushBox(c3, -0.22, 6.05, -8.77, 0.055, 1.8, 0.025, '#b83226', 0, -0.48);
    pushBox(c3, 0.38, 4.35, -8.77, 0.060, 2.25, 0.025, '#b83226', 0, 0.35);
    pushBox(c3, 0.82, 5.75, -8.77, 0.042, 1.45, 0.025, '#e8c468', 0, -0.78);
    pushBox(c3, -1.78, 5.35, -8.77, 0.045, 1.6, 0.025, '#b83226', 0, 0.62);
    pushBox(c3, 1.85, 5.15, -8.77, 0.042, 1.65, 0.025, '#c93322', 0, 0.24);
    this.crackGroupP3 = new THREE.Mesh(buildGeo(c3), glowMat);
    this.crackGroupP3.visible = false;
    this.group.add(this.crackGroupP3);

    // ---- 5. Soft misty reflection of Ella standing inside the grand arched mirror (`CanvasTexture`) ----
    this.ellaReflTex = createEllaReflectionTexture();
    const reflMat = new THREE.MeshBasicNodeMaterial({
      map: this.ellaReflTex,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.ellaReflMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.35, 3.92), reflMat);
    this.ellaReflMesh.name = 'mirror-ella-reflection';
    this.ellaReflMesh.position.set(0, 2.95, -8.78);
    this.group.add(this.ellaReflMesh);

    // ---- 6. 72 drifting gold-leaf shards + 28 hit-burst flakes (`InstancedMesh`, ONE draw!) ----
    const flakeGeo = new THREE.PlaneGeometry(0.18, 0.14);
    const flakeCountAttr = flakeGeo.getAttribute('position').count;
    const fCols = new Float32Array(flakeCountAttr * 3);
    _c.set('#f2ce6e');
    for (let i = 0; i < flakeCountAttr; i++) { fCols[i * 3] = _c.r; fCols[i * 3 + 1] = _c.g; fCols[i * 3 + 2] = _c.b; }
    flakeGeo.setAttribute('color', new THREE.BufferAttribute(fCols, 3));
    this.flakesIM = new THREE.InstancedMesh(flakeGeo, glowMat, TOTAL_FLAKES);
    this.flakesIM.name = 'mirror-gold-flakes';
    this.flakesIM.frustumCulled = false;
    for (let i = 0; i < FLAKE_COUNT; i++) {
      this.flakes.push({
        x: ((i * 73) % 240) / 10 - 12,
        y: ((i * 41) % 78) / 10 + 0.5,
        z: ((i * 59) % 160) / 10 - 8.5,
        vy: 0.24 + (i % 5) * 0.08,
        sway: 0.4 + (i % 4) * 0.2,
        phase: i * 1.37,
        rotSpeed: 0.8 + (i % 6) * 0.35,
        scale: 0.72 + (i % 4) * 0.26,
      });
    }
    for (let i = 0; i < HIT_FLAKE_COUNT; i++) {
      this.hitFlakes.push({ x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, rot: 0, scale: 0 });
    }
    this.group.add(this.flakesIM);
    this.sync(0, 1, false);
  }

  /** Burst shimmering gold-leaf flakes outward whenever Mirror Girl takes a hit! */
  spawnHitFlakes(x: number, z: number, count = 12) {
    for (let i = 0; i < count; i++) {
      const slot = this.hitFlakes[this.hitCursor];
      this.hitCursor = (this.hitCursor + 1) % HIT_FLAKE_COUNT;
      const a = (i / Math.max(1, count)) * Math.PI * 2 + this.elapsed * 3.1;
      const spd = 1.6 + (i % 4) * 0.85;
      slot.x = x + Math.cos(a) * 0.18;
      slot.y = 0.72 + (i % 5) * 0.16;
      slot.z = z + Math.sin(a) * 0.18;
      slot.vx = Math.cos(a) * spd;
      slot.vy = 1.8 + (i % 3) * 0.9;
      slot.vz = Math.sin(a) * spd;
      slot.maxLife = 0.85 + (i % 3) * 0.22;
      slot.life = slot.maxLife;
      slot.rot = a;
      slot.scale = 1.05 + (i % 3) * 0.25;
    }
  }

  setVisible(v: boolean) {
    this.group.visible = v;
  }

  sync(dt: number, phase: number, calm: boolean, ellaX = 0) {
    this.elapsed += dt;
    this.crackGroupP2.visible = phase >= 2;
    this.crackGroupP3.visible = phase >= 3;
    // Softly mirror Ella horizontally across the standing mirror glass with gentle breath sway.
    this.ellaReflMesh.position.x = THREE.MathUtils.clamp(ellaX * 0.38, -1.9, 1.9);
    this.ellaReflMesh.position.y = 2.95 + Math.sin(this.elapsed * 1.4) * 0.04;
    const speedMul = calm ? 0.35 : phase === 3 ? 1.8 : phase === 2 ? 1.35 : 1.0;
    for (let i = 0; i < FLAKE_COUNT; i++) {
      const f = this.flakes[i];
      f.y -= f.vy * dt * speedMul;
      if (f.y < 0.15) f.y = 7.8 + (i % 5) * 0.4;
      const sx = f.x + Math.sin(this.elapsed * 0.9 + f.phase) * f.sway;
      _q.setFromEuler(_euler.set(this.elapsed * f.rotSpeed + f.phase, this.elapsed * f.rotSpeed * 0.7, f.phase));
      _m.compose(_p.set(sx, f.y, f.z), _q, _s.setScalar(f.scale));
      this.flakesIM.setMatrixAt(i, _m);
    }
    for (let i = 0; i < HIT_FLAKE_COUNT; i++) {
      const h = this.hitFlakes[i];
      if (h.life <= 0) {
        _m.compose(_p.set(0, -100, 0), _q.identity(), _s.setScalar(0.001));
        this.flakesIM.setMatrixAt(FLAKE_COUNT + i, _m);
        continue;
      }
      h.life -= dt;
      h.x += h.vx * dt;
      h.y = Math.max(0.06, h.y + h.vy * dt);
      h.z += h.vz * dt;
      h.vy -= 4.8 * dt;
      const sc = Math.max(0.001, (h.life / h.maxLife) * h.scale);
      _q.setFromEuler(_euler.set(this.elapsed * 5 + h.rot, this.elapsed * 3.5, h.rot));
      _m.compose(_p.set(h.x, h.y, h.z), _q, _s.setScalar(sc));
      this.flakesIM.setMatrixAt(FLAKE_COUNT + i, _m);
    }
    _s.set(1, 1, 1);
    this.flakesIM.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.ellaReflTex.dispose();
    (this.ellaReflMesh.material as THREE.Material).dispose();
    this.group.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (mesh.isMesh) mesh.geometry.dispose();
    });
  }
}

/**
 * Builds the sculpted `Mirror Girl` matching `docs/art/mirror.jpg`:
 *   - High black ponytail, porcelain face, gold-leaf *áo dài* split over navy-indigo trousers
 *   - Three cream water ripples near the front hem (same place as Ella's mark!)
 *   - Bamboo staff shifting from right hand (Phase 1–2) to left hand (Phase 3 / `offer_hand`)
 *   - Flaking vermilion lacquer patches appearing in Phase 2 & expanding across Phase 3
 *   - Outstretched open right palm during `offer_hand`
 * Reuses caller's `solidMat` & `glowMat` (0 extra GPU materials!).
 */
export function buildMirrorGirlRig(solidMat: THREE.MeshLambertNodeMaterial, glowMat: THREE.MeshBasicNodeMaterial): MirrorGirlRig {
  const group = new THREE.Group();
  group.name = 'mirror-girl-rig';

  const bodyB: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
  // Bare feet & wide dark navy-indigo trousers (`docs/art/mirror.jpg`)
  for (const sx of [-0.11, 0.11]) {
    pushBox(bodyB, sx, 0.04, 0.06, 0.09, 0.06, 0.18, '#e8c4a4');
    const leg = new THREE.CylinderGeometry(0.105, 0.125, 0.78, 10);
    _m.makeTranslation(sx, 0.44, 0);
    pushGeo(bodyB, leg, '#252a3c', _m);
  }
  // Long gold-leaf *áo dài* bodice + split front/back panels
  const torso = new THREE.CylinderGeometry(0.135, 0.175, 0.46, 12);
  _m.makeTranslation(0, 1.08, 0);
  pushGeo(bodyB, torso, '#e6b83e', _m);
  // Low standing collar
  const collar = new THREE.CylinderGeometry(0.065, 0.072, 0.07, 10);
  _m.makeTranslation(0, 1.32, 0);
  pushGeo(bodyB, collar, '#d4a22c', _m);
  // Front & back flared gold *áo dài* skirt panels
  pushBox(bodyB, 0, 0.62, 0.115, 0.30, 0.64, 0.045, '#e8bc44', 0, 0, -0.06);
  pushBox(bodyB, 0, 0.62, -0.115, 0.30, 0.64, 0.045, '#d6a634', 0, 0, 0.06);
  // Left sleeve (always down along left side, slightly bent at wrist)
  const lSleeve = new THREE.CylinderGeometry(0.055, 0.078, 0.48, 8);
  _q.setFromEuler(_euler.set(0.12, 0, -0.18));
  _m.compose(_p.set(-0.22, 1.02, 0.03), _q, _s);
  pushGeo(bodyB, lSleeve, '#e6b83e', _m);
  const lHand = new THREE.SphereGeometry(0.048, 8, 6);
  _m.makeTranslation(-0.26, 0.78, 0.08);
  pushGeo(bodyB, lHand, '#f0ceb0', _m);

  // Porcelain head, black swept hair & high ponytail projecting behind (clear direction cue!)
  const head = new THREE.SphereGeometry(0.145, 14, 12);
  _m.makeTranslation(0, 1.48, 0.01);
  pushGeo(bodyB, head, '#f0ceb0', _m);
  const hairCap = new THREE.SphereGeometry(0.155, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62);
  _m.makeTranslation(0, 1.50, -0.01);
  pushGeo(bodyB, hairCap, '#1d191a', _m);
  // Hair tie + high ponytail swooping back and down
  const tie = new THREE.TorusGeometry(0.05, 0.018, 6, 10);
  _q.setFromEuler(_euler.set(0.6, 0, 0));
  _m.compose(_p.set(0, 1.62, -0.11), _q, _s);
  pushGeo(bodyB, tie, '#c45a28', _m);
  const tail = new THREE.ConeGeometry(0.095, 0.56, 10);
  _q.setFromEuler(_euler.set(-2.35, 0, 0));
  _m.compose(_p.set(0, 1.42, -0.26), _q, _s);
  pushGeo(bodyB, tail, '#1b1718', _m);
  // Side face framing strands + calm dark eyebrows & eyes (`docs/art/mirror.jpg`)
  for (const sx of [-0.11, 0.11]) {
    pushBox(bodyB, sx, 1.43, 0.10, 0.035, 0.22, 0.04, '#1b1718', 0, sx * 1.4);
  }
  for (const sx of [-0.048, 0.048]) {
    pushBox(bodyB, sx, 1.505, 0.145, 0.038, 0.011, 0.012, '#241a18', 0, sx * -0.5);
    pushBox(bodyB, sx, 1.482, 0.147, 0.022, 0.015, 0.012, '#1d1414');
  }
  pushBox(bodyB, 0, 1.425, 0.144, 0.034, 0.009, 0.010, '#a85a4a');
  const bodyMesh = new THREE.Mesh(buildGeo(bodyB), solidMat);
  group.add(bodyMesh);

  // Three cream water ripples on the front hem (same mark as Ella!)
  const ripB: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
  for (let i = 0; i < 3; i++) {
    pushBox(ripB, 0, 0.36 + i * 0.048, 0.165, 0.16 - i * 0.015, 0.016, 0.012, '#f8f0dc');
  }
  group.add(new THREE.Mesh(buildGeo(ripB), glowMat));

  // Right arm (idle downward holding staff vs outstretched open-palm offer!)
  const armRightIdle = new THREE.Group();
  const riB: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
  const rSl = new THREE.CylinderGeometry(0.055, 0.078, 0.48, 8);
  _q.setFromEuler(_euler.set(0.22, 0, 0.18));
  _m.compose(_p.set(0.22, 1.02, 0.04), _q, _s);
  pushGeo(riB, rSl, '#e6b83e', _m);
  const rHd = new THREE.SphereGeometry(0.048, 8, 6);
  _m.makeTranslation(0.27, 0.79, 0.11);
  pushGeo(riB, rHd, '#f0ceb0', _m);
  armRightIdle.add(new THREE.Mesh(buildGeo(riB), solidMat));
  group.add(armRightIdle);

  const armRightOffer = new THREE.Group();
  const roB: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
  const roSl = new THREE.CylinderGeometry(0.052, 0.072, 0.50, 8);
  _q.setFromEuler(_euler.set(Math.PI * 0.42, 0, 0.14));
  _m.compose(_p.set(0.20, 1.16, 0.24), _q, _s);
  pushGeo(roB, roSl, '#a82f22', _m); // vermilion shoulder revealed as gold flakes away!
  // Open palm + delicate spread fingers facing upward in friendship
  pushBox(roB, 0.23, 1.18, 0.52, 0.11, 0.032, 0.13, '#f0ceb0', 0, 0, -0.15);
  pushBox(roB, 0.29, 1.19, 0.50, 0.028, 0.024, 0.08, '#f0ceb0', -0.45);
  armRightOffer.add(new THREE.Mesh(buildGeo(roB), solidMat));
  armRightOffer.visible = false;
  group.add(armRightOffer);

  // Segmented bamboo staff (`trúc`) in RIGHT hand (P1–P2) or LEFT hand (P3 / offer_hand!)
  const makeStaff = (sx: number): THREE.Group => {
    const sg = new THREE.Group();
    const stB: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
    for (let k = 0; k < 6; k++) {
      const seg = new THREE.CylinderGeometry(0.024, 0.027, 0.29, 8);
      _m.makeTranslation(sx, 0.16 + k * 0.30, 0.12);
      pushGeo(stB, seg, k % 2 === 0 ? '#c8a056' : '#d8b468', _m);
      const node = new THREE.CylinderGeometry(0.032, 0.032, 0.026, 8);
      _m.makeTranslation(sx, 0.305 + k * 0.30, 0.12);
      pushGeo(stB, node, '#8f6c34', _m);
    }
    sg.add(new THREE.Mesh(buildGeo(stB), solidMat));
    return sg;
  };
  const staffRight = makeStaff(0.28);
  const staffLeft = makeStaff(-0.27);
  staffLeft.visible = false;
  group.add(staffRight, staffLeft);

  // Flaking vermilion lacquer patches revealed in Phase 2 & Phase 3 (`docs/art/mirror.jpg` right view!)
  const p2B: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
  pushBox(p2B, 0.12, 1.14, 0.11, 0.14, 0.20, 0.06, '#a82f22', 0.2, 0.25);
  pushBox(p2B, -0.06, 0.72, 0.145, 0.14, 0.24, 0.03, '#b53624', 0, -0.18);
  pushBox(p2B, 0.08, 0.56, -0.145, 0.16, 0.28, 0.03, '#9e2a1e', 0, 0.22);
  const flakesPhase2 = new THREE.Mesh(buildGeo(p2B), solidMat);
  flakesPhase2.visible = false;
  group.add(flakesPhase2);

  const p3B: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
  pushBox(p3B, -0.02, 1.06, 0.125, 0.22, 0.38, 0.055, '#b83222', 0, 0.1);
  pushBox(p3B, 0.06, 0.54, 0.148, 0.24, 0.44, 0.032, '#9e2b1f', 0, -0.12);
  pushBox(p3B, -0.08, 0.66, -0.148, 0.26, 0.48, 0.032, '#a82f22', 0, 0.14);
  pushBox(p3B, 0.0, 1.24, -0.12, 0.24, 0.22, 0.05, '#b53624');
  const flakesPhase3 = new THREE.Mesh(buildGeo(p3B), solidMat);
  flakesPhase3.visible = false;
  group.add(flakesPhase3);

  return {
    group,
    staffRight,
    staffLeft,
    armRightIdle,
    armRightOffer,
    flakesPhase2,
    flakesPhase3,
    sync(phase: number, offerHand: boolean, windup: boolean, hitFlash: boolean) {
      const crackedP2 = phase >= 2 || offerHand;
      const crackedP3 = phase >= 3 || offerHand;
      flakesPhase2.visible = crackedP2;
      flakesPhase3.visible = crackedP3;
      armRightIdle.visible = !offerHand;
      armRightOffer.visible = offerHand;
      staffRight.visible = !offerHand && phase < 3;
      staffLeft.visible = offerHand || phase >= 3;
      const pulse = hitFlash ? 1.08 : 1.0;
      group.scale.setScalar(1.06 * pulse);
      group.rotation.x = windup ? -0.16 : 0;
    },
  };
}
