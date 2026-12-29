import { describe, expect, it } from 'vitest';
import * as THREE from 'three/webgpu';
import { buildMirrorGirlRig, MirrorStageEnv } from '../src/lacquer/mirror';
import { DEMO_ROOM_ORDER, roomTag } from '../src/rules/rooms';

describe('Level 5 · The Mirror (Con Nhà Người Ta)', () => {
  it('reuses shared materials, toggles mirror cracks across phases, and shifts Mirror Girl from gold to flaking vermilion offer', () => {
    const solid = new THREE.MeshLambertNodeMaterial({ vertexColors: true, side: THREE.DoubleSide });
    const glow = new THREE.MeshBasicNodeMaterial({ vertexColors: true, side: THREE.DoubleSide });

    const env = new MirrorStageEnv(solid, glow);
    expect(env.flakesIM.count).toBe(100);
    env.spawnHitFlakes(0, -2, 12);
    env.sync(0.1, 1, false, 1.2);
    const meshes = new Set<THREE.Material>();
    env.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) meshes.add(m.material as THREE.Material);
    });
    // solidMat, glowMat + soft Ella mirror reflection CanvasTexture material
    expect(meshes.size).toBe(3);
    expect(meshes.has(solid)).toBe(true);
    expect(meshes.has(glow)).toBe(true);

    const rig = buildMirrorGirlRig(solid, glow);
    rig.sync(1, false, false, false);
    expect(rig.staffRight.visible).toBe(true);
    expect(rig.staffLeft.visible).toBe(false);
    expect(rig.armRightIdle.visible).toBe(true);
    expect(rig.armRightOffer.visible).toBe(false);
    expect(rig.flakesPhase2.visible).toBe(false);
    expect(rig.flakesPhase3.visible).toBe(false);

    rig.sync(2, false, false, false);
    expect(rig.flakesPhase2.visible).toBe(true);
    expect(rig.flakesPhase3.visible).toBe(false);
    expect(rig.staffRight.visible).toBe(true);

    rig.sync(3, true, false, false);
    expect(rig.flakesPhase2.visible).toBe(true);
    expect(rig.flakesPhase3.visible).toBe(true);
    expect(rig.staffRight.visible).toBe(false);
    expect(rig.staffLeft.visible).toBe(true);
    expect(rig.armRightIdle.visible).toBe(false);
    expect(rig.armRightOffer.visible).toBe(true);

    expect(roomTag(DEMO_ROOM_ORDER, 5)).toBe('Level 5/5');

    env.dispose();
  });
});
