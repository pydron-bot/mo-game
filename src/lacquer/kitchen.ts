/**
 * Giant Kitchen (`giant_kitchen`) lacquer environment (`src/lacquer/kitchen.ts`, Job 225).
 *
 * Craft target: `docs/art/kitchen.jpg`. Ella is as small as a spoon!
 *   - Vast warm gray-taupe laminate tile floor (explicit TSL UV repeat, calm mid-toned beneath Ella!)
 *   - Towering honey-oak cabinets & warm under-cabinet amber light pools
 *   - Rainy slate-blue kitchen window overlooking wet green trees
 *   - Colossal white rice cooker with billowing translucent lacquer steam veils
 *   - Retro teal radio w/ chrome antenna, stacked steel tiffin lunchbox (`cà mên`),
 *     blue enamel broth pot, oversized wooden spoon crock, cascading pothos vine,
 *     and giant resting wooden spoon framing the near third!
 * Reuses shared `solidMat` & `glowMat` (+0 new shader compiles). Zero brands, zero readable words.
 */
import * as THREE from 'three/webgpu';
import { texture, uv, vec2 } from 'three/tsl';
import { steamDensityAt } from '../rules/roomIdeas';
import type { RectObstacle } from '../rules/types';

interface GeoBatch { pos: number[]; norm: number[]; col: number[]; idx: number[]; }
const _c = new THREE.Color();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);
const _n = new THREE.Vector3();
const _e = new THREE.Euler();
const _y = new THREE.Vector3(0, 1, 0);

function pushGeo(b: GeoBatch, geo: THREE.BufferGeometry, hex: string, mat4?: THREE.Matrix4, aoBot = 1, aoTop = 1) {
  _c.set(hex);
  const pa = geo.getAttribute('position') as THREE.BufferAttribute;
  const na = geo.getAttribute('normal') as THREE.BufferAttribute;
  const idx = geo.getIndex();
  const base = b.pos.length / 3;
  const nMat = mat4 ? new THREE.Matrix3().getNormalMatrix(mat4) : null;
  let minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < pa.count; i++) { const y = pa.getY(i); if (y < minY) minY = y; if (y > maxY) maxY = y; }
  const span = Math.max(0.001, maxY - minY);
  for (let i = 0; i < pa.count; i++) {
    _p.fromBufferAttribute(pa, i);
    const ao = aoBot + (aoTop - aoBot) * ((_p.y - minY) / span);
    _n.fromBufferAttribute(na, i);
    if (mat4) { _p.applyMatrix4(mat4); _n.applyMatrix3(nMat!).normalize(); }
    b.pos.push(_p.x, _p.y, _p.z); b.norm.push(_n.x, _n.y, _n.z); b.col.push(_c.r * ao, _c.g * ao, _c.b * ao);
  }
  if (idx) for (let i = 0; i < idx.count; i++) b.idx.push(base + idx.getX(i));
  else for (let i = 0; i < pa.count; i++) b.idx.push(base + i);
  geo.dispose();
}
function box(b: GeoBatch, x: number, y: number, z: number, sx: number, sy: number, sz: number, col: string, ry = 0, aoBot = 1, aoTop = 1) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  _q.setFromAxisAngle(_y, ry); _m.compose(_p.set(x, y, z), _q, _s);
  pushGeo(b, g, col, _m, aoBot, aoTop);
}
function cyl(b: GeoBatch, x: number, y: number, z: number, rt: number, rb: number, h: number, seg: number, col: string, rx = 0, rz = 0) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  _e.set(rx, 0, rz); _q.setFromEuler(_e); _m.compose(_p.set(x, y, z), _q, _s);
  pushGeo(b, g, col, _m);
}
function buildGeo(b: GeoBatch): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(b.norm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
  g.setIndex(b.idx);
  return g;
}

function makeKitchenTileTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#5e564e'; ctx.fillRect(0, 0, 512, 512);
  const tones = ['#6a6258', '#625a50', '#6e665c', '#5a5248'];
  for (let r = 0; r < 4; r++) {
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = tones[(r * 2 + k) % tones.length];
      ctx.fillRect(k * 128 + 3, r * 128 + 3, 122, 122);
      ctx.fillStyle = 'rgba(255, 240, 215, 0.05)';
      ctx.fillRect(k * 128 + 5, r * 128 + 5, 118, 12);
    }
  }
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

function makeRainyWindowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#3a5572'); g.addColorStop(1, '#68879e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 256);
  // Misty rainy foliage silhouettes outside the kitchen window
  ctx.fillStyle = 'rgba(54, 88, 72, 0.58)';
  for (let i = 0; i < 10; i++) {
    ctx.beginPath(); ctx.arc(i * 58 + 18, 186 + (i % 3) * 18, 52 + (i % 2) * 18, 0, Math.PI * 2); ctx.fill();
  }
  // Delicate rain streaks across glass
  ctx.strokeStyle = 'rgba(220, 238, 255, 0.25)'; ctx.lineWidth = 1.6;
  for (let i = 0; i < 55; i++) {
    const x = (i * 47 + 13) % 512; const y = (i * 61) % 240;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 6, y + 32); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

export class GiantKitchenEnv {
  readonly group = new THREE.Group();
  private readonly floorTex: THREE.CanvasTexture;
  private readonly floorMat: THREE.MeshBasicNodeMaterial;
  private readonly winTex: THREE.CanvasTexture;
  private readonly winMat: THREE.MeshBasicNodeMaterial;
  private readonly steamIM: THREE.InstancedMesh;
  private readonly poolTex: THREE.CanvasTexture;
  private readonly poolMat: THREE.MeshBasicNodeMaterial;
  private elapsed = 0;

