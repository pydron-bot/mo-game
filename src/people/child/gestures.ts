import * as T from 'three/webgpu';
import { setWorldQuat, solveTwoBone } from 'fresnel-engine/characters';
import type { ChildRig } from './skeleton';

export interface Detail {
  /** Normalized screen-relative glance. Positive values look up or to viewer right. */
  horizontal?: number;
  vertical?: number;
  blink?: number;
  liftBrow?: number;
  openMouth?: number;
  /** Musical time in beats. Omit it to keep the hand still. */
  beat?: number;
  grip?: number;
}

// The pupils carry the height of an adult's eye line. Pitch and lean
// are in radians and describe the whole glance relative to the chest.
export function upwardGlance(height: number, side: number, laughing = false) {
  const k = T.MathUtils.clamp(height, 0, 1),
    turn = T.MathUtils.clamp(side, -1, 1);
  return {
    pitch: -(0.09 + 0.11 * k),
    lean: (turn < 0 ? -1 : 1) * (laughing ? 0.18 : 0.18 + 0.09 * k),
    yaw: turn * 0.34,
    horizontal: turn * 0.83,
    vertical: 0.58 + 0.38 * k,
  };
}

/**
 * Somebody who stands and looks. The head stays level: it turns toward what she looks at, and nods down to low
 * things. A lean belongs to a look up at a grown-up, grows from nothing and never jumps from one side to the other.
 */
export function restingGlance(height: number, side: number) {
  const k = T.MathUtils.clamp(height, -0.4, 1),
    up = Math.max(0, k),
    turn = T.MathUtils.clamp(side, -1, 1);
  return {
    pitch: k < 0 ? -0.02 - 0.55 * k : -0.02 - 0.17 * k,
    lean: turn * (0.02 + 0.07 * up),
    yaw: turn * 0.44,
    horizontal: turn * 0.72,
    vertical: 0.12 + 0.78 * k,
  };
}

export function gestures({ bones: b }: ChildRig) {
  const brow = b.brows.position.y;
  const palm = new T.Quaternion(),
    frame = new T.Quaternion();
  const wrist = new T.Vector3(),
    pole = new T.Vector3(),
    euler = new T.Euler();
  const limit = (x: number) => T.MathUtils.clamp(x, -1, 1);
  const unit = (x: number) => T.MathUtils.clamp(x, 0, 1);
  function detail({
    horizontal = 0,
    vertical = 0,
    blink = 0,
    liftBrow = 0,
    openMouth = 0,
    beat,
    grip = 0,
  }: Detail = {}) {
    b.brows.position.y = brow + 0.006 * limit(liftBrow);
    b.eyes.scale.y = 1 - 0.926 * unit(blink);
    for (const pupil of [b.gazeL, b.gazeR]) {
      pupil.rotation.set(-0.041 * limit(vertical), 0.049 * limit(horizontal), 0, 'YXZ');
    }
    b.mouth.scale.y = 1 + 0.29 * limit(openMouth);
    const phase = beat === undefined ? 0 : beat - Math.floor(beat);
    // Lift late in the preceding beat and make contact on the downbeat.
    const tap = phase < 0.56 ? 0 : Math.sin(((phase - 0.56) * Math.PI) / 0.44) ** 2;
    for (const s of [-1, 1]) {
      const side = s < 0 ? 'R' : 'L';
      const curl = -s * unit(grip);
      b[`thumb${side}`].rotation.y = -0.31 * curl;
      b[`index${side}`].rotation.z = curl * 0.48 - (s < 0 ? 0.62 * tap : 0);
      b[`middle${side}`].rotation.z = curl * 0.79;
      b[`ring${side}`].rotation.z = curl * 0.83;
      b[`pinky${side}`].rotation.z = curl * 0.91;
    }
  }
  // Place the centres of the inner palms on opposite sides of a bowl.
  // Local +Z on the bowl points away from the child. Both arms solve
  // against one frame so posing the second hand cannot move the first.
  function holdBowl(bowl: T.Object3D, radius = 0.101) {
    if (!Number.isFinite(radius) || radius <= 0) throw new RangeError('Expected a positive bowl radius');
    bowl.updateWorldMatrix(true, false);
    bowl.getWorldQuaternion(frame);
    b.root.updateWorldMatrix(true, true);
    for (const s of [-1, 1]) {
      const side = s === 1 ? 'L' : 'R',
        hand = b[`hand${side}`];
      palm.copy(frame).multiply(palmLocal(s));
      wrist.set(s * radius, 0, 0).applyMatrix4(bowl.matrixWorld);
      wrist.sub(pole.set(-s * 0.022, -0.045, 0.004).applyQuaternion(palm));
      pole.set(s * 0.72, -1, -0.23).applyQuaternion(frame);
      solveTwoBone(b[`upperArm${side}`], b[`lowerArm${side}`], hand, wrist, pole);
      setWorldQuat(hand, palm);
    }
  }
  function palmLocal(s: number) {
    return local.setFromEuler(euler.set(-Math.PI / 2, -s * 0.16, 0, 'YXZ'));
  }
  const local = new T.Quaternion();
  return { detail, holdBowl };
}
