import * as T from 'three/webgpu';
import { gestures } from '../child/gestures';
import type { ChildRig } from '../child/skeleton';

export const actions = { stand: 2, breathe: 3.5, look: 2.5, talk: 3, laugh: 2, sit: 2.5, walk: 1.2, mug: 3.5 };
export type Action = keyof typeof actions;

/** Seconds on an absolute clock. A seek samples the same motion as normal play.
 * The two waves and the skirt trail the step at increasing phase delays. */
export function animate(actor: ChildRig, acting: ReturnType<typeof gestures>, group: T.Group, cup: T.Mesh) {
  const b = actor.bones;
  const lip = b.mouth.position.y,
    root = b.root.position.clone(),
    hips = b.hips.position.clone();
  const { sin, cos, PI } = Math;
  return function pose(action: Action, time: number, seatTop = 0.45) {
    if (!Number.isFinite(seatTop)) throw new RangeError('Expected a finite seat height');
    if (!Number.isFinite(time)) throw new RangeError('Expected finite seconds');
    for (const bone of Object.values(b)) bone.quaternion.identity();
    b.root.position.copy(root);
    b.hips.position.copy(hips);
    const phase = ((((time / actions[action]) % 1) + 1) % 1) * 2 * PI;
    const pulse = 0.5 - 0.5 * cos(phase),
      stride = action === 'walk' ? 1 : 0,
      step = sin(phase) * stride;
    const laugh = action === 'laugh' ? pulse : 0,
      talk = action === 'talk' ? pulse : 0;
    const breath = action === 'stand' ? 0 : 0.004 * sin(phase);
    const yaw = action === 'look' ? 0.68 * sin(phase) : 0.054 * talk * sin(phase * 2);
    const sit = action === 'sit',
      hold = action === 'mug';
    b.hips.position.y +=
      (sit ? 0 : breath) + 0.012 * laugh * sin(phase * 5) + 0.019 * stride * (1 - cos(2 * phase));
    b.hips.rotation.y = step * 0.088;
    b.chest.rotation.y = -step * 0.18 + yaw * 0.33;
    b.chest.rotation.x = 0.062 * laugh * sin(phase * 5) - breath * 2 + (hold ? 0.067 : 0);
    b.neck.rotation.y = yaw * 0.42;
    b.head.rotation.set(
      -laugh * 0.32 + talk * 0.078 * sin(phase * 3) + (hold ? 0.14 : 0),
      yaw * 0.41,
      -0.082 * laugh - 0.103 * yaw,
    );
    const hem = b.staff;
    hem.scale.z = 1;
    hem.position.z = 0;
    hem.rotation.x = sit ? 0 : -0.078 * stride * (1 - cos(2 * phase - 0.51));
    hem.rotation.z = 0.05 * stride * sin(phase - 0.4);
    // Work down from the sitting bones. Keep the shin vertical and the
    // ankle on its standing line, accounting for the 8 mm knee offset.
    let bend = 0;
    if (sit) {
      const hip = seatTop + 0.072;
      b.root.position.y += hip - 0.8;
      const { y, z } = b.shinL.position;
      bend = Math.acos(T.MathUtils.clamp((hip - 0.446) / Math.hypot(y, z), -1, 1)) - Math.atan2(z, -y);
      hem.rotation.x = PI / 2 - bend;
    }
    for (const s of [-1, 1]) {
      const side = s > 0 ? 'L' : 'R',
        cycle = phase + (s > 0 ? 0 : PI);
      const lift = stride * Math.max(0, cos(cycle));
      b[`thigh${side}`].rotation.x = sit ? -bend : -s * step * 0.32 - 0.31 * lift;
      b[`shin${side}`].rotation.x = sit ? bend : 0.08 * stride + 0.51 * lift;
      b[`foot${side}`].rotation.set(-0.06 * stride - 0.17 * lift, s * 0.114, 0);
      b[`upperArm${side}`].rotation.set(sit ? -0.28 : s * 0.23 * step + 0.056, 0, s * (0.065 + 0.061 * laugh));
      b[`lowerArm${side}`].rotation.set(
        sit ? -0.97 : -0.244 - 0.07 * stride - 0.15 * talk,
        0,
        -s * (sit ? 0.49 : 0.04),
      );
    }
    b.mane.rotation.z = -0.044 * stride * sin(phase - 0.46) - yaw * 0.04;
    b.plait.rotation.z = -0.072 * stride * sin(phase - 0.97) - 0.052 * laugh;
    b.tip.rotation.x = 0.101 * stride * cos(phase - 1.17) + 0.056 * pulse;
    const blink = action === 'stand' ? 0 : 1 - T.MathUtils.smoothstep(Math.abs(phase - 3.45), 0, 0.205);
    acting.detail({
      horizontal: yaw,
      vertical: 0.48 * laugh,
      blink: Math.max(blink, laugh * 0.86),
      liftBrow: talk + mathLook(yaw),
      grip: hold ? 0.74 : 0.18,
    });
    b.mouth.position.y = lip - 0.021 * laugh - 0.014 * talk * (0.63 + 0.37 * sin(phase * 7));
    cup.visible = hold;
    cup.position.set(0, 1.068 + breath + pulse * 0.063, 0.268);
    group.updateMatrixWorld(true);
    if (hold) {
      acting.holdBowl(cup, 0.071);
      group.updateMatrixWorld(true);
    }
  };
}
function mathLook(yaw: number) {
  return Math.min(1, Math.abs(yaw) * 1.36);
}
