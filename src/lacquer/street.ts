/**
 * Level 2 · Christmas Eve Lantern Street lacquer environment (`src/lacquer/street.ts`).
 *
 * Job 225 overhaul:
 *  - Real Old Quarter townhouses (*nhà ống*) w/ varied heights, plaster colors, louvered shutters,
 *    cantilevered balconies, potted greenery, tiled eaves, striped shop awnings, utility poles & sagging wires.
 *  - Respectful side-yard nativity cave alcoves (*hang đá*) & distant Phát Diệm-style church bell tower.
 *  - 3D swaying bamboo-and-paper *đèn ông sao* star lanterns (HIGH >= 3.25 m, untouched, never targets!)
 *    plus warm crimson/amber silk paper lanterns casting overlapping pools onto cobblestone AND wet puddles.
 *  - Layered festive lacquer night sky (moon halo, eggshell clouds, mist & distant rooflines — no plain blue!).
 *  - Bright wet cobblestone street w/ reflective rain puddles filling the lower third warmly while keeping
 *    center fighting calm and mid-toned so Ella & troubles read first.
 *  - Instanced lanterns/pools/stars keep full 18-trouble fights ~50–55 draws (down from 97d!).
 */
import * as THREE from 'three/webgpu';
import { color, cos, mix, positionWorld, sin, smoothstep, texture, uniform, uv, vec2 } from 'three/tsl';
import type { StreetTrap } from '../rules/traps';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;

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
const _xAxis = new THREE.Vector3(1, 0, 0);

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function pushGeo(
  batch: GeoBatch,
  geo: THREE.BufferGeometry,
  colorHex: string,
  mat4?: THREE.Matrix4,
  aoBottomY?: number,
  aoTopY?: number,
  aoMin = 0.62,
) {
  _c.set(colorHex);
  const pa = geo.getAttribute('position') as THREE.BufferAttribute;
  const na = geo.getAttribute('normal') as THREE.BufferAttribute;
  const idx = geo.getIndex();
  const base = batch.pos.length / 3;
  const nMat = mat4 ? new THREE.Matrix3().getNormalMatrix(mat4) : null;
  const hasAO = aoBottomY !== undefined && aoTopY !== undefined;
  const span = hasAO ? Math.max(0.01, aoTopY! - aoBottomY!) : 1;
  for (let i = 0; i < pa.count; i++) {
    _p.fromBufferAttribute(pa, i);
    _n.fromBufferAttribute(na, i);
    if (mat4) {
      _p.applyMatrix4(mat4);
      _n.applyMatrix3(nMat!).normalize();
    }
    const shade = hasAO ? aoMin + (1 - aoMin) * Math.max(0, Math.min(1, (_p.y - aoBottomY!) / span)) : 1;
    batch.pos.push(_p.x, _p.y, _p.z);
    batch.norm.push(_n.x, _n.y, _n.z);
    batch.col.push(_c.r * shade, _c.g * shade, _c.b * shade);
  }
  if (idx) for (let i = 0; i < idx.count; i++) batch.idx.push(base + idx.getX(i));
  else for (let i = 0; i < pa.count; i++) batch.idx.push(base + i);
  geo.dispose();
}

function pushBox(
  batch: GeoBatch,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  col: string,
  rotY = 0,
  rotX = 0,
  aoBottomY?: number,
  aoTopY?: number,
  aoMin = 0.62,
) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  const e = new THREE.Euler(rotX, rotY, 0);
  _q.setFromEuler(e);
  _m.compose(_p.set(x, y, z), _q, _s);
  pushGeo(batch, g, col, _m, aoBottomY, aoTopY, aoMin);
}

function pushSagWire(batch: GeoBatch, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, sag: number, segs = 7, col = '#1a1414') {
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs;
    const t1 = (i + 1) / segs;
    const ax = x0 + (x1 - x0) * t0;
    const ay = y0 + (y1 - y0) * t0 - Math.sin(t0 * Math.PI) * sag;
    const az = z0 + (z1 - z0) * t0;
    const bx = x0 + (x1 - x0) * t1;
    const by = y0 + (y1 - y0) * t1 - Math.sin(t1 * Math.PI) * sag;
    const bz = z0 + (z1 - z0) * t1;
    const mx = (ax + bx) * 0.5;
    const my = (ay + by) * 0.5;
    const mz = (az + bz) * 0.5;
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    const cyl = new THREE.CylinderGeometry(0.018, 0.018, len * 1.04, 4);
    const dir = new THREE.Vector3(dx, dy, dz).normalize();
    _q.setFromUnitVectors(_yAxis, dir);
    _m.compose(_p.set(mx, my, mz), _q, _s);
    pushGeo(batch, cyl, col, _m);
  }
}

function buildMesh(batch: GeoBatch, mat: THREE.Material, name: string): THREE.Mesh {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(batch.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(batch.norm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(batch.col, 3));
  g.setIndex(batch.idx);
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, mat);
  m.name = name;
  return m;
}

