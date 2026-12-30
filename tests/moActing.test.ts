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
