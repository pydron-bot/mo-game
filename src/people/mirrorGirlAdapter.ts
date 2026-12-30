/**
 * Job 220 · Mirror Girl matching Ella's exact age, size & Studio craftsmanship (`createChild('dream', false)`).
 *   - Burnished gold-leaf finish that **flakes away smoothly into deep vermilion lacquer (`0xa82f22`)**
 *     as `flakeAmount` rises from `0 → 1` (driven directly by HP lost + `offer_hand`).
 *   - Zero separate outline for now (honoring `wip/tether-notes` 6b861c0e: both girls get Studio's
 *     upcoming weighted ink line together).
 *   - Driven by `performer(actor)` so her hair, braid, and *áo dài* panels flow cleanly in combat and offer.
 */
import * as T from 'three/webgpu';
import {
  attribute,
  dot,
  float,
  mix,
  positionLocal,
  sin,
  smoothstep,
  uniform,
  vec3,
} from 'three/tsl';
import { createChild } from './child/model';
import { performer } from './child/perform';
import { durations, type Action } from './child/score';

export interface MirrorGirlActorHandle {
  readonly group: T.Group;
  readonly actor: ReturnType<typeof createChild>;
  readonly triangles: number;
  readonly materialCount: number;
  sync(opts: {
    flakeAmount: number;
    offerHand: boolean;
    windup: boolean;
    hitFlash: boolean;
    moving: boolean;
    elapsed: number;
    dt: number;
  }): void;
  setCamera(camera: T.Camera | null): void;
  dispose(): void;
}

export function createMirrorGirlActor(): MirrorGirlActorHandle {
  const actor = createChild('dream', false, 'rest');
  actor.group.name = 'mirror-girl-studio-gold';

  // Keep Studio's shared weighted 'Ink' shell visible so both girls share the exact same outline.
  actor.group.traverse((o) => {
    const m = o as T.Mesh;
    if (m.isMesh && m.material && (m.material as T.Material).name === 'fresnel-stylized-outline') {
      m.visible = false;
    }
  });

  const uFlake = uniform(0.0);
  const toV3 = (hex: number) => {
    const c = new T.Color(hex);
    return vec3(c.r, c.g, c.b);
  };
  const goldLeaf = toV3(0xf6cf58);
  const goldDeep = toV3(0xb88628);
  const goldGear = toV3(0xf2d474);
  const vermilion = toV3(0xb82d1f);
  const mats = new Set<T.Material>();

  // Deterministic ragged flaking pattern starting from her free shoulder & spreading across tunic/skirt.
  // Reads vertex color luminance directly so vertexColors=false prevents pink/brown tinting of gold leaf!
  const makeFlakeColor = (isGear: boolean) => {
    const lum = dot(attribute('color', 'vec3'), vec3(0.299, 0.587, 0.114));
    const baseGold = isGear
      ? mix(goldDeep, goldGear, smoothstep(0.15, 0.55, lum))
      : mix(goldDeep, goldLeaf, smoothstep(0.18, 0.42, lum));
    const p = positionLocal;
    const n1 = sin(p.x.mul(19.0).add(p.y.mul(14.0))).mul(sin(p.y.mul(23.0).sub(p.z.mul(16.0))));
    const n2 = sin(p.x.mul(41.0).sub(p.y.mul(31.0))).mul(0.5);
    const shoulderBias = p.x.add(0.18).mul(0.28).add(p.y.mul(0.16));
    const noise = n1.mul(0.55).add(n2.mul(0.45)).add(0.5).mul(0.72).add(shoulderBias.clamp(0, 0.30));
    const edge = float(1.0).sub(uFlake.mul(0.95));
    const chip = smoothstep(edge, edge.add(0.06), noise);
    return mix(baseGold, vermilion, chip.mul(smoothstep(0.02, 0.09, uFlake)));
  };

  actor.group.traverse((o) => {
    const m = o as T.Mesh;
    if (!m.isMesh || !m.visible || !m.material) return;
    const mat = m.material as T.MeshLambertNodeMaterial;
    mats.add(mat);
    if (m.name === 'Ink' || mat.name === 'Mơ ink') return;
    if (m.name === 'Portrait') {
      // Soft golden-porcelain mirror tint on face while keeping brows/eyes crisp!
      mat.color.setHex(0xe8cf96);
      return;
    }
    const isGear = m.name === 'Hat and staff';
    // Disable vertexColors multiply so P1 renders pure burnished gold leaf (not pink/brown × gold!).
    mat.vertexColors = false;
    mat.color.setHex(0xffffff);
    mat.colorNode = makeFlakeColor(isGear);
    mat.needsUpdate = true;
  });

  const perf = performer(actor);
  let lastAction: Action = 'ready';

  return {
    group: actor.group,
    actor,
    triangles: actor.stats.triangles,
    materialCount: mats.size,
    sync({ flakeAmount, offerHand, windup, hitFlash, moving, elapsed, dt }) {
      // Cap flaking at 0.80 so gleaming gold-leaf patches still cling to vermilion lacquer even in P3!
      uFlake.value = T.MathUtils.clamp(offerHand ? Math.max(0.76, Math.min(flakeAmount, 0.80)) : flakeAmount, 0, 0.80);
      const act: Action = offerHand ? 'offer' : hitFlash ? 'hit' : windup ? 'charge' : moving ? 'run' : 'ready';
      const dur = durations[act];
      // Studio's 'offer' reaches full open palm forward (`hat: 0, open: 1`) at 0.86..1.0 of its score!
      const frac = offerHand ? 0.96 : act === 'hit' ? 0.35 : act === 'charge' ? 0.65 : (elapsed / dur) % 1;
      lastAction = act;
      perf.pose(lastAction, frac * dur, dt, elapsed * 2);
      // Subtle mirror-double scale pulse on hit (same 8-year-old age & height as Ella!).
      actor.group.scale.setScalar(hitFlash ? 1.04 : 1.0);
    },
    setCamera(camera) {
      actor.group.userData.activeCamera = camera;
      if (camera && actor.faceCamera) actor.faceCamera(camera);
    },
    dispose() {
      actor.dispose();
    },
  };
}