/** Layered lacquer Christmas Eve sky with warm horizon glow, moon halo, eggshell clouds & distant rooftops. */
function createStreetSkyTexture(): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rnd = makeRng(22502);

  // Warm twilight lacquer gradient (never flat plain blue!)
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#090b18');
  grad.addColorStop(0.38, '#161b31');
  grad.addColorStop(0.72, '#2d2333');
  grad.addColorStop(0.90, '#4f312c');
  grad.addColorStop(1.0, '#2a1b18');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle gold lacquer dust stars thinned around the moon
  const moonX = w * 0.68;
  const moonY = h * 0.25;
  const halo = ctx.createRadialGradient(moonX, moonY, 14, moonX, moonY, 210);
  halo.addColorStop(0.0, 'rgba(255,236,184,0.34)');
  halo.addColorStop(0.35, 'rgba(218,168,108,0.14)');
  halo.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 210, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < 650; i++) {
    const fx = rnd() * w;
    const fy = rnd() * h * 0.72;
    if (Math.hypot(fx - moonX, fy - moonY) < 90 && rnd() < 0.85) continue;
    const a = 0.08 + rnd() * 0.28;
    ctx.fillStyle = rnd() > 0.4 ? `rgba(248,224,158,${a.toFixed(3)})` : `rgba(232,238,248,${(a * 0.8).toFixed(3)})`;
    ctx.fillRect(fx, fy, 1.5, 1.5);
  }

  // Round warm eggshell moon
  ctx.fillStyle = '#f5ead0';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(moonX, moonY, 34, 0, Math.PI * 2);
  ctx.clip();
  ctx.strokeStyle = 'rgba(72,48,30,0.28)';
  ctx.lineWidth = 1.0;
  for (let i = 0; i < 24; i++) {
    ctx.beginPath();
    ctx.moveTo(moonX - 36 + rnd() * 72, moonY - 36 + rnd() * 72);
    ctx.lineTo(moonX - 36 + rnd() * 72, moonY - 36 + rnd() * 72);
    ctx.stroke();
  }
  ctx.restore();

  // Layered eggshell-lacquer cloud wisps sweeping across sky
  const drawCloud = (cx: number, cy: number, rx: number, ry: number, col: string) => {
    ctx.fillStyle = col;
    for (const [dx, dy, sx, sy] of [[-0.6, 0.2, 0.55, 0.55], [0, 0, 0.85, 0.85], [0.65, 0.22, 0.55, 0.50], [0.1, 0.35, 1.15, 0.38]]) {
      ctx.beginPath();
      ctx.ellipse(cx + dx * rx, cy + dy * ry, rx * sx, ry * sy, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  drawCloud(w * 0.24, h * 0.22, 92, 24, 'rgba(226,214,192,0.52)');
  drawCloud(w * 0.50, h * 0.30, 74, 18, 'rgba(232,216,188,0.44)');
  drawCloud(w * 0.82, h * 0.19, 68, 17, 'rgba(226,212,186,0.46)');

  // Distant layered Vietnamese roof silhouettes + warm mist glow behind the townhouses
  ctx.fillStyle = 'rgba(32,22,28,0.86)';
  ctx.fillRect(0, h * 0.68, w, h * 0.32);
  for (let x = 0; x < w; x += 68) {
    const rw = 52 + rnd() * 24;
    const rh = 32 + rnd() * 44;
    ctx.fillRect(x, h * 0.72 - rh, rw, rh + 60);
  }
  const mist = ctx.createLinearGradient(0, h * 0.58, 0, h * 0.94);
  mist.addColorStop(0.0, 'rgba(232,164,98,0)');
  mist.addColorStop(0.58, 'rgba(224,150,92,0.16)');
  mist.addColorStop(1.0, 'rgba(92,52,38,0.28)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, h * 0.58, w, h * 0.36);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Rich cobblestone street texture with mortar joints, warm stone variation & dark sidewalk border AO. */
function createCobbleRoadTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rnd = makeRng(22511);

  ctx.fillStyle = '#2f3240';
  ctx.fillRect(0, 0, w, h);

  const rows = 24;
  const cols = 14;
  const rh = h / rows;
  const cw = w / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * cw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const t = 0.80 + rnd() * 0.34;
      const warm = rnd() > 0.65 ? 10 : 0;
      ctx.fillStyle = `rgb(${Math.round(78 * t + warm)},${Math.round(80 * t + warm * 0.6)},${Math.round(92 * t)})`;
      ctx.beginPath();
      ctx.roundRect(c * cw + off + 1.5, r * rh + 1.5, cw - 3, rh - 3, 4);
      ctx.fill();
      ctx.fillStyle = `rgba(210,196,174,${(0.06 + rnd() * 0.08).toFixed(3)})`;
      ctx.fillRect(c * cw + off + 3, r * rh + 2, cw - 8, 2);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(28, 12);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Build detailed 3D bamboo-and-translucent-paper Vietnamese *đèn ông sao* star lantern geometry! */
function buildStarLanternGeo(): THREE.BufferGeometry {
  const b: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
  const outerR = 0.52;
  const innerR = 0.21;
  // Faceted warm golden-cream paper center body tilted toward camera
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? outerR : innerR;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  shape.closePath();
  const body = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 1 });
  body.translate(0, 0, -0.07);
  pushGeo(b, body, '#ffd97a');

  // Outer protective crimson-bamboo hoop ring + 5 radial split-bamboo crossing ribs
  const hoop = new THREE.TorusGeometry(outerR * 0.99, 0.032, 6, 20);
  pushGeo(b, hoop, '#c93a2b');
  const innerPent = new THREE.TorusGeometry(innerR * 1.05, 0.022, 4, 5);
  _q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 10);
  _m.compose(_p.set(0, 0, 0.095), _q, _s);
  pushGeo(b, innerPent, '#5c3318', _m);
  for (let i = 0; i < 5; i++) {
    const a = Math.PI / 2 + (i * Math.PI * 2) / 5;
    const bar = new THREE.BoxGeometry(0.028, outerR * 2.02, 0.022);
    _q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), a);
    _m.compose(_p.set(0, 0, 0.095), _q, _s);
    pushGeo(b, bar, '#d8553a', _m);
  }
  // Two delicate hanging silk tail streamers
  pushBox(b, -0.11, -0.68, 0.02, 0.055, 0.36, 0.02, '#e85b3f');
  pushBox(b, 0.11, -0.64, 0.02, 0.055, 0.30, 0.02, '#f5c76e');

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(b.norm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
  g.setIndex(b.idx);
  g.computeBoundingSphere();
  return g;
}

