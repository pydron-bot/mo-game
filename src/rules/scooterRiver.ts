/**
 * Pure kick-scooter riding & parting-headlight traffic rules for Level 4 Motorbike River
 * (`src/rules/scooterRiver.ts`, Job 213). ZERO DOM/Three.js imports:
 *   - Responsive kick-scooter carving & leaning (`lean: -1..+1`, smooth momentum `speed`)
 *   - Snappy small bunny hop / jump (`jumpY, jumpVy, coyoteTimer`) to clear low bumpers & curbs
 *   - Striking in passing: faster riding widens staff reach & bumps damage up to `1.45×`
 *   - Headlight traffic streams moving both eastbound (`+x`) & westbound (`-x`), gently
 *     parting laterally around Ella so weaving feels exhilarating, readable, and fair!
 */
import type { RoomKind } from './types';

export interface ScooterState {
  active: boolean;
  speed: number;
  vx: number;
  vz: number;
  headingX: number;
  headingZ: number;
  lean: number; // -1 (left bank) .. +1 (right bank)
  jumpY: number; // 0 = grounded, >0.35 = clears low bumpers
  jumpVy: number;
  jumpCooldown: number;
  passStrikeMul: number; // 1.0 .. 1.45 based on riding speed
}

export interface RiverBike {
  id: number;
  x: number;
  z: number;
  baseZ: number;
  speed: number; // signed (+x eastbound, -x westbound)
  halfLen: number;
  halfWidth: number;
  partOffsetZ: number;
  hitCooldown: number;
}

export const SCOOTER_TOP_SPEED = 7.4;
export const SCOOTER_ACCEL = 44.0;
export const SCOOTER_DRAG = 4.8;
export const SCOOTER_JUMP_VY = 7.4;
export const SCOOTER_GRAVITY = 21.0;
export const SCOOTER_JUMP_CLEAR_Y = 0.34;

export function createScooterState(active: boolean): ScooterState {
  return {
    active,
    speed: 0,
    vx: 0,
    vz: 0,
    headingX: 0,
    headingZ: -1,
    lean: 0,
    jumpY: 0,
    jumpVy: 0,
    jumpCooldown: 0,
    passStrikeMul: 1,
  };
}

export function seedRiverTraffic(room: RoomKind, halfW: number, nextId: () => number, lanes?: ReadonlyArray<{ z: number; speed: number; x: number; halfLen: number; halfWidth: number }>): RiverBike[] {
  if (room !== 'motorbike_river') return [];
  if (lanes && lanes.length > 0) {
    return lanes.map((l) => ({
      id: nextId(),
      x: l.x,
      z: l.z,
      baseZ: l.z,
      speed: l.speed,
      halfLen: l.halfLen,
      halfWidth: l.halfWidth,
      partOffsetZ: 0,
      hitCooldown: 0,
    }));
  }
  // Fallback when no layout lanes supplied (pure unit tests)
  const defs: Array<{ z: number; speed: number; count: number }> = [
    { z: -4.2, speed: 6.8, count: 2 },
    { z: -1.1, speed: -7.2, count: 2 },
    { z: 1.9, speed: 6.4, count: 2 },
  ];
  const bikes: RiverBike[] = [];
  const span = (halfW + 4) * 2;
  for (const lane of defs) {
    for (let i = 0; i < lane.count; i++) {
      bikes.push({
        id: nextId(),
        x: -halfW - 4 + (i / lane.count) * span + (lane.speed > 0 ? 3 : -3),
        z: lane.z,
        baseZ: lane.z,
        speed: lane.speed,
        halfLen: 0.90,
        halfWidth: 0.42,
        partOffsetZ: 0,
        hitCooldown: 0,
      });
    }
  }
  return bikes;
}

