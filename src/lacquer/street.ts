/**
 * Level 2 · Christmas Eve Street lacquer environment (`src/lacquer/street.ts`, Job 211):
 *   - Warm neighborhood lane bordered by brick yard walls, glowing gates, & nativity caves
 *   - Five-point paper stars (*đèn ông sao*) hanging HIGH above every gate — UNTOUCHED, never targets
 *   - Round paper lanterns on cords swinging physically from Ella's blows, casting warm running light
 *   - Distant church bell tower + Ella's own house at the far end of the street
 *   - Pink snack truck rolling peacefully across the back lane
 *   - Four funny homemade trap visuals (`marbles`, `light_string`, `paint_bucket`, `sled`)
 *
 * Uses vertex-color merged geometry so draw calls stay ultra-low (`~10` draws) and
 * materials stay within budget (`<= 40`).
 */
import * as THREE from 'three/webgpu';
import type { StreetTrap } from '../rules/traps';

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

function buildMesh(batch: GeoBatch, mat: THREE.Material, name: string): THREE.Mesh {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(batch.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(batch.norm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(batch.col, 3));
  g.setIndex(batch.idx);
  const m = new THREE.Mesh(g, mat);
  m.name = name;
  return m;
}

interface LanternNode {
  pivot: THREE.Group;
  lightPool: THREE.Mesh;
  wallPool: THREE.Mesh;
  x: number;
  z: number;
  angleX: number;
  angleZ: number;
  velX: number;
  velZ: number;
}

function makeStarGeometry(outerR: number, innerR: number, depth: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 });
}

export class LanternStreetEnv {
  readonly group = new THREE.Group();
  private readonly lanterns: LanternNode[] = [];
  private readonly snackTruck: THREE.Group;
  private readonly trapMeshes: THREE.Group[] = [];
  private readonly trapProtos: Record<StreetTrap['kind'], THREE.BufferGeometry>;
  private readonly solidMat: THREE.MeshLambertNodeMaterial;
  private readonly glowMat: THREE.MeshBasicNodeMaterial;
  private readonly poolMat: THREE.MeshBasicNodeMaterial;
  private readonly wallPoolMat: THREE.MeshBasicNodeMaterial;
  private elapsed = 0;

  /** Star hanging height is always high above play (`>= 3.2 m`) so paper stars stay untouched. */
  readonly starMinY = 3.25;

