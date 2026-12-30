/**
 * External drop-in adapter for Studio's new 8-year-old Ella (`src/people/child/`, from
 * `feat/child-model` a126fff7 + `feat/child-moves` 25d8b68c).
 *
 * Keeps Studio's files untouched so future hair/braid/outline revisions drop straight in:
 *   - Supports both `dream` (pink/blue áo dài tunic, braid, hat, bamboo staff) and `hoodie` (home unicorn hoodie).
 *   - Attaches a single shared double-sided 16 mm depth-pushed ink-outline shell (`0x1d110d`,
 *     signed-volume outward normals per connected component, screen-scaled width >= 1 px) unless
 *     Studio's mesh already sets `body.userData.hasFullOutline === true`.
 *   - Drives combat/idle/walk/run/dash/throw/catch/hit/beaten/offer moves via `performer(actor)`
 *     (0.1–0.2 s smooth blends, planted feet, live `WornClothRig` hair/braid/tunic movement, fixed bow).
 *   - Drives scooter riding pose on top of `river.ts`'s existing three-wheeled scooter (0 duplicate meshes).
 *   - Keeps total triangles strictly inside <= 15,000 (play) / <= 30,000 (close-up), ink outline included!
 */
import * as T from 'three/webgpu';
import {
  Fn,
  cameraProjectionMatrix,
  color,
  modelViewMatrix,
  normalize,
  positionLocal,
  normalLocal,
  transformNormalToView,
  uniform,
  vec2,
  vec4,
} from 'three/tsl';
import { createChild, type Outfit } from './child/model';
import { performer } from './child/perform';
import { durations, type Action } from './child/score';
import type { Move } from './moves';

export const ELLA_PLAY_TRI_LIMIT = 15_000;
export const ELLA_CLOSE_TRI_LIMIT = 30_000;

export interface InkOutlineShared {
  readonly material: T.MeshBasicNodeMaterial;
  readonly widthWorld: { value: number };
  readonly minPx: { value: number };
  readonly viewportY: { value: number };
  readonly depthPush: { value: number };
}

let sharedInk: InkOutlineShared | null = null;

/**
 * Shared drop-in double-sided 16 mm depth-pushed ink-outline material (`0x1d110d`),
 * keeping outline width >= 1 px and proportional to Ella's screen size (`~3.7 mm` on Ella).
 */
export function getEllaInkMaterial(): InkOutlineShared {
  if (sharedInk) return sharedInk;
  const widthWorld = uniform(0.0037);
  const minPx = uniform(1.0);
  const viewportY = uniform(typeof innerHeight === 'number' ? Math.max(1, innerHeight) : 720);
  const depthPush = uniform(0.016);

  const mat = new T.MeshBasicNodeMaterial({ side: T.DoubleSide });
  mat.name = 'fresnel-ella-ink-outline';
  mat.colorNode = color(0x1d110d);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  mat.vertexNode = Fn(() => {
    const viewPos = modelViewMatrix.mul(vec4(positionLocal, 1)).sub(vec4(0, 0, depthPush, 0));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const clip: any = cameraProjectionMatrix.mul(viewPos).toVar();
    const on = normalize(transformNormalToView(normalLocal));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const onClip: any = cameraProjectionMatrix.mul(vec4(on, 0));
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const P: any = cameraProjectionMatrix;
    const aspectFix = vec2(P.element(0).x.div(P.element(1).y), 1);
    const clipWorld = P.element(1).y.mul(widthWorld);
    const clipMinPx = clip.w.mul(minPx.mul(2)).div(viewportY);
    const pxWidth = clipWorld.max(clipMinPx);
    const push = normalize(onClip.xy.add(1e-6)).mul(pxWidth).mul(aspectFix);
    return vec4(clip.xy.add(push), clip.z, clip.w);
  })();

  sharedInk = { material: mat, widthWorld, minPx, viewportY, depthPush };
  return sharedInk;
}