  constructor(solidMat: THREE.MeshLambertNodeMaterial, glowMat: THREE.MeshBasicNodeMaterial) {
    this.group.name = 'mo-giant-kitchen';
    this.group.visible = false;

    const sB: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
    const gB: GeoBatch = { pos: [], norm: [], col: [], idx: [] };

    // Vast calm mid-toned kitchen tile floor matching home's printed laminate squares
    this.floorTex = makeKitchenTileTexture();
    const fMat = new THREE.MeshBasicNodeMaterial();
    fMat.colorNode = texture(this.floorTex, uv().mul(vec2(14.0, 9.0)));
    this.floorMat = fMat;
    const fGeo = new THREE.PlaneGeometry(82, 56); fGeo.rotateX(-Math.PI / 2);
    const fMesh = new THREE.Mesh(fGeo, this.floorMat); fMesh.position.y = -0.01;
    this.group.add(fMesh);

    // Towering warm cream backsplash & honey-oak cabinets behind the arena (`z = -6.8`)
    const backZ = -6.8;
    box(sB, 0, 3.6, backZ - 0.8, 78, 8.8, 0.5, '#cbb99e', 0, 0.72, 1.0);
    // Giant counter ledge (`y = 0..2.2`) so Ella feels as small as a spoon!
    box(sB, 0, 1.1, backZ + 0.6, 52, 2.2, 3.0, '#966138', 0, 0.68, 1.06);
    box(sB, 0, 2.24, backZ + 0.66, 52.4, 0.16, 3.24, '#dad2c4'); // pale stone counter lip
    // Recessed oak cabinet doors & tiny round brass pulls along the base
    for (let cx = -20; cx <= 20; cx += 4.0) {
      box(sB, cx, 1.08, backZ + 2.13, 3.5, 1.72, 0.08, '#83512c');
      cyl(sB, cx + 1.35, 1.25, backZ + 2.22, 0.09, 0.09, 0.10, 8, '#d4af5a', Math.PI / 2);
    }

    // Rainy slate-blue window centered above the counter
    this.winTex = makeRainyWindowTexture();
    this.winMat = new THREE.MeshBasicNodeMaterial({ map: this.winTex });
    const win = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 5.2), this.winMat);
    win.position.set(-4.2, 5.4, backZ - 0.45);
    this.group.add(win);
    // Window frame & mullions
    box(sB, -4.2, 5.4, backZ - 0.40, 0.28, 5.2, 0.22, '#6d4528');
    box(sB, -10.0, 5.4, backZ - 0.40, 0.42, 5.4, 0.28, '#6d4528');
    box(sB, 1.6, 5.4, backZ - 0.40, 0.42, 5.4, 0.28, '#6d4528');
    box(sB, -4.2, 2.75, backZ - 0.35, 12.2, 0.26, 0.36, '#6d4528');

    // Towering upper honey-oak cupboards flanking right side with warm golden under-cabinet light
    for (const ux of [5.8, 10.6, 15.4]) {
      box(sB, ux, 6.2, backZ + 0.1, 4.4, 4.2, 1.8, '#98643a', 0, 0.78, 1.05);
      box(sB, ux, 6.1, backZ + 1.04, 3.8, 3.5, 0.08, '#82522d');
      cyl(sB, ux - 1.4, 4.9, backZ + 1.12, 0.08, 0.08, 0.10, 8, '#d4af5a', Math.PI / 2);
      box(gB, ux, 4.06, backZ + 0.3, 3.6, 0.08, 0.8, '#ffe09c');
    }

    // ---- Signature Giant Props straight from `docs/art/kitchen.jpg`! ----
    // 1. Colossal white rice cooker (`x = 2.8, z = backZ + 0.9`)
    cyl(sB, 2.8, 3.05, backZ + 0.9, 1.15, 1.10, 1.55, 20, '#eee6da');
    cyl(sB, 2.8, 3.86, backZ + 0.9, 1.10, 1.16, 0.18, 20, '#dad0c4');
    box(sB, 2.8, 2.85, backZ + 2.02, 0.42, 0.28, 0.14, '#c2b6a8');
    // 2. Retro teal radio w/ chrome antenna (`x = 6.4`)
    box(sB, 6.4, 2.92, backZ + 0.9, 2.1, 1.24, 0.95, '#46747d');
    box(sB, 6.0, 2.92, backZ + 1.40, 1.1, 0.78, 0.06, '#26393d');
    cyl(sB, 7.05, 2.96, backZ + 1.42, 0.24, 0.24, 0.10, 14, '#d8d0be', Math.PI / 2);
    cyl(sB, 6.8, 4.45, backZ + 0.6, 0.03, 0.03, 2.6, 6, '#bfc8d0', 0, -0.35);
    // 3. Blue enamel broth pot (`x = -0.2`)
    cyl(sB, -0.2, 2.82, backZ + 0.9, 0.92, 0.88, 1.04, 18, '#3d6988');
    cyl(sB, -0.2, 3.36, backZ + 0.9, 0.95, 0.95, 0.08, 18, '#c63e38');
    // 4. Stacked stainless steel tiffin lunchbox (`cà mên`) (`x = -11.4, z = -1.2`)
    cyl(sB, -10.8, 0.56, -1.6, 0.98, 0.95, 1.12, 18, '#b2b8be');
    cyl(sB, -10.8, 1.22, -1.6, 0.98, 0.98, 0.16, 18, '#ced4da');
    cyl(sB, -10.8, 1.88, -1.6, 0.95, 0.98, 1.12, 18, '#a4acb2');
    // 5. Giant ceramic crock holding towering wooden spoons (`x = 10.2`)
    cyl(sB, 10.2, 3.02, backZ + 0.9, 0.56, 0.48, 1.38, 14, '#e6dcc8');
    for (const [ox, rz] of [[-0.22, 0.18], [0.05, -0.08], [0.24, -0.24]] as const) {
      cyl(sB, 10.2 + ox, 4.18, backZ + 0.9, 0.07, 0.06, 1.75, 6, '#a46c3e', 0, rz);
    }
    // 6. Lush trailing green pothos vine cascading down left edge of counter (soft rounded leaves!)
    cyl(sB, -10.5, 3.1, backZ + 0.9, 0.72, 0.54, 1.4, 12, '#e2dac8');
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const drop = i < 10 ? 0 : (i - 9) * 0.30;
      const lf = new THREE.SphereGeometry(0.42, 7, 5);
      lf.scale(1.1, 0.38, 0.85);
      _m.compose(_p.set(-10.5 + Math.cos(a) * (0.72 + (i % 3) * 0.14), 3.78 - drop + (i % 2) * 0.18, backZ + 1.15 + Math.sin(a) * 0.52), _q.setFromAxisAngle(_y, a), _s.set(1, 1, 1));
      pushGeo(sB, lf, i % 3 === 0 ? '#3e6e3a' : i % 3 === 1 ? '#548a4c' : '#6ca25a', _m);
    }

    // Near-third storytelling edge props: giant resting wooden spoon & ceramic rim
    cyl(sB, -8.2, 0.16, 5.4, 0.14, 0.16, 4.6, 8, '#a87040', 0, Math.PI / 2);
    cyl(sB, -5.8, 0.18, 5.4, 0.58, 0.52, 0.24, 14, '#b87d48');
    cyl(sB, 9.6, 0.34, 4.8, 1.8, 1.45, 0.68, 18, '#dfd8c8');

    this.group.add(new THREE.Mesh(buildGeo(sB), solidMat), new THREE.Mesh(buildGeo(gB), glowMat));

    // Warm golden glow pools falling softly from under the cabinets
    const pC = document.createElement('canvas'); pC.width = pC.height = 128;
    const pCtx = pC.getContext('2d')!;
    const pg = pCtx.createRadialGradient(64, 64, 6, 64, 64, 64);
    pg.addColorStop(0, 'rgba(255, 214, 140, 0.28)'); pg.addColorStop(1, 'rgba(0,0,0,0)');
    pCtx.fillStyle = pg; pCtx.fillRect(0, 0, 128, 128);
    this.poolTex = new THREE.CanvasTexture(pC);
    this.poolMat = new THREE.MeshBasicNodeMaterial({ map: this.poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const pGeo = new THREE.CircleGeometry(4.6, 20); pGeo.rotateX(-Math.PI / 2);
    for (const [px, pz] of [[-5.0, -2.5], [5.8, -2.8]] as const) {
      const pm = new THREE.Mesh(pGeo, this.poolMat); pm.position.set(px, 0.015, pz); this.group.add(pm);
    }

    // Billowing soft radial-feathered lacquer steam veils (zero polygon edges!)
    const stC = document.createElement('canvas'); stC.width = stC.height = 128;
    const stCtx = stC.getContext('2d')!;
    const sg = stCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
    sg.addColorStop(0, 'rgba(248, 242, 232, 0.24)');
    sg.addColorStop(0.55, 'rgba(242, 234, 222, 0.08)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    stCtx.fillStyle = sg; stCtx.fillRect(0, 0, 128, 128);
    const stTex = new THREE.CanvasTexture(stC);
    const stGeo = new THREE.PlaneGeometry(2.6, 2.2);
    // 10 backdrop rice-cooker plumes + up to 24 arena floor steam-bank puffs (reusing 1 InstancedMesh = 0 extra draws/compiles!).
    this.steamIM = new THREE.InstancedMesh(stGeo, new THREE.MeshBasicNodeMaterial({ map: stTex, transparent: true, depthWrite: false, side: THREE.DoubleSide }), 34);
    this.steamIM.frustumCulled = false;
    this.group.add(this.steamIM);
  }

  setVisible(v: boolean) { this.group.visible = v; }

  sync(dt: number, obstacles: readonly RectObstacle[] = [], roomTime = this.elapsed) {
    this.elapsed += dt;
    for (let i = 0; i < 10; i++) {
      if (i < 6) {
        const age = (this.elapsed * 0.28 + i / 6) % 1;
        const sc = 0.55 + age * 1.45;
        _m.compose(_p.set(2.8 + Math.sin(this.elapsed * 0.9 + i) * 0.65, 4.1 + age * 3.8, -5.8), _q.identity(), _s.set(sc, sc * 0.72, sc));
      } else {
        const k = i - 6;
        const sx = -10 + ((k * 7.2 + this.elapsed * 0.9) % 24);
        _m.compose(_p.set(sx, 2.8 + (k % 2) * 1.1, -5.2), _q.identity(), _s.set(2.0, 0.65, 1));
      }
      this.steamIM.setMatrixAt(i, _m);
    }
    // Breathing floor steam banks tied straight to `state.obstacles` (`kind === 'steam'`).
    let idx = 10;
    let sZone = 0;
    for (let i = 0; i < obstacles.length && idx + 3 < 34; i++) {
      const o = obstacles[i];
      if (o.kind !== 'steam') continue;
      const density = steamDensityAt(sZone++, roomTime);
      for (let p = 0; p < 4; p++) {
        const ox = ((p % 2 === 0 ? -0.45 : 0.45) * o.hw) + Math.sin(roomTime * 0.7 + p + sZone) * 0.26;
        const oz = ((p < 2 ? -0.35 : 0.35) * o.hh) + Math.cos(roomTime * 0.6 + p) * 0.22;
        const sc = (0.55 + density * 0.95) * (p < 2 ? 1.1 : 0.9);
        const y = 0.32 + density * 0.62 + (p % 2) * 0.18;
        _e.set(p === 0 ? -Math.PI * 0.42 : -0.18, 0, 0);
        _q.setFromEuler(_e);
        _m.compose(_p.set(o.x + ox, y, o.z + oz), _q, _s.set(sc * 1.15, sc * 0.78, 1));
        this.steamIM.setMatrixAt(idx++, _m);
      }
    }
    while (idx < 34) {
      _m.compose(_p.set(0, -40, 0), _q.identity(), _s.set(0.001, 0.001, 0.001));
      this.steamIM.setMatrixAt(idx++, _m);
    }
    this.steamIM.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    this.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose(); });
    this.floorTex.dispose(); this.floorMat.dispose();
    this.winTex.dispose(); this.winMat.dispose();
    this.poolTex.dispose(); this.poolMat.dispose();
    (this.steamIM.material as THREE.Material).dispose();
  }
}
