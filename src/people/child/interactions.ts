import * as T from 'three/webgpu';
import { solveTwoBone, setWorldQuat } from 'fresnel-engine/characters';
import type { createChild } from './model';
import { rides, type createRide } from './ride';

export const interactions = {
  reachLow: 'Reach down',
  reach: 'Reach forward',
  reachHigh: 'Reach up',
  press: 'Press',
  pull: 'Pull open',
  push: 'Push shut',
  pickup: 'Pick up',
  hold: 'Hold',
  lift: 'Lift with both hands',
  carry: 'Hold with both hands',
  hug: 'Hug a plush friend',
  toss: 'Throw underarm',
  crouch: 'Crouch',
  bed: 'Climb onto the bed',
  chair: 'Sit on a chair',
  trace: 'Draw on glass',
  scooter: 'Ride the scooter',
};
export type Interaction = keyof typeof interactions;
export const contactTime = 0.42;
const { smoothstep: ease, clamp } = T.MathUtils;
const { sin, cos, PI } = Math;
type Actor = ReturnType<typeof createChild>;
type Side = 'R' | 'L';
const both = new Set<Interaction>(['lift', 'carry', 'hug', 'bed', 'chair', 'scooter']);
export function gripSpan(move: Interaction) {
  return move === 'scooter' ? 0.15 : move === 'chair' || move === 'bed' ? 0.13 : both.has(move) ? 0.078 : 0;
}
const pointing = (move: Interaction) => move === 'trace' || move === 'press';
/** World position of the palm centre or extended index pad. */
export function handContact(actor: Actor, move: Interaction, side: Side = 'R', out = new T.Vector3()) {
  const finger = pointing(move);
  return actor.bones[`hand${side}`].localToWorld(
    finger ? out.set(side === 'L' ? 0.007 : -0.007, -0.085, 0.035) : out.set(0, -0.047, 0),
  );
}

/**
 * Targets and optional retargets are world points. For a pair the target is
 * the centre between the palms. Character navigation and object ownership
 * remain with the caller. Sample absolute seconds or step with the game clock.
 */
