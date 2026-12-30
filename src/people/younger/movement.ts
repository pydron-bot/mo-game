import * as T from 'three/webgpu';
import { setWorldQuat } from 'fresnel-engine/characters';
import { reachTo } from '../family/reach';
import { sides, sizes } from './rig';
import type { Younger } from './model';
import type { Mood } from './face';

export const moves = {
  baby: { sit: 3.6, look: 4, clap: 1.8, crawl: 1.6, sleep: 4.5, held: 3.8 },
  toddler: { stand: 3.4, steps: 1.52, squat: 3.2, draw: 2.8, reach: 2.6 },
};
export type Move = keyof typeof moves.baby | keyof typeof moves.toddler;
const { sin, cos, PI } = Math;
const V = T.Vector3;
const X = new V(1, 0, 0);
const pitch = (x: number) => new T.Quaternion().setFromAxisAngle(X, x);

// Absolute time is important in the editor. The same sample must work backwards,
// on a cut, or after another clip has left the rig in a different pose.
export function pose(a: Younger, move: Move | 'rest', seconds: number, mood?: Mood) {
  const list: Record<string, number> = moves[a.age];
  if (!Number.isFinite(seconds) || (move !== 'rest' && !Object.hasOwn(list, move)))
    throw RangeError('Unknown clip or time');
  const b = a.bones,
    d = sizes[a.age],
    baby = a.age === 'baby';
  const t = (seconds * 2 * PI) / (list[move] ?? 1),
    pulse = 0.5 - 0.5 * cos(t),
    stride = sin(t);
  const seated = move === 'sit' || move === 'look' || move === 'clap',
    crawl = move === 'crawl',
    held = move === 'held',
    walk = move === 'steps',
    draw = move === 'draw',
    squat = move === 'squat' ? pulse : 0,
    up = move === 'reach' ? pulse : 0;
  a.expression(mood ?? (move === 'sleep' ? 'sleepy' : move === 'clap' ? 'laughing' : 'calm'));
  for (const bone of Object.values(b)) bone.quaternion.identity();
  b.hips.position.set(0, d.hip * 0.001, 0);
  a.pencil.visible = draw;
  if (move === 'rest') {
    a.group.updateMatrixWorld(true);
    return;
  }
  let lean = 0.02 * stride,
    look = 0;
  if (seated) {
    b.hips.position.y = a.close ? 0.0665 : 0.0645;
    lean = move === 'clap' ? 0.07 + 0.04 * sin(3 * t - 0.45) : 0.04 + 0.03 * sin(t - 0.38);
    if (move === 'look') {
      b.head.rotation.y = 0.83 * stride;
      b.chest.rotation.y = 0.36 * sin(t - 0.54);
      b.head.rotation.z = -0.11 * stride;
    }
    look = -0.09 + 0.06 * stride;
  } else if (crawl) {
    b.hips.position.set(0.01 * stride, 0.13 + 0.002 * cos(2 * t), 0);
    lean = 1.435 + 0.021 * sin(2 * t - 0.45);
    look = 0.17 + 0.042 * sin(2 * t);
    b.head.rotation.y = 0.09 * stride;
  } else if (move === 'sleep') {
    b.hips.position.set(-0.12, 0.162 + 0.002 * stride, 0);
    b.hips.rotation.z = -1.62;
    b.chest.rotation.x = 0.055 + 0.025 * stride;
    b.head.rotation.y = -0.16;
  } else if (held) {
    lean = -0.055 + 0.018 * sin(t - 0.48);
    look = -0.045 + 0.04 * stride;
    b.head.rotation.y = -0.32 + 0.16 * stride;
    b.head.rotation.z = 0.09;
  } else if (walk) {
    b.hips.position.set(-0.027 * cos(t), 0.311 - 0.007 * stride ** 2, 0);
    b.chest.rotation.z = 0.11 * cos(t - 0.3);
    b.head.rotation.z = -0.05 * cos(t);
    lean = 0.09 + 0.03 * sin(t * 2);
    look = 0.05;
  } else if (draw) {
    b.hips.position.y = 0.08;
    lean = 0.72 + 0.035 * sin(3 * t - 0.45);
    look = 0.89 + 0.04 * sin(3 * t);
    b.head.rotation.y = -0.09 + 0.13 * stride;
  } else {
    b.hips.position.set(0, 0.323 - 0.172 * squat, -0.079 * squat);
    lean = 0.64 * squat - 0.045 * up + 0.012 * stride;
    look = 0.41 * squat - 0.48 * up + 0.035 * stride;
  }
  // The hips carry the body over the knees. Distribute neck flexion
  // across the two joints so the head can look up on all fours.
  if (move === 'stand' || move === 'reach') {
    b.spine.rotation.x = lean;
  } else b.hips.rotation.x = lean;
  b.neck.rotation.x = 0.54 * (look - lean);
  b.head.rotation.x = 0.46 * (look - lean);
  if (!baby) b.mane.rotation.x = -look + 0.044 * sin(t - 0.55);
  a.group.updateMatrixWorld(true);
  const frame = a.group.getWorldQuaternion(new T.Quaternion());
  for (const side of sides) {
    const s = side === 'L' ? 1 : -1,
      thigh = b[`thigh${side}`],
      shin = b[`shin${side}`],
      foot = b[`foot${side}`],
      upper = b[`upperArm${side}`],
      lower = b[`lowerArm${side}`],
      hand = b[`hand${side}`];
    function limb(leg: boolean, x: number, y: number, z: number, pole: T.Vector3, orientation: T.Quaternion) {
      const end = leg ? foot : hand;
      reachTo(
        leg ? thigh : upper,
        leg ? shin : lower,
        end,
        a.group.localToWorld(new V(s * x, y, z)),
        pole.applyQuaternion(frame),
      );
      setWorldQuat(end, orientation.premultiply(frame));
    }
    if (seated || draw) {
      if (draw)
        limb(
          true,
          0.1,
          0.069,
          0.143,
          new V(s, 0.18, 0.05),
          new T.Quaternion().setFromEuler(new T.Euler(-0.26, -s * 1.3, 0)),
        );
      else limb(true, 0.112, 0.055, 0.153, new V(s * 0.18, 1, 0), pitch(-1.28));
    } else if (crawl) {
      // Opposite knee and palm move together.
      thigh.rotation.x = -lean + 0.28 * s * stride;
      shin.rotation.x = 1.68 - 0.28 * s * stride;
      foot.rotation.x = -1.67;
    } else if (held) {
      thigh.rotation.set(-1.49 + 0.055 * s * stride, 0, s * 0.33);
      shin.rotation.x = 1.2 + 0.09 * s * stride;
    } else if (move === 'sleep') {
      thigh.rotation.x = -0.66 - 0.11 * s;
      shin.rotation.x = 0.93;
    } else if (walk || squat) {
      const lift = walk ? 0.029 * Math.max(0, s * cos(t)) ** 2 : 0;
      limb(true, 0.062, 0.053 + lift, walk ? 0.069 * s * stride : 0, new V(s * 0.36, 0, 1), pitch(0));
    }
    if (move === 'clap') {
      const open = (0.5 + 0.5 * cos(3 * t)) ** 1.6;
      limb(
        false,
        0.023 + 0.097 * open,
        0.226 + 0.012 * sin(3 * t),
        0.139 - 0.025 * open,
        new V(s, -1, 0),
        pitch(-2.42),
      );
    } else if (crawl) {
      const lift = 0.026 * Math.max(0, -s * cos(t)) ** 2;
      limb(
        false,
        0.084,
        (a.close ? 0.023 : 0.02) + lift,
        0.2 - 0.043 * s * stride,
        new V(0.28 * s, 0, -1),
        pitch(-1.57),
      );
    } else if (draw) {
      const x = 0.078 - 0.045 * stride,
        z = 0.243 + 0.02 * sin(3 * t);
      if (s < 0) {
        limb(false, x, 0.082, z, new V(-1, 0, -0.12), pitch(-0.18));
        const grip = a.group.worldToLocal(hand.getWorldPosition(new V()));
        a.pencil.position.set(grip.x + 0.019, 0, grip.z + 0.014);
        a.pencil.rotation.z = 0.24;
      } else limb(false, 0.128, 0.08, 0.231, new V(1, 0, -0.2), pitch(-1.57));
    } else if (seated) {
      limb(false, 0.118, 0.137, 0.113, new V(s, -1, 0), pitch(-0.55));
    } else if (move === 'sleep') {
      upper.rotation.x = -1.05;
      lower.rotation.x = -0.72;
    } else if (walk) {
      upper.rotation.set(-0.61 + 0.24 * s * stride, 0, 0.72 * s);
      lower.rotation.x = -0.68;
    } else if (squat) {
      upper.rotation.x = -1.34 * squat;
      lower.rotation.x = -0.38 * squat;
    } else if (up) {
      upper.rotation.set(-2.44 * up, 0, 0.28 * s * up);
      lower.rotation.x = -0.19 * up;
    } else {
      upper.rotation.x = held ? -0.5 : -0.04;
      lower.rotation.x = held ? -0.91 : -0.12;
    }
  }
  a.group.updateMatrixWorld(true);
}
