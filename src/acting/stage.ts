import * as T from 'three/webgpu';
import { createChild } from '../people/child/model';
import { createFamily } from '../people/family/model';
import { reachTo } from '../people/family/reach';
import { setWorldQuat } from 'fresnel-engine/characters';
import { performanceAt, type Take } from './take';
import { scenery } from './set';
import type { StoryBeatKind } from '../shell/story';

type Rig = ReturnType<typeof createChild> | ReturnType<typeof createFamily>;
type Pose = ReturnType<typeof performanceAt>['child'];
type Side = 'L' | 'R';
const up = new T.Vector3(0, 1, 0);
const down = new T.Vector3(0, -1, 0);

/** Hand positions are palm centres, including on a scaled family rig. */
export function reach(actor: Rig, side: Side, target: T.Vector3) {
  const b = actor.bones,
    upper = b[`upperArm${side}`],
    hand = b[`hand${side}`];
  const shoulder = upper.getWorldPosition(new T.Vector3());
  const scale = upper.getWorldScale(new T.Vector3()).x;
  const axis = target.clone().sub(shoulder).normalize();
  const wrist = target.clone().addScaledVector(axis, -0.047 * scale);
  reachTo(upper, b[`lowerArm${side}`], hand, wrist, new T.Vector3(side === 'R' ? -0.42 : 0.42, -1, -0.26));
  setWorldQuat(hand, new T.Quaternion().setFromUnitVectors(down, axis));
}
export function palm(actor: Rig, side: Side) {
  return actor.bones[`hand${side}`].localToWorld(new T.Vector3(0, -0.047, 0));
}

function direct(actor: Rig, pose: Pose, t: number, isElla: boolean) {
  const { key, mouth } = pose,
    b = actor.bones;
  actor.group.position.set(pose.x, 0, pose.z);
  actor.group.rotation.y = pose.yaw;
  const eyes = key.look === 'camera' ? -pose.yaw : key.look === 'away' ? (isElla ? -0.95 : 0.92) : 0;
  // Looking down is mostly the eyes: a deeply bent head turns level brows into a frown.
  const pitch = key.look === 'hands' ? 0.2 : key.look === 'partner' ? (isElla ? -0.31 : 0.21) : 0;
  b.neck.rotation.y = eyes * 0.3;
  b.head.rotation.y = eyes * 0.53;
  b.head.rotation.x += pitch + 0.022 * Math.sin(t * 3.2) + 0.024 * mouth;
  b.head.rotation.z = key.gesture === 'listen' ? 0.1 : 0.012 * Math.cos(t * 4);
  b.chest.rotation.x += 0.041 * Number(key.look === 'hands');
  actor.detail({
    openMouth: mouth,
    horizontal: eyes * 0.62,
    vertical: key.look === 'hands' ? -0.6 : -pitch,
    blink: Math.max(0, 1 - Math.abs(((t * 0.26) % 1) - 0.6) * 36),
    liftBrow: key.gesture === 'smile' ? 0.84 : key.look === 'hands' ? 0.9 : 0.4,
    grip: key.gesture === 'spoon' ? 0.92 : 0,
  });
  if (!isElla) b.mouth.position.y -= mouth * 0.009;
  if (key.gesture === 'wave') {
    const blend = T.MathUtils.smoothstep(pose.elapsed, 0, 0.23);
    const arm = isElla ? b.upperArmR : b.upperArmL,
      elbow = isElla ? b.lowerArmR : b.lowerArmL;
    arm.rotation.z = (isElla ? -1 : 1) * blend * 1.64;
    elbow.rotation.z = (isElla ? -1 : 1) * blend * (1.29 + 0.3 * Math.sin(t * 9));
    arm.rotation.x = -0.36 * blend;
  }
  actor.group.updateMatrixWorld(true);
}

