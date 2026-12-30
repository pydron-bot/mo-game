import { expect, it } from 'vitest';
import * as T from 'three/webgpu';
import { createFamily, type Person } from '../src/people/family/model';
import { HEAD_BACK } from '../src/people/family/rig';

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
