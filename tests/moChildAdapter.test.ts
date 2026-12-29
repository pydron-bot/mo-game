import { describe, expect, it } from 'vitest';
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
    dreamPlay.applyScooter(0.5, 4.2, 0.1, 1 / 60);
    hoodiePlay.applyMove('walk', 0.4, 1 / 60);
    hoodiePlay.applyMove('sit', 0.2, 1 / 60);

    for (const bn of dreamPlay.actor.skeleton.bones) {
      expect(Number.isFinite(bn.quaternion.x)).toBe(true);
      expect(Number.isFinite(bn.position.y)).toBe(true);
    }

    dreamPlay.dispose();
    hoodiePlay.dispose();
    hoodieClose.dispose();
  });
});
