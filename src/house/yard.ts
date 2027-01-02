/**
 * In front of the house (`src/house/yard.ts`): the yard, the sidewalk, the street with its neighbors, the two doors
 * that open, and the surprises of `fun.ts`. Everything that stands still is one mesh; the rest is instanced.
 * The neighbors' houses are made up.
 */
import * as THREE from 'three/webgpu';
import { parkedScooter } from '../people/child/ride';
import { HOUSE_DATA, type HouseFloorId } from './data';
import { newBatch, pushBox, pushGeo, pushRoundedBox, type GeoBatch } from './furniture';
import { gateIsOpen } from './geometry';
import { SNOWMAN_STEPS, type HouseFun } from './fun';
import { CANES, DRIVEWAY, HEDGES, MAILBOX_AT, PORCH, SIDEWALK, SNOWMAN_AT, YARD_LAMP_AT, isOutside } from './yardPlan';

const onPorch = (x: number, z: number) => x > PORCH.min[0] && x < PORCH.max[0] && z > PORCH.min[1] && z < PORCH.max[1];
const SNOW = '#f4f8fc', SHADE = '#dfe8f2';
const M = () => new THREE.Matrix4();
const at = (x: number, y: number, z: number) => M().makeTranslation(x, y, z);

function mesh(batch: GeoBatch, material: THREE.Material, name: string) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(batch.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(batch.norm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(batch.col, 3));
  geo.setIndex(batch.idx);
  const m = new THREE.Mesh(geo, material);
  m.name = name;
  return m;
}

/** A roof with its ridge along x, and snow on it. `y` is its lower edge. */
function roof(b: GeoBatch, x0: number, x1: number, z0: number, z1: number, y: number, rise: number, wall: string) {
  const mid = (z0 + z1) / 2, half = (z1 - z0) / 2, slope = Math.hypot(half, rise), lean = Math.atan2(rise, half);
  for (const s of [-1, 1]) {
    const box = new THREE.BoxGeometry(x1 - x0, 0.16, slope + 0.12);
    pushGeo(b, box, SNOW, M().makeRotationX(s * lean).setPosition((x0 + x1) / 2, y + rise / 2 + 0.05, mid + (s * half) / 2));
  }
  const gable = new THREE.Shape([new THREE.Vector2(-half, 0), new THREE.Vector2(half, 0), new THREE.Vector2(0, rise)]);
  for (const [x, turn] of [[x0 + 0.12, -1], [x1 - 0.12, 1]] as const) {
    pushGeo(b, new THREE.ShapeGeometry(gable), wall, M().makeRotationY((turn * Math.PI) / 2).setPosition(x, y, mid));
  }
}

/** A house across the street: walls, roof, door, lit windows. */
function neighbor(b: GeoBatch, glow: GeoBatch, x: number, z: number, w: number, d: number, h: number, wall: string, door: string, faces: 1 | -1) {
  pushBox(b, x, h / 2, z, w, h, d, wall);
  roof(b, x - w / 2 - 0.3, x + w / 2 + 0.3, z - d / 2 - 0.3, z + d / 2 + 0.3, h, d * 0.34, wall);
  const front = z + (faces * d) / 2;
  pushBox(b, x + w * 0.12, 1.05, front + faces * 0.03, 1, 2.1, 0.08, door);
  pushBox(b, x + w * 0.12, 0.06, front + faces * 0.5, 1.7, 0.16, 1, SHADE);
  const rows = h > 3.6 ? [1.45, 4.1] : [1.45];
  for (const y of rows) for (const at of [-0.34, -0.12, 0.36]) {
    if (y < 2 && at === -0.12 && w < 7) continue;
    pushBox(b, x + w * at, y, front + faces * 0.03, 1.1, 1.26, 0.06, '#f7f3ec');
    pushBox(glow, x + w * at, y, front + faces * 0.05, 0.92, 1.08, 0.06, '#ffd98e');
  }
}