export function stepScooter(
  sc: ScooterState,
  moveX: number,
  moveZ: number,
  jumpPressed: boolean,
  dt: number,
): void {
  if (!sc.active) return;

  const ml = Math.hypot(moveX, moveZ);
  const tx = ml > 1e-4 ? moveX / ml : 0;
  const tz = ml > 1e-4 ? moveZ / ml : 0;

  if (ml > 0.05) {
    const dot = sc.vx * tx + sc.vz * tz;
    const revMul = dot < 0 ? 2.0 : 1.0;
    sc.vx += tx * SCOOTER_ACCEL * revMul * Math.min(1, ml) * dt;
    sc.vz += tz * SCOOTER_ACCEL * revMul * Math.min(1, ml) * dt;
    const damp = Math.exp(-SCOOTER_DRAG * dt);
    sc.vx *= damp;
    sc.vz *= damp;
  } else {
    // Crisp foot-brake when releasing stick so Ella can stop on a dime for Để ý!
    const brake = Math.exp(-18.0 * dt);
    sc.vx *= brake;
    sc.vz *= brake;
    if (Math.hypot(sc.vx, sc.vz) < 0.15) { sc.vx = 0; sc.vz = 0; }
  }

  const spd = Math.hypot(sc.vx, sc.vz);
  if (spd > SCOOTER_TOP_SPEED) {
    const k = SCOOTER_TOP_SPEED / spd;
    sc.vx *= k;
    sc.vz *= k;
  }
  sc.speed = Math.hypot(sc.vx, sc.vz);

  // Lean bank computed from cross-product of current heading vs desired turn input
  let targetLean = 0;
  if (sc.speed > 0.4) {
    const nx = sc.vx / sc.speed;
    const nz = sc.vz / sc.speed;
    if (ml > 0.08) {
      const cross = nx * tz - nz * tx;
      targetLean = Math.max(-1, Math.min(1, cross * 2.2));
    }
    const blend = Math.min(1, dt * 10);
    sc.headingX += (nx - sc.headingX) * blend;
    sc.headingZ += (nz - sc.headingZ) * blend;
    const hl = Math.hypot(sc.headingX, sc.headingZ) || 1;
    sc.headingX /= hl;
    sc.headingZ /= hl;
  }
  sc.lean += (targetLean - sc.lean) * Math.min(1, dt * 11);

  // Bunny hop / jump
  sc.jumpCooldown = Math.max(0, sc.jumpCooldown - dt);
  if (jumpPressed && sc.jumpY <= 0.001 && sc.jumpCooldown <= 0) {
    sc.jumpVy = SCOOTER_JUMP_VY;
    sc.jumpCooldown = 0.28;
  }
  if (sc.jumpY > 0 || sc.jumpVy > 0) {
    sc.jumpVy -= SCOOTER_GRAVITY * dt;
    sc.jumpY += sc.jumpVy * dt;
    if (sc.jumpY <= 0) {
      sc.jumpY = 0;
      sc.jumpVy = 0;
    }
  }

  // Passing-strike bonus scales smoothly from 1.0 (stopped) up to 1.25 (carving at top speed)
  sc.passStrikeMul = 1.0 + Math.min(1, sc.speed / SCOOTER_TOP_SPEED) * 0.25;
}

export interface TrafficHit {
  bikeId: number;
  x: number;
  z: number;
}

export function stepRiverTraffic(
  bikes: RiverBike[],
  px: number,
  pz: number,
  jumpY: number,
  halfW: number,
  dt: number,
): TrafficHit | null {
  const wrapX = halfW + 4.5;
  let hit: TrafficHit | null = null;
  for (const b of bikes) {
    b.x += b.speed * dt;
    if (b.speed > 0 && b.x > wrapX) {
      b.x = -wrapX;
      b.partOffsetZ = 0;
    } else if (b.speed < 0 && b.x < -wrapX) {
      b.x = wrapX;
      b.partOffsetZ = 0;
    }
    b.hitCooldown = Math.max(0, b.hitCooldown - dt);

    // Gentle parting behavior: approaching bikes steer clearly aside around Ella!
    const dx = b.x - px;
    const approaching = (b.speed > 0 && dx < 0.8 && dx > -10.5) || (b.speed < 0 && dx > -0.8 && dx < 10.5);
    let wantOffset = 0;
    if (approaching && Math.abs(b.baseZ - pz) < 1.7) {
      wantOffset = b.baseZ >= pz ? 1.35 : -1.35;
    }
    b.partOffsetZ += (wantOffset - b.partOffsetZ) * Math.min(1, dt * 5.5);
    b.z = b.baseZ + b.partOffsetZ;

    // Airborne bunny hop clears low bumpers & fenders cleanly!
    if (jumpY < SCOOTER_JUMP_CLEAR_Y && b.hitCooldown <= 0) {
      if (Math.abs(px - b.x) < b.halfLen + 0.30 && Math.abs(pz - b.z) < b.halfWidth + 0.30) {
        b.hitCooldown = 0.8;
        hit = { bikeId: b.id, x: b.x, z: b.z };
      }
    }
  }
  return hit;
}
