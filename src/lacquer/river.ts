/**
 * Level 4 · Motorbike River Vietnamese lacquer environment (`src/lacquer/river.ts`, Job 213 c):
 *   - Rain-wet asphalt with **stretched, ripple-broken upside-down reflections** beneath every
 *     lit shopfront window, doorway, motorbike headlight, and ruby taillight!
 *   - **3 distinct step-through motorbike silhouettes** (zero blocks, zero brands):
 *       0 · Solo rider in flared rain poncho with round headlight
 *       1 · Parent with small child riding warmly behind
 *       2 · Flower seller loaded high with woven bamboo baskets & marigolds/lotus blossoms
 *   - **14 narrow tall Vietnamese tube houses (*nhà ống*)**: varied widths, heights, colors,
 *     wrought-iron balconies, potted plants, corrugated shutters, awnings, dark & lit windows,
 *     utility poles & sagging overhead cables!
 *   - **120 diagonal rain streaks** in ONE `InstancedMesh` draw + pink/blue **three-wheeled scooter** w/ ribbons!
 */
import * as THREE from 'three/webgpu';
import type { RiverBike, ScooterState } from '../rules/scooterRiver';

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

function pushBox(batch: GeoBatch, x: number, y: number, z: number, sx: number, sy: number, sz: number, col: string, rotZ = 0) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  if (rotZ !== 0) {
    _q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), rotZ);
    _m.compose(_p.set(x, y, z), _q, _s);
  } else {
    _m.makeTranslation(x, y, z);
  }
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

const MAX_BIKES = 10;
const RAIN_COUNT = 120;
const HOUSE_PALETTE = ['#544a4c', '#3c4c56', '#5c4648', '#4c5044', '#605446', '#464256', '#584c42'];
const AWNING_PALETTE = ['#7a3b38', '#2f5268', '#5c4a2e', '#6c3c52', '#345848'];
const HELMET_COLORS = ['#f28bb6', '#59a8e8', '#f4c44e', '#a8d5ba', '#e5e0d4'];
const PONCHO_COLORS = ['#4c78a8', '#8a4c6e', '#4c826e', '#9c7c48', '#685e8c'];
const BIKE_COLORS = ['#a83c42', '#3c6882', '#3c7056', '#c8a878', '#4e5058'];