/**
 * Signed-volume outward normals per connected component (straight from `wip/studio-notes` recipe):
 * flips inward-wound sub-parts (hair, bow, hood) so the double-sided outline never turns inside-out.
 */
export function buildOutwardOutlineGeometry(src: T.BufferGeometry, drawCount?: number): T.BufferGeometry {
  const geo = src.clone();
  const pos = geo.getAttribute('position') as T.BufferAttribute;
  const norm0 = geo.getAttribute('normal') as T.BufferAttribute | undefined;
  const idx = geo.getIndex();
  if (!idx || !norm0) return geo;

  const limit = drawCount && drawCount > 0 && drawCount <= idx.count ? drawCount : idx.count;
  const n = pos.count;
  const root = Int32Array.from({ length: n }, (_, k) => k);
  const find = (a: number) => {
    while (root[a] !== a) a = root[a] = root[root[a]];
    return a;
  };
  for (let k = 0; k < limit; k += 3) {
    const a = find(idx.getX(k));
    root[find(idx.getX(k + 1))] = a;
    root[find(idx.getX(k + 2))] = a;
  }
  const mid = new Map<number, [number, number, number, number]>();
  for (let k = 0; k < n; k++) {
    const r = find(k);
    const m = mid.get(r) ?? [0, 0, 0, 0];
    m[0] += pos.getX(k); m[1] += pos.getY(k); m[2] += pos.getZ(k); m[3]++;
    mid.set(r, m);
  }
  const vol = new Map<number, number>();
  const A = new T.Vector3();
  const B = new T.Vector3();
  const C = new T.Vector3();
  const M = new T.Vector3();
  for (let k = 0; k < limit; k += 3) {
    const r = find(idx.getX(k));
    const m = mid.get(r)!;
    M.set(m[0] / m[3], m[1] / m[3], m[2] / m[3]);
    A.fromBufferAttribute(pos, idx.getX(k)).sub(M);
    B.fromBufferAttribute(pos, idx.getX(k + 1)).sub(M);
    C.fromBufferAttribute(pos, idx.getX(k + 2)).sub(M);
    vol.set(r, (vol.get(r) ?? 0) + A.dot(B.cross(C)));
  }
  const out = new Float32Array(n * 3);
  for (let k = 0; k < n; k++) {
    const f = (vol.get(find(k)) ?? 1) < 0 ? -1 : 1;
    out[k * 3] = norm0.getX(k) * f;
    out[k * 3 + 1] = norm0.getY(k) * f;
    out[k * 3 + 2] = norm0.getZ(k) * f;
  }
  geo.setAttribute('normal', new T.BufferAttribute(out, 3));
  geo.setDrawRange(0, limit);
  return geo;
}

export interface EllaActorHandle {
  readonly outfit: Outfit;
  readonly close: boolean;
  readonly actor: ReturnType<typeof createChild>;
  readonly group: T.Group;
  readonly inkMesh: T.SkinnedMesh | null;
  readonly triangles: number;
  readonly outlineTriangles: number;
  readonly draws: number;
  readonly materialCount: number;
  applyMove(move: Move | 'sit', progress: number, dt: number, beat?: number): void;
  applyScooter(lean: number, speed: number, jumpY: number, dt: number): void;
  /** Chin, eyes and brows up toward a camera above her, 0 to 1. Call it after `applyMove`, every frame. */
  lookUp(amount: number): void;
  paintHat(tex: T.Texture): void;
  setViewportHeight(h: number): void;
  dispose(): void;
}

