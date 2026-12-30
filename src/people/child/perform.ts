import * as T from 'three/webgpu';
import { solveTwoBone, setWorldQuat } from 'fresnel-engine/characters';
import type { createChild } from './model';
import { upwardGlance } from './gestures';
import { sample } from './choreography';
import { durations, type Action } from './score';
import type { Pose } from '../moves';

type Actor = ReturnType<typeof createChild>;
const rad = Math.PI / 180,
  ease = T.MathUtils.smoothstep;
const { sin, cos, PI } = Math;
const planted = new Set<Action>([
  'ready',
  'notice',
  'left',
  'right',
  'charge',
  'throw',
  'catch',
  'fore',
  'sweep',
  'offer',
  'pocket',
]);
/** Independent of the arena's heading. The caller still owns steering, translation and the music clock. */
export function performer(actor: Actor) {
  const { bones: b, group } = actor;
  const anchor = new T.Vector3(),
    pole = new T.Vector3(),
    axis = new T.Vector3();
  const current = new T.Quaternion(),
    base = new T.Quaternion(),
    euler = new T.Euler();
  const past = actor.skeleton.bones.map((j) => j.quaternion.clone());
  const lastRoot = new T.Vector3();
  let previous: Action | undefined,
    transition = 0;
  function rotate(j: T.Object3D, x: number, y = 0, z = 0) {
    j.rotation.set(x * rad, y * rad, z * rad, 'YXZ');
  }
  function plant(sign: number, advance = 0, lift = 0, apart = 0.104, stagger = 0.063) {
    const id = sign > 0 ? 'L' : 'R';
    const ankle = b[`foot${id}`];
    anchor.set(sign * apart, 0.054 + lift, sign * stagger + advance).applyMatrix4(group.matrixWorld);
    pole.set(0.19 * sign, 0, 1).applyQuaternion(base);
    solveTwoBone(b[`thigh${id}`], b[`shin${id}`], ankle, anchor, pole);
    current.copy(base).multiply(new T.Quaternion().setFromAxisAngle(axis.set(0, 1, 0), sign * 0.17));
    setWorldQuat(ankle, current);
  }
  function pose(move: Action, time: number, dt = 0, beat = time * 2) {
    const t = T.MathUtils.clamp(time / durations[move], 0, 1);
    const p = sample(move, time);
    const lead = sample(move, time + 0.028);
    const lag = sample(move, time - 0.041);
    if (!dt) transition = 0;
    else if (previous && previous !== move) {
      actor.skeleton.bones.forEach((j, i) => past[i].copy(j.quaternion));
      lastRoot.copy(b.root.position);
      transition = 0.088;
    }
    previous = move;
    group.updateWorldMatrix(true, false);
    group.getWorldQuaternion(base);
    rotate(b.root, 0, p.turn);
    rotate(b.hips, 0, (lead.twist - p.twist) * 0.33, p.roll);
    rotate(b.spine, p.lean * 0.46, p.twist * 0.42, p.tilt * 0.5);
    rotate(b.chest, p.lean * 0.54, p.twist * 0.58, p.tilt * 0.5);
    const glance =
      move === 'notice'
        ? upwardGlance(ease(t, 0, 0.24), p.look / 23)
        : move === 'laugh'
          ? upwardGlance(-p.nod / 31, 0.35, true)
          : undefined;
    if (glance) {
      b.neck.rotation.set(0, 0, 0);
      b.head.rotation.set(glance.pitch, glance.yaw, glance.lean, 'YXZ');
    } else {
      rotate(b.neck, p.nod * 0.45, p.look * 0.4);
      rotate(b.head, p.nod * 0.55, p.look * 0.6, -p.tilt * 0.42);
    }
    function limbs(s: number, [pitch, bend, spread, across]: Pose['r'], [hip, knee, out, toe]: Pose['a']) {
      const side = s > 0 ? 'L' : 'R';
      rotate(b[`upperArm${side}`], pitch, -s * across, s * spread);
      rotate(b[`lowerArm${side}`], bend);
      rotate(
        b[`hand${side}`],
        s > 0 ? p.open * 12 : T.MathUtils.clamp((lag.pitch - p.pitch) * 0.26, -24, 24),
        0,
        s > 0 ? p.open * 64 : 0,
      );
      rotate(b[`thigh${side}`], hip, 0, s * out);
      rotate(b[`shin${side}`], knee);
      rotate(b[`foot${side}`], toe - hip - knee, s * 7, -s * out);
      return (
        (0.02 + 0.26 * cos(hip * rad) + 0.26 * cos((hip + knee) * rad)) * cos(out * rad) +
        0.054 * cos(toe * rad) +
        (toe > 0 ? 0.145 : -0.045) * sin(toe * rad) -
        s * 0.072 * sin(p.roll * rad)
      );
    }
    let height = Math.max(limbs(1, p.l, p.b), limbs(-1, p.r, p.a));
    if (move === 'beaten') height = T.MathUtils.lerp(height, 0.14, ease(t, 0.51, 0.87));
    if (planted.has(move)) height = Math.min(0.562, height);
    b.root.position.set(p.x * 0.72, height - 0.594 + p.y * 0.72, p.z * 0.72);
    if (planted.has(move)) {
      const step = move === 'throw' || move === 'left' || move === 'right' || move === 'fore';
      // Step onto the forward foot. Only the trailing foot leaves
      // the floor after contact. Both feet finish in a stable stance.
      const f = step ? ease(t, 0.04, move === 'throw' ? 0.31 : 0.42) : 0;
      const follow = step ? ease(t, move === 'throw' ? 0.38 : 0.54, 0.97) : 0;
      plant(1, 0.11 * f, 0.064 * sin(PI * f));
      plant(-1, 0.063 * follow, (move === 'throw' ? 0.16 : 0.082) * sin(PI * follow));
    }
    const hurt = move.startsWith('hit') || move === 'beaten';
    const laugh = move === 'laugh' || move.endsWith('Chorus');
    const sleepy = move === 'wake' ? 1 - ease(t, 0.24, 0.4) : move === 'beaten' ? ease(t, 0.35, 0.72) : 0;
    const blink = hurt ? 1 - ease(t, 0.15, 0.38) : move === 'ready' ? 1 - ease(Math.abs(t - 0.57), 0, 0.022) : 0;
    actor.detail({
      horizontal: glance?.horizontal ?? p.look / 38,
      vertical: glance?.vertical ?? -p.nod / 52,
      blink: Math.max(blink, sleepy, laugh ? 0.52 * sin(PI * t) ** 2 : 0),
      liftBrow: hurt ? -0.89 : move === 'notice' ? 0.82 : laugh ? 0.64 : move === 'ready' ? 0 : -0.5,
      openMouth: laugh ? sin(PI * t) : hurt ? -0.8 : 0,
      grip: move === 'table' ? 0.4 : 0,
      beat: move === 'ready' || move === 'notice' || move === 'table' ? beat : undefined,
    });

    if (transition > 0) {
      transition = Math.max(0, transition - dt);
      const w = ease(transition, 0, 0.088);
      actor.skeleton.bones.forEach((j, i) => j.quaternion.slerp(past[i], w));
      b.root.position.lerp(lastRoot, w);
    }
    const hat = b.hat,
      stick = b.staff;
    function aim(prop: T.Object3D, x: number, y: number, z: number) {
      current.setFromEuler(euler.set(x * rad, y * rad, z * rad, 'YXZ')).premultiply(base);
      setWorldQuat(prop, current);
    }
    aim(stick, p.pitch * 0.88 + lag.pitch * 0.12, p.turn + p.yaw, 0);
    aim(hat, 0, p.turn + lag.twist, lag.brim);
    stick.position.copy(actor.rig.gripR.position);
    stick.scale.setScalar(p.stick);
    if (actor.shaft && p.stick > 0) {
      // Feed the bamboo through the grip if its lower end would cross
      // the floor. Keep the shaft on the same line through the palm.
      const y = group.worldToLocal(stick.getWorldPosition(anchor)).y;
      stick.getWorldQuaternion(current);
      const vertical = axis
        .set(0, 1, 0)
        .applyQuaternion(current)
        .dot(pole.set(0, 1, 0).applyQuaternion(base));
      const length = vertical >= 0 ? actor.shaft.butt : actor.shaft.tip;
      if (Math.abs(vertical) > 0.001) {
        const feed = Math.max(0, length * p.stick - (y - 0.018) / Math.abs(vertical));
        stick.position.add(axis.set(0, Math.sign(vertical) * feed, 0).applyQuaternion(stick.quaternion));
      }
    }
    hat.scale.setScalar(p.hat);
    hat.position.copy(actor.rig.gripL.position);
    // The airborne hat stays in the same draw as the staff. Its origin
    // travels out and back relative to the palm, even under a turned parent.
    const flight =
      move === 'throw'
        ? ease(t, 0.3, 1)
        : move === 'catch'
          ? 1 - ease(t, 0, 0.25)
          : move === 'hatChorus'
            ? Math.max(0, sin(PI * (time * 2 - 1))) * (time >= 0.5 ? 1 : 0)
            : 0;
    if (flight > 0) {
      b.handL.getWorldQuaternion(current).invert().multiply(base);
      hat.position.add(axis.set(0.17 * flight, 0.25 * flight, 1.05 * flight).applyQuaternion(current));
      hat.rotateY(flight * 2 * PI);
    }
    if (dt) actor.motion.step(dt);
    else actor.motion.reset();
  }
  /** Legs of someone who simply stands: nearly straight, side by side, the weight wandering a little. */
  function stand(time: number) {
    const sway = sin(time * 0.7);
    group.updateWorldMatrix(true, false);
    group.getWorldQuaternion(base);
    rotate(b.root, 0);
    rotate(b.hips, 0, 0, 1.2 * sway);
    b.root.position.set(0.009 * sway, -0.011 - 0.002 * sin(time * 1.9), 0);
    plant(1, 0, 0, 0.079, 0.018);
    plant(-1, 0, 0, 0.079, 0.018);
  }
  return { pose, stand };
}