/** The tree in the yard, bare in winter, with snow on the limbs. */
function bareTree(b: GeoBatch, x: number, z: number, h: number) {
  const up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), from = new THREE.Vector3(), q = new THREE.Quaternion();
  const limb = (p: THREE.Vector3, d: THREE.Vector3, len: number, r: number, deep: number, seed: number) => {
    q.setFromUnitVectors(up, d);
    const mid = p.clone().addScaledVector(d, len / 2);
    pushGeo(b, new THREE.CylinderGeometry(r * 0.62, r, len, deep ? 5 : 8), '#54433a', M().compose(mid, q, new THREE.Vector3(1, 1, 1)));
    if (deep && Math.abs(d.y) < 0.85) pushGeo(b, new THREE.CylinderGeometry(r * 0.5, r * 0.75, len * 0.86, 5), SNOW, M().compose(mid.clone().setY(mid.y + r * 0.75), q, new THREE.Vector3(1, 1, 1)));
    if (deep > 2) return;
    const end = p.clone().addScaledVector(d, len * 0.97);
    for (let i = 0; i < (deep ? 2 : 5); i++) {
      const a = seed + i * (deep ? 2.6 : 1.26), out = deep ? 0.62 : 0.85;
      dir.set(Math.cos(a) * out, 0.55, Math.sin(a) * out).add(d.clone().multiplyScalar(0.55)).normalize();
      limb(end, dir.clone(), len * (deep ? 0.66 : 0.52), r * 0.55, deep + 1, seed * 1.7 + i * 1.1);
    }
  };
  limb(from.set(x, h * 0.4, z).clone(), up.clone(), h * 0.14, 0.15, 0, 0.7);
}

function snowman(b: GeoBatch): number[] {
  const [x, z] = [0, 0], ends: number[] = [];
  const ball = (y: number, r: number, col = SNOW) => pushGeo(b, new THREE.SphereGeometry(r, 18, 12), col, at(x, y, z));
  ball(0.33, 0.4); ends.push(b.idx.length);
  ball(0.86, 0.28); ends.push(b.idx.length);
  ball(1.24, 0.19); ends.push(b.idx.length);
  for (const s of [-1, 1]) {
    pushGeo(b, new THREE.SphereGeometry(0.022, 8, 6), '#1d1a1c', at(s * 0.068, 1.29, 0.172));
    const arm = new THREE.CylinderGeometry(0.012, 0.018, 0.5, 5);
    pushGeo(b, arm, '#6a4c38', M().makeRotationZ(-s * 1.05).setPosition(s * 0.44, 1.0, 0));
    const twig = new THREE.CylinderGeometry(0.008, 0.01, 0.16, 4);
    pushGeo(b, twig, '#6a4c38', M().makeRotationZ(-s * 0.3).setPosition(s * 0.6, 1.14, 0));
  }
  pushGeo(b, new THREE.ConeGeometry(0.028, 0.19, 8), '#ec7f2c', M().makeRotationX(Math.PI / 2).setPosition(0, 1.235, 0.265));
  for (let i = -2; i <= 2; i++) pushGeo(b, new THREE.SphereGeometry(0.012, 6, 5), '#1d1a1c', at(i * 0.032, 1.165 + Math.abs(i) * 0.011, 0.172));
  for (let i = 0; i < 3; i++) pushGeo(b, new THREE.SphereGeometry(0.02, 7, 5), '#1d1a1c', at(0, 0.74 + i * 0.1, 0.262 + (i === 1 ? 0.018 : 0.002)));
  ends.push(b.idx.length);
  pushGeo(b, new THREE.CylinderGeometry(0.13, 0.14, 0.2, 16), '#2c5fa8', at(0, 1.5, -0.01));
  pushGeo(b, new THREE.CylinderGeometry(0.22, 0.22, 0.025, 18), '#2c5fa8', at(0, 1.405, -0.01));
  pushGeo(b, new THREE.CylinderGeometry(0.142, 0.144, 0.045, 16), '#ff8fbd', at(0, 1.44, -0.01));
  pushGeo(b, new THREE.TorusGeometry(0.17, 0.045, 8, 18), '#ff7fb2', M().makeRotationX(Math.PI / 2).setPosition(0, 1.075, 0));
  pushRoundedBox(b, 0.11, 0.94, 0.25, 0.09, 0.3, 0.05, 0.02, '#ff7fb2', 0, 1);
  ends.push(b.idx.length);
  return ends;
}

