import { it, expect } from 'vitest';
import { LineTrack, speech, twoShot } from '../src/acting/direction';

it('holds each caption for the player but closes the mouth after speaking', () => {
  const t = new LineTrack<string>();
  expect(t.start(['Hello', 'Again'])).toBe('Hello');
  t.seconds = 17;
  expect(t.current).toBe('Hello');
  expect(speech(t.seconds, t.current!)).toBe(0);
  expect(t.next()).toBe('Again');
  expect(t.seconds).toBe(0);
  expect(speech(0.08, t.current!)).toBeGreaterThan(0);
  expect(t.next()).toBeNull();
  expect(t.current).toBeNull();
});
it('chooses a new camera when a wall crosses a sightline', () => {
  const shoot = (limit: number) => twoShot([0.5, 0], -0.5, 0, 1.7, false, [], (_x, _z, x) => Math.abs(x) < limit);
  const [x] = shoot(0).camera;
  expect(Math.abs(x)).toBeLessThan(0.01);
  expect(Math.abs(shoot(0.3).camera[0])).toBeGreaterThan(0.3);
});

import { checkTake, openingTake, performanceAt } from '../src/acting/take';
import { sceneDocument } from '../src/studio/scenes';
import { OPENING_STORY_BEATS } from '../src/shell/story';
it('seeks both actors and the Director camera independently of playback history', () => {
  for (const beat of OPENING_STORY_BEATS) {
    const take = beat.take!;
    checkTake(take);
    const a = performanceAt(take, 1);
    performanceAt(take, 3.8);
    expect(performanceAt(take, 1)).toEqual(a);
    expect(performanceAt(take, 0).camera.z).toBeGreaterThan(a.camera.z);
  }
  const scene = openingTake('memory');
  expect(performanceAt(scene, 4.6).child.key.gesture).toBe('touch');
  expect(performanceAt(scene, 4.6).adult.key.gesture).toBe('touch');
  scene.actors[0].keys[1].time = 0;
  expect(() => sceneDocument.check({ ...OPENING_STORY_BEATS[2], take: scene })).toThrow();
});

import * as T from 'three/webgpu';
import { createStage, palm } from '../src/acting/stage';
it('meets palms, including after seeking from the bedroom', () => {
  const stage = createStage(),
    camera = new T.PerspectiveCamera(42, 1.7, 0.1, 50);
  try {
    const take = openingTake('memory');
    for (const t of [4.9, 5.2, 5.88]) {
      stage.sample('bed', openingTake('bed'), 2, 0, camera);
      const { adult, child, touching } = stage.sample('memory', take, t, 0, camera);
      expect(touching).toBe(true);
      expect(palm(child, 'L').distanceTo(palm(adult, 'R'))).toBeLessThan(0.018);
    }
  } finally {
    stage.dispose();
  }
});
