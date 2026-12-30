/**
 * Standalone Vietnamese lacquer (sơn mài) pond & room-piece visuals (`src/lacquer/pond.ts`).
 * ZERO imports from `../rules` or game logic — accepts plain `LacquerPieceSpec[]` data so this entire
 * folder can move straight into Fresnel Engine (`src/`) as a reusable artistic effect package later.
 *
 * Job 225 · Level 1 (`water_puppet_stage`) overhaul matched to `docs/art/stage-a.jpg`:
 *  - All static architecture & flora merged by material with soft baked vertex shade (AO).
 *  - Layered sky w/ moon halo, distant misty treeline & drifting eggshell clouds (no flat wall/stripe).
 *  - Sculpted 3-bay thủy đình pavilion w/ raised terracotta tile ribs, ridge beam & flared eaves.
 *  - Detailed Phát Diệm stone church (arched door/windows, buttresses, belfry + bell) on a mossy islet.
 *  - Gnarled overhanging trees, layered banana plants, mossy shoreline shrubs & wispy reeds.
 *  - Near-third framing: notched lily pads + 3D pale-ivory water-lily blooms & buds (center stays calm!).
 *  - Sculpted floating paper oil-lamp blossoms with concentric golden ripples.
 *  - Merged draws + instanced prop pools keep 18-trouble fights comfortably below 90 draws & 60 fps.
 */
import * as T from 'three/webgpu';
import { abs, color, cos, float, mix, positionWorld, sin, smoothstep, texture, uniform, uv, vec2 } from 'three/tsl';
import { createLacquerArrival } from './arrival';
import {
  createCloudTexture,
  createDarkCurbTexture,
  createEggshellTexture,
  createFoliageAtlasTexture,
  createGoldLeafTexture,
  createMoonPathTexture,
  createOtherRoomFloorTexture,
  createPavilionBambooTexture,
  createReflectionTexture,
  createRoofTileTexture,
  createShoreBankTexture,
  createSkyTexture,
} from './textures';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;

export interface LacquerPieceSpec {
  kind: string;
  x: number;
  z: number;
  w: number;
  h: number;
  rot?: number;
}

export interface LacquerEnv {
  readonly group: T.Group;
  readonly materialCount: number;
  readonly waterMat: T.MeshBasicNodeMaterial;
  setReveal(t01: number): void;
  setPondVisible(visible: boolean): void;
  setRoomSize(halfW: number, halfH: number): void;
  setProps(props: readonly LacquerPieceSpec[], pondVisible: boolean): void;
  update(time: number, camX: number, camera?: T.Camera, light?: number, drum?: number): void;
  dispose(): void;
}

const MAX_PIECE_BLOCKS = 12;
const MAX_PIECE_STONES = 12;
const MAX_PIECE_REEDS = 12;
const MAX_PIECE_TREES = 4;
const MAX_PIECE_FIRES = 6;
const MAX_PIECE_LILIES = 10;

// ---- Local pure-geometry batching & baked vertex AO helpers (zero external deps) ----

function setWhiteColor(geo: T.BufferGeometry): T.BufferGeometry {
  const n = geo.attributes.position.count;
  const cols = new Float32Array(n * 3);
  cols.fill(1);
  geo.setAttribute('color', new T.BufferAttribute(cols, 3));
  return geo;
}

function makeGeo(
  src: T.BufferGeometry,
  m: T.Matrix4,
  opts?: {
    tint?: [number, number, number];
    aoBottomY?: number;
    aoTopY?: number;
    aoBottom?: number;
    aoTop?: number;
    uvRect?: [number, number, number, number];
  },
): T.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src.clone();
  g.applyMatrix4(m);
  if (!g.attributes.normal) g.computeVertexNormals();
  const pos = g.attributes.position;
  const n = pos.count;
  if (!g.attributes.uv) {
    g.setAttribute('uv', new T.BufferAttribute(new Float32Array(n * 2), 2));
  } else if (opts?.uvRect) {
    const [u0, v0, u1, v1] = opts.uvRect;
    const uvs = g.attributes.uv;
    for (let i = 0; i < n; i++) {
      uvs.setXY(i, u0 + uvs.getX(i) * (u1 - u0), v0 + uvs.getY(i) * (v1 - v0));
    }
  }
  const cols = new Float32Array(n * 3);
  const tr = opts?.tint?.[0] ?? 1;
  const tg = opts?.tint?.[1] ?? 1;
  const tb = opts?.tint?.[2] ?? 1;
  const hasAO = opts?.aoBottomY !== undefined && opts?.aoTopY !== undefined;
  const y0 = opts?.aoBottomY ?? 0;
  const span = Math.max(0.001, (opts?.aoTopY ?? 1) - y0);
  const a0 = opts?.aoBottom ?? 0.62;
  const a1 = opts?.aoTop ?? 1.0;
  for (let i = 0; i < n; i++) {
    const shade = hasAO ? a0 + (a1 - a0) * Math.max(0, Math.min(1, (pos.getY(i) - y0) / span)) : 1;
    cols[i * 3] = tr * shade;
    cols[i * 3 + 1] = tg * shade;
    cols[i * 3 + 2] = tb * shade;
  }
  g.setAttribute('color', new T.BufferAttribute(cols, 3));
  return g;
}

function mergeGeos(geos: T.BufferGeometry[]): T.BufferGeometry {
  let total = 0;
  for (const g of geos) total += g.attributes.position.count;
  const pos = new Float32Array(total * 3);
  const nrm = new Float32Array(total * 3);
  const uvArr = new Float32Array(total * 2);
  const col = new Float32Array(total * 3);
  let off = 0;
  for (const g of geos) {
    const count = g.attributes.position.count;
    pos.set(g.attributes.position.array as Float32Array, off * 3);
    nrm.set(g.attributes.normal.array as Float32Array, off * 3);
    uvArr.set(g.attributes.uv.array as Float32Array, off * 2);
    col.set(g.attributes.color.array as Float32Array, off * 3);
    off += count;
    g.dispose();
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.BufferAttribute(pos, 3));
  out.setAttribute('normal', new T.BufferAttribute(nrm, 3));
  out.setAttribute('uv', new T.BufferAttribute(uvArr, 2));
  out.setAttribute('color', new T.BufferAttribute(col, 3));
  out.computeBoundingSphere();
  return out;
}

const _m4 = new T.Matrix4();
const _q = new T.Quaternion();
const _e = new T.Euler();
const _p = new T.Vector3();
const _s = new T.Vector3();

function matTRS(x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1): T.Matrix4 {
  _e.set(rx, ry, rz);
  _q.setFromEuler(_e);
  _p.set(x, y, z);
  _s.set(sx, sy, sz);
  return _m4.compose(_p, _q, _s).clone();
}

function addCurvedLimb(
  out: T.BufferGeometry[],
  pts: Array<[number, number, number]>,
  rStart: number,
  rEnd: number,
  radialSegs = 6,
) {
  const up = new T.Vector3(0, 1, 0);
  for (let i = 0; i < pts.length - 1; i++) {
    const t0 = i / (pts.length - 1);
    const t1 = (i + 1) / (pts.length - 1);
    const a = new T.Vector3(...pts[i]);
    const b = new T.Vector3(...pts[i + 1]);
    const dir = b.clone().sub(a);
    const len = dir.length();
    if (len < 0.01) continue;
    const mid = a.clone().add(b).multiplyScalar(0.5);
    const r0 = rStart + (rEnd - rStart) * t0;
    const r1 = rStart + (rEnd - rStart) * t1;
    const seg = new T.CylinderGeometry(r1, r0, len * 1.06, radialSegs, 1);
    const q = new T.Quaternion().setFromUnitVectors(up, dir.normalize());
    const m = new T.Matrix4().compose(mid, q, new T.Vector3(1, 1, 1));
    out.push(makeGeo(seg, m, { aoBottomY: 0, aoTopY: 4.5, aoBottom: 0.56, aoTop: 1.0 }));
    seg.dispose();
  }
}

/** Gently cupped notched lily pad geometry with baked center-to-rim olive gradient. */
function pushNotchedPad(out: T.BufferGeometry[], cx: number, cz: number, radius: number, rot: number) {
  const segs = 14;
  const g = new T.CircleGeometry(radius, segs, 0.22, Math.PI * 1.84);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vz = pos.getZ(i);
    const r = Math.hypot(vx, vz) / Math.max(0.01, radius);
    pos.setY(i, r * r * 0.025);
  }
  const ni = g.index ? g.toNonIndexed() : g.clone();
  g.dispose();
  ni.rotateY(rot);
  ni.translate(cx, 0.015, cz);
  ni.computeVertexNormals();
  const p2 = ni.attributes.position;
  const n = p2.count;
  const cols = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const r = Math.min(1, Math.hypot(p2.getX(i) - cx, p2.getZ(i) - cz) / Math.max(0.01, radius));
    // Deep olive-lacquer core warming to muted aged sage-olive rim (exact stage-a.jpg palette!)
    cols[i * 3] = 0.032 + r * 0.044;
    cols[i * 3 + 1] = 0.044 + r * 0.056;
    cols[i * 3 + 2] = 0.020 + r * 0.024;
  }
  ni.setAttribute('color', new T.BufferAttribute(cols, 3));
  out.push(ni);
}

