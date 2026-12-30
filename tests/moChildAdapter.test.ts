import { describe, expect, it } from 'vitest';
import * as THREE from 'three/webgpu';
import { createEllaActor, ELLA_CLOSE_TRI_LIMIT, ELLA_PLAY_TRI_LIMIT } from '../src/people/childAdapter';

describe('Job 218 · Studio Ella drop-in adapter', () => {
  it('stays within play (<= 15k) and close (<= 30k) triangle budgets with ink outline included', () => {
    const dreamPlay = createEllaActor('dream', false);
    const hoodiePlay = createEllaActor('hoodie', false);
    const hoodieClose = createEllaActor('hoodie', true);

    console.log('dreamPlay', { tris: dreamPlay.triangles, bodyTris: dreamPlay.actor.stats.triangles, inkTris: dreamPlay.outlineTriangles, draws: dreamPlay.draws, mats: dreamPlay.materialCount });
    console.log('hoodiePlay', { tris: hoodiePlay.triangles, bodyTris: hoodiePlay.actor.stats.triangles, inkTris: hoodiePlay.outlineTriangles, draws: hoodiePlay.draws, mats: hoodiePlay.materialCount });
    console.log('hoodieClose', { tris: hoodieClose.triangles, bodyTris: hoodieClose.actor.stats.triangles, inkTris: hoodieClose.outlineTriangles, draws: hoodieClose.draws, mats: hoodieClose.materialCount });

    expect(dreamPlay.triangles).toBeLessThanOrEqual(ELLA_PLAY_TRI_LIMIT);
    expect(hoodiePlay.triangles).toBeLessThanOrEqual(ELLA_PLAY_TRI_LIMIT);
    expect(hoodieClose.triangles).toBeLessThanOrEqual(ELLA_CLOSE_TRI_LIMIT);
    expect(dreamPlay.outlineTriangles).toBeGreaterThan(0);

    // Exercise every required move cleanly (zero NaN bones / cloth!)
    for (const mv of ['ready', 'walk', 'run', 'dash', 'left', 'right', 'spin', 'throw', 'catch', 'hit', 'beaten', 'offer', 'sit'] as const) {
      dreamPlay.applyMove(mv, 0.5, 1 / 60);
    }
    dreamPlay.setCamera(null);
    hoodiePlay.setCamera(null);
    hoodiePlay.applyMove('walk', 0.4, 1 / 60);
    hoodiePlay.applyMove('sit', 0.2, 1 / 60);

    // Look & Talk: head tilts gently, eyes lead upward (never thrown back!).
    hoodiePlay.applyLook('look', 0.6, 0.85, 0.3, 1 / 60);
    expect(hoodiePlay.actor.bones.head.rotation.x).toBeGreaterThan(-0.25);
    expect(hoodiePlay.actor.bones.gazeL.rotation.x).toBeLessThan(0);
    hoodiePlay.applyLook('talk', -0.5, 0.7, 0.5, 1 / 60);
    expect(hoodiePlay.actor.bones.head.rotation.x).toBeGreaterThan(-0.25);

    // Hard scooter brake test: speed 7.0 -> 0.0 must keep hair & back tunic panel behind pins!
    dreamPlay.group.position.set(0, 0, 0);
    dreamPlay.applyScooter(0.2, 7.0, 0, 1 / 60);
    for (let i = 0; i < 12; i++) {
      dreamPlay.group.position.z += 7.0 / 60;
      dreamPlay.applyScooter(0.1, 7.0, 0, 1 / 60);
    }
    for (let i = 0; i < 10; i++) {
      dreamPlay.applyScooter(0, 0, 0, 1 / 60);
    }
    const sim = dreamPlay.actor.motion.sim as unknown as {
      panels: Array<{ spec: { id: string }; cols: number; rows: number; pos: Float64Array }>;
    };
    for (const p of sim.panels) {
      if (p.spec.id !== 'hair' && p.spec.id !== 'back') continue;
      const limitZ = p.spec.id === 'hair' ? 0.025 : 0.005;
      for (let r = 1; r < p.rows; r++) {
        const dz = p.pos[(r * p.cols) * 3 + 2] - p.pos[2];
        expect(dz).toBeLessThanOrEqual(limitZ);
      }
    }

    for (const bn of dreamPlay.actor.skeleton.bones) {
      expect(Number.isFinite(bn.quaternion.x)).toBe(true);
      expect(Number.isFinite(bn.position.y)).toBe(true);
    }

    dreamPlay.dispose();
    hoodiePlay.dispose();
    hoodieClose.dispose();
  });

  it('comes to rest on both feet from any stride, and starts again without a jump', () => {
    const ella = createEllaActor('hoodie', false);
    const b = ella.actor.bones;
    const foot = (id: 'L' | 'R') => b[`foot${id}`].getWorldPosition(new THREE.Vector3());
    for (const move of ['walk', 'run'] as const) {
      for (let phase = 0; phase < 1; phase += 0.125) {
        for (let i = 0; i < 12; i++) ella.applyMove(move, phase, 1 / 60);
        ella.group.updateMatrixWorld(true);
        const before = foot('L');
        ella.applyLook('look', 0, 0, 0, 1 / 60);
        ella.group.updateMatrixWorld(true);
        expect(foot('L').distanceTo(before), `${move} ${phase} jumps`).toBeLessThan(0.06);
        for (let i = 1; i < 24; i++) ella.applyLook('look', 0, 0, i / 60, 1 / 60);
        ella.group.updateMatrixWorld(true);
        const l = foot('L'), r = foot('R');
        expect(Math.abs(l.y - r.y), `${move} ${phase} one foot up`).toBeLessThan(0.01);
        expect(Math.abs(l.z - r.z), `${move} ${phase} still striding`).toBeLessThan(0.06);
        expect(b.shinL.rotation.x + b.shinR.rotation.x, `${move} ${phase} knees`).toBeLessThan(0.9);
        const still = foot('L');
        ella.applyMove(move, phase, 1 / 60);
        ella.group.updateMatrixWorld(true);
        expect(foot('L').distanceTo(still), `${move} ${phase} starts with a jump`).toBeLessThan(0.12);
      }
    }
    ella.dispose();
  });

  it('holds her head level at rest, and leans it only a touch when she looks up at somebody', () => {
    const ella = createEllaActor('hoodie', false);
    const b = ella.actor.bones;
    const up = new THREE.Vector3();
    /** Degrees that the top of her head leans to one side, chest and all. */
    const lean = () => {
      ella.group.updateMatrixWorld(true);
      up.set(0, 1, 0).transformDirection(b.head.matrixWorld);
      return Math.abs(Math.atan2(up.x, up.y) * THREE.MathUtils.RAD2DEG);
    };
    let t = 0;
    const look = (mode: 'look' | 'talk', side: number, height: number, sec = 2) => {
      let most = 0;
      for (let i = 0; i < sec * 60; i++) {
        ella.applyLook(mode, side, height, (t += 1 / 60), 1 / 60);
        if (i > 40) most = Math.max(most, lean());
      }
      return most;
    };
    expect(look('look', 0, 0, 20)).toBeLessThan(3);
    expect(look('look', 0, -0.3)).toBeLessThan(3);
    expect(look('look', 0.7, 0)).toBeLessThan(5);
    expect(look('talk', 0, 0.5)).toBeLessThan(3);
    // From one side to the other without a jump.
    let before = b.head.rotation.y;
    for (let i = 0; i < 60; i++) {
      ella.applyLook('look', -0.7, 0, (t += 1 / 60), 1 / 60);
      expect(Math.abs(b.head.rotation.y - before)).toBeLessThan(0.09);
      before = b.head.rotation.y;
    }
    ella.dispose();
  });
});