export function createInteractions(actor: Actor, ride?: ReturnType<typeof createRide>) {
  const { bones: b, group } = actor;
  const anchor = new T.Vector3(),
    point = new T.Vector3(),
    wrist = new T.Vector3(),
    pole = new T.Vector3();
  const desired = new T.Vector3(),
    offset = new T.Vector3(),
    dir = new T.Vector3(),
    down = new T.Vector3(0, -1, 0);
  const heading = new T.Quaternion(),
    hand = new T.Quaternion(),
    sole = new T.Quaternion();
  const up = new T.Vector3(0, 1, 0);
  const inverse = new T.Matrix4();
  let move: Interaction | null = null,
    time = 0;
  const target = new T.Vector3();
  function cancel() {
    move = null;
    time = 0;
    ride?.show(false);
    b.root.position.set(0, 0, 0);
    actor.stand();
  }
  function begin(name: Interaction, world: T.Vector3) {
    if (!Object.hasOwn(interactions, name) || !Number.isFinite(world.lengthSq()))
      throw new RangeError('Expected a move and finite world point');
    cancel();
    target.copy(world);
    move = name;
    sample(0);
  }
  function sample(t: number, world?: T.Vector3, travel = 0) {
    if (!move) return;
    if (!Number.isFinite(t) || t < 0 || !Number.isFinite(travel) || (world && !Number.isFinite(world.lengthSq())))
      throw new RangeError('Invalid interaction sample');
    time = t;
    if (world) target.copy(world);
    group.updateWorldMatrix(true, false);
    group.getWorldQuaternion(heading);
    inverse.copy(group.matrixWorld).invert();
    point.copy(target).applyMatrix4(inverse);
    const span = gripSpan(move);
    const scooter = move === 'scooter';
    const climbing = move === 'bed',
      seating = move === 'chair' || climbing;
    const p = ease(t, 0, contactTime),
      lift = ease(t, 0.48, 1.12);
    const settle = ease(t, climbing ? 0.96 : 0.46, climbing ? 1.74 : 1.19);
    const kick = climbing ? sin(PI * ease(t, 0.44, 1.32)) : 0;
    const follow = move === 'toss' ? ease(t, 0.47, 0.99) : 0;
    const grip = pointing(move) ? 0.79 : move === 'push' ? 0.12 : 0.88;
    const pickup = move === 'pickup' || move === 'lift' || move === 'hug';
    const carry = pickup ? lift : 0;
    const low = clamp((0.663 - point.y) / 0.46, 0, 1);
    const crouch = move === 'crouch' ? Math.max(0.8 * lift, low) : low;
    const action = p * (1 - carry);
    for (const bone of actor.skeleton.bones) bone.quaternion.identity();
    b.root.position.set(0, 0, 0);
    if (scooter && ride && point.y >= 0.61) {
      ride.pose('push', t % rides.push, travel);
    } else {
      // A low scooter grip is a reach down before mounting the deck.
      if (scooter) ride?.show(true);
      // The knees lead the hand, then spring back a few millimetres on pickup.
      const pitch = clamp((0.83 - point.y) * 1.27, -0.06, 0.87) * action;
      const drop = (0.332 * crouch + 0.025) * action;
      const sitHeight = point.y + 0.066 - 0.574;
      const rootY = T.MathUtils.lerp(-drop - 0.012 * sin(lift * PI * 2) * carry, sitHeight, seating ? settle : 0);
      b.root.position.set(
        0,
        rootY + (climbing ? 0.185 * kick : 0),
        seating ? settle * (point.z - 0.055) : -0.038 * crouch * action,
      );
      b.spine.rotation.x = pitch * 0.46 * (1 - settle * Number(seating)) + 0.075 * carry;
      b.chest.rotation.x = pitch * 0.54 * (1 - settle * Number(seating)) + 0.135 * kick - 0.095 * follow;
      b.chest.rotation.y = clamp(point.x, -0.22, 0.22) * p * 0.6 - 0.12 * follow;
      b.head.rotation.set(
        -0.32 * pitch + 0.064 * p + 0.07 * carry,
        clamp(point.x, -0.29, 0.29) * p,
        -0.046 * p - 0.048 * sin(PI * lift),
      );
      b.neck.rotation.x = clamp(0.85 - point.y, -0.32, 0.34) * p;
      b.upperArmL.rotation.z = 0.08 + 0.12 * sin(PI * p);
      group.updateWorldMatrix(true, true);
      for (const s of [-1, 1]) {
        const id = s > 0 ? 'L' : 'R';
        const leg = climbing ? ease(t, s > 0 ? 0.74 : 0.47, s > 0 ? 1.55 : 1.25) : 0;
        const kneeLift = climbing ? 0.34 * sin(PI * leg) : 0;
        anchor
          .set(
            s * 0.072,
            // Her shin is 26 cm long. At adult seat heights her soles cannot reach the floor.
            0.054 + kneeLift + (seating ? settle * Math.max(0, sitHeight + 0.574 - 0.26 - 0.054) : 0),
            seating ? settle * (point.z + 0.223) + 0.105 * kneeLift : 0,
          )
          .applyMatrix4(group.matrixWorld);
        pole.set(s * (0.29 - (seating ? settle * 0.235 : 0)), 0, 1).applyQuaternion(heading);
        solveTwoBone(b[`thigh${id}`], b[`shin${id}`], b[`foot${id}`], anchor, pole);
        sole.setFromAxisAngle(up, s * 0.14).premultiply(heading);
        setWorldQuat(b[`foot${id}`], sole);
      }
    }
    actor.detail({
      liftBrow: sin(PI * p) * 0.66,
      blink: 0.75 * ease(sin(t * 3.4), 0.989, 1),
      horizontal: point.x,
      vertical: point.y - 0.86,
      grip: grip * ease(t, 0.24, 0.5) * (1 - ease(follow, 0.67, 0.85)),
    });
    if (pointing(move)) b.indexR.quaternion.identity();
    group.updateWorldMatrix(true, true);
    for (const s of [-1, 1]) {
      if (s > 0 && !span) continue;
      const id = s > 0 ? 'L' : 'R';
      const upper = b[`upperArm${id}`],
        lower = b[`lowerArm${id}`],
        palm = b[`hand${id}`];
      desired.copy(point);
      desired.x += s * span;
      if (seating) {
        desired.y += 0.05 * settle;
        desired.z += 0.064 * settle;
      }
      if (move === 'pull') desired.z -= 0.132 * lift;
      if (move === 'push') desired.z += 0.072 * lift;
      if (move === 'press') desired.z += 0.012 * sin(lift * PI);
      if (pickup)
        desired.lerp(
          anchor.set(span ? s * span : -0.072, move === 'hug' ? 0.809 : 0.697, move === 'hug' ? 0.139 : 0.198),
          lift,
        );
      if (move === 'trace') {
        const a = Math.max(0, t - contactTime) * 3.2;
        desired.x += 0.071 * sin(a);
        desired.y += 0.05 * (1 - cos(a));
      }
      if (move === 'toss') {
        desired.z += 0.105 * follow - 0.154 * sin(PI * follow);
        desired.y += 0.254 * follow - 0.121 * sin(PI * follow);
      }
      // Tiny sideways correction at mid-reach. Zero by the contact frame.
      desired.x += 0.012 * sin(PI * 2 * p);
      const tip = pointing(move);
      offset.set(tip ? s * 0.007 : 0, tip ? -0.085 : -0.047, tip ? 0.035 : 0);
      const start = anchor.copy(offset).applyMatrix4(palm.matrixWorld).applyMatrix4(inverse);
      desired.lerp(start, 1 - p);
      dir.copy(desired).sub(upper.getWorldPosition(wrist).applyMatrix4(inverse));
      if (dir.lengthSq() < 1e-10) dir.copy(down);
      hand.setFromUnitVectors(pole.copy(offset).normalize(), dir.normalize());
      wrist.copy(desired).sub(offset.applyQuaternion(hand)).applyMatrix4(group.matrixWorld);
      pole.set(s * 0.73, -1, -0.32).applyQuaternion(heading);
      solveTwoBone(upper, lower, palm, wrist, pole);
      setWorldQuat(palm, hand.premultiply(heading));
    }
    group.updateMatrixWorld(true);
  }
  function step(dt: number, world?: T.Vector3, travel = 0) {
    if (!move) return;
    if (!Number.isFinite(dt) || dt < 0) throw new RangeError('Expected non-negative seconds');
    sample(time + dt, world, travel);
    actor.motion.step(Math.min(0.05, dt));
  }
  return {
    begin,
    sample,
    step,
    cancel,
    get active() {
      return move;
    },
    get elapsed() {
      return time;
    },
  };
}
