/**
 * Level 4 · Motorbike River lacquer environment (`src/lacquer/river.ts`, Job 213):
 *   - Supports `grayMode = true` (Phase A feel & `>= 20 s` phone film) AND `grayMode = false`
 *     (Phase B Vietnamese lacquer rain: wet shimmering asphalt, warm shophouse facades,
 *     streetlamps, 110 diagonal rain streaks in ONE `InstancedMesh`, glowing golden additive
 *     headlight cones + ruby tail-light streaks, and Ella's pink/blue three-wheeled scooter w/ ribbons!).
 *   - Zero imports from game rules logic beyond plain data interfaces.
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

function pushBox(batch: GeoBatch, x: number, y: number, z: number, sx: number, sy: number, sz: number, col: string) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  _m.makeTranslation(x, y, z);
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
const RAIN_COUNT = 110;
const HELMET_COLORS = ['#f28bb6', '#59a8e8', '#f4c44e', '#a8d5ba', '#e5e0d4'];
const RAINCOAT_COLORS = ['#3b5978', '#6b4258', '#3c6e5c', '#6e5c3c', '#4b455e'];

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
    const roadCol = grayMode ? '#4b4e54' : '#1b1d24';
    const curbCol = grayMode ? '#747880' : '#3a3438';
    const stripeCol = grayMode ? '#d4d8de' : '#bfa77e';

    // Wide 84 m wet street surface + raised curbs
    pushBox(staticB, 0, -0.08, 0, 84, 0.14, 48, grayMode ? '#3a3d42' : '#111218');
    pushBox(staticB, 0, -0.01, 0, 78, 0.04, 12.2, roadCol);
    pushBox(staticB, 0, 0.10, -6.2, 78, 0.22, 1.4, curbCol);
    pushBox(staticB, 0, 0.10, 6.2, 78, 0.22, 1.4, curbCol);

    // Clear dashed lane markers for weaving & carving readability
    for (const lz of [-3.0, -0.6, 2.5]) {
      for (let x = -34; x <= 34; x += 3.8) {
        pushBox(staticB, x, 0.02, lz, 1.8, 0.02, 0.14, stripeCol);
      }
    }

    // North sidewalk shophouses & warm streetlamps
    for (let i = 0; i < 9; i++) {
      const bx = -36 + i * 9.0;
      const h = 4.6 + (i % 3) * 0.9;
      pushBox(staticB, bx, h * 0.5, -10.4, 8.2, h, 4.4, grayMode ? '#5e6268' : i % 2 ? '#2c242e' : '#252632');
      if (!grayMode) {
        // Rolled awning + tiled eave
        pushBox(staticB, bx, 2.15, -7.8, 7.6, 0.16, 1.15, i % 3 === 0 ? '#5c3330' : i % 3 === 1 ? '#2c4252' : '#4a3d28');
        pushBox(staticB, bx, h + 0.15, -10.3, 8.6, 0.28, 4.8, '#1a161c');
        // Warm downstairs café/shop windows + soft upper-floor windows (no real brands/text!)
        pushBox(litB, bx - 1.8, 1.25, -8.16, 2.1, 1.4, 0.08, i % 2 ? '#ffca78' : '#e6aa6c');
        pushBox(litB, bx + 1.8, 1.25, -8.16, 2.1, 1.4, 0.08, '#ffd996');
        pushBox(litB, bx, 3.4, -8.16, 1.6, 1.1, 0.08, i % 3 === 0 ? '#9abfe0' : '#f2c884');
      }
    }

    if (!grayMode) {
      // North sidewalk streetlamps throwing soft wet-road reflections
      for (let lx = -30; lx <= 30; lx += 10) {
        pushBox(staticB, lx, 2.1, -6.1, 0.12, 4.2, 0.12, '#3a3438');
        pushBox(staticB, lx, 4.15, -5.45, 0.10, 0.10, 1.3, '#3a3438');
        pushBox(litB, lx, 4.06, -4.85, 0.42, 0.12, 0.28, '#ffe29c');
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

    // ---- Shared additive gradient textures for golden headlight cones, puddle pools & tail streaks ----
    if (!grayMode) {
      const beamCanvas = document.createElement('canvas');
      beamCanvas.width = 128;
      beamCanvas.height = 64;
      const bCtx = beamCanvas.getContext('2d')!;
      const bg = bCtx.createLinearGradient(0, 32, 128, 32);
      bg.addColorStop(0, 'rgba(255, 224, 138, 0.46)');
      bg.addColorStop(0.55, 'rgba(255, 200, 100, 0.16)');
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

      const tailCanvas = document.createElement('canvas');
      tailCanvas.width = 96;
      tailCanvas.height = 32;
      const tCtx = tailCanvas.getContext('2d')!;
      const tg = tCtx.createLinearGradient(96, 16, 0, 16);
      tg.addColorStop(0, 'rgba(230, 68, 52, 0.45)');
      tg.addColorStop(1, 'rgba(230, 68, 52, 0)');
      tCtx.fillStyle = tg;
      tCtx.fillRect(0, 8, 96, 16);
      this.tailMat = new THREE.MeshBasicNodeMaterial({
        map: new THREE.CanvasTexture(tailCanvas),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });

      // Shimmering wet streetlamp puddle pools across the asphalt
      const poolGeo = new THREE.PlaneGeometry(4.2, 4.2);
      poolGeo.rotateX(-Math.PI / 2);
      for (let lx = -30; lx <= 30; lx += 10) {
        const pool = new THREE.Mesh(poolGeo, this.beamMat);
        pool.position.set(lx, 0.025, -4.4);
        pool.rotation.y = -Math.PI / 2;
        this.group.add(pool);
      }

      // 110 falling diagonal rain streaks in ONE `InstancedMesh` draw!
      const rainGeo = new THREE.PlaneGeometry(0.028, 0.85);
      const rainMat = new THREE.MeshBasicNodeMaterial({
        color: 0xaecbe8,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      this.rainIM = new THREE.InstancedMesh(rainGeo, rainMat, RAIN_COUNT);
      this.rainIM.name = 'river-rain-streaks';
      this.rainIM.frustumCulled = false;
      for (let i = 0; i < RAIN_COUNT; i++) {
        this.rainSeeds[i * 4 + 0] = (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1; // x
        this.rainSeeds[i * 4 + 1] = (Math.sin(i * 78.233) * 43758.5453 % 1 + 1) % 1;  // y
        this.rainSeeds[i * 4 + 2] = (Math.sin(i * 39.425) * 43758.5453 % 1 + 1) % 1;  // z
        this.rainSeeds[i * 4 + 3] = 0.8 + (i % 5) * 0.14;                            // speed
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

    const ribGeo = new THREE.BoxGeometry(0.045, 0.055, 0.48);
    ribGeo.translate(0, 0, -0.24);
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

    // ---- Pooled motorbike traffic rigs w/ headlight cones & ruby tail-light streaks ----
    const coneGeo = new THREE.PlaneGeometry(5.4, 2.2);
    coneGeo.rotateX(-Math.PI / 2);
    coneGeo.translate(3.6, 0, 0);
    const tailGeo = new THREE.PlaneGeometry(2.6, 0.65);
    tailGeo.rotateX(-Math.PI / 2);
    tailGeo.translate(-2.25, 0, 0);

    for (let i = 0; i < MAX_BIKES; i++) {
      const g = new THREE.Group();
      const bb: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
      const bodyCol = grayMode ? '#8a8f98' : i % 2 ? '#393f4c' : '#4a3338';
      pushBox(bb, 0, 0.56, 0, 1.9, 0.56, 0.54, bodyCol);
      pushBox(bb, 0.62, 0.90, 0, 0.30, 0.36, 0.52, '#2d2d34'); // front apron & handlebars
      pushBox(bb, -0.22, 1.08, 0, 0.42, 0.56, 0.46, grayMode ? '#6f747d' : RAINCOAT_COLORS[i % RAINCOAT_COLORS.length]);
      pushBox(bb, -0.22, 1.50, 0, 0.32, 0.30, 0.32, grayMode ? '#9fa4ad' : HELMET_COLORS[i % HELMET_COLORS.length]);
      for (const wx of [-0.66, 0.66]) {
        const w = new THREE.CylinderGeometry(0.28, 0.28, 0.14, 10);
        _q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
        _m.compose(_p.set(wx, 0.28, 0), _q, _s);
        pushGeo(bb, w, '#1a1c20', _m);
      }
      g.add(new THREE.Mesh(buildGeo(bb), this.solidMat));

      const lb: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
      pushBox(lb, 0.98, 0.66, 0, 0.10, 0.20, 0.26, grayMode ? '#f0f0e0' : '#ffe69a');
      pushBox(lb, -0.98, 0.62, 0, 0.08, 0.14, 0.22, grayMode ? '#c8b4b4' : '#e04838');
      g.add(new THREE.Mesh(buildGeo(lb), this.glowMat));

      if (this.beamMat && this.tailMat) {
        const beam = new THREE.Mesh(coneGeo, this.beamMat);
        beam.position.y = 0.04;
        const tail = new THREE.Mesh(tailGeo, this.tailMat);
        tail.position.y = 0.045;
        g.add(beam, tail);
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

    // Update falling diagonal lacquer rain centered around Ella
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
  }
}