export function createEllaActor(outfit: Outfit, close = false): EllaActorHandle {
  const actor = createChild(outfit, close, 'rest');
  const inkShared = getEllaInkMaterial();
  const triLimit = close ? ELLA_CLOSE_TRI_LIMIT : ELLA_PLAY_TRI_LIMIT;

  let inkMesh: T.SkinnedMesh | null = null;
  let outlineTris = 0;
  const hasBuiltInFull = Boolean(actor.body.userData?.hasFullOutline);

  if (!hasBuiltInFull) {
    // Hide Studio's thin single-sided placeholder hull outline so we never double-draw it.
    actor.group.traverse((o) => {
      const m = o as T.Mesh;
      if (m.isMesh && m.material && (m.material as T.Material).name === 'fresnel-stylized-outline') {
        m.visible = false;
      }
    });
    const rawHullCount = Number(actor.body.geometry.userData?.hull ?? 0);
    const bodyIdxCount = actor.body.geometry.index?.count ?? 0;
    const baseTris = actor.stats.triangles;
    const roomForTris = Math.max(0, Math.floor((triLimit - baseTris) * 3));
    const chosenCount = rawHullCount > 0 ? Math.min(rawHullCount, roomForTris) : Math.min(bodyIdxCount, roomForTris);
    if (chosenCount >= 3) {
      const safeCount = chosenCount - (chosenCount % 3);
      const outGeo = buildOutwardOutlineGeometry(actor.body.geometry, safeCount);
      inkMesh = new T.SkinnedMesh(outGeo, inkShared.material);
      inkMesh.name = `ella-${outfit}-ink`;
      inkMesh.bind(actor.skeleton, new T.Matrix4());
      inkMesh.boundingSphere = new T.Sphere(new T.Vector3(0, 0.72, 0), 2.35);
      actor.group.add(inkMesh);
      outlineTris = safeCount / 3;
    }
  } else {
    outlineTris = actor.stats.outlineTriangles;
  }

  const perf = performer(actor);
  const gearMesh = actor.group.getObjectByName('Hat and staff') as T.Object3D | undefined;
  const mats = new Set<T.Material>();
  actor.group.traverse((o) => {
    const m = o as T.Mesh;
    if (m.isMesh && m.visible && m.material) mats.add(m.material as T.Material);
  });

  // Smooth bone cross-fade (`0.12 s`!) for transitions between `perform`, `sit`, and `scooter`.
  let rideElapsed = 0;
  let lastMove: Move | 'sit' = 'ready';
  const prevQ = actor.skeleton.bones.map((bn) => bn.quaternion.clone());
  let modeBlend = 0;
  let inScooter = false;

  function snapshotBones() {
    for (let i = 0; i < actor.skeleton.bones.length; i++) prevQ[i].copy(actor.skeleton.bones[i].quaternion);
  }

  function applyBlend(dt: number) {
    if (modeBlend <= 0) return;
    modeBlend = Math.max(0, modeBlend - dt);
    const w = T.MathUtils.smoothstep(modeBlend, 0, 0.14);
    for (let i = 0; i < actor.skeleton.bones.length; i++) {
      actor.skeleton.bones[i].quaternion.slerp(prevQ[i], w);
    }
  }

  return {
    outfit,
    close,
    actor,
    group: actor.group,
    inkMesh,
    triangles: actor.stats.triangles + outlineTris,
    outlineTriangles: outlineTris,
    draws: actor.stats.draws,
    materialCount: mats.size,
    applyMove(move, progress, dt, beat) {
      if (gearMesh) gearMesh.visible = true;
      if (inScooter || (move === 'sit') !== (lastMove === 'sit')) {
        snapshotBones();
        modeBlend = 0.14;
      }
      inScooter = false;
      lastMove = move;
      if (move === 'sit') {
        // Gentle seated pose for home scenes (reading/sketching/resting).
        const b = actor.bones;
        for (const j of Object.values(b)) j.quaternion.identity();
        b.root.position.set(0, -0.22, 0);
        b.thighL.rotation.set(-1.42, 0.12, 0);
        b.thighR.rotation.set(-1.42, -0.12, 0);
        b.shinL.rotation.set(1.42, 0, 0);
        b.shinR.rotation.set(1.42, 0, 0);
        b.upperArmL.rotation.set(-0.45, 0, 0.12);
        b.upperArmR.rotation.set(-0.45, 0, -0.12);
        b.lowerArmL.rotation.set(-0.75, 0, 0);
        b.lowerArmR.rotation.set(-0.75, 0, 0);
        b.head.rotation.x = Math.sin(progress * Math.PI * 2) * 0.04;
        actor.detail({ blink: progress > 0.56 && progress < 0.62 ? 1 : 0, horizontal: 0, vertical: 0 });
        applyBlend(dt);
        if (dt > 0) actor.motion.step(dt);
        else actor.motion.reset();
        return;
      }
      const actionKey: Action = move in durations ? (move as Action) : 'ready';
      const dur = durations[actionKey];
      perf.pose(actionKey, T.MathUtils.clamp(progress, 0, 1) * dur, dt, beat ?? progress * 2);
      applyBlend(dt);
    },
    applyScooter(lean, speed, jumpY, dt) {
      const enteredScooter = !inScooter;
      if (enteredScooter) {
        inScooter = true;
        modeBlend = 0;
      }
      if (gearMesh) gearMesh.visible = false;
      rideElapsed += dt;
      const b = actor.bones;
      const push = speed > 0.6 && jumpY < 0.04 ? Math.max(0, Math.sin(rideElapsed * 5.2)) : 0;
      const bank = T.MathUtils.clamp(lean, -1, 1) * 0.18;
      // Only reset body joints (preserve hair/braid simulation bone orientations!).
      for (const key of ['root', 'hips', 'spine', 'chest', 'neck', 'head', 'upperArmL', 'lowerArmL', 'handL', 'upperArmR', 'lowerArmR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'] as const) {
        b[key]?.quaternion.identity();
      }
      b.root.position.set(0, -0.02 - 0.03 * push, -0.02);
      b.root.rotation.set(0, 0, bank);
      b.spine.rotation.set(0.11 + 0.08 * push, 0, 0);
      b.chest.rotation.set(0.08, 0, 0);
      b.neck.rotation.set(-0.10, 0, 0);
      b.head.rotation.set(-0.07, -bank * 1.2, -bank * 0.45);
      // Both hands steady on the three-wheeled scooter handlebars (no duplicate scooter mesh!).
      b.upperArmL.rotation.set(-0.88, 0, 0.14);
      b.lowerArmL.rotation.set(-0.36, 0, 0);
      b.upperArmR.rotation.set(-0.88, 0, -0.14);
      b.lowerArmR.rotation.set(-0.36, 0, 0);
      // Left foot planted on the deck, right foot gently pushing behind without clipping tunic!
      b.thighL.rotation.set(-0.14, 0, 0.04);
      b.shinL.rotation.set(0.22, 0, 0);
      b.footL.rotation.set(-0.08, 0.08, 0);
      b.thighR.rotation.set(0.16 * push - 0.10 * (1 - push), 0, -0.05);
      b.shinR.rotation.set(0.28 * push + 0.16 * (1 - push), 0, 0);
      b.footR.rotation.set(-0.12, -0.08, 0);
      actor.detail({ grip: 0.85, horizontal: -bank * 1.5, liftBrow: jumpY > 0.05 ? 0.65 : 0 });
      if (enteredScooter || dt <= 0) {
        actor.motion.reset();
      } else {
        actor.motion.step(Math.min(1 / 45, dt));
      }
    },
    lookUp(amount) {
      const b = actor.bones;
      b.head.rotation.x -= 0.1 * amount;
      b.gazeL.rotation.x -= 0.03 * amount;
      b.gazeR.rotation.x -= 0.03 * amount;
      b.brows.position.y += 0.005 * amount;
    },
    paintHat(tex) {
      actor.paintHat(tex);
    },
    setViewportHeight(h) {
      inkShared.viewportY.value = Math.max(1, h);
    },
    dispose() {
      inkMesh?.geometry.dispose();
      actor.dispose();
    },
  };
}
