import * as T from 'three/webgpu';
import { childRig, type Joint } from '../child/skeleton';

// Millimetres, measured from the soles. Each drawing has its own joint centres.
export const sizes = {
  baby: {
    height: 700,
    head: 570,
    chin: 442,
    shoulder: 406,
    arm: 68,
    elbow: 337,
    wrist: 267,
    hip: 217,
    leg: 53,
    knee: 129,
    ankle: 40,
    belly: 90,
  },
  toddler: {
    height: 860,
    head: 728,
    chin: 598,
    shoulder: 556,
    arm: 84,
    elbow: 448,
    wrist: 355,
    hip: 323,
    leg: 62,
    knee: 188,
    ankle: 53,
    belly: 104,
  },
} as const;
export type Age = keyof typeof sizes;
export type Size = (typeof sizes)[Age];
export const sides = ['L', 'R'] as const;
export function youngerRig(age: Age) {
  const a = childRig(),
    d = sizes[age];
  const at = (joint: Joint, x: number, y: number, z = 0) => {
    const b = a.bones[joint];
    b.position.copy(b.parent!.worldToLocal(new T.Vector3(x, y, z).multiplyScalar(0.001)));
  };
  at('hips', 0, d.hip);
  at('spine', 0, (d.hip + d.shoulder) * 0.5);
  at('chest', 0, d.shoulder - 26);
  at('neck', 0, d.shoulder + 15);
  at('head', 0, d.chin + 36);
  at('mane', 0, d.head + 20, -65);
  for (const side of sides) {
    const s = side === 'L' ? 1 : -1;
    at(`upperArm${side}`, s * d.arm, d.shoulder);
    at(`lowerArm${side}`, s * (d.arm + 30), d.elbow, 2);
    at(`hand${side}`, s * (d.arm + 51), d.wrist, 5);
    at(`thigh${side}`, s * d.leg, d.hip);
    at(`shin${side}`, s * d.leg, d.knee, 3);
    at(`foot${side}`, s * d.leg, d.ankle);
  }
  a.rig.root.updateMatrixWorld(true);
  a.skeleton.calculateInverses();
  return a;
}