/** 3D pale-ivory blooming water lily (or closed bud) on a slender curved stem (stage-a.jpg corners!). */
function pushWaterLily(out: T.BufferGeometry[], cx: number, cz: number, scale: number, open: boolean) {
  const stemH = (open ? 0.24 : 0.44) * scale;
  const stem = new T.CylinderGeometry(0.022 * scale, 0.032 * scale, stemH, 5);
  out.push(makeGeo(stem, matTRS(cx, stemH * 0.5, cz, 0, 0, open ? 0.08 : -0.10), { tint: [0.07, 0.09, 0.04] }));
  stem.dispose();

  const petalBase = new T.ConeGeometry(0.075 * scale, 0.24 * scale, 4);
  petalBase.scale(1.0, 1.0, 0.34);
  petalBase.translate(0, 0.12 * scale, 0);

  if (open) {
    // Outer ring (7 spread pale-ivory petals matching stage-a.jpg!)
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const m = matTRS(cx, stemH - 0.02 * scale, cz, 0, a, 0).multiply(matTRS(0, 0, 0.04 * scale, 1.06, 0, 0));
      out.push(makeGeo(petalBase, m, { tint: [0.58, 0.52, 0.38] }));
    }
    // Inner ring (6 cupped warm ivory petals)
    for (let i = 0; i < 6; i++) {
      const a = ((i + 0.5) / 6) * Math.PI * 2;
      const m = matTRS(cx, stemH, cz, 0, a, 0).multiply(matTRS(0, 0, 0.025 * scale, 0.62, 0, 0, 0.82, 0.86, 0.82));
      out.push(makeGeo(petalBase, m, { tint: [0.78, 0.72, 0.56] }));
    }
    // Warm golden stamen center
    const core = new T.SphereGeometry(0.055 * scale, 7, 5);
    out.push(makeGeo(core, matTRS(cx, stemH + 0.04 * scale, cz, 0, 0, 0, 1.0, 0.65, 1.0), { tint: [0.80, 0.56, 0.14] }));
    core.dispose();
  } else {
    // Closed upright pointed bud (warm ivory tip, sage base)
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const m = matTRS(cx, stemH - 0.04 * scale, cz, 0, a, -0.05).multiply(matTRS(0, 0, 0.01 * scale, 0.22, 0, 0, 0.85, 0.95, 0.85));
      out.push(makeGeo(petalBase, m, { tint: [0.66, 0.59, 0.44] }));
    }
  }
  petalBase.dispose();
}

/** Curved horizontal/tilted foliage spray plane (breaks flat billboard look!). */
function makeArchedCard(w: number, h: number, bend: number): T.BufferGeometry {
  const g = new T.PlaneGeometry(w, h, 3, 2);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i) / Math.max(0.01, w * 0.5);
    const y = pos.getY(i) / Math.max(0.01, h * 0.5);
    pos.setZ(i, -(x * x * 0.65 + Math.max(0, y) * 0.35) * bend);
  }
  g.computeVertexNormals();
  return g;
}

/** Small folded paper boat (*thuyền giấy*) carrying a warm candle light (no temple/lotus lamp motif). */
function pushPaperBoat(out: T.BufferGeometry[], x: number, z: number, rot = 0.25) {
  const bM = matTRS(x, 0.01, z, 0, rot, 0);
  const addB = (g: T.BufferGeometry, lx: number, ly: number, lz: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, tint?: [number, number, number]) => {
    out.push(makeGeo(g, bM.clone().multiply(matTRS(lx, ly, lz, rx, ry, rz, sx, sy, sz)), { tint }));
    g.dispose();
  };
  // Tapered folded paper hull (keel + flared angled sides + pointed bow & stern!)
  addB(new T.BoxGeometry(0.46, 0.05, 0.19), 0, 0.025, 0, 0, 0, 0, 1, 1, 1, [0.76, 0.69, 0.56]);
  for (const side of [-1, 1]) {
    addB(new T.BoxGeometry(0.48, 0.12, 0.026), 0, 0.085, side * 0.105, side * 0.34, 0, 0, 1, 1, 1, [0.92, 0.86, 0.72]);
  }
  // Pointed triangular bow & stern peaks
  for (const end of [-1, 1]) {
    const prow = new T.ConeGeometry(0.11, 0.24, 4);
    addB(prow, end * 0.27, 0.11, 0, 0, 0, end * -1.16, 0.75, 1.0, 0.88, [0.89, 0.83, 0.68]);
  }
  // Central folded triangular paper sail/cabin crease
  const peak = new T.ConeGeometry(0.115, 0.20, 4);
  addB(peak, 0, 0.145, 0, 0, Math.PI / 4, 0, 1.0, 1.0, 0.56, [0.96, 0.90, 0.76]);
  // Tiny warm glowing candle sitting softly inside the boat
  const candle = new T.CylinderGeometry(0.032, 0.034, 0.085, 6);
  addB(candle, 0.02, 0.09, 0.05, 0, 0, 0, 1, 1, 1, [0.96, 0.84, 0.54]);
  const flame = new T.ConeGeometry(0.042, 0.14, 6);
  addB(flame, 0.02, 0.185, 0.05, 0, 0, 0, 1, 1, 1, [1.0, 0.92, 0.64]);
}