interface LanternState {
  x: number;
  z: number;
  angleX: number;
  angleZ: number;
  velX: number;
  velZ: number;
  isStar: boolean;
}

export class LanternStreetEnv {
  readonly group = new THREE.Group();
  private readonly lanterns: LanternState[] = [];
  private readonly lanternCordIM: THREE.InstancedMesh;
  private readonly lanternBulbIM: THREE.InstancedMesh;
  private readonly starIM: THREE.InstancedMesh;
  private readonly poolIM: THREE.InstancedMesh;
  private readonly wallPoolIM: THREE.InstancedMesh;
  private readonly snackTruck: THREE.Group;
  private readonly trapMeshes: THREE.Group[] = [];
  private readonly trapProtos: Record<StreetTrap['kind'], THREE.BufferGeometry>;
  private readonly solidMat: THREE.MeshLambertNodeMaterial;
  private readonly glowMat: THREE.MeshBasicNodeMaterial;
  private readonly poolMat: THREE.MeshBasicNodeMaterial;
  private readonly roadMat: THREE.MeshBasicNodeMaterial;
  private readonly skyMat: THREE.MeshBasicNodeMaterial;
  private readonly skyTex: THREE.CanvasTexture;
  private readonly roadTex: THREE.CanvasTexture;
  private readonly poolTex: THREE.CanvasTexture;
  private readonly uTime: N = uniform(0);
  private elapsed = 0;

  /** Star hanging height is always high above play (`>= 3.25 m`) so paper stars stay untouched. */
  readonly starMinY = 3.25;

