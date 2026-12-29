/**
 * Smooth bone-level pose blender wrapping `createMoGirl().move()` (`mo-game/src/people/blend.ts`).
 * Keeps `moves.ts` 100% deterministic for unit tests while giving live play seamless transitions
 * between ANY two moves — zero snapping, zero neutral pose in between, feet grounded,
 * and next-frame responsiveness on dash/attack cancels.
 */
import * as T from 'three/webgpu';
import { joints } from './follow';
import type { Move } from './moves';

interface BoneSnapshot {
  q: T.Quaternion;
  p: T.Vector3;
  s: T.Vector3;
}

const FAST_MOVES = new Set<Move>(['dash', 'left', 'right', 'spin', 'hit', 'throw', 'catch']);

export interface PoseBlender {
  readonly move: Move;
  /** Sample `name` at normalized `progress` (`0..1`), smoothly cross-fading from the previous rendered pose. */
  apply(name: Move, progress: number, dt: number, hatOut?: boolean): void;
  /** Snap immediately without cross-fade (e.g. room entry). */
  snap(name: Move, progress: number, hatOut?: boolean): void;
}

export function createPoseBlender(
  girl: { group: T.Group; move(m: Move, progress: number, hatOut?: boolean): void },
  initial: Move = 'ready',
): PoseBlender {
  const boneList: T.Bone[] = [];
  const byName = new Map<string, T.Bone>();
  girl.group.traverse((o) => {
    if ((o as T.Bone).isBone) {
      const b = o as T.Bone;
      if ((joints as readonly string[]).includes(b.name)) {
        boneList.push(b);
        byName.set(b.name, b);
      }
    }
  });
  const rootBone = byName.get('root') ?? null;

  const fromSnap: BoneSnapshot[] = boneList.map((b) => ({
    q: b.quaternion.clone(),
    p: b.position.clone(),
    s: b.scale.clone(),
  }));
  const curSnap: BoneSnapshot[] = boneList.map((b) => ({
    q: b.quaternion.clone(),
    p: b.position.clone(),
    s: b.scale.clone(),
  }));

  function capture(target: BoneSnapshot[]) {
    for (let i = 0; i < boneList.length; i++) {
      const b = boneList[i];
      target[i].q.copy(b.quaternion);
      target[i].p.copy(b.position);
      target[i].s.copy(b.scale);
    }
  }

  let currentMove: Move = initial;
  let blendElapsed = 1;
  let blendDuration = 0.09;

  function snap(name: Move, progress: number, hatOut = name === 'throw') {
    currentMove = name;
    blendElapsed = blendDuration = 0.08;
    girl.move(name, progress, hatOut);
    capture(fromSnap);
    capture(curSnap);
  }

  function apply(name: Move, progress: number, dt: number, hatOut = name === 'throw') {
    if (name !== currentMove) {
      // Snapshot the EXACT currently displayed pose (even mid-blend!) so chaining cancels never pops.
      capture(fromSnap);
      currentMove = name;
      blendElapsed = 0;
      // Snappy response for player cancels (`dash`/`left`/`hit`), silky ease for calm transitions.
      blendDuration = FAST_MOVES.has(name) ? 0.048 : 0.11;
    }

    girl.move(name, progress, hatOut);
    blendElapsed = Math.min(blendDuration, blendElapsed + Math.max(0, dt));
    const rawT = blendDuration > 1e-4 ? blendElapsed / blendDuration : 1;
    const t = rawT * rawT * (3 - 2 * rawT); // smoothstep

    if (t < 0.999) {
      for (let i = 0; i < boneList.length; i++) {
        const b = boneList[i];
        const from = fromSnap[i];
        // Prop visibility snaps immediately on throw/catch so hat never ghosts through Ella's hand.
        const isProp = b.name === 'leaf' || b.name === 'bamboo';
        b.quaternion.copy(from.q).slerp(b.quaternion, t);
        if (b === rootBone) {
          // Keep planted foot vertical stability while gliding horizontal hip shift smoothly.
          b.position.x = T.MathUtils.lerp(from.p.x, b.position.x, t);
          b.position.z = T.MathUtils.lerp(from.p.z, b.position.z, t);
          b.position.y = T.MathUtils.lerp(from.p.y, b.position.y, Math.min(1, t * 1.4));
        } else {
          b.position.lerpVectors(from.p, b.position, t);
        }
        if (!isProp) {
          b.scale.lerpVectors(from.s, b.scale, t);
        }
      }
    }
    capture(curSnap);
  }

  snap(initial, 0);

  return {
    get move() {
      return currentMove;
    },
    apply,
    snap,
  };
}