export function buildLacquerPond(initialHalfW = 22, initialHalfH = 14): LacquerEnv {
  const group = new T.Group();
  const pondGroup = new T.Group();
  const propsGroup = new T.Group();
  propsGroup.name = 'mo-piece-props';
  group.add(pondGroup, propsGroup);

  const skyTex = createSkyTexture();
  const eggshellTex = createEggshellTexture();
  const goldTex = createGoldLeafTexture();
  const moonPathTex = createMoonPathTexture();
  const cloudTex = createCloudTexture();
  const foliageTex = createFoliageAtlasTexture();
  const curbTex = createDarkCurbTexture();
  const bambooTex = createPavilionBambooTexture();
  const tileTex = createRoofTileTexture();
  const reflTex = createReflectionTexture();
  const shoreBankTex = createShoreBankTexture();
  const otherFloorTex = createOtherRoomFloorTexture();

  const uTime: N = uniform(0);
  const lamp: N = uniform(0);
  const ring: N = uniform(0);
  const uCamX: N = uniform(0);
  const arrival = createLacquerArrival(1.0, Math.hypot(initialHalfW, initialHalfH) + 2.5);

  // Floating oil-lamp positions (visible in wide shot AND key gameplay mid-sides!)
  const floatLanterns: Array<[number, number]> = [
    [-9.2, -5.2],
    [-4.8, 1.8],
    [2.8, -7.8],
    [5.8, -1.6],
    [3.8, 2.5],
  ];
  const fireCoords: Array<[number, number]> = [
    [-12.5, -5.0], [-9.2, 6.2], [11.8, -7.8], [9.6, 6.8],
  ];

  // ---- 16 shared materials (unchanged material budget!) ----
  const waterMat = new T.MeshBasicNodeMaterial();
  const q: N = uv();
  const wp: N = positionWorld;
  const { revealGold, revealColor, arrivalGoldRim } = arrival.sample(wp);

  const waveA: N = sin(wp.z.mul(1.75).add(uTime.mul(0.95)).add(wp.x.mul(0.30))).mul(0.014);
  const waveB: N = cos(wp.x.mul(1.22).sub(uTime.mul(0.78)).add(wp.z.mul(0.40))).mul(0.013);
  const goldSample: N = texture(goldTex, q.mul(vec2(5.2, 4.0)).add(vec2(waveA, waveB))).rgb;

  // Calm mid-toned olive-jade lacquer water: Ella's pink/blue & trouble silhouettes read first!
  const edgeFade: N = smoothstep(0.62, 1.0, abs(q.x.sub(0.5)).mul(2.0).max(abs(q.y.sub(0.5)).mul(2.0)));
  const frontDark: N = smoothstep(0.04, 0.84, q.y);
  const brushA: N = sin(wp.z.mul(3.9).add(sin(wp.x.mul(0.52)).mul(2.0))).mul(0.5).add(0.5);
  const brushB: N = cos(wp.z.mul(9.2).sub(wp.x.mul(0.85)).add(uTime.mul(0.16))).mul(0.5).add(0.5);
  const brushMask: N = brushA.mul(0.56).add(brushB.mul(0.44));
  const jadeDeep: N = mix(color(0x131d15), color(0x283a2b), frontDark);
  const jadeLit: N = mix(color(0x1b291e), color(0x364a38), frontDark);
  // Subtle contact shade right along the far north shoreline (soft baked AO look)
  const northAO: N = smoothstep(0.88, 1.0, q.y);
  const jade: N = mix(
    mix(mix(jadeDeep, jadeLit, brushMask.mul(0.60)), color(0x0d140e), edgeFade.mul(0.78)),
    color(0x0c120d),
    northAO.mul(0.55),
  );

  // Very subtle lacquer gold-dust polish flecks (never confetti streaks!)
  const fleckCell: N = sin(wp.x.mul(19.3).add(sin(wp.z.mul(14.7)).mul(5.2))).mul(cos(wp.z.mul(17.1).sub(wp.x.mul(8.9))));
  const goldDust: N = smoothstep(0.978, 0.998, fleckCell).mul(0.045);

  // Warm eggshell-ivory broken-stroke moon path straight beneath the moon
  const mpCenter: N = float(0.635).add(uCamX.mul(0.008));
  const mpU1: N = q.x.sub(mpCenter).mul(1.85).add(0.5).add(sin(wp.z.mul(1.35).add(uTime.mul(0.40))).mul(0.007));
  const mpV1: N = q.y;
  const mpU2: N = q.x.sub(mpCenter).mul(2.25).add(0.5).add(cos(wp.z.mul(2.3).sub(uTime.mul(0.28))).mul(0.008));
  const mpV2: N = q.y.sub(uTime.mul(0.005)).mod(1.0);
  const mp1: N = texture(moonPathTex, vec2(mpU1, mpV1));
  const mp2: N = texture(moonPathTex, vec2(mpU2, mpV2));
  const moonStrokes: N = mp1.rgb.mul(mp1.a).add(mp2.rgb.mul(mp2.a).mul(0.30)).mul(0.96);

  let fireGlow: N = float(0);
  for (const [fx, fz] of fireCoords) {
    const fd: N = wp.xz.sub(vec2(fx, fz)).mul(vec2(2.6, 0.85)).length();
    fireGlow = fireGlow.add(smoothstep(1.2, 0.0, fd).mul(0.28));
  }
  // Soft candlelit halos & faint ripples around floating paper boats (~1/3 previous brightness!)
  for (let i = 0; i < floatLanterns.length; i++) {
    const [lx, lz] = floatLanterns[i];
    const phase = i * 0.42;
    const ld: N = wp.xz.sub(vec2(lx, lz)).length();
    const lGlow: N = smoothstep(1.85, 0.0, ld).mul(0.12);
    const r1: N = smoothstep(0.042, 0.0, abs(ld.sub(0.54).add(ring.mul(0.24)).sub(sin(uTime.mul(0.75).add(phase)).mul(0.04)))).mul(0.10);
    const r2: N = smoothstep(0.036, 0.0, abs(ld.sub(0.98).add(ring.mul(0.36)).sub(cos(uTime.mul(0.62).add(phase)).mul(0.05)))).mul(0.06);
    fireGlow = fireGlow.add(lGlow).add(r1).add(r2);
  }

  // Warm interior light from the puppet house spilling gently across rippled jade right below the bays
  const pavGlowX: N = smoothstep(3.8, 0.5, abs(wp.x.add(3.4)));
  const pavGlowZ: N = smoothstep(0.70, 0.99, q.y).mul(smoothstep(1.0, 0.85, q.y));
  const pavRip: N = sin(wp.z.mul(14.0).add(uTime.mul(1.1)).add(sin(wp.x.mul(1.8)).mul(1.1))).mul(0.5).add(0.5);
  const pavWarmLight: N = pavGlowX.mul(pavGlowZ).mul(pavRip.mul(0.42).add(0.58)).mul(0.30);

  // Soft drifting moonlit mist veil smoothing the far shoreline into the sky (no hard stripe!)
  const mistBand: N = smoothstep(0.62, 0.99, q.y);
  const mistWisp: N = sin(wp.x.mul(0.22).add(uTime.mul(0.14))).mul(cos(wp.z.mul(0.30).sub(uTime.mul(0.09)))).mul(0.5).add(0.5);
  const mistAmt: N = mistBand.mul(mistWisp.mul(0.45).add(0.55)).mul(0.28);

  const lacquerBase: N = mix(
    jade
      .add(color(0xd8b058).mul(goldDust))
      .add(moonStrokes)
      .add(color(0xe3b454).mul(fireGlow).mul(lamp.mul(0.85).add(1)))
      .add(color(0xe89a46).mul(pavWarmLight)),
    color(0x4f5a50),
    mistAmt,
  );
  waterMat.colorNode = mix(
    color(0x0c0806),
    mix(goldSample.mul(0.72), lacquerBase, revealColor),
    revealGold,
  ).add(goldSample.mul(arrivalGoldRim.mul(0.88)));

  const otherFloorMat = new T.MeshBasicNodeMaterial();
  otherFloorMat.colorNode = texture(otherFloorTex, uv()).rgb;

  const skyMat = new T.MeshBasicNodeMaterial();
  skyMat.colorNode = texture(skyTex, uv()).rgb;

  const moonMat = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  const mDist: N = uv().sub(vec2(0.5, 0.5)).length();
  moonMat.colorNode = texture(eggshellTex, uv().mul(1.18)).rgb.mul(color(0xfbf2d8));
  moonMat.opacityNode = smoothstep(0.495, 0.468, mDist);

  const cloudMat = new T.MeshBasicNodeMaterial({ transparent: true, opacity: 0.92, depthWrite: false });
  const cSample: N = texture(cloudTex, uv());
  cloudMat.colorNode = cSample.rgb;
  cloudMat.opacityNode = cSample.a.mul(0.90);

  const rimMat = new T.MeshStandardNodeMaterial({ color: 0xffffff, roughness: 0.56, metalness: 0.16, vertexColors: true });
  rimMat.colorNode = texture(curbTex, uv()).rgb;

  const pavBambooMat = new T.MeshStandardNodeMaterial({ color: 0xffffff, roughness: 0.72, vertexColors: true });
  pavBambooMat.colorNode = texture(bambooTex, uv()).rgb;

  const pavRedMat = new T.MeshStandardNodeMaterial({ color: 0x9b3724, roughness: 0.44, metalness: 0.08, vertexColors: true });

  const roofTileMat = new T.MeshStandardNodeMaterial({ color: 0xffffff, roughness: 0.56, vertexColors: true });
  roofTileMat.colorNode = texture(tileTex, uv()).rgb;

  const stoneMat = new T.MeshStandardNodeMaterial({ color: 0xffffff, roughness: 0.72, vertexColors: true });
  stoneMat.colorNode = texture(eggshellTex, uv().mul(2.1)).rgb.mul(color(0xd0c6b2));

  const darkWoodMat = new T.MeshStandardNodeMaterial({ color: 0x261c14, roughness: 0.76, vertexColors: true });

  const foliageMat = new T.MeshBasicNodeMaterial({ transparent: true, alphaTest: 0.10, side: T.DoubleSide, depthWrite: false });
  const fSample: N = texture(foliageTex, uv());
  foliageMat.colorNode = fSample.rgb;
  foliageMat.opacityNode = fSample.a;

  // Shared vertex-colored pad/water-lily material matched to waterMat's lacquer exposure (zero light washout!)
  const padMat = new T.MeshBasicNodeMaterial({ color: 0xffffff, side: T.DoubleSide, vertexColors: true });

  const shoreBankMat = new T.MeshStandardNodeMaterial({ color: 0xffffff, roughness: 0.88, vertexColors: true });
  shoreBankMat.colorNode = texture(shoreBankTex, uv()).rgb;

  const flameMat = new T.MeshBasicNodeMaterial({ color: 0xffffff, transparent: true, opacity: 0.96, depthWrite: false, vertexColors: true });

  const reflMat = new T.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide });
  const rRip: N = sin(wp.z.mul(13.0).add(uTime.mul(1.4))).mul(0.011);
  const rLine: N = smoothstep(0.04, 0.52, sin(wp.z.mul(19.0).add(sin(wp.x.mul(2.0)).mul(1.6)).sub(uTime.mul(1.05))).mul(0.5).add(0.5));
  const rSample: N = texture(reflTex, vec2(uv().x.add(rRip), uv().y));
  reflMat.colorNode = rSample.rgb.mul(1.22);
  reflMat.opacityNode = rSample.a.mul(rLine.mul(0.45).add(0.55)).mul(0.98);

  // ---- Non-pond fallback floor ----
  const otherFloor = new T.Mesh(new T.PlaneGeometry(1, 1), otherFloorMat);
  otherFloor.rotation.x = -Math.PI / 2;
  otherFloor.position.y = -0.025;
  otherFloor.visible = false;
  group.add(otherFloor);

  // ---- Pond surface ----
  const pond = new T.Mesh(new T.PlaneGeometry(1, 1), waterMat);
  pond.rotation.x = -Math.PI / 2;
  pond.position.y = -0.025;
  pondGroup.add(pond);

  // ---- Sky backdrop + round eggshell moon + 5 instanced drifting clouds (3 draws total!) ----
  const skyBackdrop = new T.Mesh(new T.PlaneGeometry(116, 30), skyMat);
  pondGroup.add(skyBackdrop);

  const moon = new T.Mesh(new T.PlaneGeometry(3.2, 3.2), moonMat);
  pondGroup.add(moon);

  const cloudIM = new T.InstancedMesh(new T.PlaneGeometry(1, 1), cloudMat, 5);
  cloudIM.frustumCulled = false;
  pondGroup.add(cloudIM);
  const cloudDefs: Array<{ x: number; y: number; z: number; w: number; h: number; spd: number; amp: number }> = [];

  // Container for merged static room meshes (rebuilt ONLY on room-size change, 0 runtime allocations!)
  const staticGroup = new T.Group();
  pondGroup.add(staticGroup);
  let staticGeos: T.BufferGeometry[] = [];
  const clearStatic = () => {
    while (staticGroup.children.length > 0) staticGroup.remove(staticGroup.children[0]);
    for (const g of staticGeos) g.dispose();
    staticGeos = [];
  };

  // ---- Instanced prop pools for dynamic room pieces (ZERO per-piece meshes / compiles!) ----
  const tmpM = new T.Object3D();
  const pieceBlockGeo = setWhiteColor(new T.BoxGeometry(1, 1, 1));
  const pieceBlocksWoodIM = new T.InstancedMesh(pieceBlockGeo, darkWoodMat, MAX_PIECE_BLOCKS);
  const pieceBlocksRimIM = new T.InstancedMesh(pieceBlockGeo, rimMat, MAX_PIECE_BLOCKS);
  const pieceBlocksRedIM = new T.InstancedMesh(pieceBlockGeo, pavRedMat, MAX_PIECE_BLOCKS);
  const pieceStoneGeo = setWhiteColor(new T.CylinderGeometry(0.5, 0.56, 0.14, 8));
  const pieceStonesIM = new T.InstancedMesh(pieceStoneGeo, stoneMat, MAX_PIECE_STONES);

  const reedQuadGeo = makeArchedCard(1, 1, 0.12);
  const rqUv = reedQuadGeo.attributes.uv;
  for (let i = 0; i < rqUv.count; i++) {
    rqUv.setXY(i, 0.5 + rqUv.getX(i) * 0.5, rqUv.getY(i) * 0.5);
  }
  const pieceReedsIM = new T.InstancedMesh(reedQuadGeo, foliageMat, MAX_PIECE_REEDS);

  const pieceTreeCrownGeo = makeArchedCard(4.6, 2.9, 0.35);
  const ptUv = pieceTreeCrownGeo.attributes.uv;
  for (let i = 0; i < ptUv.count; i++) {
    ptUv.setXY(i, ptUv.getX(i) * 0.5, 0.5 + ptUv.getY(i) * 0.5);
  }
  const pieceTreeTrunkGeo = setWhiteColor(new T.CylinderGeometry(0.08, 0.20, 2.7, 6));
  const pieceTreesCrownIM = new T.InstancedMesh(pieceTreeCrownGeo, foliageMat, MAX_PIECE_TREES);
  const pieceTreesTrunkIM = new T.InstancedMesh(pieceTreeTrunkGeo, darkWoodMat, MAX_PIECE_TREES);

  const pieceFireGeo = setWhiteColor(new T.ConeGeometry(0.11, 0.32, 9));
  const pieceFiresIM = new T.InstancedMesh(pieceFireGeo, flameMat, MAX_PIECE_FIRES);
  const pieceLilyGeo = setWhiteColor(new T.CircleGeometry(0.56, 14, 0.20, Math.PI * 1.85));
  pieceLilyGeo.rotateX(-Math.PI / 2);
  const pieceLiliesIM = new T.InstancedMesh(pieceLilyGeo, padMat, MAX_PIECE_LILIES);

  for (const im of [
    pieceBlocksWoodIM, pieceBlocksRimIM, pieceBlocksRedIM, pieceStonesIM,
    pieceReedsIM, pieceTreesCrownIM, pieceTreesTrunkIM, pieceFiresIM, pieceLiliesIM,
  ]) {
    im.count = 0;
    im.visible = false;
    im.frustumCulled = false;
    propsGroup.add(im);
  }

  let curHalfW = -1;
  let curHalfH = -1;

  function buildStaticPondWorld(hw: number, hh: number) {
    clearStatic();
    const isWide = hw > 15;
    const pavX = isWide ? -3.4 : -1.8;
    const chX = isWide ? 8.9 : 7.0;
    const chZ = -hh - 5.8;

    const rimParts: T.BufferGeometry[] = [];
    const bambooParts: T.BufferGeometry[] = [];
    const redParts: T.BufferGeometry[] = [];
    const roofParts: T.BufferGeometry[] = [];
    const stoneParts: T.BufferGeometry[] = [];
    const woodParts: T.BufferGeometry[] = [];
    const bankParts: T.BufferGeometry[] = [];
    const foliageParts: T.BufferGeometry[] = [];
    const reflParts: T.BufferGeometry[] = [];
    const padParts: T.BufferGeometry[] = [];
    const flameParts: T.BufferGeometry[] = [];

    const unitBox = new T.BoxGeometry(1, 1, 1);
    const unitPlane = new T.PlaneGeometry(1, 1);

    // 1. Gold-flecked stone pond curb framing all 4 edges (bevelled upper lip + baked bottom AO)
    const curbW = 0.56;
    const curbDefs: Array<[number, number, number, number]> = [
      [0, -hh - curbW * 0.5, hw * 2 + curbW * 2, curbW],
      [0, hh + curbW * 0.5, hw * 2 + curbW * 2, curbW],
      [-hw - curbW * 0.5, 0, curbW, hh * 2],
      [hw + curbW * 0.5, 0, curbW, hh * 2],
    ];
    for (const [cx, cz, sx, sz] of curbDefs) {
      rimParts.push(makeGeo(unitBox, matTRS(cx, 0.08, cz, 0, 0, 0, sx, 0.30, sz), { aoBottomY: -0.08, aoTopY: 0.24, aoBottom: 0.55, aoTop: 1.0 }));
      rimParts.push(makeGeo(unitBox, matTRS(cx, 0.24, cz, 0, 0, 0, sx + 0.06, 0.05, sz + 0.06), { tint: [1.05, 0.98, 0.88] }));
    }

    // 2. Thủy đình water puppet pavilion (3 bamboo bays, carved fascia, ridge beam, tile ribs, flared eaves!)
    const bayW = 2.12;
    const pavH = 2.02;
    const pz = -hh - 0.52;
    // Recessed bamboo bays + dark interior backing strip for depth
    for (const bx of [-bayW, 0, bayW]) {
      bambooParts.push(makeGeo(unitPlane, matTRS(pavX + bx, pavH * 0.5 + 0.12, pz + 0.01, 0, 0, 0, bayW - 0.16, pavH - 0.08, 1), { aoBottomY: 0.0, aoTopY: pavH, aoBottom: 0.78, aoTop: 0.96 }));
    }
    woodParts.push(makeGeo(unitBox, matTRS(pavX, pavH * 0.5 + 0.10, pz - 0.06, 0, 0, 0, bayW * 3 + 0.35, pavH + 0.08, 0.12), { aoBottomY: 0, aoTopY: pavH, aoBottom: 0.48, aoTop: 0.85 }));
    // 4 vermilion pillars w/ base plinths + lower sill + upper lintel beam + eave brackets
    for (const px of [-bayW * 1.5, -bayW * 0.5, bayW * 0.5, bayW * 1.5]) {
      redParts.push(makeGeo(unitBox, matTRS(pavX + px, pavH * 0.5 + 0.10, pz + 0.06, 0, 0, 0, 0.20, pavH + 0.16, 0.22), { aoBottomY: 0, aoTopY: pavH, aoBottom: 0.60, aoTop: 1.0 }));
      woodParts.push(makeGeo(unitBox, matTRS(pavX + px, 0.06, pz + 0.06, 0, 0, 0, 0.30, 0.16, 0.30), { tint: [0.85, 0.78, 0.72] }));
    }
    redParts.push(makeGeo(unitBox, matTRS(pavX, pavH + 0.12, pz + 0.07, 0, 0, 0, bayW * 3 + 0.48, 0.14, 0.26), { aoBottomY: pavH, aoTopY: pavH + 0.2, aoBottom: 0.72, aoTop: 0.98 }));
    woodParts.push(makeGeo(unitBox, matTRS(pavX, 0.07, pz + 0.03, 0, 0, 0, bayW * 3 + 0.44, 0.11, 0.28)));
    // Dark shadow soffit under overhanging eaves
    const roofW = bayW * 3 + 1.06;
    woodParts.push(makeGeo(unitBox, matTRS(pavX, pavH + 0.19, pz + 0.38, 0, 0, 0, roofW - 0.18, 0.08, 0.95), { tint: [0.55, 0.48, 0.42] }));
    // Sculpted double-pitched terracotta roof + raised vertical tile rib strips + ridge beam & upturned ends
    roofParts.push(makeGeo(unitBox, matTRS(pavX, pavH + 0.52, pz + 0.52, 0.48, 0, 0, roofW, 0.12, 1.62), { aoBottomY: pavH + 0.1, aoTopY: pavH + 1.0, aoBottom: 0.78, aoTop: 1.04 }));
    roofParts.push(makeGeo(unitBox, matTRS(pavX, pavH + 0.52, pz - 0.52, -0.48, 0, 0, roofW, 0.12, 1.62), { aoBottomY: pavH + 0.1, aoTopY: pavH + 1.0, aoBottom: 0.65, aoTop: 0.92 }));
    // Raised tile ridge courses along the front slope for crisp light catch!
    for (let ri = -7; ri <= 7; ri++) {
      const rx = pavX + ri * (roofW / 15.6);
      roofParts.push(makeGeo(unitBox, matTRS(rx, pavH + 0.58, pz + 0.53, 0.48, 0, 0, 0.06, 0.06, 1.60), { tint: [0.92, 0.88, 0.82] }));
    }
    // Horizontal terracotta ridge beam + subtly flared corner eave caps
    const ridgeGeo = new T.CylinderGeometry(0.11, 0.11, roofW + 0.12, 8);
    roofParts.push(makeGeo(ridgeGeo, matTRS(pavX, pavH + 0.92, pz, 0, 0, Math.PI / 2), { tint: [1.04, 0.92, 0.82] }));
    ridgeGeo.dispose();
    for (const side of [-1, 1]) {
      roofParts.push(makeGeo(unitBox, matTRS(pavX + side * (roofW * 0.5 + 0.04), pavH + 0.99, pz, 0, 0, side * 0.36, 0.32, 0.14, 0.24), { tint: [1.05, 0.90, 0.78] }));
      // Gently upturned front eave tips
      roofParts.push(makeGeo(unitBox, matTRS(pavX + side * (roofW * 0.5 + 0.06), pavH + 0.26, pz + 1.15, 0.22, 0, side * 0.28, 0.36, 0.10, 0.34), { tint: [1.02, 0.88, 0.76] }));
    }

    // Pavilion reflection (lifted richly across the water!)
    const pavReflG = makeGeo(unitPlane, matTRS(pavX, -0.001, -hh + 2.15, -Math.PI / 2, 0, 0, 7.9, 4.5, 1), { uvRect: [0, 0, 0.5, 1] });
    reflParts.push(pavReflG);

    // 3. Phát Diệm stone church & taller bell tower — 1/3 larger relative to old toy size, slightly farther back, cross clears frame top!
    const chM = matTRS(chX, 0.14, chZ, 0, 0.50, 0, isWide ? 0.79 : 0.68, isWide ? 0.79 : 0.68, isWide ? 0.79 : 0.68);
    const addCh = (target: T.BufferGeometry[], g: T.BufferGeometry, lx: number, ly: number, lz: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1, tint?: [number, number, number]) => {
      const m = chM.clone().multiply(matTRS(lx, ly, lz, rx, ry, rz, sx, sy, sz));
      target.push(makeGeo(g, m, { tint, aoBottomY: 0.0, aoTopY: 3.8, aoBottom: 0.70, aoTop: 1.0 }));
    };
    // Nave body + corner pilasters + stepped cornice + stone base plinth
    addCh(stoneParts, unitBox, 0, 0.96, 0, 0, 0, 0, 3.05, 1.92, 4.9);
    addCh(stoneParts, unitBox, 0, 0.08, 0, 0, 0, 0, 3.24, 0.24, 5.1, [0.82, 0.79, 0.72]);
    for (const cx of [-1.48, 1.48]) {
      for (const cz of [-2.35, -0.8, 0.8, 2.38]) {
        addCh(stoneParts, unitBox, cx, 0.98, cz, 0, 0, 0, 0.26, 1.96, 0.26, [0.96, 0.94, 0.88]);
      }
    }
    // Gable triangle + cornice edges
    const gableShape = new T.Shape();
    gableShape.moveTo(-1.54, 0); gableShape.lineTo(1.54, 0); gableShape.lineTo(0, 1.24); gableShape.closePath();
    const gableGeo = new T.ExtrudeGeometry(gableShape, { depth: 4.9, bevelEnabled: false });
    gableGeo.translate(0, 1.92, -2.45);
    addCh(stoneParts, gableGeo, 0, 0, 0);
    gableGeo.dispose();
    // Pitched terracotta roof + ridge beam
    addCh(roofParts, unitBox, -0.92, 2.48, 0, 0, 0, 0.68, 2.28, 0.14, 5.25);
    addCh(roofParts, unitBox, 0.92, 2.48, 0, 0, 0, -0.68, 2.28, 0.14, 5.25);
    const chRidge = new T.CylinderGeometry(0.10, 0.10, 5.32, 6);
    addCh(roofParts, chRidge, 0, 3.20, 0, Math.PI / 2, 0, 0, 1, 1, 1, [1.05, 0.92, 0.82]);
    chRidge.dispose();
    // Recessed arched oak front doorway + stone surround + steps + circular gable oculus
    addCh(stoneParts, unitBox, 0, 0.60, 2.48, 0, 0, 0, 1.05, 1.20, 0.12, [0.96, 0.94, 0.90]);
    const archDisc = new T.CircleGeometry(0.38, 12, 0, Math.PI);
    addCh(woodParts, unitBox, 0, 0.44, 2.55, 0, 0, 0, 0.72, 0.88, 0.08, [0.85, 0.78, 0.72]);
    addCh(woodParts, archDisc, 0, 0.88, 2.59, 0, 0, 0, 0.95, 0.95, 1);
    const oculusG = new T.CircleGeometry(0.24, 14);
    addCh(woodParts, oculusG, 0, 2.38, 2.50, 0, 0, 0, 1, 1, 1);
    oculusG.dispose();
    addCh(stoneParts, unitBox, 0, 0.05, 2.75, 0, 0, 0, 1.48, 0.14, 0.56, [0.88, 0.84, 0.78]);
    // 4 arched dark side nave windows with stone sills (left side wall faces camera!)
    for (const wz of [-1.58, -0.52, 0.54, 1.56]) {
      addCh(woodParts, unitBox, -1.55, 0.96, wz, 0, 0, 0, 0.08, 0.68, 0.40);
      addCh(woodParts, archDisc, -1.59, 1.30, wz, 0, -Math.PI / 2, 0, 0.52, 0.52, 1);
      addCh(stoneParts, unitBox, -1.56, 0.59, wz, 0, 0, 0, 0.14, 0.10, 0.54, [0.98, 0.95, 0.88]);
    }
    archDisc.dispose();
    // Taller graceful square bell tower with cornice bands, arched belfry openings, bronze bell silhouette, cap & cross
    addCh(stoneParts, unitBox, 1.65, 2.50, -1.05, 0, 0, 0, 1.26, 5.00, 1.26);
    addCh(stoneParts, unitBox, 1.65, 3.22, -1.05, 0, 0, 0, 1.44, 0.18, 1.44, [0.92, 0.89, 0.82]);
    addCh(stoneParts, unitBox, 1.65, 4.98, -1.05, 0, 0, 0, 1.44, 0.18, 1.44, [0.92, 0.89, 0.82]);
    // Belfry opening front & left face
    addCh(woodParts, unitBox, 1.65, 4.08, -0.40, 0, 0, 0, 0.60, 1.00, 0.08);
    addCh(woodParts, unitBox, 1.00, 4.08, -1.05, 0, 0, 0, 0.08, 1.00, 0.60);
    // Bronze bell silhouette hung inside the belfry
    const bellG = new T.CylinderGeometry(0.15, 0.29, 0.48, 8);
    addCh(rimParts, bellG, 1.65, 4.04, -0.41, 0, 0, 0, 1, 1, 1, [1.22, 0.98, 0.56]);
    bellG.dispose();
    const capG = new T.ConeGeometry(1.00, 0.66, 4);
    addCh(stoneParts, capG, 1.65, 5.38, -1.05, 0, Math.PI / 4, 0, 1, 1, 1, [0.96, 0.93, 0.86]);
    capG.dispose();
    // Crisp upright Catholic stone cross (architectural landmark, never a weapon or target)
    addCh(stoneParts, unitBox, 1.65, 6.10, -1.05, 0, 0, 0, 0.12, 0.90, 0.12, [1.04, 1.02, 0.96]);
    addCh(stoneParts, unitBox, 1.65, 6.26, -1.05, 0, 0, 0, 0.56, 0.12, 0.12, [1.04, 1.02, 0.96]);

    // Church reflection (right half of reflTex, lifted & broadened to match taller church!)
    reflParts.push(makeGeo(unitPlane, matTRS(chX - 0.15, -0.001, -hh + 2.85, -Math.PI / 2, 0, 0, 7.6, 6.2, 1), { uvRect: [0.5, 0, 1, 1] }));

    // 4. Sculpted mossy church islet + undulating far bank KEPT STRICTLY NORTH of pond curb (never buries reflections!)
    const isletG = new T.CylinderGeometry(4.6, 5.4, 0.36, 14);
    bankParts.push(makeGeo(isletG, matTRS(chX, -0.04, chZ - 0.2, 0, 0, 0, 1.22, 1.0, 0.66), { aoBottomY: -0.25, aoTopY: 0.22, aoBottom: 0.50, aoTop: 1.0 }));
    isletG.dispose();
    // Overlapping soft mossy shoreline berms strictly north of z = -hh - 0.58!
    const bermG = new T.CylinderGeometry(4.8, 5.8, 0.36, 12);
    for (let bx = -hw - 8; bx <= hw + 8; bx += 7.2) {
      const bz = -hh - 4.35 - Math.sin(bx * 0.14) * 0.75;
      bankParts.push(makeGeo(bermG, matTRS(bx, -0.08, bz, 0, 0, 0, 1.25, 0.92, 0.60), { aoBottomY: -0.28, aoTopY: 0.14, aoBottom: 0.45, aoTop: 0.95 }));
    }
    bermG.dispose();

    // 5. Lush mossy shoreline shrubs & wispy reeds blending bank into water (atlas quadrants!)
    const shrubCard = makeArchedCard(1, 1, 0.26);
    const bushSpots: Array<[number, number, number, number]> = isWide
      ? [
          [-18.8, -hh - 1.6, 5.8, 3.1], [-13.6, -hh - 2.1, 5.4, 2.9], [-9.2, -hh - 1.9, 4.6, 2.6],
          [1.6, -hh - 2.4, 4.8, 2.6], [4.2, -hh - 2.9, 4.2, 2.4], // stops clear of church!
          [13.4, -hh - 2.6, 5.2, 2.8], [17.8, -hh - 1.8, 5.8, 3.2], [22.0, -hh - 1.2, 5.4, 3.0],
        ]
      : [
          [-11.2, -hh - 1.6, 4.6, 2.6], [-7.2, -hh - 2.0, 4.4, 2.4], [1.8, -hh - 2.2, 3.8, 2.2],
          [11.2, -hh - 1.8, 4.4, 2.5], [13.8, -hh - 1.2, 4.2, 2.4],
        ];
    for (const [bx, bz, bw, bh] of bushSpots) {
      foliageParts.push(makeGeo(shrubCard, matTRS(bx, bh * 0.42, bz, -0.10, (bx % 3) * 0.08, 0, bw, bh, 1), { uvRect: [0.5, 0.5, 1, 1] }));
      foliageParts.push(makeGeo(shrubCard, matTRS(bx + 0.35, bh * 0.36, bz - 0.55, -0.06, 0.22, 0, bw * 0.92, bh * 0.88, 1), { uvRect: [0.5, 0.5, 1, 1] }));
    }
    shrubCard.dispose();

    // Banana plants flanking both sides of the thủy đình pavilion (crossed arched frond fans!)
    const bananaCard = makeArchedCard(1, 1, 0.32);
    for (const [bx, sc, ry] of [
      [pavX - 4.15, 2.95, 0.22],
      [pavX + 4.25, 3.15, -0.24],
    ] as Array<[number, number, number]>) {
      foliageParts.push(makeGeo(bananaCard, matTRS(bx, sc * 0.48, -hh - 0.65, -0.08, ry, 0, sc * 1.12, sc, 1), { uvRect: [0, 0, 0.5, 0.5] }));
      foliageParts.push(makeGeo(bananaCard, matTRS(bx, sc * 0.45, -hh - 0.82, -0.14, ry + 0.72, 0, sc * 0.96, sc * 0.92, 1), { uvRect: [0, 0, 0.5, 0.5] }));
    }
    bananaCard.dispose();

    // Wispy shoreline reeds along far bank & side margins
    const reedCard = makeArchedCard(1, 1, 0.14);
    const reedCount = isWide ? 22 : 12;
    for (let i = 0; i < reedCount; i++) {
      const rx = -hw + 1.4 + (i / (reedCount - 1)) * (hw * 2 - 2.8);
      if (Math.abs(rx - chX) < 2.2) continue; // keep church steps clear!
      const rz = -hh - (0.35 + (i % 3) * 0.42);
      const rw = 1.65 + (i % 3) * 0.45;
      const rh = 0.85 + (i % 2) * 0.35;
      foliageParts.push(makeGeo(reedCard, matTRS(rx, rh * 0.42, rz, -0.08, (i % 2 === 0 ? 0.18 : -0.18), 0, rw, rh, 1), { uvRect: [0.5, 0, 1, 0.5] }));
    }
    // Corner reeds framing near-left and near-right edges (matches stage-a.jpg!)
    for (const [rx, rz, rw, rh, ry] of [
      [-hw + 1.1, hh - 1.1, 2.5, 1.35, 0.45],
      [-hw + 2.6, hh - 0.7, 2.0, 1.15, 0.20],
      [hw - 1.1, hh - 1.2, 2.4, 1.30, -0.45],
      [hw - 2.8, hh - 0.8, 1.9, 1.10, -0.22],
      [-hw + 0.8, 3.2, 2.1, 1.15, 1.25],
      [hw - 0.8, 3.5, 2.1, 1.15, -1.25],
    ] as Array<[number, number, number, number, number]>) {
      foliageParts.push(makeGeo(reedCard, matTRS(rx, rh * 0.42, rz, 0, ry, 0, rw, rh, 1), { uvRect: [0.5, 0, 1, 0.5] }));
    }
    reedCard.dispose();

    // 6. Magnificent gnarled overhanging trees (sweeping upper-left hero tree + far-right church framing!)
    const canopyCard = makeArchedCard(1, 1, 0.46);
    const addSprayCluster = (cx: number, cy: number, cz: number, cw: number, ch: number, yaw = 0) => {
      foliageParts.push(makeGeo(canopyCard, matTRS(cx, cy, cz, -0.14, yaw, 0.04, cw, ch, 1), { uvRect: [0, 0.5, 0.5, 1] }));
      foliageParts.push(makeGeo(canopyCard, matTRS(cx + 0.22, cy - 0.12, cz - 0.32, -0.22, yaw + 0.62, -0.06, cw * 0.90, ch * 0.88, 1), { uvRect: [0, 0.5, 0.5, 1] }));
    };

    if (isWide) {
      // Sweeping gnarled hero tree anchoring the upper-left corner (matching stage-a.jpg!)
      addCurvedLimb(woodParts, [[-17.6, 0.0, -hh - 1.2], [-16.6, 1.8, -hh - 0.9], [-14.2, 3.3, -hh - 0.2], [-11.4, 4.3, -hh + 0.8]], 0.34, 0.10, 7);
      addCurvedLimb(woodParts, [[-16.2, 2.1, -hh - 0.8], [-15.2, 3.8, -hh - 0.5], [-13.4, 5.1, -hh + 0.2]], 0.22, 0.07, 6);
      addCurvedLimb(woodParts, [[-14.2, 3.3, -hh - 0.2], [-12.2, 3.4, -hh + 1.2]], 0.14, 0.05, 5);
      addSprayCluster(-14.6, 4.55, -hh - 0.2, 6.8, 3.9, 0.18);
      addSprayCluster(-11.2, 4.05, -hh + 0.65, 5.8, 3.4, -0.12);
      addSprayCluster(-18.2, 3.75, -hh - 0.7, 6.4, 3.7, 0.32);

      // Mid-left graceful shoreline tree behind the banana plant
      addCurvedLimb(woodParts, [[-10.8, 0.0, -hh - 2.3], [-10.3, 1.9, -hh - 2.1], [-9.2, 3.3, -hh - 1.7]], 0.22, 0.07, 6);
      addSprayCluster(-9.6, 3.65, -hh - 1.6, 5.0, 3.0, 0.08);

      // Low shoreline tree tucked cleanly LEFT of the moon halo (leaves ENTIRE moon unobstructed!)
      addCurvedLimb(woodParts, [[1.8, 0.0, -hh - 3.4], [2.0, 1.35, -hh - 3.2], [2.4, 2.25, -hh - 2.9]], 0.14, 0.05, 5);
      addSprayCluster(2.1, 2.48, -hh - 2.9, 3.6, 2.1, -0.14);

      addCurvedLimb(woodParts, [[15.8, 0.0, -hh - 1.6], [14.9, 2.0, -hh - 1.2], [13.5, 3.4, -hh - 0.6]], 0.24, 0.07, 6);
      addCurvedLimb(woodParts, [[20.8, 0.0, -hh - 0.9], [19.6, 2.2, -hh - 0.5], [17.8, 3.8, -hh + 0.2]], 0.28, 0.08, 6);
      addSprayCluster(15.2, 3.65, -hh - 0.8, 5.6, 3.2, -0.22);
      addSprayCluster(19.2, 4.15, -hh - 0.2, 6.2, 3.5, 0.15);

      // Subtle low overhanging left-side bough accent visible in the outer edge of wide views
      addCurvedLimb(woodParts, [[-21.2, 0.0, -hh + 2.4], [-20.0, 2.0, -hh + 2.6], [-18.2, 3.2, -hh + 2.9]], 0.20, 0.06, 5);
      addSprayCluster(-18.6, 3.35, -hh + 2.8, 4.6, 2.6, 0.45);
    } else {
      addCurvedLimb(woodParts, [[-10.4, 0.0, -hh - 0.9], [-9.4, 1.8, -hh - 0.6], [-7.8, 3.1, -hh + 0.2]], 0.22, 0.07, 6);
      addSprayCluster(-8.8, 3.45, -hh - 0.2, 5.4, 3.1, 0.15);
      addCurvedLimb(woodParts, [[11.8, 0.0, -hh - 0.8], [10.8, 1.9, -hh - 0.4], [9.6, 3.0, -hh + 0.2]], 0.22, 0.07, 6);
      addSprayCluster(10.8, 3.35, -hh - 0.2, 5.0, 2.9, -0.18);
    }
    canopyCard.dispose();

    // 7. Rich near-third & perimeter lily pads + 3D pale-ivory water-lily blooms & buds (center stays calm!)
    const padSpots: Array<[number, number, number]> = [
      // Perimeter bottom corners (iconic stage-a.jpg foreground!)
      [-hw + 2.2, hh - 1.7, 0.92], [-hw + 3.9, hh - 1.3, 0.66], [-hw + 1.9, hh - 3.3, 0.72],
      [-hw + 4.9, hh - 2.3, 0.56], [-hw + 2.7, hh - 4.7, 0.54],
      [hw - 2.2, hh - 1.7, 0.95], [hw - 3.8, hh - 1.3, 0.68], [hw - 1.9, hh - 3.4, 0.70],
      [hw - 5.1, hh - 2.4, 0.58], [hw - 2.8, hh - 4.6, 0.52],
      // Perimeter top corners
      [-hw + 2.3, -hh + 1.7, 0.86], [-hw + 3.8, -hh + 1.4, 0.64],
      [hw - 2.4, -hh + 1.7, 0.80], [hw - 4.1, -hh + 1.5, 0.60],
      // Side edges
      [-hw + 2.6, 1.8, 0.76], [-hw + 3.8, 2.6, 0.54], [hw - 2.5, 2.1, 0.74], [hw - 3.9, 2.8, 0.52],
      // Gameplay-visible near-third side framing (strictly outside center fighting court |x| >= 3.8!)
      [-5.6, 3.1, 0.74], [-4.5, 3.7, 0.52], [-6.6, 2.6, 0.56], [-4.9, 2.2, 0.44],
      [5.5, 3.0, 0.78], [4.4, 3.6, 0.54], [6.5, 2.4, 0.58], [4.8, 2.0, 0.42],
      [-7.8, -hh + 1.6, 0.80], [-6.3, -hh + 2.3, 0.54], [7.2, -hh + 2.2, 0.72],
      [-10.8, -2.0, 0.74], [11.6, -3.2, 0.82],
      // Soft far-edge accents near title/wide bottom
      [-5.8, 5.4, 0.66], [5.8, 5.2, 0.68], [-2.8, 4.9, 0.44], [3.1, 4.8, 0.42],
    ];
    for (const [px, pz, r] of padSpots) {
      pushNotchedPad(padParts, px, pz, r, px * 0.65 + pz * 0.35);
    }

    // 3D pale-ivory blooming water lilies & pointed closed buds (matching stage-a.jpg!)
    const lilyBlooms: Array<[number, number, number, boolean]> = [
      // Foreground bottom-left & bottom-right corners
      [-hw + 2.3, hh - 1.6, 1.35, true],
      [-hw + 3.6, hh - 1.9, 1.15, false],
      [hw - 2.3, hh - 1.6, 1.45, true],
      [hw - 3.7, hh - 2.0, 1.18, false],
      // Gameplay-visible near-third side framing (left & right lower edges, never blocking fighting!)
      [-5.7, 3.0, 1.18, true],
      [-4.6, 3.6, 0.96, false],
      [5.6, 2.9, 1.24, true],
      [4.5, 3.5, 1.02, false],
      // Soft accents further along the pond sides
      [-10.9, -1.9, 1.08, true],
      [11.7, -3.1, 1.04, true],
      [-5.9, 5.3, 1.12, false],
      [5.9, 5.1, 1.18, true],
    ];
    for (const [lx, lz, sc, open] of lilyBlooms) {
      pushWaterLily(padParts, lx, lz, sc, open);
    }

    // 8. Small folded paper boats with warm candle lights (no temple/lotus lamps!)
    const boatRots = [0.35, -0.28, 0.18, -0.42, 0.22];
    floatLanterns.forEach(([lx, lz], i) => {
      pushPaperBoat(flameParts, lx * (isWide ? 1 : 0.62), lz * (isWide ? 1 : 0.65), boatRots[i % boatRots.length]);
    });
    const sx = isWide ? 1 : 0.64;
    fireCoords.forEach(([fx, fz], i) => {
      pushPaperBoat(flameParts, fx * sx, fz * sx, -0.2 + i * 0.35);
    });

    unitBox.dispose();
    unitPlane.dispose();

    const addMerged = (parts: T.BufferGeometry[], mat: T.Material) => {
      if (!parts.length) return;
      const mg = mergeGeos(parts);
      staticGeos.push(mg);
      const mesh = new T.Mesh(mg, mat);
      staticGroup.add(mesh);
    };
    addMerged(rimParts, rimMat);
    addMerged(bambooParts, pavBambooMat);
    addMerged(redParts, pavRedMat);
    addMerged(roofParts, roofTileMat);
    addMerged(stoneParts, stoneMat);
    addMerged(woodParts, darkWoodMat);
    addMerged(bankParts, shoreBankMat);
    addMerged(foliageParts, foliageMat);
    addMerged(reflParts, reflMat);
    addMerged(padParts, padMat);
    addMerged(flameParts, flameMat);

    // Update sky, moon & instanced cloud ribbon positions (moon clear & high!)
    skyBackdrop.position.set(0, 4.8, -hh - 10.6);
    moon.position.set(isWide ? 4.4 : 3.8, isWide ? 4.75 : 4.05, -hh - 8.8);
    moon.scale.setScalar(0.95);

    cloudDefs.length = 0;
    const cSpecs = isWide
      ? [
          { x: -6.4, y: 4.35, z: -hh - 7.2, w: 6.4, h: 1.55, spd: 0.055, amp: 0.55 },
          { x: -0.6, y: 3.65, z: -hh - 7.1, w: 5.0, h: 1.25, spd: 0.045, amp: 0.42 },
          { x: 2.2, y: 4.75, z: -hh - 7.3, w: 4.2, h: 1.05, spd: 0.062, amp: 0.38 },
          { x: 13.4, y: 4.75, z: -hh - 7.2, w: 5.0, h: 1.22, spd: 0.048, amp: 0.42 },
          { x: 16.8, y: 4.15, z: -hh - 7.35, w: 4.2, h: 1.02, spd: 0.040, amp: 0.35 },
        ]
      : [
          { x: -3.2, y: 3.8, z: -hh - 7.2, w: 4.8, h: 0.88, spd: 0.055, amp: 0.42 },
          { x: 0.6, y: 3.25, z: -hh - 7.1, w: 3.4, h: 0.64, spd: 0.045, amp: 0.32 },
          { x: 2.2, y: 4.1, z: -hh - 7.3, w: 3.1, h: 0.58, spd: 0.06, amp: 0.28 },
          { x: 8.6, y: 3.55, z: -hh - 7.2, w: 3.8, h: 0.70, spd: 0.048, amp: 0.35 },
          { x: 11.4, y: 4.15, z: -hh - 7.35, w: 3.0, h: 0.56, spd: 0.04, amp: 0.25 },
        ];
    for (const c of cSpecs) cloudDefs.push(c);
    cloudIM.count = cloudDefs.length;
    updateClouds(0);
  }

  function updateClouds(time: number) {
    for (let i = 0; i < cloudDefs.length; i++) {
      const c = cloudDefs[i];
      tmpM.position.set(c.x + Math.sin(time * c.spd + i * 1.3) * c.amp, c.y, c.z);
      tmpM.rotation.set(0, 0, 0);
      tmpM.scale.set(c.w, c.h, 1);
      tmpM.updateMatrix();
      cloudIM.setMatrixAt(i, tmpM.matrix);
    }
    cloudIM.instanceMatrix.needsUpdate = true;
  }

  function setRoomSize(hw: number, hh: number) {
    if (hw === curHalfW && hh === curHalfH) return;
    curHalfW = hw;
    curHalfH = hh;
    arrival.setRadius(Math.hypot(hw, hh) + 2.5);
    otherFloor.scale.set(hw * 2 + 1.2, hh * 2 + 1.2, 1);
    pond.scale.set(hw * 2 + 1.0, hh * 2 + 1.0, 1);
    buildStaticPondWorld(hw, hh);
  }

  setRoomSize(initialHalfW, initialHalfH);

  function setProps(props: readonly LacquerPieceSpec[], pondVisible: boolean) {
    let bw = 0;
    let br = 0;
    let bd = 0;
    let si = 0;
    let ri = 0;
    let ti = 0;
    let fi = 0;
    let li = 0;
    const pushBlock = (im: T.InstancedMesh, idx: number, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
      tmpM.position.set(x, y, z);
      tmpM.rotation.set(0, 0, 0);
      tmpM.scale.set(sx, sy, sz);
      tmpM.updateMatrix();
      im.setMatrixAt(idx, tmpM.matrix);
    };

    for (const p of props) {
      if (p.kind === 'jetty' || p.kind === 'pavilion_apron' || p.kind === 'sunken_wall' || p.kind === 'bridge_pier' || p.kind === 'crate' || p.kind === 'chalk_stand' || p.kind === 'spice_rack') {
        const h = p.kind === 'jetty' || p.kind === 'pavilion_apron' ? 0.18 : p.kind === 'sunken_wall' ? 0.28 : 0.48;
        if (p.kind === 'bridge_pier' || p.kind === 'sunken_wall') {
          if (br < MAX_PIECE_BLOCKS) pushBlock(pieceBlocksRimIM, br++, p.x, h * 0.5, p.z, p.w, h, p.h);
        } else if (bw < MAX_PIECE_BLOCKS) {
          pushBlock(pieceBlocksWoodIM, bw++, p.x, h * 0.5, p.z, p.w, h, p.h);
        }
      } else if (p.kind === 'lantern_gate' && bd + 1 < MAX_PIECE_BLOCKS) {
        pushBlock(pieceBlocksRedIM, bd++, p.x - 3.2, 1.15, p.z, 0.55, 2.3, 0.55);
        pushBlock(pieceBlocksRedIM, bd++, p.x + 3.2, 1.15, p.z, 0.55, 2.3, 0.55);
      } else if (p.kind === 'stepping_stones' && si < MAX_PIECE_STONES) {
        tmpM.position.set(p.x, 0.02, p.z);
        tmpM.rotation.set(0, 0, 0);
        tmpM.scale.set(p.w, 1, p.h);
        tmpM.updateMatrix();
        pieceStonesIM.setMatrixAt(si++, tmpM.matrix);
      } else if (p.kind === 'reeds' && ri < MAX_PIECE_REEDS && pondVisible) {
        tmpM.position.set(p.x, 0.58, p.z);
        tmpM.rotation.set(0, (ri % 2 === 0 ? 0.18 : -0.18), 0);
        tmpM.scale.set(p.w * 0.95, p.h * 1.05, 1);
        tmpM.updateMatrix();
        pieceReedsIM.setMatrixAt(ri++, tmpM.matrix);
      } else if (p.kind === 'tree_bank' && ti < MAX_PIECE_TREES && pondVisible) {
        if (p.z <= -curHalfH + 2.5) {
          const tz = Math.min(p.z, -curHalfH - 0.6);
          tmpM.position.set(p.x, 1.35, tz);
          tmpM.rotation.set(0, 0, -0.18);
          tmpM.scale.set(1, 1, 1);
          tmpM.updateMatrix();
          pieceTreesTrunkIM.setMatrixAt(ti, tmpM.matrix);
          tmpM.position.set(p.x + 0.25, 2.75, tz + 0.05);
          tmpM.rotation.set(-0.18, 0, 0);
          tmpM.scale.set(1, 1, 1);
          tmpM.updateMatrix();
          pieceTreesCrownIM.setMatrixAt(ti, tmpM.matrix);
          ti++;
        }
      } else if (p.kind === 'shore_fire' && fi < MAX_PIECE_FIRES) {
        tmpM.position.set(p.x, 0.16, p.z);
        tmpM.rotation.set(0, 0, 0);
        tmpM.scale.setScalar(1.0);
        tmpM.updateMatrix();
        pieceFiresIM.setMatrixAt(fi++, tmpM.matrix);
      } else if (p.kind === 'lily_cove' && li + 2 < MAX_PIECE_LILIES && pondVisible) {
        for (const [dx, dz, sc] of [[-0.9, -0.5, 0.95], [0.7, 0.4, 0.85], [-0.1, 0.8, 0.72]]) {
          tmpM.position.set(p.x + dx, 0.018, p.z + dz);
          tmpM.rotation.set(0, dx * 2.1, 0);
          tmpM.scale.setScalar(sc);
          tmpM.updateMatrix();
          pieceLiliesIM.setMatrixAt(li++, tmpM.matrix);
        }
      }
    }

    const syncIM = (im: T.InstancedMesh, n: number) => {
      im.count = n;
      im.visible = n > 0;
      if (n > 0) im.instanceMatrix.needsUpdate = true;
    };
    syncIM(pieceBlocksWoodIM, bw);
    syncIM(pieceBlocksRimIM, br);
    syncIM(pieceBlocksRedIM, bd);
    syncIM(pieceStonesIM, si);
    syncIM(pieceReedsIM, ri);
    syncIM(pieceTreesTrunkIM, ti);
    syncIM(pieceTreesCrownIM, ti);
    syncIM(pieceFiresIM, fi);
    syncIM(pieceLiliesIM, li);
  }

  return {
    group,
    materialCount: 16,
    waterMat,
    setReveal: (t01) => arrival.set(t01),
    setPondVisible(visible: boolean) {
      pondGroup.visible = visible;
      otherFloor.visible = !visible;
    },
    setRoomSize,
    setProps,
    update(time: number, camX: number, camera?: T.Camera, light = 0, drum = 0) {
      lamp.value = light;
      ring.value = drum;
      uTime.value = time;
      uCamX.value = camX;
      if (camera) moon.lookAt(camera.position);
      updateClouds(time);
    },
    dispose() {
      clearStatic();
      skyTex.dispose(); eggshellTex.dispose(); goldTex.dispose(); moonPathTex.dispose();
      cloudTex.dispose(); foliageTex.dispose(); curbTex.dispose(); bambooTex.dispose();
      tileTex.dispose(); reflTex.dispose(); shoreBankTex.dispose(); otherFloorTex.dispose();
      waterMat.dispose(); otherFloorMat.dispose(); skyMat.dispose(); moonMat.dispose();
      cloudMat.dispose(); rimMat.dispose(); pavBambooMat.dispose(); pavRedMat.dispose();
      roofTileMat.dispose(); stoneMat.dispose(); darkWoodMat.dispose(); foliageMat.dispose();
      padMat.dispose(); flameMat.dispose(); reflMat.dispose(); shoreBankMat.dispose();
    },
  };
}
