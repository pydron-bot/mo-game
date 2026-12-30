import {
  sampleDirectorActor,
  sampleDirectorCamera,
  validateSequence,
  type DirectorActorKey,
  type DirectorCameraKey,
} from 'fresnel-engine/experimental';
import { speech } from './direction';
export const gestures = [
  'rest',
  'wave',
  'listen',
  'reach',
  'spoon',
  'echo',
  'smile',
  'touch',
  'bed',
] as const;
export const looks = ['partner', 'camera', 'hands', 'away'] as const;
export interface PerformanceKey extends DirectorActorKey {
  gesture: (typeof gestures)[number];
  look: (typeof looks)[number];
  words: string;
}
export interface Role {
  kind: 'person';
  name: 'ella' | 'grandma' | 'mom';
  color: string;
  keys: PerformanceKey[];
}
export interface Take {
  duration: number;
  actors: Role[];
  camera: DirectorCameraKey[];
}
export function checkTake(take: Take) {
  validateSequence(take);
  if (
    take.camera[0].time !== 0 ||
    take.actors.length !== 2 ||
    take.actors[0].name !== 'ella' ||
    !['mom', 'grandma'].includes(take.actors[1].name)
  )
    throw Error('Start the camera at zero and cast Ella with Mom or Grandma');
  for (const actor of take.actors) {
    if (actor.keys[0].time !== 0 || actor.kind !== 'person') throw Error('Start both performers at zero');
    for (const key of actor.keys) {
      if (
        !gestures.includes(key.gesture) ||
        !looks.includes(key.look) ||
        typeof key.words !== 'string' ||
        key.words.length > 150 ||
        key.action !== 'Idle'
      )
        throw Error('Check gesture, gaze and short line');
    }
  }
}
export function performanceAt(take: Take, seconds: number) {
  const time = Math.min(Math.max(0, seconds), take.duration);
  const camera = sampleDirectorCamera(take, time);
  function pose(actor: Role) {
    let i = actor.keys.length - 1;
    while (i > 0 && actor.keys[i].time > time) i--;
    const key = actor.keys[i];
    const elapsed = time - key.time;
    const { x, z, yaw } = sampleDirectorActor(actor, time);
    return { x, z, yaw: (yaw * Math.PI) / 180, key, elapsed, mouth: speech(elapsed, key.words) };
  }
  return { camera, child: pose(take.actors[0]), adult: pose(take.actors[1]) };
}

type Gesture = PerformanceKey['gesture'];
type Look = PerformanceKey['look'];
type Scene = 'table' | 'phone' | 'memory' | 'bed';

/** Two-person stage. The tracks deliberately use Director metres, degrees and camera keys. */
export function openingTake(kind: Scene): Take {
  const bedtime = kind === 'bed',
    memory = kind === 'memory',
    phone = kind === 'phone';
  const duration = memory ? 7 : 4;
  const childX = bedtime ? 0 : memory ? -0.329 : -0.38;
  const adultX = bedtime ? 1.95 : memory ? 0.353 : 0.38;
  function key(
    time: number,
    x: number,
    yaw: number,
    gesture: Gesture,
    look: Look,
    words = '',
  ): PerformanceKey {
    return { time, x, z: memory ? 0.12 : 0, yaw, gesture, look, words, action: 'Idle', ease: 'smooth' };
  }
  const child = (t: number, g: Gesture, l: Look = 'partner', w = '') =>
    key(t, childX, bedtime ? 0 : memory ? 34 : 54, g, l, w);
  const adult = (t: number, g: Gesture, l: Look = 'partner', w = '') =>
    key(t, adultX, memory ? -38 : phone ? -14 : -56, g, l, w);
  const ella: PerformanceKey[] = bedtime
    ? [child(0, 'bed', 'hands'), child(1.45, 'echo', 'hands'), child(3, 'bed', 'away')]
    : memory
      ? [
          child(0, 'listen', 'hands'),
          child(1.85, 'echo', 'hands'),
          child(3.7, 'listen'),
          child(4.4, 'touch', 'hands'),
          child(6, 'smile', 'partner', 'Okay.'),
        ]
      : phone
        ? [
            child(0, 'listen', 'camera'),
            child(0.45, 'wave', 'camera'),
            child(2.6, 'smile', 'partner', 'Grandma!'),
          ]
        : [child(0, 'rest', 'hands'), child(1.3, 'listen'), child(2.7, 'reach', 'hands')];
  const partner: PerformanceKey[] = memory
    ? [
        adult(0, 'spoon', 'hands'),
        adult(1.85, 'listen'),
        adult(3, 'spoon', 'hands'),
        adult(4.4, 'touch', 'partner', 'Đẹp quá.'),
        adult(6, 'smile'),
      ]
    : phone
      ? [adult(0, 'wave', 'partner'), adult(1.7, 'smile', 'partner', 'Hello!')]
      : [adult(0, 'reach', 'hands'), adult(1.3, 'listen', 'away', 'And the other two?'), adult(2.7, 'rest')];
  function lens(time: number, x: number, z: number, targetY: number, fov: number): DirectorCameraKey {
    return { time, x, y: 1.33, z, targetX: 0, targetY, targetZ: 0, fov, ease: 'smooth' };
  }
  const take: Take = {
    duration,
    actors: [
      { kind: 'person', name: 'ella', color: '#ef88a1', keys: ella },
      { kind: 'person', name: memory || phone ? 'grandma' : 'mom', color: '#eabc78', keys: partner },
    ],
    camera: memory
      ? [
          lens(0, -0.07, 2.21, 1.114, 30),
          lens(1.85, -0.036, 2.14, 1.116, 30),
          lens(3.7, 0.012, 2.09, 1.132, 29),
          lens(5.6, 0.05, 2.07, 1.145, 29),
          lens(duration, 0.07, 2.04, 1.16, 29),
        ]
      : [
          lens(0, -0.18, 2.6, bedtime ? 0.78 : 1.08, 39),
          lens(duration, 0.14, 2.25, bedtime ? 0.88 : 1.09, 37),
        ],
  };
  checkTake(take);
  return take;
}