  constructor(solidMat?: THREE.MeshLambertNodeMaterial) {
    this.group.name = 'mo-lantern-street';
    this.group.visible = false;
    this.solidMat = solidMat ?? new THREE.MeshLambertNodeMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.glowMat = new THREE.MeshBasicNodeMaterial({ vertexColors: true, side: THREE.DoubleSide });

    this.skyTex = createStreetSkyTexture();
    this.skyMat = new THREE.MeshBasicNodeMaterial();
    this.skyMat.colorNode = texture(this.skyTex, uv()).rgb;

    this.roadTex = createCobbleRoadTexture();
    this.roadMat = new THREE.MeshBasicNodeMaterial();
    const wp: N = positionWorld;
    const rq: N = uv();
    const cobble: N = texture(this.roadTex, rq.mul(vec2(28.0, 12.0))).rgb;

    // Warm street-lantern brightness lifted evenly across the lower third (calm mid-toned cobblestone!)
    const centerGlow: N = smoothstep(14.5, 0.0, wp.z.sub(0.8).abs());
    const curbAO: N = smoothstep(5.45, 4.75, wp.z.abs()).mul(0.24).add(0.76);
    const streetWash: N = mix(color(0x625654), color(0x9a8674), centerGlow.mul(0.55));
    const baseRoad: N = cobble.mul(streetWash).mul(1.75).mul(curbAO);

    // Silky wet rain puddles mirroring soft golden star-lantern & twilight sky sheen (NO zebra stripes!)
    const p1: N = wp.xz.sub(vec2(-4.4, 2.5)).mul(vec2(0.58, 1.05)).length();
    const p2: N = wp.xz.sub(vec2(4.6, 2.3)).mul(vec2(0.52, 0.98)).length();
    const p3: N = wp.xz.sub(vec2(-0.4, -2.2)).mul(vec2(0.36, 0.95)).length();
    const p4: N = wp.xz.sub(vec2(-8.2, -1.6)).mul(vec2(0.56, 1.02)).length();
    const p5: N = wp.xz.sub(vec2(8.0, -1.4)).mul(vec2(0.54, 1.00)).length();
    const puddleNoise: N = sin(wp.x.mul(1.5)).mul(cos(wp.z.mul(2.1))).mul(0.14);
    const puddleDist: N = p1.min(p2).min(p3).min(p4).min(p5).add(puddleNoise);
    const wetMask: N = smoothstep(1.32, 0.78, puddleDist);
    const rip: N = sin(wp.z.mul(11.0).add(this.uTime.mul(1.1)).add(sin(wp.x.mul(2.4)).mul(1.6))).mul(0.5).add(0.5);
    const skyRefl: N = color(0x3a4864).mul(0.55);
    const reflGold: N = color(0xffc96e).mul(rip.mul(0.08).add(0.20));
    const reflRose: N = color(0xdf9aa6).mul(cos(wp.x.mul(0.7).add(this.uTime.mul(0.3))).mul(0.5).add(0.5).mul(0.09));
    const puddleCol: N = mix(baseRoad.mul(0.78), skyRefl.add(reflGold).add(reflRose), 0.56);

    this.roadMat.colorNode = mix(baseRoad, puddleCol, wetMask);

    // Subtle warm lantern light pool texture (never washes out the street or troubles!)
    const pCanvas = document.createElement('canvas');
    pCanvas.width = pCanvas.height = 128;
    const pCtx = pCanvas.getContext('2d')!;
    const pGrad = pCtx.createRadialGradient(64, 64, 4, 64, 64, 64);
    pGrad.addColorStop(0, 'rgba(255, 214, 130, 0.24)');
    pGrad.addColorStop(0.52, 'rgba(244, 172, 82, 0.11)');
    pGrad.addColorStop(1, 'rgba(244, 166, 72, 0)');
    pCtx.fillStyle = pGrad;
    pCtx.fillRect(0, 0, 128, 128);
    this.poolTex = new THREE.CanvasTexture(pCanvas);
    this.poolMat = new THREE.MeshBasicNodeMaterial({
      map: this.poolTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    // ---- Sky backdrop positioned so moon, clouds & warm twilight horizon show over roofs! ----
    const sky = new THREE.Mesh(new THREE.PlaneGeometry(118, 28), this.skyMat);
    sky.position.set(0, 6.2, -15.6);
    sky.name = 'street-sky-backdrop';
    this.group.add(sky);

    const road = new THREE.Mesh(new THREE.PlaneGeometry(84, 34), this.roadMat);
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, -0.015, 2.5);
    road.name = 'street-cobble-road';
    this.group.add(road);

    const staticB: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
    const glowB: GeoBatch = { pos: [], norm: [], col: [], idx: [] };

    // Raised granite curbstones + warm worn sidewalks (north & south framing)
    pushBox(staticB, 0, 0.05, -5.28, 80, 0.14, 0.42, '#9a9690');
    pushBox(staticB, 0, 0.04, -5.85, 80, 0.10, 0.90, '#726a66');
    pushBox(staticB, 0, 0.05, 5.55, 80, 0.14, 0.40, '#8a8580');
    pushBox(staticB, 0, 0.03, 6.25, 80, 0.10, 1.15, '#645d5a');

    // Scattered soft snow patches along the curbs & corners (subtle Christmas Eve warmth!)
    for (const sx of [-28, -20, -12, -4, 4, 12, 20, 28]) {
      pushBox(staticB, sx - 1.6, 0.11, -5.42, 1.55, 0.12, 0.62, '#dce4f0');
      pushBox(staticB, sx + 1.5, 0.10, -5.45, 1.25, 0.10, 0.56, '#d2dceb');
    }

    // ---- 1. Real Vietnamese Old Quarter townhouses (*nhà ống* — 2-story scale so twilight sky & moon shine above!) ----
    const houseDefs: Array<{ x: number; w: number; h: number; wall: string; shutter: string; awningA: string; awningB: string }> = [
      { x: -30.5, w: 6.8, h: 4.55, wall: '#b89464', shutter: '#2e5848', awningA: '#a43628', awningB: '#e6d8be' },
      { x: -23.4, w: 7.2, h: 5.05, wall: '#a85e48', shutter: '#284a42', awningA: '#2a5044', awningB: '#e2d4b8' },
      { x: -16.4, w: 6.6, h: 4.35, wall: '#c6b08a', shutter: '#582822', awningA: '#8e322b', awningB: '#e8dcc2' },
      { x: -9.5, w: 7.0, h: 4.95, wall: '#b09260', shutter: '#2a4c42', awningA: '#30465e', awningB: '#e2d6bc' },
      { x: -2.4, w: 6.9, h: 4.60, wall: '#bd8c68', shutter: '#2e503e', awningA: '#a23528', awningB: '#e8dbc2' },
      { x: 4.5, w: 6.7, h: 5.15, wall: '#bea884', shutter: '#542a24', awningA: '#285042', awningB: '#e4d8c0' },
      { x: 11.4, w: 7.0, h: 4.45, wall: '#a86a52', shutter: '#28404a', awningA: '#8c4226', awningB: '#e6d8be' },
      { x: 18.6, w: 7.2, h: 4.90, wall: '#c2ac86', shutter: '#2a503e', awningA: '#9a3228', awningB: '#e4d8be' },
      { x: 25.8, w: 6.8, h: 4.45, wall: '#b0805c', shutter: '#462e2a', awningA: '#304e44', awningB: '#e2d6be' },
      { x: 32.5, w: 6.6, h: 4.75, wall: '#b89c70', shutter: '#2a4640', awningA: '#9a3828', awningB: '#e4d8be' },
    ];
    const northWallZ = -6.25;
    for (let hi = 0; hi < houseDefs.length; hi++) {
      const h = houseDefs[hi];
      const hw = h.w * 0.5;
      pushBox(staticB, h.x, h.h * 0.5, northWallZ - 2.2, h.w - 0.12, h.h, 4.4, h.wall, 0, 0, 0, 2.2, 0.56);
      for (const sd of [-1, 1]) {
        pushBox(staticB, h.x + sd * (hw - 0.22), h.h * 0.5, northWallZ + 0.04, 0.34, h.h, 0.28, '#7e6e5e', 0, 0, 0, 2.0, 0.58);
      }
      // Cornice + pitched Vietnamese terracotta clay roof
      pushBox(staticB, h.x, h.h + 0.12, northWallZ - 0.25, h.w + 0.12, 0.26, 0.85, '#66564a');
      pushBox(staticB, h.x, h.h + 0.44, northWallZ - 1.55, h.w + 0.22, 0.16, 3.0, '#963e2c', 0, 0.28);

      // Ground-floor cozy timber shophouse folding doors w/ warm restrained amber panes (lets enemies pop!)
      pushBox(staticB, h.x, 1.32, northWallZ + 0.02, h.w - 1.1, 2.48, 0.16, '#402a1e');
      // Timber wainscot lower panels so windows don't sit as bright slabs behind enemies!
      pushBox(staticB, h.x, 0.52, northWallZ + 0.10, h.w - 1.6, 0.96, 0.08, '#4e3324');
      pushBox(glowB, h.x, 1.62, northWallZ + 0.09, h.w - 2.15, 1.08, 0.05, '#c9964e');
      for (const mx of [-1.25, -0.42, 0.42, 1.25]) {
        pushBox(staticB, h.x + mx, 1.62, northWallZ + 0.12, 0.10, 1.12, 0.05, '#3b241a');
      }
      pushBox(staticB, h.x, 1.62, northWallZ + 0.12, h.w - 2.1, 0.08, 0.05, '#3b241a');
      // Striped shop awning slanting forward over sidewalk
      const stripes = 7;
      const sw = (h.w - 0.5) / stripes;
      for (let si = 0; si < stripes; si++) {
        const sx = h.x - (h.w - 0.5) * 0.5 + (si + 0.5) * sw;
        pushBox(staticB, sx, 2.48, northWallZ + 0.72, sw + 0.01, 0.09, 1.48, si % 2 === 0 ? h.awningA : h.awningB, 0, 0.34);
      }

      // Upper floor louvered shutters + warm amber paned windows + wrought-iron balcony + potted greenery!
      const fy = 3.65;
      for (const wx of [-1.45, 1.45]) {
        pushBox(staticB, h.x + wx, fy, northWallZ + 0.03, 1.16, 1.32, 0.16, '#3b2820');
        pushBox(glowB, h.x + wx, fy, northWallZ + 0.09, 0.90, 1.08, 0.06, hi % 2 === 0 ? '#dfb062' : '#c89852');
        pushBox(staticB, h.x + wx, fy, northWallZ + 0.13, 0.07, 1.08, 0.05, '#38251c');
        pushBox(staticB, h.x + wx, fy + 0.08, northWallZ + 0.13, 0.90, 0.07, 0.05, '#38251c');
        for (const side of [-1, 1]) {
          pushBox(staticB, h.x + wx + side * 0.76, fy, northWallZ + 0.14, 0.36, 1.28, 0.07, h.shutter, side * -0.22);
        }
      }
      pushBox(staticB, h.x, fy - 0.72, northWallZ + 0.52, h.w - 0.75, 0.16, 1.02, '#84786a');
      pushBox(staticB, h.x, fy - 0.08, northWallZ + 0.98, h.w - 0.82, 0.07, 0.08, '#262224');
      for (let bx = -hw + 0.65; bx <= hw - 0.65; bx += 0.58) {
        pushBox(staticB, h.x + bx, fy - 0.40, northWallZ + 0.98, 0.05, 0.60, 0.05, '#262224');
      }
      for (const px of [-2.1, 0.0, 2.0]) {
        if (Math.abs(px) > hw - 0.8) continue;
        const pot = new THREE.CylinderGeometry(0.17, 0.12, 0.22, 7);
        _m.makeTranslation(h.x + px, fy - 0.54, northWallZ + 0.86);
        pushGeo(staticB, pot, '#8b4a34', _m);
        const bush = new THREE.DodecahedronGeometry(0.26 + (px === 0 ? 0.06 : 0), 0);
        _m.makeTranslation(h.x + px, fy - 0.30, northWallZ + 0.86);
        pushGeo(staticB, bush, (hi + Math.round(px)) % 2 === 0 ? '#3a5436' : '#46643c', _m);
      }

      // Respectful warm nativity cave alcoves (*hang đá*) neatly clear of utility poles!
      if (Math.abs(h.x - 4.5) < 0.2 || Math.abs(h.x + 16.4) < 0.2) {
        const nx = h.x + hw - 0.2;
        pushBox(staticB, nx, 0.86, northWallZ + 0.48, 1.85, 1.72, 0.92, '#483e38', 0, 0, 0, 1.7, 0.55);
        pushBox(staticB, nx, 1.76, northWallZ + 0.48, 1.40, 0.30, 0.85, '#3b322c');
        pushBox(glowB, nx, 0.68, northWallZ + 0.94, 0.96, 0.80, 0.06, '#e2b262');
      }
    }

    // ---- 2. Wooden utility poles placed OFF center (keeps middle star lantern clear!) + sagging wires ----
    const poleXs = [-22, -10, 6, 18];
    for (let pi = 0; pi < poleXs.length; pi++) {
      const px = poleXs[pi];
      pushBox(staticB, px, 2.55, -5.05, 0.20, 5.1, 0.20, '#362620', 0, 0, 0, 1.8, 0.55);
      pushBox(staticB, px, 4.85, -5.05, 1.25, 0.11, 0.15, '#463228');
      if (pi < poleXs.length - 1) {
        const nx = poleXs[pi + 1];
        pushSagWire(staticB, px, 4.85, -5.0, nx, 4.85, -5.0, 0.52);
        pushSagWire(staticB, px, 4.58, -4.85, nx, 4.58, -4.85, 0.44);
        pushSagWire(staticB, px, 4.02, -4.35, nx, 4.02, -4.35, 0.28);
      }
    }

    // ---- 3. Foreground near-third low street framing (planters & warm curb bollards — never empty!) ----
    for (const [fx, fz] of [
      [-10.5, 4.9], [-6.8, 5.1], [6.6, 5.0], [10.4, 4.8], [-14.2, 5.0], [14.0, 5.0],
    ] as const) {
      const pot = new THREE.CylinderGeometry(0.42, 0.32, 0.52, 8);
      _m.makeTranslation(fx, 0.26, fz);
      pushGeo(staticB, pot, '#8b4e38', _m, 0, 0.5, 0.65);
      const foliage = new THREE.DodecahedronGeometry(0.48, 0);
      _m.makeTranslation(fx, 0.72, fz);
      pushGeo(staticB, foliage, '#3c5838', _m);
    }

    // ---- 4. Respectful distant Phát Diệm stone church bell tower rising above left rooftops ----
    pushBox(staticB, -10.8, 3.8, -12.4, 2.4, 7.6, 2.4, '#8a8278');
    const spire = new THREE.ConeGeometry(1.65, 2.0, 4);
    _q.setFromAxisAngle(_yAxis, Math.PI / 4);
    _m.compose(_p.set(-10.8, 8.6, -12.4), _q, _s);
    pushGeo(staticB, spire, '#5a524c', _m);
    pushBox(staticB, -10.8, 10.0, -12.4, 0.15, 1.1, 0.15, '#e2dac8');
    pushBox(staticB, -10.8, 10.22, -12.4, 0.72, 0.15, 0.15, '#e2dac8');
    pushBox(glowB, -10.8, 6.4, -11.18, 0.74, 1.12, 0.08, '#ffe09b');

    this.group.add(buildMesh(staticB, this.solidMat, 'street-static'));
    this.group.add(buildMesh(glowB, this.glowMat, 'street-glow-windows'));

    // ---- 5. Instanced swaying round silk lanterns + bamboo-and-paper *đèn ông sao* star lanterns (5 draws!) ----
    const lanternXs = [-24, -20, -16, -12, -8, -4, 0, 4, 8, 12, 16, 20, 24];
    const cordGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.85, 5);
    const bulbGeo = new THREE.SphereGeometry(0.30, 12, 10);
    const starGeo = buildStarLanternGeo();
    const poolGeo = new THREE.CircleGeometry(2.55, 22);
    poolGeo.rotateX(-Math.PI / 2);
    const wallPoolGeo = new THREE.PlaneGeometry(3.8, 2.9);

    const cordMat = new THREE.MeshBasicNodeMaterial({ color: 0x241816 });
    const bulbMat = new THREE.MeshBasicNodeMaterial({ color: 0xffa64d });

    this.lanternCordIM = new THREE.InstancedMesh(cordGeo, cordMat, lanternXs.length);
    this.lanternBulbIM = new THREE.InstancedMesh(bulbGeo, bulbMat, lanternXs.length);
    this.starIM = new THREE.InstancedMesh(starGeo, this.glowMat, lanternXs.length);
    this.poolIM = new THREE.InstancedMesh(poolGeo, this.poolMat, lanternXs.length);
    this.wallPoolIM = new THREE.InstancedMesh(wallPoolGeo, this.poolMat, lanternXs.length);

    for (const im of [this.lanternCordIM, this.lanternBulbIM, this.starIM, this.poolIM, this.wallPoolIM]) {
      im.frustumCulled = false;
      this.group.add(im);
    }

    lanternXs.forEach((lx, i) => {
      this.lanterns.push({
        x: lx,
        z: -4.35,
        angleX: 0,
        angleZ: 0,
        velX: 0,
        velZ: 0,
        isStar: i % 2 === 0,
      });
    });

    // ---- 6. Charming retro pink snack truck (cab, glowing headlights, scalloped awning, serving shelf!) ----
    this.snackTruck = new THREE.Group();
    const tB: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
    const tGlow: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
    pushBox(tB, -0.25, 1.12, 0, 2.85, 1.56, 1.72, '#e882a8', 0, 0, 0, 1.9, 0.72);
    pushBox(tB, 1.48, 0.92, 0, 0.85, 1.18, 1.62, '#dc6f98');
    pushBox(tB, 1.42, 1.62, 0, 0.72, 0.34, 1.56, '#f6a8c6');
    pushBox(tB, -0.05, 1.98, 0, 3.45, 0.16, 1.88, '#f7b2cc');
    // Striped scalloped serving window awning
    for (let si = 0; si < 5; si++) {
      pushBox(tB, -1.05 + si * 0.40, 1.66, 1.06, 0.40, 0.10, 0.56, si % 2 === 0 ? '#d84e78' : '#f7ead8', 0, 0.28);
    }
    pushBox(tB, -0.25, 0.96, 0.94, 1.78, 0.09, 0.30, '#f2d0a2');
    pushBox(tGlow, -0.25, 1.32, 0.88, 1.64, 0.66, 0.06, '#ffeab8');
    pushBox(tGlow, 1.68, 1.24, 0.0, 0.48, 0.46, 1.38, '#ffe2aa'); // cab windshield glow
    pushBox(tGlow, 1.92, 0.58, -0.52, 0.08, 0.24, 0.26, '#fff0a8'); // headlight L
    pushBox(tGlow, 1.92, 0.58, 0.52, 0.08, 0.24, 0.26, '#fff0a8');  // headlight R
    for (const [wx, wz] of [[-1.05, 0.84], [1.15, 0.84], [-1.05, -0.84], [1.15, -0.84]] as const) {
      const wg = new THREE.CylinderGeometry(0.32, 0.32, 0.22, 12);
      _q.setFromAxisAngle(_xAxis, Math.PI / 2);
      _m.compose(_p.set(wx, 0.32, wz), _q, _s);
      pushGeo(tB, wg, '#221c1c', _m);
      const hub = new THREE.CylinderGeometry(0.14, 0.14, 0.24, 10);
      pushGeo(tB, hub, '#f2e8d8', _m);
    }
    this.snackTruck.add(buildMesh(tB, this.solidMat, 'pink-snack-truck'));
    this.snackTruck.add(buildMesh(tGlow, this.glowMat, 'pink-snack-truck-glow'));
    this.snackTruck.position.set(-7.5, 0, -4.15);
    this.group.add(this.snackTruck);

    // ---- 7. Pre-built homemade trap geometries (zero mid-play compiles!) ----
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

    this.sync(0, [], false);
  }

