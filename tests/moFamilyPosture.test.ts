import { expect, it } from 'vitest';
import * as T from 'three/webgpu';
import { createFamily, type Person } from '../src/people/family/model';
import { reachTo } from '../src/people/family/reach';
import { HEAD_BACK, STATURE } from '../src/people/family/rig';

for (const who of ['mom', 'grandma', 'dad', 'nana', 'paps'] as Person[])
  it('carries the head of ' + who + ' over the shoulders', () => {
    const actor = createFamily(who, true);
    try {
      actor.pose('stand', 0);
      actor.group.updateMatrixWorld(true);
      const scale = actor.group.scale.x,
        p = new T.Vector3();
      let nose = -1,
        chest = -1,
        chin = -1,
        throat = -1;
      for (const mesh of [actor.portrait, actor.body] as T.SkinnedMesh[]) {
        const { position } = mesh.geometry.attributes,
          side = mesh.geometry.morphAttributes.position![1],
          parts = mesh.geometry.userData.parts as string[];
        for (let i = 0; i < position.count; i++) {
          const y = position.getY(i),
            part = parts[i];
          p.fromBufferAttribute(position, i);
          if (part === 'skull') p.add(new T.Vector3().fromBufferAttribute(side, i));
          mesh.applyBoneTransform(i, p);
          const z = p.z / scale;
          if (part === 'skull' && y > 1.41 && y < 1.46) nose = Math.max(nose, z);
          if (part === 'skull' && y < 1.38) chin = Math.max(chin, z);
          if (part === 'neck' && y > 1.29 && y < 1.4) throat = Math.max(throat, z);
          if (mesh === actor.body && y > 1.0 && y < 1.24 && Math.abs(p.x) < 0.05) chest = Math.max(chest, z);
        }
      }
      // The nose may pass the chest by a nose, and the throat starts close behind the chin.
      expect(nose - chest).toBeLessThan(0.05);
      expect(chin - throat).toBeLessThan(0.085);
      expect(HEAD_BACK).toBeGreaterThan(0.02);
    } finally {
      actor.dispose();
    }
  });

it('stands everyone at the height the owner gave', () => {
  const inches = { paps: 74, dad: 69, mom: 64, nana: 62 };
  for (const who of Object.keys(STATURE) as Person[]) {
    const actor = createFamily(who);
    const { position } = actor.body.geometry.attributes,
      parts = actor.body.geometry.userData.parts as string[];
    let top = 0;
    for (let i = 0; i < position.count; i++) if (parts[i] === 'hair') top = Math.max(top, position.getY(i));
    const height = (top * actor.group.scale.y) / 0.0254;
    expect(Math.abs(height - (STATURE[who][0] * 12 + STATURE[who][1]))).toBeLessThan(0.6);
    if (who !== 'grandma') expect(Math.abs(height - inches[who])).toBeLessThan(0.6);
    actor.dispose();
  }
});

it('reaches a point with an arm of any size', () => {
  for (const who of ['paps', 'grandma', 'nana'] as Person[]) {
    const { group, bones: b, pose, dispose } = createFamily(who);
    pose('stand', 0);
    group.updateMatrixWorld(true);
    const s = group.scale.x;
    for (const p of [new T.Vector3(-0.1, 1.1, 0.24), new T.Vector3(-0.3, 1.35, 0.2), new T.Vector3(-0.25, 0.95, 0.2)]) {
      const target = p.clone().multiplyScalar(s);
      reachTo(b.upperArmR, b.lowerArmR, b.handR, target, new T.Vector3(-0.8, -1, -0.6));
      expect(b.handR.getWorldPosition(new T.Vector3()).distanceTo(target)).toBeLessThan(0.002);
    }
    dispose();
  }
});
