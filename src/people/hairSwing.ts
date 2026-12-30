/**
 * Subtle damped-spring swing for the ends of hair (`src/people/hairSwing.ts`, Job 254).
 * Pure TypeScript, zero Three.js/DOM imports, ~6 float ops per frame (zero measurable phone cost).
 *
 * Rest guarantee: at zero speed and turn rate the spring settles strictly to `(0, 0)`,
 * leaving the sculpted silhouette at rest completely unchanged.
 */

function wrapAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export interface HairSwingOutput {
  /** Rotation around local X (radians; `+` trails backward away from forward `+Z`). */
  pitch: number;
  /** Rotation around local Z (radians; swings outward on turns). */
  roll: number;
}

export class HairEndSwing {
  private hasPrev = false;
  private prevX = 0;
  private prevZ = 0;
  private prevYaw = 0;
  private prevFwdSpeed = 0;

  private pitch = 0;
  private pitchVel = 0;
  private roll = 0;
  private rollVel = 0;

  reset(x = 0, z = 0, yaw = 0): void {
    this.hasPrev = false;
    this.prevX = x;
    this.prevZ = z;
    this.prevYaw = yaw;
    this.prevFwdSpeed = 0;
    this.pitch = 0;
    this.pitchVel = 0;
    this.roll = 0;
    this.rollVel = 0;
  }

  /** Step once per frame with world root `(x, z, yaw)` and delta time `dt` (seconds). */
  step(dt: number, x: number, z: number, yaw: number): HairSwingOutput {
    const h = Math.min(0.05, Math.max(0, dt));
    if (h <= 1e-5) return { pitch: this.pitch, roll: this.roll };

    if (!this.hasPrev) {
      this.hasPrev = true;
      this.prevX = x;
      this.prevZ = z;
      this.prevYaw = yaw;
      this.prevFwdSpeed = 0;
      return { pitch: 0, roll: 0 };
    }

    const vx = (x - this.prevX) / h;
    const vz = (z - this.prevZ) / h;
    const fwdX = Math.sin(yaw);
    const fwdZ = Math.cos(yaw);
    const fwdSpeed = Math.max(-8, Math.min(8, vx * fwdX + vz * fwdZ));
    const accelFwd = Math.max(-24, Math.min(24, (fwdSpeed - this.prevFwdSpeed) / h));
    const turnRate = Math.max(-10, Math.min(10, wrapAngle(yaw - this.prevYaw) / h));

    this.prevX = x;
    this.prevZ = z;
    this.prevYaw = yaw;
    this.prevFwdSpeed = fwdSpeed;

    // Gentle trailing drag behind her shoulders on steady run + forward follow-through on abrupt stop!
    const targetPitch = Math.max(-0.28, Math.min(0.22, -(fwdSpeed * 0.042 + accelFwd * 0.008)));
    // Centrifugal sideways swing when turning left or right.
    const targetRoll = Math.max(-0.24, Math.min(0.24, -turnRate * 0.055));

    // Underdamped spring (`k = 72, c = 9.8` -> `ζ ≈ 0.58`): soft bounce, zero jitter!
    const k = 72;
    const c = 9.8;
    const pAcc = (targetPitch - this.pitch) * k - this.pitchVel * c;
    this.pitchVel += pAcc * h;
    this.pitch += this.pitchVel * h;

    const rAcc = (targetRoll - this.roll) * k - this.rollVel * c;
    this.rollVel += rAcc * h;
    this.roll += this.rollVel * h;

    // Snap microscopic drift at rest to literal 0 so rest silhouette stays byte-identical.
    if (Math.abs(targetPitch) < 1e-4 && Math.abs(this.pitch) < 0.0008 && Math.abs(this.pitchVel) < 0.002) {
      this.pitch = 0;
      this.pitchVel = 0;
    }
    if (Math.abs(targetRoll) < 1e-4 && Math.abs(this.roll) < 0.0008 && Math.abs(this.rollVel) < 0.002) {
      this.roll = 0;
      this.rollVel = 0;
    }

    return {
      pitch: Math.max(-0.28, Math.min(0.32, this.pitch)),
      roll: Math.max(-0.28, Math.min(0.28, this.roll)),
    };
  }
}
