/**
 * Pure homemade trap rules for Level 2 Christmas Eve Street (`src/rules/traps.ts`, Job 211).
 * Funny, child-safe, Studio-editable, ZERO DOM/Three.js imports:
 *   - `marbles`: spills rolling marbles — enemies slip & slow down
 *   - `light_string`: tangled string lights — trips & briefly stuns approaching attackers
 *   - `paint_bucket`: splashes bright pink/blue paint — slows & marks enemies `noticed`
 *   - `sled`: slides across the lane when tripped — gently knocks a row of paper enemies back
 *
 * Sacred rule: paper stars, nativity caves, and churches are NEVER traps, weapons, or targets.
 */
import type { EnemyState, RoomKind } from './types';

export type TrapKind = 'marbles' | 'light_string' | 'paint_bucket' | 'sled';

export interface TrapDef {
  id: TrapKind;
  label: string;
  radius: number;
  damage: number;
  slowSec: number;
  knockback: number;
  marksNoticed: boolean;
  funnyLine: string;
}

export interface StreetTrap {
  id: number;
  kind: TrapKind;
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  radius: number;
  armed: boolean;
  triggered: boolean;
  timer: number; // active animation / slide duration
  slideVx: number;
  slideVz: number;
}

export const TRAP_DEFS: Record<TrapKind, TrapDef> = {
  marbles: {
    id: 'marbles',
    label: 'Bag of marbles',
    radius: 1.45,
    damage: 10,
    slowSec: 2.6,
    knockback: 2.4,
    marksNoticed: false,
    funnyLine: 'Clatter! Paper feet fly sideways.',
  },
  light_string: {
    id: 'light_string',
    label: 'Tangled string lights',
    radius: 1.65,
    damage: 12,
    slowSec: 3.0,
    knockback: 1.6,
    marksNoticed: false,
    funnyLine: 'Twinkle-trip! Wrapped in warm bulbs.',
  },
  paint_bucket: {
    id: 'paint_bucket',
    label: 'Pink paint bucket',
    radius: 1.55,
    damage: 14,
    slowSec: 2.4,
    knockback: 1.4,
    marksNoticed: true,
    funnyLine: 'Splash! Bright pink — easy to notice now!',
  },
  sled: {
    id: 'sled',
    label: 'Wooden sled',
    radius: 1.35,
    damage: 18,
    slowSec: 1.8,
    knockback: 6.2,
    marksNoticed: false,
    funnyLine: 'Whoosh! Right back down the lane.',
  },
};

export function seedStreetTraps(room: RoomKind, nextId: () => number): StreetTrap[] {
  if (room !== 'lantern_street') return [];
  return [
    createTrap(nextId(), 'marbles', -4.2, 1.4, 1, 0),
    createTrap(nextId(), 'light_string', 3.8, 0.8, -1, 0),
    createTrap(nextId(), 'paint_bucket', -1.8, -3.2, 0, 1),
    createTrap(nextId(), 'sled', 5.2, -2.8, -1, 0),
  ];
}

export function createTrap(
  id: number,
  kind: TrapKind,
  x: number,
  z: number,
  dirX = 1,
  dirZ = 0,
): StreetTrap {
  const def = TRAP_DEFS[kind];
  const len = Math.hypot(dirX, dirZ) || 1;
  return {
    id,
    kind,
    x,
    z,
    dirX: dirX / len,
    dirZ: dirZ / len,
    radius: def.radius,
    armed: true,
    triggered: false,
    timer: 0,
    slideVx: 0,
    slideVz: 0,
  };
}

export interface TrapStepResult {
  triggeredIds: number[];
  hits: number;
}

export function stepTraps(
  traps: StreetTrap[],
  enemies: EnemyState[],
  dt: number,
): TrapStepResult {
  const triggeredIds: number[] = [];
  let hits = 0;

  for (const tr of traps) {
    const def = TRAP_DEFS[tr.kind];
    if (tr.armed && !tr.triggered) {
      let tripped = false;
      for (const e of enemies) {
        if (Math.hypot(e.x - tr.x, e.z - tr.z) <= tr.radius + e.radius) {
          tripped = true;
          break;
        }
      }
      if (tripped) {
        tr.triggered = true;
        tr.armed = false;
        tr.timer = tr.kind === 'sled' ? 0.9 : 1.4;
        if (tr.kind === 'sled') {
          tr.slideVx = tr.dirX * 12.0;
          tr.slideVz = tr.dirZ * 12.0;
        }
        triggeredIds.push(tr.id);
        for (const e of enemies) {
          const dx = e.x - tr.x;
          const dz = e.z - tr.z;
          const d = Math.hypot(dx, dz);
          if (d <= tr.radius + e.radius + 0.65) {
            e.hp = Math.max(1, e.hp - def.damage);
            e.slowTimer = Math.max(e.slowTimer, def.slowSec);
            e.hitFlash = 0.22;
            if (e.state === 'windup') {
              e.state = 'recover';
              e.stateTimer = 0.6;
              e.telegraph = undefined;
            }
            if (def.marksNoticed) e.noticed = true;
            const nx = d > 1e-4 ? dx / d : tr.dirX;
            const nz = d > 1e-4 ? dz / d : tr.dirZ;
            e.vx += nx * def.knockback;
            e.vz += nz * def.knockback;
            hits++;
          }
        }
      }
    } else if (tr.triggered && tr.timer > 0) {
      tr.timer = Math.max(0, tr.timer - dt);
      if (tr.kind === 'sled') {
        tr.x += tr.slideVx * dt;
        tr.z += tr.slideVz * dt;
        for (const e of enemies) {
          const dx = e.x - tr.x;
          const dz = e.z - tr.z;
          const d = Math.hypot(dx, dz);
          if (d <= tr.radius + e.radius) {
            e.vx += tr.dirX * 4.5 * dt * 8;
            e.vz += tr.dirZ * 4.5 * dt * 8;
            e.slowTimer = Math.max(e.slowTimer, 1.2);
          }
        }
      }
    }
  }
  return { triggeredIds, hits };
}