function cane(b: GeoBatch) {
  const turns = 14, r = 0.026, h = 0.62, bend = 0.1;
  const point = (t: number) => t < 0.72
    ? new THREE.Vector3(0, (t / 0.72) * h, 0)
    : new THREE.Vector3(bend - Math.cos(((t - 0.72) / 0.28) * Math.PI) * bend, h + Math.sin(((t - 0.72) / 0.28) * Math.PI) * bend, 0);
  for (let i = 0; i < turns; i++) {
    const a = point(i / turns), c = point((i + 1) / turns), d = c.clone().sub(a), len = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    pushGeo(b, new THREE.CylinderGeometry(r, r, len * 1.06, 8), i % 2 ? '#fdfaf6' : '#d92c3f', M().compose(a.lerp(c, 0.5), q, new THREE.Vector3(1, 1, 1)));
  }
}

/** One of the little dumplings, feet at 0. White fur, so that each can have its own color. */
function littleDumpling(b: GeoBatch) {
  pushGeo(b, new THREE.SphereGeometry(0.1, 16, 12), '#ffffff', M().makeScale(1.15, 0.86, 0.95).setPosition(0, 0.12, 0));
  for (let i = 0; i < 6; i++) pushGeo(b, new THREE.SphereGeometry(0.016, 7, 5), '#ffe3ee', at(Math.cos(i * 1.05) * 0.018, 0.206, Math.sin(i * 1.05) * 0.018));
  pushGeo(b, new THREE.SphereGeometry(0.015, 7, 5), '#ffe3ee', at(0, 0.22, 0));
  for (const s of [-1, 1]) {
    pushGeo(b, new THREE.SphereGeometry(0.016, 8, 6), '#1a151c', at(s * 0.038, 0.128, 0.086));
    pushGeo(b, new THREE.SphereGeometry(0.0055, 5, 4), '#ffffff', at(s * 0.038 - 0.004, 0.135, 0.1));
    pushGeo(b, new THREE.SphereGeometry(0.014, 7, 5), '#ff6d92', M().makeScale(1.2, 0.8, 0.5).setPosition(s * 0.066, 0.106, 0.075));
    pushGeo(b, new THREE.SphereGeometry(0.026, 8, 6), '#ffffff', M().makeScale(0.9, 0.8, 1.3).setPosition(s * 0.042, 0.022, 0.024));
    pushGeo(b, new THREE.SphereGeometry(0.022, 7, 5), '#ffffff', at(s * 0.118, 0.1, 0.02));
  }
}
const LITTLE_COLORS = [0xffa9cc, 0xffc59a, 0xffe58a, 0xa8e6c0, 0xb9b4f5];

export interface YardFrame {
  dt: number;
  elapsed: number;
  floor: HouseFloorId;
  x: number;
  y: number;
  z: number;
  facingX: number;
  facingZ: number;
  camX: number;
  camZ: number;
  /** How much the view looks from the front of the house (1) or from the back (-1). */
  dirZ: number;
  riding: boolean;
  /** Where the scooter stands while nobody rides it, and which way it looks. */
  parked: readonly [number, number, number];
  evening: boolean;
  fun: HouseFun;
}

const PRINTS = 260, FLAKES = 260, PANELS = 4, PANEL = 0.52;
const GARAGE = { x: 3.185, z: 12.19, width: 4.85 };
const DOOR = { hinge: 6.93, z: 9.73, width: 0.86 };

export class HouseYard {
  /** Goes into the group of the first floor. */
  readonly group = new THREE.Group();
  /** The little dumplings run through both floors. */
  readonly little: THREE.InstancedMesh;
  /** These two go down together with the front walls they hang in. */
  readonly doorLeaf: THREE.Mesh;
  readonly garageDoor: THREE.InstancedMesh;
  private readonly scooter: THREE.Mesh;
  private readonly around = new THREE.Group();
  private readonly top = new THREE.Group();
  private readonly canes: THREE.InstancedMesh;
  private readonly prints: THREE.InstancedMesh;
  private readonly flakes: THREE.InstancedMesh;
  private readonly man: THREE.Mesh;
  private readonly manEnds: number[];
  private readonly heap: THREE.Mesh;
  private readonly materials: THREE.Material[];
  private readonly flake = Array.from({ length: FLAKES }, (_, i) => ({ x: (i * 7.31) % 12, y: (i * 3.17) % 5, z: (i * 5.53) % 12, v: 0.55 + ((i * 1.7) % 1) * 0.6 }));
  private printAt = 0;
  private lastPrint: [number, number] = [0, 0];
  private foot = 1;
  private frontOpen = 0;
  private garageOpen = 0;
  private rise = 0;
  private readonly m = new THREE.Matrix4();
  private readonly p = new THREE.Vector3();
  private readonly q = new THREE.Quaternion();
  private readonly s = new THREE.Vector3(1, 1, 1);
  private readonly e = new THREE.Euler();