/** Creates a rain-ripple-broken vertical reflection gradient texture (zero live blur!). */
function makeRippleReflectionTex(rgb: string, alphaTop: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, `rgba(${rgb}, ${alphaTop})`);
  g.addColorStop(0.55, `rgba(${rgb}, ${alphaTop * 0.42})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 128);
  // Carve soft horizontal rain-ripple streaks breaking the upside-down reflection!
  ctx.globalCompositeOperation = 'destination-out';
  for (let y = 6; y < 126; y += 9) {
    const h = 1.6 + (y % 4) * 0.7;
    const xOff = Math.sin(y * 0.45) * 6;
    ctx.fillStyle = 'rgba(0,0,0,0.58)';
    ctx.fillRect(0, y, 64, h);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(Math.max(0, 12 + xOff), y + 4, 24, 1.4);
  }
  ctx.globalCompositeOperation = 'source-over';
  return new THREE.CanvasTexture(c);
}

/** Builds a detailed curved Vietnamese step-through motorbike (3 distinct variants, ZERO brands!). */
function buildMotorbikeGeos(variant: 0 | 1 | 2, idx: number, grayMode: boolean): { solid: THREE.BufferGeometry; lit: THREE.BufferGeometry } {
  const bb: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
  const lb: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
  const bodyCol = grayMode ? '#8a8f98' : BIKE_COLORS[idx % BIKE_COLORS.length];
  const ponchoCol = grayMode ? '#6f747d' : PONCHO_COLORS[idx % PONCHO_COLORS.length];
  const helmetCol = grayMode ? '#9fa4ad' : HELMET_COLORS[idx % HELMET_COLORS.length];

  // Two spoked wheels w/ silver hubs
  for (const wx of [-0.66, 0.66]) {
    const tire = new THREE.CylinderGeometry(0.28, 0.28, 0.13, 14);
    _q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
    _m.compose(_p.set(wx, 0.28, 0), _q, _s);
    pushGeo(bb, tire, '#181a1e', _m);
    const hub = new THREE.CylinderGeometry(0.14, 0.14, 0.15, 10);
    pushGeo(bb, hub, '#aeb4bc', _m);
  }
  // Curved front leg-shield fairing, step-through floorboard, rear body & saddle
  pushBox(bb, 0.0, 0.36, 0, 0.72, 0.10, 0.44, bodyCol); // step-through deck
  pushBox(bb, 0.44, 0.66, 0, 0.26, 0.54, 0.50, '#dcd8ce', -0.28); // cream leg shield
  pushBox(bb, -0.34, 0.58, 0, 0.88, 0.28, 0.42, bodyCol); // rear fairing
  pushBox(bb, -0.28, 0.76, 0, 0.76, 0.12, 0.34, '#241e1e'); // padded leather seat
  pushBox(bb, 0.66, 0.56, 0, 0.34, 0.14, 0.22, bodyCol, -0.3); // front mudguard
  pushBox(bb, -0.78, 0.50, 0, 0.32, 0.12, 0.20, '#2c2d34', 0.4); // rear fender
  pushBox(bb, -0.45, 0.32, 0.24, 0.66, 0.07, 0.07, '#a8afb8'); // exhaust pipe

  // Swept handlebars, stem & twin round mirrors
  pushBox(bb, 0.54, 0.96, 0, 0.16, 0.34, 0.22, bodyCol, -0.18);
  pushBox(bb, 0.52, 1.06, 0, 0.07, 0.07, 0.68, '#26282e');
  for (const mz of [-0.28, 0.28]) {
    pushBox(bb, 0.52, 1.20, mz, 0.03, 0.20, 0.03, '#b8bec6');
    pushBox(bb, 0.52, 1.30, mz, 0.04, 0.10, 0.12, '#cdd4dc');
  }

  // Round front headlight bezel & glowing lens
  const hlBezel = new THREE.CylinderGeometry(0.115, 0.115, 0.10, 12);
  _q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
  _m.compose(_p.set(0.66, 0.94, 0), _q, _s);
  pushGeo(bb, hlBezel, '#2b2d34', _m);
  const hlLens = new THREE.CylinderGeometry(0.092, 0.092, 0.06, 12);
  _m.compose(_p.set(0.71, 0.94, 0), _q, _s);
  pushGeo(lb, hlLens, grayMode ? '#f2f0e0' : '#fff0b2', _m);
  // Crisp ruby taillight
  pushBox(lb, -0.82, 0.64, 0, 0.08, 0.12, 0.18, grayMode ? '#c8b4b4' : '#ff4c3b');

  // Adult rider wearing flared rain poncho + rounded helmet & visor
  const poncho = new THREE.ConeGeometry(0.36, 0.72, 10);
  _m.makeTranslation(-0.08, 0.96, 0);
  pushGeo(bb, poncho, ponchoCol, _m);
  const torso = new THREE.CylinderGeometry(0.16, 0.22, 0.42, 10);
  _m.makeTranslation(-0.06, 1.18, 0);
  pushGeo(bb, torso, ponchoCol, _m);
  const head = new THREE.SphereGeometry(0.17, 10, 8);
  _m.makeTranslation(-0.04, 1.50, 0);
  pushGeo(bb, head, '#e8cab0', _m);
  const helmet = new THREE.SphereGeometry(0.19, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62);
  _m.makeTranslation(-0.04, 1.52, 0);
  pushGeo(bb, helmet, helmetCol, _m);

  // Variant 1: small child riding safely behind the parent!
  if (variant === 1) {
    const cPoncho = new THREE.ConeGeometry(0.24, 0.50, 10);
    _m.makeTranslation(-0.44, 0.98, 0);
    pushGeo(bb, cPoncho, '#f28bb6', _m);
    const cHead = new THREE.SphereGeometry(0.125, 10, 8);
    _m.makeTranslation(-0.42, 1.32, 0);
    pushGeo(bb, cHead, '#ebd0b8', _m);
    const cHelmet = new THREE.SphereGeometry(0.145, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62);
    _m.makeTranslation(-0.42, 1.34, 0);
    pushGeo(bb, cHelmet, '#ffe082', _m);
  }

  // Variant 2: woven bamboo side baskets heaped high with bright flowers!
  if (variant === 2) {
    const flowerCols = ['#f4c44e', '#f28bb6', '#ffe8a8', '#e55c84', '#fff5e4'];
    for (const sideZ of [-0.34, 0.34]) {
      const basket = new THREE.CylinderGeometry(0.22, 0.16, 0.36, 10);
      _m.makeTranslation(-0.56, 0.78, sideZ);
      pushGeo(bb, basket, '#b58450', _m);
      for (let f = 0; f < 5; f++) {
        const a = (f / 5) * Math.PI * 2;
        const blossom = new THREE.SphereGeometry(0.11, 7, 6);
        _m.makeTranslation(-0.56 + Math.cos(a) * 0.11, 1.00 + (f % 2) * 0.08, sideZ + Math.sin(a) * 0.11);
        pushGeo(bb, blossom, flowerCols[(f + idx) % flowerCols.length], _m);
      }
    }
    const topBunch = new THREE.SphereGeometry(0.20, 8, 6);
    _m.makeTranslation(-0.62, 1.08, 0);
    pushGeo(bb, topBunch, '#f28bb6', _m);
  }

  return { solid: buildGeo(bb), lit: buildGeo(lb) };
}

/** A tire with a light rim on both sides, its axle running left to right. */
function pushWheel(batch: GeoBatch, x: number, y: number, z: number, radius: number, width: number, gray: boolean) {
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
  const at = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), turn, new THREE.Vector3(1, 1, 1));
  pushGeo(batch, new THREE.CylinderGeometry(radius, radius, width, 16), gray ? '#3a3d42' : '#2a2c3a', at);
  pushGeo(batch, new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width + 0.012, 12), gray ? '#b9bec6' : '#ffe9f1', at);
}

export class MotorbikeRiverEnv {
  readonly group = new THREE.Group();
  readonly scooterGroup = new THREE.Group();
  readonly frontWheels = new THREE.Group();
  private readonly bikePool: THREE.Group[] = [];
  private readonly solidMat: THREE.MeshLambertNodeMaterial;
  private readonly glowMat: THREE.MeshBasicNodeMaterial;
  private readonly beamMat: THREE.MeshBasicNodeMaterial | null = null;
  private readonly tailMat: THREE.MeshBasicNodeMaterial | null = null;
  private readonly winReflMat: THREE.MeshBasicNodeMaterial | null = null;
  private readonly rainIM: THREE.InstancedMesh | null = null;
  private readonly rainSeeds: Float32Array = new Float32Array(RAIN_COUNT * 4);
  private readonly ribbonL: THREE.Mesh;
  private readonly ribbonR: THREE.Mesh;
  private elapsed = 0;
  readonly grayMode: boolean;

  constructor(grayMode = false) {
    this.grayMode = grayMode;
    this.group.name = 'mo-motorbike-river';
    this.group.visible = false;
    this.solidMat = new THREE.MeshLambertNodeMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.glowMat = new THREE.MeshBasicNodeMaterial({ vertexColors: true, side: THREE.DoubleSide });

    const staticB: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
    const litB: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
    const roadCol = grayMode ? '#4b4e54' : '#262f42';
    const curbCol = grayMode ? '#747880' : '#586072';
    const stripeCol = grayMode ? '#d4d8de' : '#ead4a2';

    // Wide 84 m wet rain-slick street surface + raised sidewalks
    pushBox(staticB, 0, -0.08, 0, 84, 0.14, 48, grayMode ? '#3a3d42' : '#1b2232');
    pushBox(staticB, 0, -0.01, 0, 78, 0.04, 12.2, roadCol);
    pushBox(staticB, 0, 0.10, -6.2, 78, 0.22, 1.4, curbCol);
    pushBox(staticB, 0, 0.10, 6.2, 78, 0.22, 1.4, curbCol);

    // Clear dashed lane markers
    for (const lz of [-3.0, -0.6, 2.5]) {
      for (let x = -34; x <= 34; x += 3.8) {
        pushBox(staticB, x, 0.02, lz, 1.8, 0.02, 0.14, stripeCol);
      }
    }

    // Track lit window positions so we paint stretched upside-down rain reflections beneath them!
    const winRefls: Array<{ x: number; w: number; cool: boolean }> = [];

    // 14 narrow tall Vietnamese tube houses (*nhà ống*) w/ balconies, plants, shutters & awnings!
    let curX = -38;
    let hi = 0;
    while (curX < 38) {
      const w = 4.4 + ((hi * 17) % 19) * 0.11; // varied widths 4.4..6.4 m
      const cx = curX + w * 0.5;
      const h = 5.4 + ((hi * 29) % 13) * 0.30; // varied heights 5.4..9.0 m
      const wallCol = grayMode ? '#5e6268' : HOUSE_PALETTE[hi % HOUSE_PALETTE.length];
      pushBox(staticB, cx, h * 0.5, -10.4, w - 0.12, h, 4.4, wallCol);

      if (!grayMode) {
        // Cornice & rooftop water tank silhouette on every third tube house
        pushBox(staticB, cx, h + 0.14, -10.3, w + 0.15, 0.26, 4.6, '#221f28');
        if (hi % 3 === 1) {
          pushBox(staticB, cx - w * 0.2, h + 0.72, -9.8, 0.9, 0.95, 0.9, '#7a8a96');
        }

        // Ground floor: alternating warm open shopfront vs rolled corrugated shutter
        const awningCol = AWNING_PALETTE[hi % AWNING_PALETTE.length];
        pushBox(staticB, cx, 2.38, -7.72, w - 0.3, 0.14, 1.15, awningCol);
        if (hi % 3 === 2) {
          // Rolled corrugated metal shutter (dark, cozy contrast against lit shops!)
          pushBox(staticB, cx, 1.15, -8.16, w - 0.9, 2.15, 0.08, '#464a52');
        } else {
          // Glowing warm doorway/window (NO brands, NO text!)
          const litW = w - 1.15;
          pushBox(litB, cx, 1.18, -8.16, litW, 1.95, 0.08, hi % 2 ? '#ffd080' : '#ffbc6c');
          winRefls.push({ x: cx, w: litW * 0.92, cool: false });
        }

        // Upper-floor balconies w/ thin iron railings, potted plants, & mixed lit/dark windows!
        for (let fl = 0; fl < (h > 7.2 ? 2 : 1); fl++) {
          const fy = 3.55 + fl * 2.25;
          pushBox(staticB, cx, fy - 0.55, -7.75, w - 0.6, 0.12, 0.9, '#3e3d44'); // slab
          pushBox(staticB, cx, fy - 0.08, -7.32, w - 0.65, 0.06, 0.06, '#232026'); // top rail
          for (let r = -1; r <= 1; r++) {
            pushBox(staticB, cx + r * (w * 0.24), fy - 0.30, -7.32, 0.05, 0.44, 0.05, '#232026');
          }
          // Tiny balcony potted plants!
          if ((hi + fl) % 2 === 0) {
            pushBox(staticB, cx - w * 0.25, fy - 0.36, -7.52, 0.28, 0.22, 0.24, '#8a523e');
            pushBox(staticB, cx - w * 0.25, fy - 0.14, -7.52, 0.44, 0.28, 0.34, '#3c6e46');
          }
          const litUpper = (hi + fl) % 3 !== 0;
          if (litUpper) {
            const cool = (hi + fl) % 4 === 1;
            pushBox(litB, cx, fy + 0.18, -8.16, w * 0.46, 1.05, 0.08, cool ? '#9ac2ea' : '#ffe09c');
            if (fl === 0 && hi % 2 === 0) winRefls.push({ x: cx, w: w * 0.42, cool });
          } else {
            pushBox(staticB, cx, fy + 0.18, -8.16, w * 0.46, 1.05, 0.06, '#1f222d');
          }
        }
      }
      curX += w;
      hi++;
    }

    if (!grayMode) {
      // Utility poles + sagging dark overhead cables linking pole to pole across the rain!
      for (let lx = -30; lx <= 30; lx += 12) {
        pushBox(staticB, lx, 2.25, -6.05, 0.14, 4.5, 0.14, '#323038');
        pushBox(staticB, lx, 4.25, -5.42, 0.10, 0.10, 1.35, '#323038');
        pushBox(litB, lx, 4.18, -4.85, 0.44, 0.12, 0.28, '#ffe29c');
        if (lx < 30) {
          for (let seg = 0; seg < 6; seg++) {
            const u = (seg + 0.5) / 6;
            const sag = Math.sin(u * Math.PI) * 0.45;
            pushBox(staticB, lx + u * 12, 4.08 - sag, -6.12, 2.1, 0.035, 0.035, '#18181f');
            pushBox(staticB, lx + u * 12, 3.86 - sag * 0.85, -6.05, 2.1, 0.03, 0.03, '#1e1e26');
          }
        }
      }
    }

    const roadMesh = new THREE.Mesh(buildGeo(staticB), this.solidMat);
    roadMesh.name = 'river-static';
    this.group.add(roadMesh);
    if (litB.pos.length > 0) {
      const litMesh = new THREE.Mesh(buildGeo(litB), this.glowMat);
      litMesh.name = 'river-lit-facades';
      this.group.add(litMesh);
    }

    // ---- Shared rain-ripple-broken wet reflection materials ----
    if (!grayMode) {
      const warmReflTex = makeRippleReflectionTex('255, 208, 122', 0.48);
      const coolReflTex = makeRippleReflectionTex('150, 202, 250', 0.36);
      this.winReflMat = new THREE.MeshBasicNodeMaterial({
        map: warmReflTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const coolReflMat = new THREE.MeshBasicNodeMaterial({
        map: coolReflTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });

      // Stretched upside-down shop window & streetlamp reflections across the wet asphalt!
      const reflGeo = new THREE.PlaneGeometry(1, 5.2);
      reflGeo.rotateX(-Math.PI / 2);
      for (const r of winRefls) {
        const rm = new THREE.Mesh(reflGeo, r.cool ? coolReflMat : this.winReflMat);
        rm.position.set(r.x, 0.018, -3.4);
        rm.scale.set(r.w, 1, 1);
        this.group.add(rm);
      }

      const beamCanvas = document.createElement('canvas');
      beamCanvas.width = 128;
      beamCanvas.height = 64;
      const bCtx = beamCanvas.getContext('2d')!;
      const bg = bCtx.createLinearGradient(0, 32, 128, 32);
      bg.addColorStop(0, 'rgba(255, 228, 146, 0.56)');
      bg.addColorStop(0.55, 'rgba(255, 202, 108, 0.22)');
      bg.addColorStop(1, 'rgba(255, 190, 90, 0)');
      bCtx.fillStyle = bg;
      bCtx.beginPath();
      bCtx.moveTo(0, 26);
      bCtx.lineTo(128, 2);
      bCtx.lineTo(128, 62);
      bCtx.lineTo(0, 38);
      bCtx.closePath();
      bCtx.fill();
      this.beamMat = new THREE.MeshBasicNodeMaterial({
        map: new THREE.CanvasTexture(beamCanvas),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });

      const tailTex = makeRippleReflectionTex('245, 72, 56', 0.52);
      this.tailMat = new THREE.MeshBasicNodeMaterial({
        map: tailTex,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });

      // 120 falling diagonal rain streaks in ONE `InstancedMesh` draw!
      const rainGeo = new THREE.PlaneGeometry(0.028, 0.88);
      const rainMat = new THREE.MeshBasicNodeMaterial({
        color: 0xb6d4f2,
        transparent: true,
        opacity: 0.36,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.rainIM = new THREE.InstancedMesh(rainGeo, rainMat, RAIN_COUNT);
      this.rainIM.name = 'river-rain-streaks';
      this.rainIM.frustumCulled = false;
      for (let i = 0; i < RAIN_COUNT; i++) {
        this.rainSeeds[i * 4 + 0] = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
        this.rainSeeds[i * 4 + 1] = ((Math.sin(i * 78.233) * 43758.5453) % 1 + 1) % 1;
        this.rainSeeds[i * 4 + 2] = ((Math.sin(i * 39.425) * 43758.5453) % 1 + 1) % 1;
        this.rainSeeds[i * 4 + 3] = 0.8 + (i % 5) * 0.14;
      }
      this.group.add(this.rainIM);
    }

    // ---- Ella's three-wheeled kick scooter: two wheels in front, one behind, ribbons on the handles ----
    const gray = grayMode;
    const scB: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
    pushBox(scB, 0, 0.115, -0.02, 0.27, 0.05, 0.74, gray ? '#cfd3d8' : '#e56c9c');
    pushBox(scB, 0, 0.143, -0.04, 0.2, 0.012, 0.6, gray ? '#a6abb3' : '#8f3a62');
    pushBox(scB, 0, 0.49, 0.36, 0.065, 0.74, 0.065, gray ? '#9ea3ab' : '#59a8e8');
    pushBox(scB, 0, 0.86, 0.36, 0.52, 0.06, 0.06, gray ? '#8a9099' : '#f4c44e');
    pushBox(scB, 0, 0.19, -0.37, 0.12, 0.03, 0.2, gray ? '#8a9099' : '#f4c44e');
    pushWheel(scB, 0, 0.08, -0.38, 0.08, 0.075, gray);
    const scMesh = new THREE.Mesh(buildGeo(scB), this.solidMat);
    scMesh.name = 'ella-kick-scooter';
    this.scooterGroup.add(scMesh);

    // The front pair steers and stays flat on the road while the deck above it leans.
    const fwB: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
    pushBox(fwB, 0, 0.13, 0, 0.4, 0.05, 0.07, gray ? '#8a9099' : '#f4c44e');
    pushBox(fwB, 0, 0.16, 0, 0.15, 0.07, 0.13, gray ? '#9ea3ab' : '#59a8e8');
    for (const side of [-1, 1]) pushWheel(fwB, side * 0.225, 0.13, 0, 0.13, 0.06, gray);
    const fwMesh = new THREE.Mesh(buildGeo(fwB), this.solidMat);
    fwMesh.name = 'ella-scooter-front-wheels';
    this.frontWheels.add(fwMesh);
    this.frontWheels.position.set(0, 0, 0.36);
    this.frontWheels.rotation.order = 'ZYX';
    this.scooterGroup.add(this.frontWheels);

    const ribGeo = new THREE.BoxGeometry(0.045, 0.055, 0.50);
    ribGeo.translate(0, 0, -0.25);
    this.ribbonL = new THREE.Mesh(ribGeo, this.glowMat);
    this.ribbonL.position.set(-0.25, 0.85, 0.34);
    this.ribbonR = new THREE.Mesh(ribGeo.clone(), this.glowMat);
    this.ribbonR.position.set(0.25, 0.85, 0.34);
    for (const [m, hex] of [[this.ribbonL, '#f28bb6'], [this.ribbonR, '#59a8e8']] as const) {
      const cnt = m.geometry.getAttribute('position').count;
      const cols = new Float32Array(cnt * 3);
      _c.set(hex);
      for (let i = 0; i < cnt; i++) { cols[i * 3] = _c.r; cols[i * 3 + 1] = _c.g; cols[i * 3 + 2] = _c.b; }
      m.geometry.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    }
    this.scooterGroup.add(this.ribbonL, this.ribbonR);
    this.scooterGroup.visible = false;
    this.group.add(this.scooterGroup);

    // ---- Pooled motorbike rigs (3 handcrafted step-through variants + wet headlight/taillight reflections!) ----
    const coneGeo = new THREE.PlaneGeometry(5.6, 2.3);
    coneGeo.rotateX(-Math.PI / 2);
    coneGeo.translate(3.5, 0, 0);
    const tailGeo = new THREE.PlaneGeometry(0.68, 2.8);
    tailGeo.rotateX(-Math.PI / 2);
    tailGeo.rotateY(Math.PI / 2);
    tailGeo.translate(-2.1, 0, 0);
    const headReflGeo = new THREE.PlaneGeometry(0.95, 2.4);
    headReflGeo.rotateX(-Math.PI / 2);
    headReflGeo.translate(0.95, 0, 0.88);

    for (let i = 0; i < MAX_BIKES; i++) {
      const g = new THREE.Group();
      const variant = (i % 3) as 0 | 1 | 2;
      const { solid, lit } = buildMotorbikeGeos(variant, i, grayMode);
      g.add(new THREE.Mesh(solid, this.solidMat));
      g.add(new THREE.Mesh(lit, this.glowMat));
      if (this.beamMat && this.tailMat && this.winReflMat) {
        const beam = new THREE.Mesh(coneGeo, this.beamMat);
        beam.position.y = 0.04;
        const tail = new THREE.Mesh(tailGeo, this.tailMat);
        tail.position.y = 0.045;
        const headRefl = new THREE.Mesh(headReflGeo, this.winReflMat);
        headRefl.position.y = 0.035;
        g.add(beam, tail, headRefl);
      }
      g.visible = false;
      this.group.add(g);
      this.bikePool.push(g);
    }
  }

  setVisible(v: boolean) {
    this.group.visible = v;
  }

  sync(dt: number, px: number, pz: number, sc: ScooterState | undefined, bikes: readonly RiverBike[]) {
    this.elapsed += dt;
    if (sc && sc.active) {
      this.scooterGroup.visible = true;
      this.scooterGroup.position.set(px, sc.jumpY, pz);
      const yaw = Math.atan2(sc.headingX, sc.headingZ);
      this.scooterGroup.rotation.set(0, yaw, sc.lean * 0.28);
      this.frontWheels.rotation.set(0, -sc.lean * 0.4, -sc.lean * 0.28);
      const flutter = Math.sin(this.elapsed * (8 + sc.speed * 1.4)) * (0.14 + sc.speed * 0.028);
      this.ribbonL.rotation.set(flutter * 0.6, flutter, 0);
      this.ribbonR.rotation.set(-flutter * 0.5, -flutter * 0.9, 0);
    } else {
      this.scooterGroup.visible = false;
    }

    for (let i = 0; i < this.bikePool.length; i++) {
      const m = this.bikePool[i];
      const b = bikes[i];
      if (!b) { m.visible = false; continue; }
      m.visible = true;
      m.position.set(b.x, 0, b.z);
      m.rotation.y = b.speed >= 0 ? 0 : Math.PI;
    }

    if (this.rainIM) {
      _euler.set(0, 0, -0.22);
      _q.setFromEuler(_euler);
      _s.set(1, 1, 1);
      for (let i = 0; i < RAIN_COUNT; i++) {
        const sx = this.rainSeeds[i * 4 + 0];
        const sy = this.rainSeeds[i * 4 + 1];
        const sz = this.rainSeeds[i * 4 + 2];
        const spd = this.rainSeeds[i * 4 + 3];
        const rx = px + (sx - 0.5) * 28 - ((this.elapsed * 2.2 * spd) % 4);
        const ry = 7.5 - ((sy * 8 + this.elapsed * 11.5 * spd) % 8.2);
        const rz = pz + (sz - 0.5) * 16;
        _p.set(rx, ry, rz);
        _m.compose(_p, _q, _s);
        this.rainIM.setMatrixAt(i, _m);
      }
      this.rainIM.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() {
    this.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose();
    });
    this.solidMat.dispose();
    this.glowMat.dispose();
    this.beamMat?.dispose();
    this.tailMat?.dispose();
    this.winReflMat?.dispose();
  }
}
