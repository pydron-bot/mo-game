import * as T from 'three/webgpu';
import { solveTwoBone, setWorldQuat } from 'fresnel-engine/characters';

/**
 * Brings a wrist to a point in the world for a person of any height. The engine's solver measures the arm in the
 * units of the drawing, so the way to the point is first brought to those units, and the forearm is aimed again
 * from where the elbow really is.
 */
export function reachTo(
  upper: T.Object3D,
  lower: T.Object3D,
  hand: T.Object3D,
  target: T.Vector3,
  pole: T.Vector3,
) {
  const shoulder = upper.getWorldPosition(new T.Vector3()),
    scale = upper.getWorldScale(new T.Vector3()).x;
  solveTwoBone(upper, lower, hand, target.clone().sub(shoulder).divideScalar(scale).add(shoulder), pole);
  const elbow = lower.getWorldPosition(new T.Vector3()),
    now = hand.getWorldPosition(new T.Vector3()).sub(elbow).normalize(),
    want = target.clone().sub(elbow).normalize();
  setWorldQuat(
    lower,
    new T.Quaternion().setFromUnitVectors(now, want).multiply(lower.getWorldQuaternion(new T.Quaternion())),
  );
}