  constructor() {
    const solid = new THREE.MeshLambertNodeMaterial({ vertexColors: true });
    const both = new THREE.MeshLambertNodeMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const glow = new THREE.MeshBasicNodeMaterial({ vertexColors: true });
    const print = new THREE.MeshBasicNodeMaterial({ color: 0x8ea4c2, transparent: true, opacity: 0.5, depthWrite: false });
    const white = new THREE.MeshBasicNodeMaterial({ color: 0xffffff });
    this.materials = [solid, both, glow, print, white];
    this.group.name = 'house-yard';

    this.scooter = new THREE.Mesh(parkedScooter(), both);
    this.scooter.name = 'house-scooter';
    this.group.add(this.scooter);

    const b = newBatch(), g = newBatch();
    for (const [a, c] of HEDGES) {
      const alongX = a[1] === c[1], len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const x = (a[0] + c[0]) / 2, z = (a[1] + c[1]) / 2;
      pushRoundedBox(b, x, 0.4, z, alongX ? len + 0.5 : 0.5, 0.86, alongX ? 0.5 : len + 0.5, 0.12, '#3f5f47', 0, 2);
      pushRoundedBox(b, x, 0.86, z, alongX ? len + 0.44 : 0.46, 0.14, alongX ? 0.46 : len + 0.44, 0.06, SNOW, 0, 2);
    }
    // Sidewalk, curb, street, and the other side.
    const [sx0, sz0] = SIDEWALK.min, [sx1, sz1] = SIDEWALK.max, mid = (sx0 + sx1) / 2, wide = sx1 - sx0;
    pushBox(b, mid, -0.035, (sz0 + sz1) / 2, wide, 0.09, sz1 - sz0, '#c9ccd2');
    for (let x = sx0 + 1.5; x < sx1; x += 1.5) pushBox(b, x, 0.0105, (sz0 + sz1) / 2, 0.025, 0.004, sz1 - sz0, '#a9adb5');
    pushBox(b, mid, -0.05, sz1 + 0.08, wide, 0.12, 0.16, '#b4b8c0');
    pushBox(b, mid, -0.09, 23, wide, 0.1, 7, '#6d737d');
    for (const z of [21.4, 24.6]) pushBox(b, mid, -0.037, z, wide, 0.01, 0.5, '#8b929d');
    pushBox(b, mid, -0.03, 27.2, wide, 0.1, 1.4, '#c9ccd2');
    // The driveway runs on to the street.
    pushBox(b, (DRIVEWAY.min[0] + DRIVEWAY.max[0]) / 2, -0.03, 18.8, DRIVEWAY.max[0] - DRIVEWAY.min[0], 0.084, 1.75, '#b9babc');
    for (const z of [14.2, 16.1]) pushBox(b, (DRIVEWAY.min[0] + DRIVEWAY.max[0]) / 2, 0.011, z, DRIVEWAY.max[0] - DRIVEWAY.min[0], 0.003, 0.03, '#85847f');
    // A path of stones from the porch.
    for (let i = 0; i < 5; i++) pushRoundedBox(b, 7.3 + Math.sin(i * 2.1) * 0.14, -0.012, 11.75 + i * 1.28, 0.78, 0.05, 0.62, 0.02, '#b7b3ab', i * 0.5, 1);
    const [mx, mz] = MAILBOX_AT;
    pushBox(b, mx, 0.45, mz, 0.08, 0.92, 0.08, '#f2ede4');
    pushRoundedBox(b, mx, 1.02, mz, 0.2, 0.22, 0.42, 0.07, '#3c6fb4', 0, 2);
    pushRoundedBox(b, mx, 1.145, mz, 0.2, 0.05, 0.4, 0.02, SNOW, 0, 1);
    pushBox(b, mx + 0.115, 1.1, mz + 0.06, 0.015, 0.16, 0.05, '#d92c3f');
    const lamp = (x: number, z: number, h: number) => {
      pushGeo(b, new THREE.CylinderGeometry(0.035, 0.05, h, 8), '#2c3138', at(x, h / 2, z));
      pushRoundedBox(b, x, h + 0.25, z, 0.26, 0.05, 0.26, 0.02, '#2c3138', 0, 1);
      pushGeo(g, new THREE.SphereGeometry(0.095, 12, 8), '#ffe9b4', at(x, h + 0.11, z));
    };
    lamp(YARD_LAMP_AT[0], YARD_LAMP_AT[1], 1.9);
    for (const x of [-8, 4, 17]) lamp(x, 27.1, 3.4);
    bareTree(b, HOUSE_DATA.outside.frontTree.at[0], HOUSE_DATA.outside.frontTree.at[1], HOUSE_DATA.outside.frontTree.height);
    neighbor(b, g, -5.5, 31.4, 8.6, 5, 5.3, '#a9bccb', '#2f5d50', -1);
    neighbor(b, g, 6.2, 31.8, 7.4, 5, 3.0, '#e9ddc8', '#a4232c', -1);
    neighbor(b, g, 17.6, 31.4, 9, 5, 5.3, '#cdb9a6', '#35507c', -1);
    // The two next door never stand between the camera and the house, so they stay when the street goes.
    const nb = newBatch(), ng = newBatch();
    neighbor(nb, ng, -12.6, 8.8, 7.6, 6, 5.3, '#dcd5c9', '#35507c', 1);
    neighbor(nb, ng, 22.4, 7.8, 8, 6, 3.0, '#b8c4b3', '#8a3a3a', 1);
    this.group.add(mesh(nb, both, 'yard-next-door'), mesh(ng, glow, 'yard-next-door-lit'));
    const still = mesh(b, both, 'yard-still'), lit = mesh(g, glow, 'yard-lit');

    // The upper part of their own house. Only from outside, for inside the camera looks over the walls.
    const t = newBatch(), tg = newBatch(), eaves = HOUSE_DATA.ceiling, wall = '#e4e0d6';
    const H = 2.75;
    pushBox(t, 9.2, H / 2, 9.77, 6.15, H, 0.14, wall);
    pushBox(t, 6.2, H / 2, 8.7, 0.14, H, 2.1, wall);
    pushBox(t, 3.1, H / 2, 7.65, 6.2, H, 0.14, wall);
    pushBox(t, 12.24, H / 2, 5, 0.14, H, 9.6, wall);
    pushBox(t, 0, H / 2, 3.9, 0.14, H, 7.6, wall);
    pushBox(t, 6.1, 0.05, 12.2, 12.6, 0.14, 0.1, '#ffffff');
    roof(t, -0.35, 12.55, -0.35, 10.15, H, 2.5, wall);
    // The garage has a roof of its own that leans against the house.
    const lean = new THREE.BoxGeometry(6.75, 0.16, 5.05);
    pushGeo(t, lean, SNOW, M().makeRotationX(0.2).setPosition(3.1, 0.56, 9.95));
    // And a small one over the door.
    const porch = new THREE.BoxGeometry(2.5, 0.14, 1.9);
    pushGeo(t, porch, SNOW, M().makeRotationX(0.16).setPosition(7.5, 0.2, 10.6));
    for (const w of HOUSE_DATA.upper.walls) {
      if (w.from[1] !== w.to[1] || w.from[1] < 9) continue;
      for (const o of w.openings) {
        if (o.kind !== 'window') continue;
        const x = w.from[0] + (o.from + o.to) / 2, wd = o.to - o.from;
        pushBox(t, x, 1.45, 9.86, wd + 0.16, 1.5, 0.05, '#ffffff');
        pushBox(tg, x, 1.45, 9.885, wd, 1.34, 0.04, '#ffdf9c');
        pushBox(t, x, 1.45, 9.91, 0.05, 1.34, 0.03, '#ffffff');
        pushBox(t, x, 1.45, 9.91, wd, 0.05, 0.03, '#ffffff');
        if (x > 8) for (const s of [-1, 1]) pushBox(t, x + s * (wd / 2 + 0.3), 1.45, 9.87, 0.38, 1.5, 0.05, '#39434d');
      }
    }
    // Colored lights along the edge of the roof.
    const bulbs = ['#ff6fa5', '#7fc4ff', '#ffe08a', '#9be7b4'];
    for (let i = 0; i < 26; i++) pushGeo(tg, new THREE.SphereGeometry(0.045, 7, 5), bulbs[i % 4], at(-0.1 + i * 0.5, i * 0.5 < 6.1 ? 0.02 : H - 0.06, i * 0.5 < 6.1 ? 12.5 : 10.24));
    this.top.add(mesh(t, both, 'yard-house-top'), mesh(tg, glow, 'yard-house-lit'));
    this.top.position.y = eaves;

    const c = newBatch();
    cane(c);
    this.canes = this.instanced(c, solid, CANES.length, 'yard-canes');
    const mb = newBatch();
    this.manEnds = snowman(mb);
    this.man = mesh(mb, solid, 'yard-snowman');
    this.man.position.set(SNOWMAN_AT[0], -0.02, SNOWMAN_AT[1]);
    const hb = newBatch();
    pushGeo(hb, new THREE.SphereGeometry(0.42, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), SNOW, M().makeScale(1, 0.62, 0.9));
    pushGeo(hb, new THREE.SphereGeometry(0.2, 12, 8), SHADE, at(0.38, 0.06, 0.18));
    this.heap = mesh(hb, solid, 'yard-snow-heap');
    this.heap.position.set(SNOWMAN_AT[0], -0.03, SNOWMAN_AT[1]);

    const oval = new THREE.CircleGeometry(1, 10);
    oval.rotateX(-Math.PI / 2);
    this.prints = new THREE.InstancedMesh(oval, print, PRINTS);
    this.prints.name = 'yard-prints';
    this.flakes = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.019, 0), white, FLAKES);
    this.flakes.name = 'yard-flakes';
    for (const im of [this.canes, this.prints, this.flakes]) im.frustumCulled = false;
    this.s.setScalar(0);
    for (let i = 0; i < PRINTS; i++) this.prints.setMatrixAt(i, this.m.compose(this.p, this.q, this.s));
    this.s.setScalar(1);
    this.around.add(still, lit, this.canes, this.man, this.heap, this.prints);

    const leaf = newBatch(), w = DOOR.width;
    pushBox(leaf, w / 2, 1.02, 0, w, 2.0, 0.06, '#a4232c');
    for (const [y, h] of [[0.53, 0.66], [1.44, 0.76]] as const) for (const z of [-0.034, 0.034]) pushBox(leaf, w / 2, y, z, w - 0.24, h, 0.012, '#871a22');
    for (const z of [-0.055, 0.055]) pushGeo(leaf, new THREE.SphereGeometry(0.035, 10, 8), '#e2be68', at(w - 0.1, 1, z));
    pushGeo(leaf, new THREE.TorusGeometry(0.17, 0.045, 8, 18), '#3d6a47', at(w / 2, 1.5, 0.06));
    pushGeo(leaf, new THREE.SphereGeometry(0.045, 8, 6), '#ff8fbd', at(w / 2, 1.34, 0.1));
    this.doorLeaf = mesh(leaf, solid, 'front-door-leaf');
    this.doorLeaf.position.set(DOOR.hinge, 0, DOOR.z);

    const panel = newBatch();
    pushBox(panel, 0, 0, 0, GARAGE.width, PANEL - 0.02, 0.05, '#f0ede7');
    for (let i = 0; i < 4; i++) for (const z of [-0.028, 0.028]) pushBox(panel, (i - 1.5) * (GARAGE.width / 4), 0, z, GARAGE.width / 4 - 0.2, PANEL - 0.2, 0.01, '#e0dbd1');
    this.garageDoor = this.instanced(panel, solid, PANELS, 'garage-door-panels');
    this.garageDoor.frustumCulled = false;

    const d = newBatch();
    littleDumpling(d);
    this.little = this.instanced(d, solid, LITTLE_COLORS.length, 'little-dumplings');
    this.little.frustumCulled = false;
    LITTLE_COLORS.forEach((hex, i) => this.little.setColorAt(i, new THREE.Color(hex)));
    this.group.add(this.around, this.top, this.flakes, this.doorLeaf, this.garageDoor);
    this.top.visible = this.flakes.visible = false;
    // The door is shut until somebody opens it, and its panels have to hang there from the start.
    this.rollDoor();
  }

  private instanced(b: GeoBatch, material: THREE.Material, n: number, name: string) {
    const one = mesh(b, material, name), im = new THREE.InstancedMesh(one.geometry, material, n);
    im.name = name;
    return im;
  }

  private put(im: THREE.InstancedMesh, i: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
    im.setMatrixAt(i, this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz)), this.s.set(sx, sy, sz)));
  }

  sync(f: YardFrame) {
    const { dt } = f;
    this.syncLittle(f);
    if (f.floor !== 'first') return;
    const outside = isOutside(f.x, f.z), still = dt === 0;
    const toward = (v: number, to: number, seconds: number) => still ? to : v + Math.sign(to - v) * Math.min(Math.abs(to - v), dt / seconds);

    this.scooter.visible = !f.riding;
    this.scooter.position.set(f.parked[0], onPorch(f.parked[0], f.parked[1]) ? PORCH.height : 0, f.parked[1]);
    this.scooter.rotation.y = f.parked[2];

    this.frontOpen = toward(this.frontOpen, gateIsOpen('front') ? 1 : 0, 0.45);
    const k = this.frontOpen * this.frontOpen * (3 - 2 * this.frontOpen);
    this.doorLeaf.rotation.y = k * 1.5;
    const before = this.garageOpen;
    this.garageOpen = toward(this.garageOpen, gateIsOpen('garage') ? 1 : 0, 1.15);
    if (before !== this.garageOpen || still) this.rollDoor();

    // Inside, seen from the front, the camera stands in the yard: then there is nothing between it and the house.
    this.around.visible = outside || f.dirZ < (this.around.visible ? 0.36 : 0.26);
    const camInHouse = f.camX > -0.1 && f.camX < 12.35 && f.camZ < (f.camX < 6.3 ? 12.3 : 9.85);
    this.rise = toward(this.rise, outside && !camInHouse ? 1 : 0, 0.28);
    this.top.visible = this.rise > 0.01;
    this.top.scale.y = Math.max(0.01, this.rise * this.rise * (3 - 2 * this.rise));
    if (this.around.visible) this.syncAround(f, outside);
    this.syncSnow(f, outside);
  }

  private rollDoor() {
    const up = this.garageOpen * this.garageOpen * (3 - 2 * this.garageOpen) * (PANELS * PANEL + 0.06);
    for (let i = 0; i < PANELS; i++) {
      const y = PANEL * (i + 0.5) + up, over = y - 1.86;
      // Up the wall, round the corner, and back under the ceiling.
      const turn = Math.max(0, Math.min(1, over / 0.42)), flat = Math.max(0, over - 0.42);
      this.put(this.garageDoor, i, GARAGE.x, Math.min(y, 1.86 + Math.sin(turn * 1.57) * 0.34), GARAGE.z - (1 - Math.cos(turn * 1.57)) * 0.34 - flat, turn * -1.57);
    }
    this.garageDoor.instanceMatrix.needsUpdate = true;
  }

  private syncAround(f: YardFrame, outside: boolean) {
    const { fun, dt } = f;
    CANES.forEach(([x, z], i) => {
      const t = fun.caneRing[i], swing = t < 1.6 ? Math.sin(t * 22) * 0.26 * (1 - t / 1.6) : 0;
      this.put(this.canes, i, x, -0.03, z, 0, i % 2 ? 2.4 : 0.5, swing + (i % 3 - 1) * 0.05);
    });
    this.canes.instanceMatrix.needsUpdate = true;
    this.heap.visible = fun.snowman === 0;
    this.man.visible = fun.snowman > 0;
    if (this.man.visible) {
      this.man.geometry.setDrawRange(0, this.manEnds[Math.min(SNOWMAN_STEPS, fun.snowman) - 1]);
      const t = fun.snowmanHop, done = fun.snowman === SNOWMAN_STEPS;
      const hop = done && t > 0 ? Math.sin(((0.7 - t) / 0.7) * Math.PI) * 0.22 : 0;
      const squash = t > 0 ? 1 + Math.sin(t * 24) * 0.07 * Math.min(1, t / 0.35) : 1;
      this.man.position.y = -0.02 + Math.max(0, hop);
      this.man.scale.set(1 / Math.sqrt(squash), squash, 1 / Math.sqrt(squash));
      // He looks the way she goes, a little.
      const want = Math.max(-0.7, Math.min(0.7, Math.atan2(f.x - SNOWMAN_AT[0], f.z - SNOWMAN_AT[1])));
      if (done) this.man.rotation.y += (want - this.man.rotation.y) * Math.min(1, dt * 1.2);
    }
    if (outside && f.y < 0.02) this.track(f);
  }

  /** Two shoes, or the three wheels of the scooter. */
  private track(f: YardFrame) {
    const far = Math.hypot(f.x - this.lastPrint[0], f.z - this.lastPrint[1]);
    if (far < (f.riding ? 0.16 : 0.36)) return;
    this.lastPrint = [f.x, f.z];
    if (far > 1.2) return;
    const onStone = (f.x > DRIVEWAY.min[0] && f.x < DRIVEWAY.max[0]) || f.z > SIDEWALK.min[1];
    const y = onStone ? 0.016 : -0.014, turn = Math.atan2(f.facingX, f.facingZ), rx = f.facingZ, rz = -f.facingX;
    const print = (side: number, back: number, w: number, l: number) => {
      this.put(this.prints, this.printAt, f.x + rx * side - f.facingX * back, y, f.z + rz * side - f.facingZ * back, 0, turn, 0, w, 1, l);
      this.printAt = (this.printAt + 1) % PRINTS;
    };
    if (f.riding) { print(-0.13, -0.2, 0.018, 0.085); print(0.13, -0.2, 0.018, 0.085); print(0, 0.25, 0.02, 0.085); }
    else { print(this.foot * 0.075, 0, 0.042, 0.095); this.foot = -this.foot; }
    this.prints.instanceMatrix.needsUpdate = true;
  }

  /** Always a few flakes outside, and many after the last candy cane or from the shaken tree. */
  private syncSnow(f: YardFrame, outside: boolean) {
    const tree = HOUSE_DATA.outside.frontTree.at, n = outside ? (f.fun.flurry > 0 ? FLAKES : 70) : 0;
    const shake = f.fun.treeShake > 0 && outside;
    this.flakes.visible = n > 0;
    if (!n) return;
    const count = Math.min(FLAKES, n + (shake ? 110 : 0));
    for (let i = 0; i < count; i++) {
      const s = this.flake[i];
      s.y -= s.v * f.dt * (i >= n ? 2.2 : 1);
      if (s.y < 0) s.y += 5;
      if (i >= n) {
        const a = i * 2.4, r = 0.2 + ((i * 0.37) % 1) * 1.1;
        this.put(this.flakes, i, tree[0] + Math.cos(a) * r, s.y * 0.8, tree[1] + Math.sin(a) * r, 0, 0, 0, 1.9);
        continue;
      }
      // A box of falling snow that goes along with her.
      const x = s.x + Math.sin(f.elapsed * 0.7 + i) * 0.25, z = s.z + Math.cos(f.elapsed * 0.5 + i * 1.3) * 0.2;
      const wrap = (v: number, c: number) => c + ((((v - c) % 12) + 18) % 12) - 6;
      const px = wrap(x, f.x), pz = wrap(z, f.z);
      const indoors = pz < (px < 6.3 ? 12.5 : 10) && px > -0.2 && px < 12.5;
      this.put(this.flakes, i, px, s.y, pz, 0, 0, 0, indoors ? 0 : f.fun.flurry > 0 ? 1.35 : 1);
    }
    this.flakes.count = count;
    this.flakes.instanceMatrix.needsUpdate = true;
  }

  private syncLittle(f: YardFrame) {
    let n = 0;
    f.fun.little.forEach((d, i) => {
      const here = d.floor === f.floor;
      // Hidden ones peek up and down.
      const y = d.y + (d.found ? d.hop : Math.max(0, Math.sin(f.elapsed * 1.7 + i * 2)) ** 6 * 0.07);
      const yaw = d.found ? d.yaw : Math.sin(f.elapsed * 0.8 + i) * 0.7;
      this.put(this.little, i, d.x, y, d.z, 0, yaw, 0, here ? 1 : 0);
      if (here) n++;
    });
    this.little.visible = n > 0;
    this.little.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    for (const o of [this.group, this.little]) o.traverse((n) => (n as THREE.Mesh).geometry?.dispose());
    for (const m of this.materials) m.dispose();
  }
}
