import * as T from 'three/webgpu';
import { expect, it } from 'vitest';
import { opponent, roles, schoolSeconds, type Act } from '../src/people/opponent';

it.each(roles)('plays six distinct %s actions without swapping geometry or materials', (role) => {
  const { mesh, pose, dispose } = opponent(role);
  const { geometry, material } = mesh;
  try {
    const samples = new Set<string>();
    for (const [move, duration] of Object.entries(schoolSeconds)) {
      for (let i = 0; i < duration * 60; i++) {
        pose(move as Act, i / 60);
        mesh.updateMatrixWorld(true);
        expect(mesh.matrixWorld.elements.every(Number.isFinite)).toBe(true);
      }
      pose(move as Act, duration * 0.43);
      mesh.updateMatrixWorld(true);
      const a =
        mesh instanceof T.InstancedMesh ? Array.from(mesh.instanceMatrix.array) : mesh.matrixWorld.elements;
      samples.add(JSON.stringify(a));
      expect(mesh.geometry).toBe(geometry);
      expect(mesh.material).toBe(material);
    }
    expect(samples.size).toBe(6);
    if (role === 'rollCall') {
      pose('strike', 0.15);
      expect(mesh.morphTargetInfluences![1]).toBeCloseTo(1);
      const { position, hinge } = geometry.attributes;
      const strike = geometry.morphAttributes.position![1];
      const displacements = new Map<string, string>();
      for (let i = 0; i < position.count; i++) {
        if (hinge.getX(i) === 0) expect(strike.getZ(i)).toBe(0);
        if (hinge.getX(i) === 2) expect(strike.getZ(i)).toBeCloseTo(1.17);
        if (hinge.getX(i) === 1) {
          const key = new T.Vector3().fromBufferAttribute(position, i).toArray().join(',');
          const delta = new T.Vector3().fromBufferAttribute(strike, i).toArray().join(',');
          if (displacements.has(key)) expect(displacements.get(key)).toBe(delta);
          displacements.set(key, delta);
        }
      }
    }
  } finally {
    dispose();
  }
});
