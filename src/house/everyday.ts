import * as T from 'three/webgpu';
import { setWorldQuat } from 'fresnel-engine/characters';
import { reachTo } from '../people/family/reach';
import type { createFamily } from '../people/family/model';

type Model = ReturnType<typeof createFamily>;
const target = new T.Vector3(),
  pole = new T.Vector3(),
  world = new T.Quaternion(),
  palm = new T.Quaternion(),
  pitch = new T.Euler();

/** Keyboard top is 0.77 m. Targets are in metres relative to the chair,
 * independent of the wearer's height and the side of the table. */
export function typing(actor: Model, seconds: number, attention: number) {
  const { group, bones: b } = actor;
  const pace = actor.who === 'dad' ? 1.06 : 0.92;
  const beat = seconds * pace;
  const work = (1 - attention) * T.MathUtils.smoothstep(Math.sin(beat * 1.34), -0.86, -0.24);
  b.chest.rotation.x += 0.105 + 0.014 * Math.sin(seconds * 2.8);
  b.head.rotation.x += 0.1 + 0.26 * work;
  b.head.rotation.y += 0.056 * Math.sin(seconds * 1.9) * (1 - attention);
  group.updateMatrixWorld(true);
  group.getWorldQuaternion(world);
  for (const side of ['L', 'R'] as const) {
    const sign = side === 'L' ? 1 : -1;
    const strike = work * Math.max(0, Math.sin(beat * 19 + sign * 1.4 + Math.sin(beat * 3))) ** 3;
    const x = sign * (0.088 + 0.018 * Math.sin(beat * 3.1 + sign));
    target.set(x, 0.821 - 0.009 * strike, 0.302 + 0.013 * Math.sin(beat * 2.8 + sign)).divide(group.scale);
    group.localToWorld(target);
    pole.set(sign, -1, -0.5).transformDirection(group.matrixWorld);
    reachTo(b[`upperArm${side}`], b[`lowerArm${side}`], b[`hand${side}`], target, pole);
    // Turn the palm about its own long axis, keeping the fingertips forward.
    palm.setFromEuler(pitch.set(-1.29 + 0.035 * strike, -sign * 1.46, 0, 'XYZ'));
    setWorldQuat(b[`hand${side}`], palm.premultiply(world));
    b[`index${side}`].rotation.z = -sign * (0.09 + strike * 0.18);
  }
}
