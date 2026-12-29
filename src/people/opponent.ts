import * as T from 'three/webgpu';
import { rollCall } from './rollCall';
import { perfectScore } from './score';
import { whispers } from './whisper';

export const schoolSeconds = { idle: 2, warning: 0.75, strike: 0.36, miss: 0.86, hit: 0.45, end: 1.35 };
export type Act = keyof typeof schoolSeconds;
export const roles = ['whispers', 'rollCall', 'perfectScore'] as const;
export type Role = (typeof roles)[number];
const { sin, cos, PI } = Math;
const ease = T.MathUtils.smoothstep;

// The folds feed the pencil forward. Store one continuous weight on
// each crease so all copies of a shared edge bend by the same amount.
function pencilTargets(book: ReturnType<typeof rollCall>) {
  const geometry = book.geometry;
  const { position: p, hinge: h } = geometry.attributes;
  const point = new T.Vector3();
  function fold(x: number, y: number, z: number, angle: number) {
    const attr = new T.BufferAttribute(new Float32Array(p.count * 3), 3);
    const about = new T.Vector3(0, 0, 1);
    for (let i = 0; i < p.count; i++) {
      if (!h.getX(i)) continue;
      const w = h.getX(i) === 2 ? 1 : ease(p.getY(i), 0.65, 1.84);
      point.fromBufferAttribute(p, i);
      point.x += 0.49;
      point.y -= 1.93;
      point.applyAxisAngle(about, angle);
      attr.setXYZ(i, w * (point.x - 0.49 + x - p.getX(i)), w * (point.y + 1.93 + y - p.getY(i)), w * z);
    }
    return attr;
  }
  geometry.morphTargetsRelative = true;
  geometry.morphAttributes.position = [fold(-0.38, -0.34, 0.21, -0.71), fold(0.43, -1.13, 1.17, -1.34)];
  geometry.computeBoundingSphere();
  book.updateMorphTargets();
  return book.morphTargetInfluences!;
}

/** Pose one enemy in its own local space. Parent the mesh to the gameplay root. */
export function opponent(role: Role) {
  const flock = role === 'whispers' ? whispers() : null;
  const book = role === 'rollCall' ? rollCall() : null;
  const pencil = book ? pencilTargets(book) : null;
  const mesh = flock?.mesh ?? book ?? perfectScore();
  const mat = new T.Matrix4(),
    v = new T.Vector3(),
    q = new T.Quaternion(),
    e = new T.Euler(),
    size = new T.Vector3();
  function pose(act: Act, time: number) {
    const t = T.MathUtils.clamp(time / schoolSeconds[act], 0, 1);
    const wave = sin(PI * t),
      pulse = sin(2 * PI * t);
    const idle = act === 'idle' ? 1 : 0;
    const gather = act === 'warning' ? ease(t, 0, 0.82) : act === 'strike' ? 1 - ease(t, 0.1, 0.39) : 0;
    const strike = act === 'strike' ? ease(t, 0.1, 0.39) * (1 - ease(t, 0.53, 1)) : 0;
    const recoil = act === 'hit' ? ease(t, 0, 0.14) * (1 - ease(t, 0.14, 1)) : 0;
    const miss = act === 'miss' ? wave : 0;
    const end = act === 'end' ? ease(t, 0.15, 1) : 0;
    mesh.position.set(0, 0, 0);
    mesh.rotation.set(0, 0, 0);
    mesh.scale.setScalar(1);
    if (flock) {
      flock.setTime(time * (1 + 2 * gather) + strike * 0.32);
      for (let i = 0; i < flock.mesh.count; i++) {
        const side = i % 2 ? 1 : -1,
          row = Math.floor(i / 2),
          a = row * 2.4;
        const whisper = idle * ease(side * sin(4 * PI * t + a), 0.1, 0.86);
        const x = side * (0.38 + 0.36 * gather - 0.126 * whisper + 0.19 * recoil + end * (0.36 + 0.19 * cos(a)));
        v.set(
          x,
          (0.32 + row * 0.255 + 0.047 * sin(4 * PI * t + a)) * (1 - 0.86 * end) + recoil * 0.24 - miss * 0.19,
          (2 - row) * (0.18 + 0.17 * end) + side * 0.066 + strike * 0.66 - 0.17 * gather,
        );
        q.setFromEuler(
          e.set(
            -0.5 * gather + recoil + miss * 0.63,
            -side * (0.38 + whisper * 0.82) + end * PI,
            side * (0.32 * whisper + end * 2.6),
          ),
        );
        size.setScalar(0.65 * (1 + 0.29 * gather) * (1 - 0.51 * end));
        flock.mesh.setMatrixAt(i, mat.compose(v, q, size));
      }
      flock.mesh.instanceMatrix.needsUpdate = true;
      flock.mesh.computeBoundingSphere();
    } else if (pencil) {
      // A thoughtful pencil lick, then a hard correction in red.
      pencil[0] =
        idle * (ease(t, 0.1, 0.32) - ease(t, 0.6, 0.89)) * (0.95 + 0.05 * cos(14 * PI * t)) + miss * 0.45;
      pencil[1] = strike;
      mesh.rotation.x = -0.14 * gather + 0.18 * strike - 0.29 * recoil;
      mesh.rotation.y = 0.16 * idle * pulse + 0.18 * miss * sin(6 * PI * t);
      mesh.rotation.z = 0.06 * gather + 0.09 * miss + 0.13 * recoil;
      mesh.position.y = 0.14 * gather + 0.08 * recoil;
      mesh.scale.y = 1 - 0.22 * miss - 0.83 * end;
      mesh.scale.x = 1 + 0.18 * end;
    } else {
      const bounce = idle * (0.5 - 0.5 * cos(4 * PI * t)) ** 3;
      mesh.position.y = 0.116 * bounce + 0.61 * gather + 0.23 * recoil + 0.15 * end;
      mesh.rotation.z = -0.11 * bounce + 0.18 * gather + 0.24 * recoil + 0.42 * miss + end * PI;
      mesh.rotation.y = idle * 0.21 * pulse + miss * PI + end * PI * 2;
      mesh.scale.y = 1 - 0.32 * strike - 0.26 * miss - 0.92 * end;
      mesh.scale.x = 1 + 0.16 * strike + 0.11 * miss;
    }
  }
  function dispose() {
    flock?.mesh.dispose();
    mesh.geometry.dispose();
    mesh.material.dispose();
    mesh.removeFromParent();
  }
  return { mesh, pose, dispose };
}
