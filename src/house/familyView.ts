/**
 * The family at home (`src/house/familyView.ts`): the five-angle models from `src/people/family`,
 * placed and moved by the rows in `family.ts`. Everyone is built once and shares no light of their own.
 */
import * as THREE from 'three/webgpu';
import { createFamily } from '../people/family/model';
import { peopleOn, type HouseMove, type HousePersonRow, type TalkLine } from './family';
import type { LiveRow } from './life';
import type { LiveId } from './routines';
import { HOUSE_DATA, type HouseFloorId } from './data';
import { wallBetween } from './geometry';
import { PORCH } from './yardPlan';
import { roomAt } from './paint';
import { typing } from './everyday';

const WHO: readonly LiveId[] = ['mom', 'dad', 'nana', 'paps', 'grandma'];
/** Meters that two steps of a grown-up's walk cover, and how long the clip of them is. */
const STRIDE = 1.02;
const STRIDE_SECONDS = 1.2;
type Row = Omit<HousePersonRow, 'who' | 'move' | 'lines'> & Pick<LiveRow, 'who' | 'move' | 'lines'>;
/** Seconds that one move takes to flow into the next. */
const FLOW = 0.35;
const onPorch = (x: number, z: number) => x > PORCH.min[0] && x < PORCH.max[0] && z > PORCH.min[1] && z < PORCH.max[1];
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

type Model = ReturnType<typeof createFamily>;

class Figure {
  row: Row | null = null;
  readonly model: Model;
  readonly shadow: THREE.Mesh;
  private readonly bones: THREE.Object3D[];
  private readonly from: Float32Array;
  private move: HouseMove = 'breathe';
  private flow = 1;
  private clock: number;
  private head = 0;
  private near = 0;
  private wasHere = false;
  private glance = 0;
  /** The porch is a step up. */
  lift = 0;

  constructor(readonly who: LiveId, order: number, shadow: THREE.Mesh) {
    this.model = createFamily(who);
    this.shadow = shadow;
    this.clock = order * 1.37;
    this.bones = Object.values(this.model.bones);
    this.from = new Float32Array(this.bones.length * 7);
    for (const m of [this.model.body, this.model.portrait]) m.boundingSphere?.set(new THREE.Vector3(0, 0.9, 0.1), 1.15);
  }

  place(row: Row | null) {
    this.row = row;
    this.model.group.visible = this.shadow.visible = Boolean(row);
    if (!row) return;
    this.model.group.position.set(row.at[0], 0, row.at[1]);
    this.model.group.rotation.y = row.yaw;
    this.shadow.position.set(row.at[0], 0.017, row.at[1]);
    this.move = row.move;
    this.flow = 1;
    this.head = this.near = this.glance = 0;
    this.wasHere = false;
    this.sync(0, row.at[0], row.at[1] + 9, null);
    this.model.motion.reset();
  }

  sync(dt: number, ellaX: number, ellaZ: number, line: TalkLine | null, mouth = 0) {
    const row = this.row;
    if (!row) return;
    const { group, bones: b, motion } = this.model;

    const free = row.seat === undefined && !row.busy;
    // Those who go about the house take their models along (`life.ts`).
    const gone = Math.hypot(row.at[0] - group.position.x, row.at[1] - group.position.z);
    if (gone > 0) {
      group.position.set(row.at[0], 0, row.at[1]);
      this.shadow.position.set(row.at[0], 0.017, row.at[1]);
    }
    group.position.y = this.lift;
    const wanted = line?.who === this.who && line.move ? line.move : row.move;
    if (wanted !== this.move) {
      this.keep();
      this.move = wanted;
      this.flow = 0;
    }
    // Come near, and they look up. Those with free hands turn all the way around when she talks to them.
    const dx = ellaX - group.position.x, dz = ellaZ - group.position.z;
    const visible = Math.hypot(dx, dz) < 5 && !wallBetween(group.position.x, group.position.z, ellaX, ellaZ, row.floor);
    const here = visible && roomAt(HOUSE_DATA[row.floor].rooms, ellaX, ellaZ)?.id === row.room;
    if (here && !this.wasHere) this.glance = 1.6;
    this.wasHere = here;
    this.glance = Math.max(0, this.glance - dt);
    const close = line || (visible && (this.glance > 0 || Math.hypot(dx, dz) < 1.9)) ? 1 : 0;
    this.near += (close - this.near) * Math.min(1, dt * 5);
    const body = line && free && this.move !== 'walk' ? Math.atan2(dx, dz) : row.yaw;
    group.rotation.y += angle(body - group.rotation.y) * Math.min(1, dt * 5);
    const seen = THREE.MathUtils.clamp(angle(Math.atan2(dx, dz) - group.rotation.y), -1.05, 1.05) * this.near;
    this.head += (seen - this.head) * Math.min(1, dt * 6);

    // Slow down together with the prop. Restarting the clip would jump the
    // spoon or pencil to the beginning of a stroke when Ella walked away.
    const busy = this.move === 'color' || this.move === 'stir';
    const pause = busy ? THREE.MathUtils.smoothstep(Math.sin(this.clock * 1.46), 0.78, 1) : 0;
    if (this.move === 'walk') this.clock += (gone < 0.5 ? gone / STRIDE : 0) * STRIDE_SECONDS;
    else this.clock += dt * (busy ? (1 - this.near * 0.85) * (1 - 0.72 * pause) : 1);
    const atKeys = this.move === 'type';
    this.model.pose(this.move === 'type' ? 'sit' : this.move, this.clock, row.seat);
    if (atKeys) typing(this.model, this.clock, this.near);
    if (this.flow < 1) {
      this.flow = Math.min(1, this.flow + dt / FLOW);
      this.mix(this.flow * this.flow * (3 - 2 * this.flow));
    }
    const turn = this.head * (this.move === 'color' ? 0.8 : 1);
    b.chest.rotation.y += turn * (row.busy || atKeys || this.move === 'color' ? 0 : 0.16);
    b.neck.rotation.y += turn * 0.34;
    b.head.rotation.y += turn * 0.5;
    // Ella is small. Eyes go down to her, and up from the work.
    if (busy) b.head.rotation.x -= 0.3 * this.near + 0.065 * pause;
    else if (row.seat === undefined) b.head.rotation.x += 0.13 * this.near;
    if (line?.who === this.who && this.move !== 'laugh') {
      const t = this.clock;
      const open = mouth;
      b.mouth.position.y -= 0.012 * open;
      b.head.rotation.x += 0.035 * Math.sin(t * 4.3);
      b.head.rotation.z += 0.03 * Math.sin(t * 2.7);
    }
    group.updateMatrixWorld(true);
    motion.step(dt);
  }

