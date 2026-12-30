import * as T from 'three/webgpu';
import { WornClothRig } from 'fresnel-engine/experimental';
import type { ChildRig } from '../child/skeleton';

// The guides have no material or draw of their own. Retain the original
// knitted folds and ink by driving their existing skin weights.
export function drape(group: T.Group, { rig, bones: b }: ChildRig) {
  const sim = new WornClothRig(rig.root, [], { iterations: 3 });
  sim.addPanel({
    id: 'hair',
    pinBone: b.head,
    cols: 3,
    rows: 10,
    widthTop: 0.06,
    widthBottom: 0.043,
    length: 0.393,
    offset: [0, 0.047, -0.108],
    damping: 0.085,
    stiffness: 0.81,
  });
  sim.addPanel({
    id: 'hem',
    pinBone: b.hips,
    cols: 3,
    rows: 7,
    widthTop: 0.16,
    widthBottom: 0.218,
    length: 0.368,
    offset: [0, -0.013, 0.085],
    damping: 0.13,
    stiffness: 0.92,
  });
  const [hair, hem] = sim.panels;
  const a = new T.Vector3(),
    v = new T.Vector3(),
    inv = new T.Matrix4();
  // Project the centre strand back into each joint's parent space. Limit
  // each correction to keep the skirt clear of knees and waves off the face.
  function swing(joint: T.Object3D, pos: Float64Array, from: number, to: number, max: number) {
    inv.copy(joint.parent!.matrixWorld).invert();
    a.fromArray(pos, from * 9 + 3).applyMatrix4(inv);
    v.fromArray(pos, to * 9 + 3)
      .applyMatrix4(inv)
      .sub(a);
    if (v.lengthSq() < 1e-9) return;
    v.normalize();
    joint.rotation.x += T.MathUtils.clamp(-v.z, -max, max);
    joint.rotation.z += T.MathUtils.clamp(v.x, -max, max);
    joint.updateMatrixWorld(true);
  }
  function reset() {
    group.updateMatrixWorld(true);
    sim.reset();
  }
  return {
    reset,
    step(dt: number, windX = 0, windZ = 0) {
      if (!Number.isFinite(dt) || dt <= 0) return;
      if (dt > 0.1) {
        reset();
        return;
      }
      group.updateMatrixWorld(true);
      sim.step(dt, windX, 0, windZ);
      swing(b.mane, hair.pos, 0, 3, 0.085);
      swing(b.plait, hair.pos, 3, 6, 0.13);
      swing(b.tip, hair.pos, 6, 9, 0.17);
      if (b.thighL.rotation.x > -1) swing(b.staff, hem.pos, 0, 6, 0.053);
    },
    dispose() {
      sim.dispose();
    },
  };
}
