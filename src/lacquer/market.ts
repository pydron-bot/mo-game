/**
 * 4 AM Market (`morning_market`) lacquer environment (`src/lacquer/market.ts`, Job 225).
 *
 * Pre-dawn Vietnamese street market: indigo-plum dawn sky with low amber horizon sliver, wet glistening
 * cobblestone/asphalt floor (explicit TSL UV repeat), flanking stalls with woven bamboo baskets heaped
 * with fruit & herbs, striped scalloped awnings that sag/drop on strike, low red/blue plastic stools
 * framing the near third, sagging festoon bare-bulb strings, and rising phở-pot steam puffs.
 * Reuses shared `solidMat` & `glowMat` (+0 new shader compiles). Zero readable words, zero brands.
 */
import * as THREE from 'three/webgpu';
import { texture, uv, vec2 } from 'three/tsl';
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
function cyl(b: GeoBatch, x: number, y: number, z: number, rt: number, rb: number, h: number, seg: number, col: string) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg);
  _m.compose(_p.set(x, y, z), _q.identity(), _s);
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

function makeDawnSkyTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#090d1e');
  g.addColorStop(0.50, '#22213b');
  g.addColorStop(0.80, '#4f3342');
  g.addColorStop(1, '#8c5a44');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 256);
  // Pre-dawn warm horizon glow + delicate pale crescent moon
  const glow = ctx.createRadialGradient(256, 224, 20, 256, 224, 240);
  glow.addColorStop(0, 'rgba(255, 198, 128, 0.42)');
  glow.addColorStop(0.6, 'rgba(196, 118, 92, 0.14)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#f2e8cc'; ctx.beginPath(); ctx.arc(108, 66, 20, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#181930'; ctx.beginPath(); ctx.arc(116, 61, 18, 0, Math.PI * 2); ctx.fill();
  // Soft layered dawn mist + distant market roofline silhouettes
  ctx.fillStyle = 'rgba(240, 210, 180, 0.10)';
  for (let i = 0; i < 6; i++) {
    ctx.beginPath(); ctx.ellipse((i * 96 + 40) % 512, 168 + (i % 2) * 14, 110, 18, 0, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = '#12121f';
  for (let x = 0; x < 512; x += 34) {
    const h = 28 + ((x * 13) % 44);
    ctx.fillRect(x, 256 - h, 36, h);
  }
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

function makeMarketGroundTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#383640'; ctx.fillRect(0, 0, 512, 512);
  // Subtle damp stone pavers + soft amber puddle reflections (calm mid-toned for fighting!)
  const tones = ['#3e3c47', '#35333d', '#44414b', '#3a3843'];
  for (let r = 0; r < 12; r++) {
    const off = (r % 2) * 28;
    for (let k = -1; k < 11; k++) {
      ctx.fillStyle = tones[(r * 3 + k + 12) % tones.length];
      ctx.fillRect(k * 56 + off, r * 43 + 1.5, 53, 40);
    }
  }
  // Soft wet amber-rose sheen puddles
  const pud = (x: number, y: number, rx: number, ry: number, col: string) => {
    const gr = ctx.createRadialGradient(x, y, 4, x, y, rx);
    gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  };
  pud(132, 168, 72, 34, 'rgba(222, 168, 108, 0.22)');
  pud(376, 336, 86, 40, 'rgba(176, 152, 198, 0.20)');
  pud(260, 88, 60, 26, 'rgba(226, 174, 118, 0.16)');
  const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; return tex;
}

interface AwningSlot { x: number; z: number; tilt: number; drop: number; color: number; targetDrop: number; }

export class MarketEnv {
  readonly group = new THREE.Group();
  private readonly floorTex: THREE.CanvasTexture;
  private readonly floorMat: THREE.MeshBasicNodeMaterial;
  private readonly skyTex: THREE.CanvasTexture;
  private readonly skyMat: THREE.MeshBasicNodeMaterial;
  private readonly poolTex: THREE.CanvasTexture;
  private readonly poolMat: THREE.MeshBasicNodeMaterial;
  private readonly awningsIM: THREE.InstancedMesh;
  private readonly bulbsIM: THREE.InstancedMesh;
  private readonly steamIM: THREE.InstancedMesh;
  private readonly arenaAwnings: { group: THREE.Group; canopy: THREE.Mesh; zone: THREE.Mesh; drop: number; key: string }[] = [];
  private readonly arenaCanopyMat: THREE.MeshLambertNodeMaterial;
  private readonly arenaZoneMat: THREE.MeshBasicNodeMaterial;
  private readonly solidMatRef: THREE.MeshLambertNodeMaterial;
  private readonly awnings: AwningSlot[] = [];
  private elapsed = 0;

  constructor(solidMat: THREE.MeshLambertNodeMaterial, glowMat: THREE.MeshBasicNodeMaterial) {
    this.group.name = 'mo-morning-market';
    this.group.visible = false;
    this.solidMatRef = solidMat;

    const sB: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
    const gB: GeoBatch = { pos: [], norm: [], col: [], idx: [] };

    // Wet pre-dawn cobblestone ground w/ EXPLICIT TSL UV repeat
    this.floorTex = makeMarketGroundTexture();
    const fMat = new THREE.MeshBasicNodeMaterial();
    fMat.colorNode = texture(this.floorTex, uv().mul(vec2(14.0, 9.0)));
    this.floorMat = fMat;
    const fGeo = new THREE.PlaneGeometry(78, 52); fGeo.rotateX(-Math.PI / 2);
    const fMesh = new THREE.Mesh(fGeo, this.floorMat); fMesh.position.y = -0.01;
    this.group.add(fMesh);

    // Pre-dawn horizon sky
    this.skyTex = makeDawnSkyTexture();
    this.skyMat = new THREE.MeshBasicNodeMaterial({ map: this.skyTex });
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(86, 22), this.skyMat);
    sky.position.set(0, 7.6, -15.0);
    this.group.add(sky);

    // Flanking rows of Vietnamese 4 AM market stalls + woven bamboo baskets + colorful produce + stools!
    const awningColors = [0xc23e42, 0x2f7c7e, 0xc98b34, 0x8f3458];
    const produceColors = ['#58a642', '#e88b2c', '#d9483c', '#82bf56', '#f2cf58'];
    for (let i = 0; i < 10; i++) {
      const side = i < 5 ? -1 : 1;
      const row = i % 5;
      const sx = side * (8.1 + (row % 2) * 0.55);
      const sz = -4.2 + row * 2.55;
      // Timber/bamboo stall table + vertical awning poles
      box(sB, sx, 0.44, sz, 2.1, 0.88, 1.85, '#6d4c32', 0, 0.68, 1.05);
      for (const px of [-0.95, 0.95]) for (const pz of [-0.85, 0.85]) {
        cyl(sB, sx + px, 1.38, sz + pz, 0.045, 0.055, 2.76, 6, '#b48a4f');
      }
      // Woven round bamboo baskets (`thúng`) heaped with fruit/herbs
      for (let k = -1; k <= 1; k++) {
        cyl(sB, sx + (side < 0 ? 0.48 : -0.48), 0.96, sz + k * 0.54, 0.28, 0.21, 0.16, 10, '#c69d62');
        cyl(sB, sx + (side < 0 ? 0.48 : -0.48), 1.06, sz + k * 0.54, 0.21, 0.25, 0.10, 8, produceColors[(i + k + 5) % produceColors.length]);
      }
      // Warm glowing noodle-cart lantern hanging under each stall
      box(gB, sx + (side < 0 ? 0.85 : -0.85), 2.18, sz, 0.18, 0.24, 0.18, '#ffd282');
      // Awning slot (can sag/drop slightly on hit!)
      this.awnings.push({ x: sx, z: sz, tilt: side * -0.22, drop: 0, color: awningColors[i % awningColors.length], targetDrop: 0 });
    }

    // Back market hall archway silhouettes framing the north horizon (zero hard stripe!)
    for (let ax = -18; ax <= 18; ax += 6) {
      box(sB, ax, 2.5, -7.8, 0.72, 5.0, 0.72, '#3d343d', 0, 0.68, 1.0);
      box(sB, ax + 3, 4.9, -7.8, 6.2, 0.68, 0.68, '#4e3f44');
      box(gB, ax + 3, 4.35, -7.4, 0.42, 0.26, 0.12, '#ffcf86');
    }

    // Near-third curb storytelling props: iconic red & blue low plastic stools + steaming phở pot
    for (const [tx, tz, col] of [[-6.1, 3.6, '#d23b3b'], [-5.3, 3.9, '#2d68a8'], [6.1, 3.6, '#d23b3b'], [5.3, 3.9, '#2d68a8']] as const) {
      box(sB, tx, 0.28, tz, 0.46, 0.06, 0.46, col);
      box(sB, tx - 0.17, 0.14, tz - 0.17, 0.06, 0.28, 0.06, col);
      box(sB, tx + 0.17, 0.14, tz - 0.17, 0.06, 0.28, 0.06, col);
      box(sB, tx - 0.17, 0.14, tz + 0.17, 0.06, 0.28, 0.06, col);
      box(sB, tx + 0.17, 0.14, tz + 0.17, 0.06, 0.28, 0.06, col);
    }
    // Enamel phở broth pot near lower-left stall
    cyl(sB, -6.4, 0.46, 2.6, 0.42, 0.40, 0.64, 14, '#c8d0d6');
    cyl(gB, -6.4, 0.78, 2.6, 0.36, 0.36, 0.04, 12, '#d89b52');
    // Dark sagging electrical wire cords linking every row of overhead festoon bulbs!
    for (let row = 0; row < 3; row++) {
      const bz = -3.8 + row * 3.4;
      for (let seg = 0; seg < 10; seg++) {
        const u0 = seg / 10; const u1 = (seg + 1) / 10;
        const x0 = -9.6 + u0 * 19.2; const x1 = -9.6 + u1 * 19.2;
        const y0 = 4.44 - Math.sin(u0 * Math.PI) * 0.68; const y1 = 4.44 - Math.sin(u1 * Math.PI) * 0.68;
        const ang = Math.atan2(y1 - y0, x1 - x0);
        const cg = new THREE.BoxGeometry(Math.hypot(x1 - x0, y1 - y0) + 0.02, 0.032, 0.032);
        cg.rotateZ(ang);
        _m.compose(_p.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, bz), _q.identity(), _s.set(1, 1, 1));
        pushGeo(sB, cg, '#1e1b22', _m);
      }
    }

    this.group.add(new THREE.Mesh(buildGeo(sB), solidMat), new THREE.Mesh(buildGeo(gB), glowMat));

    // Striped corrugated awnings (`InstancedMesh`, 1 draw, `setColorAt`!)
    const aGeo = new THREE.BoxGeometry(2.65, 0.08, 2.25);
    const aMat = new THREE.MeshLambertNodeMaterial({ color: 0xffffff });
    this.awningsIM = new THREE.InstancedMesh(aGeo, aMat, this.awnings.length);
    this.awningsIM.frustumCulled = false;
    this.group.add(this.awningsIM);
    this.writeAwnings();

    // Overhead sagging festoon bare-bulb strings (`InstancedMesh`, 1 draw!)
    const bGeo = new THREE.SphereGeometry(0.085, 6, 5);
    this.bulbsIM = new THREE.InstancedMesh(bGeo, new THREE.MeshBasicNodeMaterial({ color: 0xffe49c }), 18);
    this.bulbsIM.frustumCulled = false;
    for (let i = 0; i < 18; i++) {
      const row = Math.floor(i / 6);
      const u = (i % 6) / 5;
      const bx = -9.6 + u * 19.2;
      const bz = -3.8 + row * 3.4;
      const dip = Math.sin(u * Math.PI) * 0.68;
      _m.compose(_p.set(bx, 4.35 - dip, bz), _q.identity(), _s.set(1, 1, 1));
      this.bulbsIM.setMatrixAt(i, _m);
    }
    this.bulbsIM.instanceMatrix.needsUpdate = true;
    this.group.add(this.bulbsIM);

    // Warm golden pools softly cast onto the wet pre-dawn stones (zero dynamic lights!)
    const pC = document.createElement('canvas'); pC.width = pC.height = 128;
    const pCtx = pC.getContext('2d')!;
    const pg = pCtx.createRadialGradient(64, 64, 6, 64, 64, 64);
    pg.addColorStop(0, 'rgba(255, 204, 122, 0.30)');
    pg.addColorStop(0.55, 'rgba(235, 152, 92, 0.12)');
    pg.addColorStop(1, 'rgba(0,0,0,0)');
    pCtx.fillStyle = pg; pCtx.fillRect(0, 0, 128, 128);
    this.poolTex = new THREE.CanvasTexture(pC);
    this.poolMat = new THREE.MeshBasicNodeMaterial({ map: this.poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const pGeo = new THREE.CircleGeometry(3.4, 18); pGeo.rotateX(-Math.PI / 2);
    for (const [px, pz] of [[-7.2, -2.5], [7.2, -2.5], [-7.2, 2.5], [7.2, 2.5]] as const) {
      const pm = new THREE.Mesh(pGeo, this.poolMat); pm.position.set(px, 0.015, pz); this.group.add(pm);
    }

    // Soft feathered phở steam puffs (`InstancedMesh`, 1 draw!)
    const stGeo = new THREE.PlaneGeometry(1.1, 1.1);
    this.steamIM = new THREE.InstancedMesh(stGeo, new THREE.MeshBasicNodeMaterial({ map: this.poolTex, color: 0xf8f2ea, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide }), 6);
    this.steamIM.frustumCulled = false;
    this.group.add(this.steamIM);

    // Interactive arena awning stalls (reusing shared `solidMat` + `poolTex` → zero extra shader compiles!).
    this.arenaCanopyMat = new THREE.MeshLambertNodeMaterial({ color: 0xd4583b });
    this.arenaZoneMat = new THREE.MeshBasicNodeMaterial({
      color: 0xffc856, transparent: true, opacity: 0.40, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    const poleGeo = new THREE.CylinderGeometry(0.055, 0.068, 2.35, 6);
    const poleCol = new Float32Array(poleGeo.attributes.position.count * 3);
    const pc = new THREE.Color('#c69a5c');
    for (let i = 0; i < poleGeo.attributes.position.count; i++) {
      poleCol[i * 3] = pc.r; poleCol[i * 3 + 1] = pc.g; poleCol[i * 3 + 2] = pc.b;
    }
    poleGeo.setAttribute('color', new THREE.BufferAttribute(poleCol, 3));
    const canopyGeo = new THREE.BoxGeometry(1, 0.14, 1);
    const zoneGeo = new THREE.PlaneGeometry(1, 1);
    zoneGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < 6; i++) {
      const grp = new THREE.Group();
      grp.visible = false;
      const canopy = new THREE.Mesh(canopyGeo, this.arenaCanopyMat);
      canopy.position.set(0, 2.32, 0);
      grp.add(canopy);
      const zone = new THREE.Mesh(zoneGeo, this.arenaZoneMat);
      zone.position.set(0, 0.03, 0);
      grp.add(zone);
      for (const [px, pz] of [[-0.46, -0.42], [0.46, -0.42], [-0.46, 0.42], [0.46, 0.42]] as const) {
        const pole = new THREE.Mesh(poleGeo, this.solidMatRef);
        pole.position.set(px, 1.18, pz);
        pole.userData.corner = [px, pz];
        grp.add(pole);
      }
      this.group.add(grp);
      this.arenaAwnings.push({ group: grp, canopy, zone, drop: 0, key: '' });
    }
  }

  private writeAwnings() {
    for (let i = 0; i < this.awnings.length; i++) {
      const a = this.awnings[i];
      _e.set(0, 0, a.tilt + a.drop * 0.45);
      _q.setFromEuler(_e);
      _m.compose(_p.set(a.x, 2.72 - a.drop * 0.72, a.z), _q, _s.set(1, 1, 1));
      this.awningsIM.setMatrixAt(i, _m);
      this.awningsIM.setColorAt(i, _c.setHex(a.color));
    }
    this.awningsIM.instanceMatrix.needsUpdate = true;
    if (this.awningsIM.instanceColor) this.awningsIM.instanceColor.needsUpdate = true;
  }

  triggerAwningDrop(x: number, z: number) {
    for (const a of this.awnings) if (Math.hypot(a.x - x, a.z - z) < 5.5) a.targetDrop = 1;
  }

  setVisible(v: boolean) { this.group.visible = v; }

  sync(dt: number, obstacles: readonly RectObstacle[] = []) {
    this.elapsed += dt;
    let dirty = false;
    for (const a of this.awnings) {
      const next = a.drop + (a.targetDrop - a.drop) * Math.min(1, dt * 6);
      if (Math.abs(next - a.drop) > 0.002) { a.drop = next; dirty = true; }
    }
    if (dirty) this.writeAwnings();
    for (let i = 0; i < 6; i++) {
      const age = (this.elapsed * 0.42 + i / 6) % 1;
      const sc = 0.65 + age * 1.35;
      _m.compose(_p.set(-6.4 + Math.sin(this.elapsed * 1.4 + i) * 0.28, 0.92 + age * 2.1, 2.6), _q.identity(), _s.set(sc, sc * 0.7, sc));
      this.steamIM.setMatrixAt(i, _m);
    }
    this.steamIM.instanceMatrix.needsUpdate = true;

    // Sync interactive cut-down awning stalls inside the combat lanes.
    let slotIdx = 0;
    for (let i = 0; i < obstacles.length && slotIdx < this.arenaAwnings.length; i++) {
      const o = obstacles[i];
      if (o.kind !== 'awning') continue;
      const slot = this.arenaAwnings[slotIdx++];
      slot.group.visible = true;
      slot.group.position.set(o.x, 0, o.z);
      const target = o.fallen ? 1 : 0;
      const key = `${o.x.toFixed(1)}:${o.z.toFixed(1)}`;
      if (slot.key !== key) { slot.key = key; slot.drop = target; }
      slot.drop += (target - slot.drop) * Math.min(1, dt * 11);
      const w = o.hw * 2;
      const d = o.hh * 2;
      slot.canopy.scale.set(w * 1.06, 1, d * 1.06);
      slot.canopy.position.set(0, 2.32 - slot.drop * 2.14, 0);
      slot.canopy.rotation.set(slot.drop * 0.16, 0, (slotIdx % 2 === 0 ? 1 : -1) * (0.10 + slot.drop * 0.12));
      slot.zone.visible = slot.drop < 0.92;
      const pulse = 0.97 + Math.sin(this.elapsed * 3.2 + slotIdx) * 0.04;
      slot.zone.scale.set(w * 1.12 * pulse, d * 1.12 * pulse, 1);
      for (const ch of slot.group.children) {
        const corner = ch.userData.corner as [number, number] | undefined;
        if (!corner) continue;
        ch.position.set(corner[0] * w, 1.18 - slot.drop * 0.85, corner[1] * d);
        ch.rotation.z = slot.drop * (corner[0] < 0 ? 0.65 : -0.65);
        ch.visible = slot.drop < 0.95;
      }
    }
    for (let i = slotIdx; i < this.arenaAwnings.length; i++) {
      this.arenaAwnings[i].group.visible = false;
    }
  }

  dispose() {
    this.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose(); });
    this.floorTex.dispose(); this.floorMat.dispose();
    this.skyTex.dispose(); this.skyMat.dispose();
    this.poolTex.dispose(); this.poolMat.dispose();
    this.arenaCanopyMat.dispose();
    this.arenaZoneMat.dispose();
    (this.awningsIM.material as THREE.Material).dispose();
    (this.bulbsIM.material as THREE.Material).dispose();
    (this.steamIM.material as THREE.Material).dispose();
  }
}
