/**
 * The family at home (`src/house/familyView.ts`): the five-angle models from `src/people/family`,
 * placed and moved by the rows in `family.ts`. Everyone is built once and shares no light of their own.
 */
import * as THREE from 'three/webgpu';
import { createFamily } from '../people/family/model';
import { peopleOn, type HouseMove, type HousePersonId, type HousePersonRow, type TalkLine } from './family';
import { HOUSE_DATA, type HouseFloorId } from './data';
import { wallBetween } from './geometry';
import { roomAt } from './paint';
import { typing } from './everyday';

const WHO: readonly HousePersonId[] = ['mom', 'dad', 'nana', 'paps'];
/** Seconds that one move takes to flow into the next. */
const FLOW = 0.35;
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

type Model = ReturnType<typeof createFamily>;

class Figure {
  row: HousePersonRow | null = null;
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

  constructor(readonly who: HousePersonId, order: number, shadow: THREE.Mesh) {
    this.model = createFamily(who);
    this.shadow = shadow;
    this.clock = order * 1.37;
    this.bones = Object.values(this.model.bones);
    this.from = new Float32Array(this.bones.length * 7);
    for (const m of [this.model.body, this.model.portrait]) m.boundingSphere?.set(new THREE.Vector3(0, 0.9, 0.1), 1.15);
  }

  place(row: HousePersonRow | null) {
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
    const body = line && free ? Math.atan2(dx, dz) : row.yaw;
    group.rotation.y += angle(body - group.rotation.y) * Math.min(1, dt * 5);
    const seen = THREE.MathUtils.clamp(angle(Math.atan2(dx, dz) - group.rotation.y), -1.05, 1.05) * this.near;
    this.head += (seen - this.head) * Math.min(1, dt * 6);

    // Slow down together with the prop. Restarting the clip would jump the
    // spoon or pencil to the beginning of a stroke when Ella walked away.
    const busy = this.move === 'color' || this.move === 'stir';
    const pause = busy ? THREE.MathUtils.smoothstep(Math.sin(this.clock * 1.46), 0.78, 1) : 0;
    this.clock += dt * (busy ? (1 - this.near * 0.85) * (1 - 0.72 * pause) : 1);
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

export class FamilyView {
  private readonly figures: Figure[];
  private day = 0;

  constructor(
    private readonly floors: Record<HouseFloorId, THREE.Group>,
    shadowMaterial: THREE.Material,
  ) {
    const plane = new THREE.PlaneGeometry(0.86, 0.86);
    plane.rotateX(-Math.PI / 2);
    this.figures = WHO.map((who, i) => {
      const shadow = new THREE.Mesh(plane, shadowMaterial);
      shadow.name = 'person-shadow';
      const f = new Figure(who, i, shadow);
      floors.first.add(f.model.group, shadow);
      return f;
    });
    this.setDay(1);
  }

  private schedule?: readonly HousePersonRow[];

  setDay(day: number, schedule?: readonly HousePersonRow[]) {
    if (day === this.day && schedule === this.schedule) return;
    this.schedule = schedule;
    this.day = day;
    const rows = peopleOn(day, schedule);
    for (const f of this.figures) {
      const row = rows.find((r) => r.who === f.who) ?? null;
      if (row) this.floors[row.floor].add(f.model.group, f.shadow);
      f.place(row);
    }
  }

  /** Only those on her floor move. The other floor is not drawn. */
  sync(floor: HouseFloorId, dt: number, ellaX: number, ellaZ: number, talk: { who: HousePersonId; line: TalkLine; mouth:number } | null) {
    for (const f of this.figures) {
      if (f.row?.floor === floor) f.sync(dt, ellaX, ellaZ, talk?.who === f.who ? talk.line : null, talk?.mouth);
    }
  }

  dispose() {
    for (const f of this.figures) {
      f.model.dispose();
      f.shadow.geometry.dispose();
    }
  }
}
