import * as T from 'three/webgpu';
import { buildHumanoidRig, humanoidDims, HUMANOID_BONES } from 'fresnel-engine/characters';

export const joints = [
  ...HUMANOID_BONES,
  'eyes',
  'mouth',
  'brows',
  'lock',
  'mane',
  'plait',
  'tip',
  'gazeL',
  'gazeR',
  'pinkyL',
  'ringL',
  'middleL',
  'indexL',
  'thumbL',
  'pinkyR',
  'ringR',
  'middleR',
  'indexR',
  'thumbR',
  'hat',
  'staff',
] as const;
export type Joint = (typeof joints)[number];

// Rest offsets in metres. Keep the stock character hierarchy and sockets.
// The crown sits 1.28 m above the floor. The ankle, knee and hip lines
// come from the standing model sheet, with a little room inside the shoes.
export function childRig() {
  const dims = humanoidDims({ height: 0.69, shoulders: 0.61, limbs: 0.7, hips: 1.22 });
  const o = dims.offsets;
  o.hips.y = 0.594;
  o.spine.y = 0.087;
  o.chest.y = 0.137;
  o.neck.y = 0.125;
  o.head.y = 0.064;
  for (const s of [-1, 1]) {
    const left = s === 1;
    (left ? o.upperArmL : o.upperArmR).set(s * 0.121, 0.071, 0);
    (left ? o.lowerArmL : o.lowerArmR).set(s * 0.02, -0.176, 0.002);
    (left ? o.handL : o.handR).set(s * 0.008, -0.168, 0.003);
    (left ? o.thighL : o.thighR).set(s * 0.072, -0.02, 0);
    (left ? o.shinL : o.shinR).set(0, -0.26, 0.003);
    (left ? o.footL : o.footR).set(0, -0.26, -0.003);
  }
  const rig = buildHumanoidRig({
    ...dims,
    hipY: 0.594,
    upperArm: 0.176,
    lowerArm: 0.168,
    hand: 0.105,
    thigh: 0.26,
    shin: 0.26,
    ankle: 0.054,
  });
  function joint(parent: T.Object3D, name: Joint, x: number, y: number, z: number) {
    const bone = new T.Bone();
    bone.name = name;
    parent.add(bone);
    bone.position.copy(parent.worldToLocal(new T.Vector3(x, y, z)));
    return bone;
  }
  const b = rig.bones;
  const mane = joint(b.head, 'mane', 0, 1.085, -0.092);
  const plait = joint(mane, 'plait', 0, 0.927, -0.128);
  const tip = joint(plait, 'tip', 0, 0.807, -0.14);
  const eyes = joint(b.head, 'eyes', 0, 1.093, 0.122);
  const bones = {
    ...b,
    mane,
    plait,
    tip,
    lock: joint(b.head, 'lock', 0.108, 1.14, 0.075),
    eyes,
    brows: joint(b.head, 'brows', 0, 1.135, 0.122),
    mouth: joint(b.head, 'mouth', 0, 1.035, 0.12),
    gazeL: joint(eyes, 'gazeL', 0.05, 1.093, 0.015),
    gazeR: joint(eyes, 'gazeR', -0.05, 1.093, 0.015),
    pinkyL: joint(b.handL, 'pinkyL', 0.163, 0.503, -0.014),
    ringL: joint(b.handL, 'ringL', 0.163, 0.503, 0),
    middleL: joint(b.handL, 'middleL', 0.163, 0.503, 0.014),
    indexL: joint(b.handL, 'indexL', 0.163, 0.503, 0.028),
    thumbL: joint(b.handL, 'thumbL', 0.149, 0.527, 0.021),
    pinkyR: joint(b.handR, 'pinkyR', -0.163, 0.503, -0.014),
    ringR: joint(b.handR, 'ringR', -0.163, 0.503, 0),
    middleR: joint(b.handR, 'middleR', -0.163, 0.503, 0.014),
    indexR: joint(b.handR, 'indexR', -0.163, 0.503, 0.028),
    thumbR: joint(b.handR, 'thumbR', -0.149, 0.527, 0.021),
    hat: joint(b.handL, 'hat', 0, 0, 0),
    staff: joint(b.handR, 'staff', 0, 0, 0),
  };
  bones.hat.position.copy(rig.gripL.position);
  bones.staff.position.copy(rig.gripR.position);
  rig.root.updateMatrixWorld(true);
  const skeleton = new T.Skeleton(joints.map((key) => bones[key] as T.Bone));
  return { rig, bones, skeleton };
}
export type ChildRig = ReturnType<typeof childRig>;