  constructor(solidMat?: THREE.MeshLambertNodeMaterial) {
    this.group.name = 'mo-lantern-street';
    this.group.visible = false;
    this.solidMat = solidMat ?? new THREE.MeshLambertNodeMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.glowMat = new THREE.MeshBasicNodeMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const pCanvas = document.createElement('canvas');
    pCanvas.width = pCanvas.height = 128;
    const pCtx = pCanvas.getContext('2d')!;
    const pGrad = pCtx.createRadialGradient(64, 64, 4, 64, 64, 64);
    pGrad.addColorStop(0, 'rgba(255, 214, 128, 0.40)');
    pGrad.addColorStop(0.45, 'rgba(248, 178, 86, 0.18)');
    pGrad.addColorStop(1, 'rgba(244, 166, 72, 0)');
    pCtx.fillStyle = pGrad;
    pCtx.fillRect(0, 0, 128, 128);
    const poolTex = new THREE.CanvasTexture(pCanvas);
    this.poolMat = new THREE.MeshBasicNodeMaterial({
      map: poolTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.wallPoolMat = new THREE.MeshBasicNodeMaterial({
      map: poolTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    const staticB: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
    const starB: GeoBatch = { pos: [], norm: [], col: [], idx: [] };

    // Wet slate-blue cobblestone lane & wide grounds (readable winter night, NOT pitch black!)
    pushBox(staticB, 0, -0.08, 0, 84, 0.14, 48, '#283144');
    pushBox(staticB, 0, -0.02, 0, 78, 0.05, 11.4, '#465066');
    // Curbstone strips framing north & south edges of the lane
    pushBox(staticB, 0, 0.06, -5.25, 78, 0.14, 0.35, '#727a8a');
    pushBox(staticB, 0, 0.06, 5.45, 78, 0.14, 0.35, '#5a6375');
    // Subtle lighter slate cobblestone dashes for carving/space readability
    for (let x = -34; x <= 34; x += 3.2) pushBox(staticB, x, 0.01, -0.2, 1.4, 0.02, 0.24, '#667188');
    // Soft drifted snow banks in yard corners & beside gate pillars (warm Christmas Eve!)
    for (const sx of [-28, -20, -12, -4, 4, 12, 20, 28]) {
      pushBox(staticB, sx - 1.55, 0.10, -4.95, 1.65, 0.18, 0.85, '#dce6f4');
      pushBox(staticB, sx + 1.55, 0.09, -4.98, 1.35, 0.15, 0.72, '#cfe0f2');
      pushBox(staticB, sx + 0.2, 0.07, 4.95, 2.2, 0.12, 0.85, '#cfdcee');
    }

    // North brick yard walls & arched gates framed directly in view (`northZ = -5.6`),
    // south wall farther out (`z = 11.8`) so camera never clips behind lanterns/walls.
    const northZ = -5.6;
    pushBox(staticB, 0, 0.72, northZ, 78, 1.45, 0.45, '#8a5042');
    // Brick cap cornice along wall top for rich lacquer silhouette
    pushBox(staticB, 0, 1.48, northZ, 78, 0.12, 0.56, '#b06c58');
    // Continuous dark wire linking the hanging round lanterns across the lane
    pushBox(staticB, 0, 3.12, -4.6, 72, 0.03, 0.03, '#221716');

    for (const gx of [-28, -20, -12, -4, 4, 12, 20, 28]) {
      pushBox(staticB, gx - 1.5, 1.35, northZ, 0.52, 2.7, 0.62, '#734438');
      pushBox(staticB, gx + 1.5, 1.35, northZ, 0.52, 2.7, 0.62, '#734438');
      // Small pillar caps
      pushBox(staticB, gx - 1.5, 2.76, northZ, 0.66, 0.14, 0.74, '#8b5342');
      pushBox(staticB, gx + 1.5, 2.76, northZ, 0.66, 0.14, 0.74, '#8b5342');
      pushBox(staticB, gx, 2.55, northZ, 3.8, 0.24, 0.48, '#854e3e');
      // Untouched glowing 5-point paper star (*đèn ông sao*) hanging HIGH above every gate!
      const star = makeStarGeometry(0.46, 0.19, 0.10);
      _m.makeTranslation(gx, 3.30, northZ + 0.16);
      pushGeo(starB, star, '#ffe082', _m);
      const halo = new THREE.RingGeometry(0.44, 0.50, 20);
      _m.makeTranslation(gx, 3.30, northZ + 0.21);
      pushGeo(starB, halo, '#e96443', _m);
      // Two tiny red-gold paper tail streamers under each star
      pushBox(starB, gx - 0.12, 2.84, northZ + 0.21, 0.05, 0.34, 0.03, '#e96443');
      pushBox(starB, gx + 0.12, 2.86, northZ + 0.21, 0.05, 0.30, 0.03, '#ffd482');
      // Warm side-yard nativity cave alcoves (respectful, untouched!)
      if (Math.abs(gx) === 4) {
        pushBox(staticB, gx, 0.92, northZ - 1.15, 2.35, 1.84, 1.35, '#473c36');
        pushBox(staticB, gx, 1.9, northZ - 1.15, 1.75, 0.36, 1.25, '#3b322e');
        pushBox(starB, gx, 0.72, northZ - 0.45, 1.35, 1.05, 0.08, '#ffca72');
      }
    }
    pushBox(staticB, 0, 0.72, 11.8, 78, 1.45, 0.45, '#472a24');

    // Warm brick house facades behind north wall + Ella's lit arched window + gable roofs
    for (const hx of [-28, -19, -10, 0, 10, 19, 28]) {
      pushBox(staticB, hx, 1.9, -11.0, 7.6, 3.8, 4.0, hx === 0 ? '#5c3b32' : '#4a3530');
      pushBox(staticB, hx, 4.0, -11.0, 8.2, 0.42, 4.6, '#2c2020');
      pushBox(starB, hx - 1.4, 2.4, -8.98, 1.25, 1.05, 0.08, '#ffd482');
      pushBox(starB, hx + 1.4, 2.4, -8.98, 1.25, 1.05, 0.08, '#ffd482');
    }

    // Distant church bell tower (respectful, untouched, framed cleanly inside fov=42° upper-left!)
    pushBox(staticB, -12.6, 2.15, -10.8, 2.5, 4.3, 2.5, '#4d4442');
    const spire = new THREE.ConeGeometry(1.75, 2.1, 4);
    _m.makeTranslation(-12.6, 5.35, -10.8);
    pushGeo(staticB, spire, '#332826', _m);
    pushBox(starB, -12.6, 3.35, -9.52, 0.62, 0.96, 0.08, '#ffe09b');

    this.group.add(buildMesh(staticB, this.solidMat, 'street-static'));
    this.group.add(buildMesh(starB, this.glowMat, 'street-stars-untouched'));

    // Round swinging paper lanterns along north lane (`z = -4.6` — NEVER between camera and Ella!)
    const lGeo = new THREE.SphereGeometry(0.32, 12, 10);
    const cordGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.95, 6);
    const poolGeo = new THREE.CircleGeometry(2.15, 24);
    poolGeo.rotateX(-Math.PI / 2);
    const wallPoolGeo = new THREE.PlaneGeometry(3.4, 2.6);

    const lanternMat = new THREE.MeshBasicNodeMaterial({ color: 0xffab52 });
    const cordMat = new THREE.MeshBasicNodeMaterial({ color: 0x2a1c16 });

    for (const gx of [-24, -20, -16, -12, -8, -4, 0, 4, 8, 12, 16, 20, 24]) {
      const lz = -4.6;
      const pivot = new THREE.Group();
      pivot.position.set(gx, 3.12, lz);
      const cord = new THREE.Mesh(cordGeo, cordMat);
      cord.position.y = -0.45;
      const bulb = new THREE.Mesh(lGeo, lanternMat);
      bulb.position.y = -0.92;
      bulb.scale.set(1.06, 0.86, 1.06);
      pivot.add(cord, bulb);
      this.group.add(pivot);

      const lightPool = new THREE.Mesh(poolGeo, this.poolMat);
      lightPool.position.set(gx, 0.03, lz + 1.25);
      this.group.add(lightPool);

      // Warm sliding light splash directly on the brick yard wall behind every swinging lantern!
      const wallPool = new THREE.Mesh(wallPoolGeo, this.wallPoolMat);
      wallPool.position.set(gx, 1.45, northZ + 0.25);
      this.group.add(wallPool);

      this.lanterns.push({ pivot, lightPool, wallPool, x: gx, z: lz, angleX: 0, angleZ: 0, velX: 0, velZ: 0 });
    }

    // Cozy pink snack truck rolling peacefully right behind the curb (`z = -4.4`, clearly visible!)
    this.snackTruck = new THREE.Group();
    const tB: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
    pushBox(tB, 0, 1.05, 0, 3.25, 1.5, 1.75, '#e87fa8');
    pushBox(tB, 0, 1.88, 0, 3.36, 0.16, 1.88, '#f5a5c4'); // roof trim
    pushBox(tB, 0, 1.62, 1.08, 1.75, 0.12, 0.5, '#f2608a'); // awning over service window
    pushBox(tB, 0, 0.96, 0.96, 1.62, 0.09, 0.28, '#f5d7b0'); // counter ledge
    pushBox(tB, 0, 1.32, 0.90, 1.48, 0.62, 0.08, '#ffe8b8'); // warm window interior
    for (const [wx, wz] of [[-1.0, 0.85], [1.0, 0.85], [-1.0, -0.85], [1.0, -0.85]] as const) {
      const wg = new THREE.CylinderGeometry(0.30, 0.30, 0.22, 12);
      _q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
      _m.compose(_p.set(wx, 0.30, wz), _q, _s);
      pushGeo(tB, wg, '#221c1a', _m);
    }
    this.snackTruck.add(buildMesh(tB, this.solidMat, 'pink-snack-truck'));
    this.snackTruck.position.set(-7.5, 0, -4.2);
    this.group.add(this.snackTruck);

    // Pre-build ALL 4 homemade trap geometries up front (zero lazy mid-play mesh/shader compiles!)
    this.trapProtos = {
      marbles: this.buildTrapGeo('marbles'),
      light_string: this.buildTrapGeo('light_string'),
      paint_bucket: this.buildTrapGeo('paint_bucket'),
      sled: this.buildTrapGeo('sled'),
    };
    const kinds: StreetTrap['kind'][] = ['marbles', 'light_string', 'paint_bucket', 'sled'];
    for (let i = 0; i < 6; i++) {
      const k = kinds[i % kinds.length];
      const tg = new THREE.Group();
      const mesh = new THREE.Mesh(this.trapProtos[k], k === 'light_string' ? this.glowMat : this.solidMat);
      mesh.name = `trap-${k}`;
      tg.add(mesh);
      tg.userData.builtKind = k;
      tg.visible = false;
      this.group.add(tg);
      this.trapMeshes.push(tg);
    }
  }

  private buildTrapGeo(kind: StreetTrap['kind']): THREE.BufferGeometry {
    const b: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
    if (kind === 'marbles') {
      for (let m = 0; m < 10; m++) {
        const a = (m / 10) * Math.PI * 2;
        const r = m % 3 === 0 ? 0.42 : 0.62;
        const sg = new THREE.SphereGeometry(0.11, 8, 6);
        _m.makeTranslation(Math.cos(a) * r, 0.11, Math.sin(a) * r);
        pushGeo(b, sg, m % 2 ? '#59a8e8' : '#f28bb6', _m);
      }
      // Small tipped cloth marble pouch
      pushBox(b, -0.78, 0.12, 0, 0.28, 0.18, 0.22, '#c89b6e', 0.4);
    } else if (kind === 'light_string') {
      for (let k = -3; k <= 3; k++) {
        const sg = new THREE.SphereGeometry(0.095, 8, 6);
        _m.makeTranslation(k * 0.34, 0.14, Math.sin(k * 0.9) * 0.26);
        pushGeo(b, sg, k % 2 ? '#f4c44e' : '#e56c9c', _m);
      }
      pushBox(b, 0, 0.08, 0, 2.25, 0.03, 0.06, '#261e1c');
    } else if (kind === 'paint_bucket') {
      // Tipped/open round bucket with dark rim + bright multi-lobe pink/blue splash puddle
      const cyl = new THREE.CylinderGeometry(0.24, 0.20, 0.44, 12);
      _m.makeTranslation(0, 0.22, 0);
      pushGeo(b, cyl, '#d4d9df', _m);
      const rim = new THREE.TorusGeometry(0.24, 0.03, 6, 12);
      _q.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);
      _m.compose(_p.set(0, 0.44, 0), _q, _s);
      pushGeo(b, rim, '#6c737c', _m);
      const topFill = new THREE.CylinderGeometry(0.21, 0.21, 0.04, 10);
      _m.makeTranslation(0, 0.42, 0);
      pushGeo(b, topFill, '#e56c9c', _m);
      const puddleA = new THREE.CylinderGeometry(0.58, 0.58, 0.04, 12);
      _m.makeTranslation(0.18, 0.02, 0.42);
      pushGeo(b, puddleA, '#e56c9c', _m);
      const puddleB = new THREE.CylinderGeometry(0.36, 0.36, 0.04, 10);
      _m.makeTranslation(-0.36, 0.02, 0.56);
      pushGeo(b, puddleB, '#e56c9c', _m);
      const puddleC = new THREE.CylinderGeometry(0.26, 0.26, 0.04, 10);
      _m.makeTranslation(0.62, 0.02, 0.22);
      pushGeo(b, puddleC, '#59a8e8', _m);
    } else {
      // Wooden slatted sled with curved runners & crossbars
      for (const sz of [-0.19, 0, 0.19]) {
        pushBox(b, 0, 0.18, sz, 1.32, 0.06, 0.14, '#b87344');
      }
      pushBox(b, -0.45, 0.13, 0, 0.1, 0.12, 0.56, '#6e4028');
      pushBox(b, 0.45, 0.13, 0, 0.1, 0.12, 0.56, '#6e4028');
      pushBox(b, 0, 0.06, -0.26, 1.48, 0.07, 0.07, '#4a3022');
      pushBox(b, 0, 0.06, 0.26, 1.48, 0.07, 0.07, '#4a3022');
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.norm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
    g.setIndex(b.idx);
    return g;
  }

  setVisible(v: boolean) {
    this.group.visible = v;
  }

  /** Push nearby paper lanterns when Ella strikes, dashes, or plays Chorus! */
  gust(x: number, z: number, strength: number) {
    for (const l of this.lanterns) {
      const dx = l.x - x;
      const dz = l.z - z;
      const d = Math.hypot(dx, dz) + 0.5;
      if (d < 11) {
        const push = (strength * 1.4) / d;
        l.velZ += (dx / d) * push;
        l.velX -= (dz / d) * push;
      }
    }
  }

  sync(dt: number, traps: readonly StreetTrap[], calm: boolean) {
    this.elapsed += dt;
    // Gentle breeze + damped pendulum physics on every hanging paper lantern
    const breeze = calm ? 0.04 : 0.14;
    for (let i = 0; i < this.lanterns.length; i++) {
      const l = this.lanterns[i];
      const windX = Math.sin(this.elapsed * 1.3 + i * 0.9) * breeze;
      const windZ = Math.cos(this.elapsed * 1.1 + i * 0.7) * breeze;
      l.velX += (-l.angleX * 9.5 + windX - l.velX * 2.2) * dt;
      l.velZ += (-l.angleZ * 9.5 + windZ - l.velZ * 2.2) * dt;
      l.angleX = Math.max(-0.55, Math.min(0.55, l.angleX + l.velX * dt));
      l.angleZ = Math.max(-0.55, Math.min(0.55, l.angleZ + l.velZ * dt));
      l.pivot.rotation.set(l.angleX, 0, l.angleZ);
      // Warm light pool slides across BOTH the cobblestone lane AND the brick wall behind it!
      l.lightPool.position.set(l.x - l.angleZ * 2.1, 0.03, l.z + 1.25 + l.angleX * 2.1);
      l.wallPool.position.set(l.x - l.angleZ * 1.6, 1.45 - Math.abs(l.angleX) * 0.35, -5.35);
    }

    // Pink snack truck rolls softly down the lane once in a loop (starts cleanly in frame!)
    const tx = -7.5 + ((this.elapsed * 0.75) % 24);
    this.snackTruck.position.x = tx;

    // Update visible homemade trap silhouettes using pre-built geometries
    for (let i = 0; i < this.trapMeshes.length; i++) {
      const tg = this.trapMeshes[i];
      const tr = traps[i];
      if (!tr || (tr.triggered && tr.timer <= 0 && tr.kind === 'sled')) {
        tg.visible = false;
        continue;
      }
      if (tg.userData.builtKind !== tr.kind) {
        const mesh = tg.children[0] as THREE.Mesh;
        mesh.geometry = this.trapProtos[tr.kind];
        mesh.material = tr.kind === 'light_string' ? this.glowMat : this.solidMat;
        mesh.name = `trap-${tr.kind}`;
        tg.userData.builtKind = tr.kind;
      }
      tg.visible = true;
      tg.position.set(tr.x, 0, tr.z);
      tg.rotation.y = tr.triggered && tr.kind === 'marbles' ? this.elapsed * 4 : Math.atan2(tr.dirX, tr.dirZ);
    }
  }

  dispose() {
    for (const g of Object.values(this.trapProtos)) g.dispose();
    this.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        const geo = (o as THREE.Mesh).geometry;
        if (!Object.values(this.trapProtos).includes(geo)) geo.dispose();
      }
    });
    this.glowMat.dispose();
    this.poolMat.dispose();
    this.wallPoolMat.dispose();
  }
}