  private keep() {
    this.bones.forEach((bone, i) => {
      bone.quaternion.toArray(this.from, i * 7);
      bone.position.toArray(this.from, i * 7 + 4);
    });
  }

  private mix(k: number) {
    const f = this.from;
    this.bones.forEach((bone, i) => {
      const o = i * 7;
      q.fromArray(f, o).slerp(bone.quaternion, k);
      bone.quaternion.copy(q);
      p.fromArray(f, o + 4).lerp(bone.position, k);
      bone.position.copy(p);
    });
  }
}
const q = new THREE.Quaternion();
const p = new THREE.Vector3();

/** Whether somebody at `at` stands in the picture that a camera takes of `x, z` from close by. */
export function between(at: readonly [number, number], camX: number, camZ: number, x: number, z: number): boolean {
  const len = Math.hypot(x - camX, z - camZ) || 1, dx = (x - camX) / len, dz = (z - camZ) / len;
  const px = at[0] - camX, pz = at[1] - camZ, along = px * dx + pz * dz;
  return along > -0.4 && along < len - 0.2 && Math.abs(px * dz - pz * dx) < 0.45 + Math.max(0, along) * 0.45;
}

export class FamilyView {
  private readonly figures: Figure[];
  private readonly plane: THREE.PlaneGeometry;
  private live: readonly LiveRow[] | null = null;
  private day = 0;

  constructor(
    private readonly floors: Record<HouseFloorId, THREE.Group>,
    private readonly shadowMaterial: THREE.Material,
  ) {
    this.plane = new THREE.PlaneGeometry(0.86, 0.86);
    this.plane.rotateX(-Math.PI / 2);
    this.figures = WHO.map((who, i) => this.build(who, i));
    this.setDay(1);
  }

  private build(who: LiveId, order: number) {
    const shadow = new THREE.Mesh(this.plane, this.shadowMaterial);
    shadow.name = 'person-shadow';
    const f = new Figure(who, order, shadow);
    this.floors.first.add(f.model.group, shadow);
    return f;
  }

  /** Somebody who is not in the house every day is built when they are on their way. */
  prepare(who: LiveId) {
    let f = this.figures.find((n) => n.who === who);
    if (!f) {
      f = this.build(who, this.figures.length);
      f.place(null);
      this.figures.push(f);
    }
    return f;
  }

  /** From now on everyone is where `rows` says, and goes where it goes. */
  follow(rows: readonly LiveRow[] | null) {
    this.live = rows;
    this.day = 0;
    for (const f of this.figures) f.place(null);
    if (rows) this.meet();
  }

  /** Who came, and who is gone. */
  private meet() {
    for (const row of this.live!) {
      const f = this.prepare(row.who);
      if (f.row === row) continue;
      this.floors[row.floor].add(f.model.group, f.shadow);
      f.place(row);
    }
    for (const f of this.figures) if (f.row && !this.live!.includes(f.row as LiveRow)) f.place(null);
  }

  private schedule?: readonly HousePersonRow[];

  setDay(day: number, schedule?: readonly HousePersonRow[]) {
    if (day === this.day && schedule === this.schedule) return;
    this.live = null;
    this.schedule = schedule;
    this.day = day;
    const rows = peopleOn(day, schedule);
    for (const f of this.figures) {
      const row = rows.find((r) => r.who === f.who) ?? null;
      if (row) this.floors[row.floor].add(f.model.group, f.shadow);
      f.place(row);
    }
  }

  /** Only those on her floor move. The other floor is not drawn. Who stands before the camera of a talk is left out. */
  sync(floor: HouseFloorId, dt: number, ellaX: number, ellaZ: number, talk: { who: LiveId; line: TalkLine; mouth:number } | null, camX = 0, camZ = 0) {
    if (this.live) this.meet();
    for (const f of this.figures) {
      if (f.row) f.lift = onPorch(f.row.at[0], f.row.at[1]) && f.row.floor === 'first' ? PORCH.height : 0;
      if (f.row?.floor === floor) f.sync(dt, ellaX, ellaZ, talk?.who === f.who ? talk.line : null, talk?.mouth);
      if (f.row) f.model.group.visible = f.shadow.visible = !talk || talk.who === f.who || !between(f.row.at, camX, camZ, ellaX, ellaZ);
    }
  }

  dispose() {
    for (const f of this.figures) {
      f.model.dispose();
      f.shadow.geometry.dispose();
    }
  }
}
