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
  const shoot = (limit: number) =>
    twoShot([0.5, 0], -0.5, 0, 1.7, false, [], (_x, _z, x) => Math.abs(x) < limit);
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

it('keeps the palms on the pot and spoon through the Christmas rhythm, then releases them for the shared gesture', () => {
  const stage = createStage(),
    take = openingTake('memory'),
    camera = new T.PerspectiveCamera(42, 1.35, 0.01, 50);
  const right = new T.Vector3(0.225, 0.928, 0.404),
    left = new T.Vector3(-0.146, 0.931, 0.383);
  try {
    const largest = { spoon: 0, grandma: 0, ella: 0 };
    for (const t of [0, 0.22, 0.54, 1.45, 2.25, 3.45, 4.22, 4.8, 5.7, 6.8]) {
      for (const hit of [0, 0.5, 1]) {
        const { child, adult, spoon, touching, background } = stage.sample(
          'memory',
          take,
          t,
          0,
          camera,
          hit,
          hit,
        );
        expect(background.visible).toBe(true);
        largest.grandma = Math.max(largest.grandma, palm(adult, 'L').distanceTo(right));
        if (!touching && hit === 1) largest.ella = Math.max(largest.ella, palm(child, 'L').distanceTo(left));
        if (t >= 4.4) {
          const start = spoon.localToWorld(new T.Vector3());
          const end = spoon.localToWorld(new T.Vector3(0, 0.305, 0));
          expect(start.y).toBeCloseTo(0.998);
          expect(end.y).toBeCloseTo(start.y);
          expect(end.x).toBeGreaterThan(0.195);
          expect(start.x).toBeLessThan(-0.1);
        } else {
          const grip = spoon.localToWorld(new T.Vector3(0, 0.205, 0));
          largest.spoon = Math.max(largest.spoon, palm(adult, 'R').distanceTo(grip));
        }
      }
    }
    console.log('Christmas hand gaps', largest);
    expect(Math.max(...Object.values(largest))).toBeLessThan(0.016);
    const fromTable = stage.sample('table', openingTake('table'), 2, 0, camera);
    expect(fromTable.background.visible).toBe(false);
    expect(fromTable.spoon.visible).toBe(false);
  } finally {
    stage.dispose();
  }
});

it('keeps both faces and pot in frame and the calm camera stationary', () => {
  const stage = createStage(),
    take = openingTake('memory');
  try {
    for (const aspect of [1, 1.35, 16 / 9]) {
      const camera = new T.PerspectiveCamera(42, aspect, 0.01, 40);
      for (const t of [0, 1.85, 3.7, 5.6, 7]) {
        const { child, adult } = stage.sample('memory', take, t, 0, camera);
        for (const actor of [child, adult]) {
          const pos = actor.bones.head.getWorldPosition(new T.Vector3()).project(camera);
          expect(Math.abs(pos.x)).toBeLessThan(0.95);
          expect(Math.abs(pos.y)).toBeLessThan(0.92);
        }
        expect(new T.Vector3(0.04, 0.91, 0.405).project(camera).y).toBeGreaterThan(-0.95);
        stage.sample('memory', take, t, 0, camera, 0, 0, true);
        expect(camera.position.x).toBeCloseTo(take.camera[0].x);
      }
    }
  } finally {
    stage.dispose();
  }
});

it('keeps the spoon and Grandma’s gripping hand below her mouth throughout the rhythm', () => {
  const stage = createStage(),
    take = openingTake('memory');
  try {
    const camera = new T.PerspectiveCamera(42, 1.35, 0.01, 50);
    for (let step = 0; step <= 88; step++) {
      for (const pulse of [0, 1]) {
        const { adult, spoon } = stage.sample('memory', take, step / 20, 0, camera, pulse);
        const mouth = adult.bones.mouth.getWorldPosition(new T.Vector3()).project(camera);
        for (const point of [spoon.localToWorld(new T.Vector3(0, 0.3, 0)), palm(adult, 'R')]) {
          expect(point.project(camera).y).toBeLessThan(mouth.y - 0.09);
        }
      }
    }
  } finally {
    stage.dispose();
  }
});

it('frames a chest-up call and keeps the wave within the handset', () => {
  const stage = createStage(),
    take = openingTake('phone');
  try {
    const camera = new T.PerspectiveCamera(42, 1.35, 0.01, 50);
    for (const t of [0, 0.4, 0.7, 1, 1.2, 1.5, 2.6, 4]) {
      const { adult } = stage.sample('phone', take, t, 0, camera);
      const at = performanceAt(take, t).adult;
      const position = (bone: T.Object3D) => bone.getWorldPosition(new T.Vector3());
      const left = new T.Vector3(at.x - 0.395, 1.19, -0.32).project(camera).x;
      const right = new T.Vector3(at.x + 0.395, 1.19, -0.32).project(camera).x;
      expect(position(adult.bones.head).y).toBeCloseTo(1.29);
      expect(position(adult.bones.root).y).toBeLessThan(0.75);
      for (const b of [adult.bones.lowerArmL, adult.bones.handL, adult.bones.head]) {
        const x = position(b).project(camera).x;
        expect(x).toBeGreaterThan(left);
        expect(x).toBeLessThan(right);
      }
      if (t > 0.35 && t < 1.7) expect(palm(adult, 'L').y).toBeGreaterThan(1.23);
    }
  } finally {
    stage.dispose();
  }
});