export function createStage() {
  const group = new T.Group();
  const set = scenery();
  // Her everyday face for the letter and bedtime, her glad one whenever Grandma is there.
  const everyday = createChild('hoodie', false),
    glad = createChild('hoodie', false, 'smile');
  const grandma = createFamily('grandma', false),
    mom = createFamily('mom', false);
  const all = [everyday, glad, grandma, mom];
  const scales = { grandma: grandma.group.scale.x, mom: mom.group.scale.x };
  group.add(...Object.values(set), ...all.map((a) => a.group));
  const goal = new T.Vector3();
  const local = new T.Vector3();
  const base = everyday.bones.root.position.clone();
  function sample(
    kind: StoryBeatKind,
    take: Take,
    t: number,
    dt: number,
    camera: T.PerspectiveCamera,
    pulse = 0,
    echo = 0,
    calm = false,
  ) {
    const f = performanceAt(take, t);
    const adult = take.actors[1].name === 'mom' ? mom : grandma;
    const bed = kind === 'bed',
      kitchen = kind === 'memory';
    const child = adult === grandma && !bed ? glad : everyday;
    everyday.group.visible = child === everyday;
    glad.group.visible = child === glad;
    mom.group.visible = !bed && adult === mom;
    grandma.group.visible = !bed && adult === grandma;
    set.bed.visible = bed;
    set.table.visible = !bed;
    set.kitchen.visible = kitchen;
    set.room.visible = set.lights.visible = !kitchen;
    set.christmas.visible = kitchen;
    set.letter.visible = kind === 'table';
    set.screen.visible = kind === 'phone';
    set.screen.position.set(f.adult.x, 0, f.adult.z);
    adult.group.scale.setScalar(scales[adult === mom ? 'mom' : 'grandma'] * (set.screen.visible ? 1.25 : 1));
    const lens = calm ? performanceAt(take, 0).camera : f.camera;
    camera.fov = lens.fov;
    const extra = Math.max(0, 1 / camera.aspect - 1) * 0.63;
    camera.position.set(lens.x, lens.y, lens.z + extra);
    camera.up.copy(up);
    camera.lookAt(lens.targetX, lens.targetY, lens.targetZ);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld(true);
    if (kitchen) {
      // Keep the optically soft family portrait behind both actors at every
      // Director key. At narrower aspects crop the room rather than stretching faces.
      const depth = 5;
      const span =
        2 * depth * Math.tan(T.MathUtils.degToRad(camera.fov * 0.5)) * Math.max(1, (camera.aspect * 9) / 16);
      set.christmas.position.set(0, 0, -depth).applyMatrix4(camera.matrixWorld);
      set.christmas.quaternion.copy(camera.quaternion);
      set.christmas.scale.setScalar(span * 1.003);
    }
    const b = child.bones;
    for (const bone of child.skeleton.bones) bone.quaternion.identity();
    b.root.position.copy(base);
    b.upperArmL.rotation.z = 0.12;
    b.upperArmR.rotation.z = -0.12;
    if (bed) {
      b.root.position.set(0, 0.53 + 0.066 - 0.574, -0.055);
      for (const side of ['L', 'R'] as const) {
        b[`thigh${side}`].rotation.x = -Math.PI / 2;
        b[`shin${side}`].rotation.x = Math.PI / 2;
      }
    }
    direct(child, f.child, t, true);
    if (!bed) {
      adult.pose(f.adult.key.gesture === 'smile' ? 'laugh' : 'breathe', t);
      direct(adult, f.adult, t + 0.7, false);
      if (set.screen.visible) {
        // Pin the portrait to the screen regardless of the actor's height.
        const head = adult.bones.head.getWorldPosition(local);
        adult.group.position.y += 1.29 - head.y;
        adult.group.position.x += f.adult.x - 0.048 - head.x;
        adult.group.position.z += f.adult.z - head.z;
        adult.group.updateMatrixWorld(true);
        if (f.adult.key.gesture === 'wave') {
          const lift = T.MathUtils.smoothstep(f.adult.elapsed, 0, 0.35);
          // Fold the elbow under the wrist to fit the call's narrow frame.
          const { upperArmL, lowerArmL, handL } = adult.bones;
          const wrist = goal.set(
            f.adult.x + 0.158 + 0.015 * Math.sin(t * 9),
            0.98 + lift * 0.303,
            f.adult.z + 0.22,
          );
          reachTo(upperArmL, lowerArmL, handL, wrist, local.set(-0.2, -1, 0.08));
          setWorldQuat(
            adult.bones.handL,
            new T.Quaternion().setFromEuler(new T.Euler(0, 0, Math.PI + 0.3 * Math.sin(t * 9))),
          );
        }
        adult.group.updateMatrixWorld(true);
      }
    }
    const touching =
      !set.screen.visible && !bed && f.child.key.gesture === 'touch' && f.adult.key.gesture === 'touch';
    set.spoon.visible = kitchen;
    const beat = T.MathUtils.clamp(pulse, 0, 1);
    if (kitchen) {
      // Anticipate the Director's hand-off key so scrubbing never leaves
      // a spoon in the air. Once released, both ends rest across the rim.
      const tapping = f.adult.key.gesture === 'spoon';
      const handoff = take.actors[1].keys.find((key) => key.gesture === 'touch')?.time;
      const rest = handoff === undefined ? 0 : T.MathUtils.smoothstep(t, handoff - 0.34, handoff);
      set.spoon.rotation.z = T.MathUtils.lerp(tapping ? -1.04 - beat * 0.12 : -1.1, -Math.PI / 2, rest);
      set.spoon.position
        .set(0.045, tapping ? 0.989 + 0.045 * (1 - beat) : 0.989, 0.358)
        .lerp(local.set(-0.104, 0.998, 0.398), rest);
      set.spoon.updateMatrixWorld(true);
      if (rest < 1) reach(adult, 'R', set.spoon.localToWorld(goal.set(0, 0.205, 0)));
      // Support the right ear of the pot with Grandma's free hand.
      reach(adult, 'L', goal.set(0.225, 0.928, 0.404));
      if (!touching) {
        const replying = f.child.key.gesture === 'echo' || echo > 0;
        const lift = replying ? 0.075 * (1 - T.MathUtils.clamp(echo, 0, 1)) : 0;
        reach(child, 'L', goal.set(-0.146, 0.931 + lift, 0.383));
      }
    }
    if (touching) {
      goal.set((f.child.x + f.adult.x) / 2, 1.025, (f.child.z + f.adult.z) / 2 + 0.05);
      const blend = T.MathUtils.smoothstep(Math.min(f.child.elapsed, f.adult.elapsed), 0, 0.32);
      if (kitchen) local.set(-0.146, 0.931, 0.383);
      else local.copy(palm(child, 'L'));
      reach(child, 'L', local.lerp(goal, blend));
      if (kitchen) set.spoon.localToWorld(local.set(0, 0.205, 0));
      else local.copy(palm(adult, 'R'));
      reach(adult, 'R', local.lerp(goal, blend));
    } else if (!kitchen) {
      if (f.child.key.gesture === 'echo' || echo > 0) {
        const tap = bed ? Math.max(0, Math.cos((t - 1.45) * Math.PI * 3.6)) ** 4 : echo;
        const y = bed ? 0.54 : 0.76;
        reach(
          child,
          bed ? 'R' : 'L',
          goal.set(bed ? -0.17 : -0.27, y + 0.09 * (1 - tap), bed ? 0.18 : 0.287),
        );
      } else if (f.child.key.gesture === 'reach') reach(child, 'L', goal.set(-0.25, 0.78, 0.32));
      if (!bed && f.adult.key.gesture === 'reach') reach(adult, 'R', goal.set(0.18, 1.016, 0.373));
    }
    for (const actor of all)
      if (actor.group.visible) {
        actor.group.updateMatrixWorld(true);
        if (dt > 0) actor.motion.step(Math.min(dt, 0.05));
        else actor.motion.reset();
        actor.faceCamera?.(camera);
        if (!dt) actor.skeleton.update();
      }
    return { child, adult, touching, spoon: set.spoon, background: set.christmas };
  }
  function dispose() {
    for (const actor of all) actor.dispose();
    set.christmas.material.map?.dispose();
    for (const mesh of Object.values(set)) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    group.removeFromParent();
  }
  return { group, sample, dispose };
}
