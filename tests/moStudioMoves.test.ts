import { it, expect } from 'vitest';
import { AnimationClip } from 'three';
import { HUMANOID_BONES } from 'fresnel-engine/characters';
import { sampleMove } from '../src/studio/moves';
import { seconds, type Move } from '../src/people/moves';
it('captures every authored game move at its native length on the Studio skeleton', () => {
  for (const name of Object.keys(seconds) as Move[]) {
    const clip = AnimationClip.parse(sampleMove(name));
    expect(clip.duration).toBeCloseTo(seconds[name]);
    expect(clip.validate()).toBe(true);
    expect(clip.tracks.map((t) => t.name).sort()).toEqual(
      ['root.position', ...HUMANOID_BONES.map((b) => b + '.quaternion')].sort(),
    );
    expect(clip.tracks.some((t) => t.times.length > 2)).toBe(true);
  }
});
