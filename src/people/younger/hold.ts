import * as T from 'three/webgpu';
import { setWorldQuat } from 'fresnel-engine/characters';
import type { createFamily } from '../family/model';
import { reachTo } from '../family/reach';
import { moves, pose } from './movement';
import type { Younger } from './model';
import { actions } from '../family/movement';
import { sides, sizes } from './rig';

export const carers = ['mom', 'dad', 'grandma'] as const;
type Adult = ReturnType<typeof createFamily>;
const V = T.Vector3;
// Both figures are siblings. Derive the seat from the actual shoulder,
// then solve both hands to that seat in world space, including the adult scale.
export function carry(adult: Adult, baby: Younger, time: number) {
  if (baby.age !== 'baby' || !carers.some((c) => c === adult.who))
    throw RangeError('Expected a baby and a carer');
  const b = adult.bones,
    phase = (time * 2 * Math.PI) / moves.baby.held;
  adult.pose('breathe', (time * actions.breathe) / moves.baby.held);
  // Grandma is the smallest. She looks over the baby's hair, so that her glasses clear it.
  b.head.rotation.set(adult.who === 'grandma' ? -0.02 : 0.12, 0.32, adult.who === 'grandma' ? 0.02 : -0.07);
  adult.detail({ horizontal: 0.65, vertical: -0.62, grip: 0.14 });
  const shoulder = b.upperArmL.getWorldPosition(new V()),
    rotation = adult.group.getWorldQuaternion(new T.Quaternion());
  const scale = adult.group.scale.x;
  const sway = 0.009 * Math.sin(phase);
  const seat = shoulder.add(
    new V(sway + 0.024, -0.226 * scale + 0.005 * Math.sin(phase * 2), 0.233).applyQuaternion(rotation),
  );
  const parent = baby.group.parent;
  baby.group.position.copy(seat).add(new V(0, -sizes.baby.hip * 0.001, 0).applyQuaternion(rotation));
  if (parent) parent.worldToLocal(baby.group.position);
  setWorldQuat(baby.group, rotation.clone());
  pose(baby, 'held', time);
  for (const side of sides) {
    const s = side === 'L' ? 1 : -1;
    // Fit to the underside of the rompers. The denser mesh has a
    // slightly rounder seat and Grandma has a different palm profile.
    const seatDepth =
      adult.who === 'grandma'
        ? baby.close
          ? 0.0715
          : 0.0688
        : baby.close
          ? adult.who === 'dad'
            ? 0.0681
            : 0.0679
          : 0.0641;
    const target = seat
      .clone()
      .add(new V(0.113 * s, -seatDepth - 0.032 * scale, -0.026).applyQuaternion(rotation));
    const hand = b[`hand${side}`];
    reachTo(
      b[`upperArm${side}`],
      b[`lowerArm${side}`],
      hand,
      target,
      new V(s * 0.65, -1, 0.26).applyQuaternion(rotation),
    );
    setWorldQuat(
      hand,
      new T.Quaternion().setFromAxisAngle(new V(0, 0, 1), (-s * Math.PI) / 2).premultiply(rotation),
    );
  }
  adult.group.updateMatrixWorld(true);
}