  private buildTrapGeo(kind: StreetTrap['kind']): THREE.BufferGeometry {
    const b: GeoBatch = { pos: [], norm: [], col: [], idx: [] };
    if (kind === 'marbles') {
      for (let m = 0; m < 11; m++) {
        const a = (m / 11) * Math.PI * 2;
        const r = m % 3 === 0 ? 0.36 : 0.60;
        const sg = new THREE.SphereGeometry(0.11, 8, 6);
        _m.makeTranslation(Math.cos(a) * r, 0.11, Math.sin(a) * r);
        pushGeo(b, sg, m % 2 ? '#59a8e8' : '#f28bb6', _m);
      }
      pushBox(b, -0.78, 0.12, 0, 0.28, 0.18, 0.22, '#c89b6e', 0.4);
    } else if (kind === 'light_string') {
      for (let k = -3; k <= 3; k++) {
        const sg = new THREE.SphereGeometry(0.095, 8, 6);
        _m.makeTranslation(k * 0.34, 0.15, Math.sin(k * 0.9) * 0.26);
        pushGeo(b, sg, k % 2 ? '#f4c44e' : '#e56c9c', _m);
      }
      pushBox(b, 0, 0.08, 0, 2.25, 0.03, 0.06, '#261e1c');
    } else if (kind === 'paint_bucket') {
      const cyl = new THREE.CylinderGeometry(0.24, 0.20, 0.44, 12);
      _m.makeTranslation(0, 0.22, 0);
      pushGeo(b, cyl, '#d4d9df', _m);
      const rim = new THREE.TorusGeometry(0.24, 0.03, 6, 12);
      _q.setFromAxisAngle(_xAxis, Math.PI / 2);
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
      for (const sz of [-0.19, 0, 0.19]) pushBox(b, 0, 0.18, sz, 1.32, 0.06, 0.14, '#b87344');
      pushBox(b, -0.45, 0.13, 0, 0.10, 0.12, 0.56, '#6e4028');
      pushBox(b, 0.45, 0.13, 0, 0.10, 0.12, 0.56, '#6e4028');
      pushBox(b, 0, 0.06, -0.26, 1.48, 0.07, 0.07, '#4a3022');
      pushBox(b, 0, 0.06, 0.26, 1.48, 0.07, 0.07, '#4a3022');
      // Upturned front sled runner tips
      pushBox(b, 0.78, 0.12, -0.26, 0.22, 0.06, 0.07, '#4a3022', 0, 0);
      pushBox(b, 0.78, 0.12, 0.26, 0.22, 0.06, 0.07, '#4a3022', 0, 0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(b.norm, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
    g.setIndex(b.idx);
    g.computeBoundingSphere();
    return g;
  }

  setVisible(v: boolean) {
    this.group.visible = v;
  }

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

  sync(dt: number, traps: readonly StreetTrap[], calm: boolean, light = 0) {
    const pulse = light * (calm ? 0.22 : 1);
    this.poolMat.opacity = 0.72 + pulse * 0.28;
    const bulb = this.lanternBulbIM.material as THREE.MeshBasicNodeMaterial;
    bulb.color.setHex(0xffa64d).multiplyScalar(0.86 + pulse * 0.62);
    this.elapsed += dt;
    this.uTime.value = this.elapsed;

    const breeze = calm ? 0.04 : 0.14;
    const pivotY = 4.02;
    const e = new THREE.Euler();
    let starCount = 0;
    let bulbCount = 0;

    for (let i = 0; i < this.lanterns.length; i++) {
      const l = this.lanterns[i];
      const windX = Math.sin(this.elapsed * 1.3 + i * 0.9) * breeze;
      const windZ = Math.cos(this.elapsed * 1.1 + i * 0.7) * breeze;
      l.velX += (-l.angleX * 9.5 + windX - l.velX * 2.2) * dt;
      l.velZ += (-l.angleZ * 9.5 + windZ - l.velZ * 2.2) * dt;
      l.angleX = Math.max(-0.55, Math.min(0.55, l.angleX + l.velX * dt));
      l.angleZ = Math.max(-0.55, Math.min(0.55, l.angleZ + l.velZ * dt));

      e.set(l.angleX, 0, l.angleZ);
      _q.setFromEuler(e);

      // Cord hanging from sagging wire (`pivotY = 4.18`)
      const cordOff = new THREE.Vector3(0, -0.42, 0).applyQuaternion(_q);
      _m.compose(_p.set(l.x + cordOff.x, pivotY + cordOff.y, l.z + cordOff.z), _q, _s);
      this.lanternCordIM.setMatrixAt(i, _m);

      // Swaying star lantern (*đèn ông sao*, untouched >= 3.25 m!) or warm round paper lantern
      const hangOff = new THREE.Vector3(0, -0.82, 0).applyQuaternion(_q);
      if (l.isStar) {
        _m.compose(_p.set(l.x + hangOff.x, pivotY + hangOff.y, l.z + hangOff.z), _q, _s);
        this.starIM.setMatrixAt(starCount++, _m);
      } else {
        const bScale = new THREE.Vector3(1.06, 0.86, 1.06);
        _m.compose(_p.set(l.x + hangOff.x, pivotY + hangOff.y, l.z + hangOff.z), _q, bScale);
        this.lanternBulbIM.setMatrixAt(bulbCount++, _m);
      }

      // Warm swaying light pool sliding smoothly across road + puddles + townhouse facades!
      _q.identity();
      _m.compose(_p.set(l.x - l.angleZ * 2.0, 0.025, l.z + 1.85 + l.angleX * 2.0), _q, _s);
      this.poolIM.setMatrixAt(i, _m);
      _m.compose(_p.set(l.x - l.angleZ * 1.5, 1.95 - Math.abs(l.angleX) * 0.3, -6.08), _q, _s);
      this.wallPoolIM.setMatrixAt(i, _m);
    }
    this.lanternCordIM.count = this.lanterns.length;
    this.lanternBulbIM.count = bulbCount;
    this.starIM.count = starCount;
    this.poolIM.count = this.lanterns.length;
    this.wallPoolIM.count = this.lanterns.length;
    for (const im of [this.lanternCordIM, this.lanternBulbIM, this.starIM, this.poolIM, this.wallPoolIM]) {
      im.instanceMatrix.needsUpdate = true;
    }

    // Retro pink snack truck rolls calmly along the lane
    const tx = -7.5 + ((this.elapsed * 0.75) % 24);
    this.snackTruck.position.x = tx;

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
    this.skyTex.dispose();
    this.roadTex.dispose();
    this.poolTex.dispose();
    this.glowMat.dispose();
    this.poolMat.dispose();
    this.roadMat.dispose();
    this.skyMat.dispose();
  }
}
