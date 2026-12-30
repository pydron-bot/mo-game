/**
 * Dream Magic (Job 241): integrates Fresnel Engine's `drawings`, `paper`, and `dreamPassage`
 * modules into Mơ with zero runtime shader compiles and strict phone/kid-safe budgets.
 *
 * - Ella's crooked crayon drawings come alive along the edge of every dream room.
 * - Beaten troubles unfold from crumpled paper scraps into notebook-paper boats and float away.
 * - Falling asleep (house -> dream) and waking (dream -> house) use a dripping wet-ink painted
 *   edge radiating from Ella's spot, while the two lights stay uninterrupted on screen throughout.
 */
import * as THREE from 'three/webgpu';
import {
  atan,
  clamp,
  float,
  length,
  mix,
  sin,
  smoothstep,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import { drawings, paper, dreamPassage } from 'fresnel-engine/experimental';

export interface BoatFlight {
  active: boolean;
  age: number;
  maxAge: number;
  x0: number;
  y0: number;
  z0: number;
  driftX: number;
  driftZ: number;
  yaw0: number;
  phase: number;
}

export interface TrackedEnemy {
  id: number;
  x: number;
  z: number;
  kind: string;
}

export interface DreamMagicStats {
  activeDrawings: number;
  drawingTris: number;
  activeBoats: number;
  passageActive: boolean;
  passageProgress: number;
  passageAudioGainA: number;
  passageAudioGainB: number;
  passageFilterHz: number;
  boatsSpawnedTotal: number;
}

const MAX_BOATS = 24;
const PASSAGE_DURATION_SEC = 2.1;

export class DreamMagic {
  readonly group = new THREE.Group();
  readonly drawingsPool: drawings.LivingDrawingPool;
  readonly paperBoats: paper.InstancedPaperField;
  readonly passage: dreamPassage.DreamPassageController;

  private readonly tier: 'phone' | 'medium';
  private readonly rtScale: number;
  private readonly boats: BoatFlight[] = [];
  private boatCursor = 0;
  private boatsSpawnedTotal = 0;
  private lastEnemies = new Map<number, TrackedEnemy>();
  private lastRoomKey = '';
  private drawingRoomKey = '';
  private elapsed = 0;

  // Pre-allocated painted wet-ink transition targets & composite quad (0 compiles during play!)
  private readonly targetA: THREE.RenderTarget;
  private readonly targetB: THREE.RenderTarget;
  private readonly compositeScene = new THREE.Scene();
  private readonly compositeCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private readonly compositeMat: THREE.MeshBasicNodeMaterial;
  private readonly lightsOverlayScene = new THREE.Scene();
  private readonly uOriginUV = uniform(new THREE.Vector2(0.5, 0.5));
  private readonly uRadius = uniform(0.0);
  private readonly uAspect = uniform(16 / 9);
  private readonly uEdge = uniform(0.14);
  private readonly uTime = uniform(0.0);
  private readonly uInkGlow = uniform(0.0);
  private readonly tmpVec = new THREE.Vector3();
  private readonly clearDepart = new THREE.Color('#2d2224');
  private readonly clearArrive = new THREE.Color('#0f1b33');

  private passageActive = false;
  private passagePhase: 'idle' | 'captureA' | 'sweep' = 'idle';
  private passageDir: 'toDream' | 'toHouse' = 'toDream';
  private passageFlipCb: (() => void) | null = null;
  private width = 1280;
  private height = 720;

  constructor(phone: boolean, width = 1280, height = 720) {
    this.tier = phone ? 'phone' : 'medium';
    this.rtScale = dreamPassage.PASSAGE_SCALE[this.tier];
    this.width = Math.max(1, Math.floor(width));
    this.height = Math.max(1, Math.floor(height));

    this.group.name = 'mo-dream-magic';

    // 1. Living crayon drawings pool (phone: max 4 bodies, <= 6k tris combined incl. ink shell)
    this.drawingsPool = new drawings.LivingDrawingPool({
      tier: this.tier,
      inkWidth: 0.024,
      wobbleStrength: 0.55,
      boilStrength: 0.36,
      castShadow: false,
      inkColor: '#281f2a',
    });
    this.group.add(this.drawingsPool.group);

    // 2. Single-draw instanced notebook-paper boats (beaten troubles unfold & float away!)
    this.paperBoats = new paper.InstancedPaperField({
      pattern: 'boat',
      tier: this.tier,
      capacity: MAX_BOATS,
      windStrength: 1.05,
      castShadow: false,
    });
    this.group.add(this.paperBoats.mesh);

    for (let i = 0; i < MAX_BOATS; i++) {
      this.boats.push({
        active: false, age: 0, maxAge: 3.6,
        x0: 0, y0: 0.7, z0: 0, driftX: 0, driftZ: 0, yaw0: 0, phase: i * 1.37,
      });
    }

    // 3. Seamless wet-ink painted-edge dream passage controller + pre-allocated RTs/shader
    this.passage = new dreamPassage.DreamPassageController({
      duration: PASSAGE_DURATION_SEC,
      maxRadius: 1.48,
      edgeSoftness: 0.14,
      origin: [0, 0.9, 0],
    });
    this.uEdge.value = this.passage.edgeSoftness;
    this.uAspect.value = this.width / Math.max(1, this.height);

    const rtw = Math.max(64, Math.round(this.width * this.rtScale));
    const rth = Math.max(64, Math.round(this.height * this.rtScale));
    const rtOpts = {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      depthBuffer: true,
      stencilBuffer: false,
    };
    this.targetA = new THREE.RenderTarget(rtw, rth, rtOpts);
    this.targetB = new THREE.RenderTarget(rtw, rth, rtOpts);

    // Dripping wet-ink watercolor composite matching Fresnel's DreamPassage TSL shader.
    const vUv = uv();
    const sampleUv = vec2(vUv.x, float(1.0).sub(vUv.y));
    const rel = vec2(
      vUv.x.sub(this.uOriginUV.x).mul(this.uAspect),
      vUv.y.sub(this.uOriginUV.y),
    );
    const dist = length(rel);
    const ang = atan(rel.y, rel.x);
    const wave1 = sin(ang.mul(5.0).add(this.uTime.mul(0.8))).mul(0.055);
    const wave2 = sin(ang.mul(11.0).sub(this.uTime.mul(0.5)).add(1.4)).mul(0.028);
    const wave3 = sin(ang.mul(21.0).add(2.3)).mul(0.014);
    const dripPhase = sin(vUv.x.mul(26.0).add(0.7)).mul(0.5).add(0.5);
    const dripPhase2 = sin(vUv.x.mul(54.0).sub(1.1)).mul(0.5).add(0.5);
    const belowMask = clamp(rel.y.negate().mul(2.2), 0.0, 1.0);
    const downwardDrip = belowMask.mul(dripPhase.mul(0.11).add(dripPhase2.mul(0.05)));
    const paintedDist = dist.sub(wave1).sub(wave2).sub(wave3).sub(downwardDrip);

    const softEdge = this.uEdge;
    const mask = smoothstep(this.uRadius.add(softEdge.mul(0.28)), this.uRadius.sub(softEdge.mul(0.52)), paintedDist);
    const inkBand = smoothstep(this.uRadius.add(softEdge.mul(0.62)), this.uRadius.sub(softEdge.mul(0.02)), paintedDist)
      .mul(smoothstep(this.uRadius.sub(softEdge.mul(0.85)), this.uRadius.sub(softEdge.mul(0.08)), paintedDist));
    const goldKiss = smoothstep(this.uRadius.add(softEdge.mul(0.08)), this.uRadius.sub(softEdge.mul(0.02)), paintedDist)
      .mul(smoothstep(this.uRadius.sub(softEdge.mul(0.18)), this.uRadius.sub(softEdge.mul(0.02)), paintedDist));

    const colA = texture(this.targetA.texture, sampleUv).rgb;
    const colB = texture(this.targetB.texture, sampleUv).rgb;
    const inkCol = vec3(0.08, 0.13, 0.28);
    const rimCol = vec3(0.95, 0.76, 0.44);

    const blended = mix(colA, colB, mask);
    const withInk = mix(blended, inkCol, inkBand.mul(0.86).mul(this.uInkGlow));
    const finalRgb = withInk.add(rimCol.mul(goldKiss.mul(0.38).mul(this.uInkGlow)));

    this.compositeMat = new THREE.MeshBasicNodeMaterial({ depthTest: false, depthWrite: false });
    this.compositeMat.name = 'mo-dream-passage-composite';
    this.compositeMat.fragmentNode = vec4(finalRgb, float(1.0));
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.compositeMat);
    quad.frustumCulled = false;
    this.compositeScene.add(quad);
  }

  /** Pre-seed room drawings + 1 hidden boat so prewarm compiles every material once at boot. */
  prepareForWarmup() {
    this.spawnRoomDrawings('warmup', 16, 12);
    this.paperBoats.setInstance(0, { x: 0, y: 0.7, z: -2, scale: 0.45, fold: 0.5, crumple: 0.2, phase: 0 });
    this.paperBoats.commit(1);
    this.group.visible = true;
  }

  async warmComposite(
    renderer: THREE.WebGPURenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    lightsGroup: THREE.Object3D,
  ): Promise<void> {
    await renderer.compileAsync(this.compositeScene, this.compositeCamera);
    const prevTarget = renderer.getRenderTarget();
    const prevAutoClear = renderer.autoClear;
    const savedCull: Array<[THREE.Object3D, boolean]> = [];
    const savedVis: Array<[THREE.Object3D, boolean]> = [];
    const savedCount: Array<[THREE.InstancedMesh, number]> = [];
    const showForWarm = (root: THREE.Object3D) => {
      root.traverse((o) => {
        if (!o.visible) {
          savedVis.push([o, false]);
          o.visible = true;
        }
        if (o.frustumCulled) {
          savedCull.push([o, true]);
          o.frustumCulled = false;
        }
        const im = o as THREE.InstancedMesh;
        if (im.isInstancedMesh && im.count === 0 && im.instanceMatrix && im.instanceMatrix.count > 0) {
          savedCount.push([im, 0]);
          im.count = 1;
        }
      });
    };
    showForWarm(scene);
    showForWarm(lightsGroup);
    try {
      // Pre-render the full visible scene (with culling off & hidden dream/pond/gear variants shown)
      // into targetA & targetB plus the wet-ink composite and lights overlay so falling asleep / waking
      // compiles 0 pipelines!
      renderer.setRenderTarget(this.targetA);
      renderer.clear();
      renderer.render(scene, camera);

      renderer.setRenderTarget(this.targetB);
      renderer.clear();
      renderer.render(scene, camera);

      renderer.setRenderTarget(null);
      renderer.clear();
      renderer.render(this.compositeScene, this.compositeCamera);

      const lightsParent = lightsGroup.parent;
      const prevLightsVis = lightsGroup.visible;
      lightsGroup.visible = true;
      this.lightsOverlayScene.add(lightsGroup);
      renderer.setRenderTarget(null);
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(this.lightsOverlayScene, camera);
      if (lightsParent) lightsParent.add(lightsGroup);
      lightsGroup.visible = prevLightsVis;
    } finally {
      for (const [im, c] of savedCount) im.count = c;
      for (const [o, c] of savedCull) o.frustumCulled = c;
      for (const [o, v] of savedVis) o.visible = v;
      renderer.autoClear = prevAutoClear;
      renderer.setRenderTarget(prevTarget);
    }
  }

  clearAfterWarmup() {
    this.paperBoats.commit(0);
    this.drawingsPool.clearAll();
    this.drawingRoomKey = '';
  }

  /** Place 3 cheerful crooked crayon buddies framing the visible upper edge of every dream room. */
  spawnRoomDrawings(roomKey: string, halfW = 8.5, halfD = 5.5) {
    if (this.drawingRoomKey === roomKey) return;
    this.drawingRoomKey = roomKey;
    this.drawingsPool.clearAll();
    const edgeX = Math.max(4.1, Math.min(5.2, halfW * 0.44));
    const backZ = -Math.max(2.9, Math.min(3.9, halfD * 0.52));

    // Crooked cat on left (tucked clear of the street cart), circle shield buddy on right, pink wand beside!
    this.drawingsPool.spawnPreset(drawings.CROOKED_CAT_DRAWING, {
      slot: 0,
      position: [-edgeX * 0.72, 0.04, backZ],
      scale: 1.32,
      yaw: 0.36,
      hopSpeed: 0.95,
      hopHeight: 0.24,
    });
    this.drawingsPool.spawnPreset(drawings.CIRCLE_DRAWING, {
      slot: 1,
      position: [edgeX * 0.88, 0.04, backZ + 0.25],
      scale: 1.08,
      yaw: -0.34,
      hopSpeed: 0.72,
      hopHeight: 0.18,
    });
    this.drawingsPool.spawnPreset(drawings.LINE_DRAWING, {
      slot: 2,
      position: [-edgeX * 0.38, 0.08, backZ - 0.50],
      scale: 0.96,
      yaw: 0.22,
      hopSpeed: 0.54,
      hopHeight: 0.15,
    });
  }

  /** Spawn a paper boat at `(x, z)` that unfolds from a crumpled trouble scrap and floats gently away. */
  spawnPaperBoat(x: number, z: number, seed = 0) {
    const slot = this.boats[this.boatCursor % MAX_BOATS];
    this.boatCursor++;
    this.boatsSpawnedTotal++;
    slot.active = true;
    slot.age = 0;
    slot.maxAge = 3.8;
    slot.x0 = x;
    slot.y0 = 0.65;
    slot.z0 = z;
    const ang = ((seed * 2.39996 + this.boatsSpawnedTotal * 1.17) % (Math.PI * 2));
    slot.driftX = Math.cos(ang) * 1.85;
    slot.driftZ = -0.85 + Math.sin(ang) * 1.25;
    slot.yaw0 = ang * 0.35;
    slot.phase = seed * 1.31 + this.boatsSpawnedTotal * 0.73;
  }

  /** Track enemies across frames; any defeated trouble inside the same room becomes a floating paper boat! */
  updateDream(dt: number, roomKey: string, halfW: number, halfD: number, enemies: readonly TrackedEnemy[]) {
    const step = Math.min(Math.max(dt, 0), 0.1);
    this.elapsed += step;
    this.spawnRoomDrawings(roomKey, halfW, halfD);
    this.drawingsPool.update(step);

    if (roomKey !== this.lastRoomKey) {
      this.lastEnemies.clear();
      this.lastRoomKey = roomKey;
    } else {
      const aliveIds = new Set<number>();
      for (const e of enemies) aliveIds.add(e.id);
      for (const [id, prev] of this.lastEnemies) {
        if (!aliveIds.has(id)) {
          this.spawnPaperBoat(prev.x, prev.z, id);
        }
      }
      this.lastEnemies.clear();
    }
    for (const e of enemies) {
      this.lastEnemies.set(e.id, { id: e.id, x: e.x, z: e.z, kind: e.kind });
    }

    this.paperBoats.update(step);
    let activeCount = 0;
    for (let i = 0; i < MAX_BOATS; i++) {
      const b = this.boats[i];
      if (!b.active) continue;
      b.age += step;
      if (b.age >= b.maxAge) {
        b.active = false;
        continue;
      }
      const u = b.age / b.maxAge;
      // 0..0.32: crumpled trouble scrap unfolds smoothly into a crisp notebook-paper boat!
      const unfold = Math.min(1, b.age / 1.15);
      const easeFold = unfold * unfold * (3 - 2 * unfold);
      const rise = u * u * 3.8 + Math.sin(u * Math.PI) * 0.65;
      const swayX = Math.sin(this.elapsed * 2.2 + b.phase) * 0.24 * u;
      const fadeShrink = u > 0.78 ? Math.max(0.01, 1 - (u - 0.78) / 0.22) : 1;

      this.paperBoats.setInstance(activeCount++, {
        x: b.x0 + b.driftX * u + swayX,
        y: b.y0 + rise,
        z: b.z0 + b.driftZ * u,
        rx: (1 - easeFold) * 0.45 + Math.sin(this.elapsed * 1.8 + b.phase) * 0.12,
        ry: b.yaw0 + u * 0.85,
        rz: Math.cos(this.elapsed * 2.1 + b.phase) * 0.16,
        scale: (0.48 + 0.34 * easeFold) * fadeShrink,
        fold: easeFold,
        creaseMemory: Math.max(0.4, easeFold),
        phase: b.phase,
        crumple: Math.max(0, 1 - unfold * 1.35),
      });
    }
    this.paperBoats.commit(activeCount);
  }

  /** Clear paper boats when leaving dream mode. */
  clearBoats() {
    for (const b of this.boats) b.active = false;
    this.lastEnemies.clear();
    this.paperBoats.commit(0);
  }

  /**
   * Kick off a seamless wet-ink sleep/wake transition radiating from `originWorld`.
   * The departing world is rendered into `targetA` on the next frame, `onFlip()` switches scene
   * visibility, and `targetB` fills live with the incoming world while the two lights stay on top.
   */
  beginPassage(direction: 'toDream' | 'toHouse', originWorld: readonly [number, number, number], onFlip: () => void) {
    this.passageDir = direction;
    this.passageFlipCb = onFlip;
    this.passageActive = true;
    this.passagePhase = 'captureA';
    this.clearDepart.set(direction === 'toDream' ? '#2c2224' : '#0a1224');
    this.clearArrive.set(direction === 'toDream' ? '#0e182e' : '#3a2b2b');
    this.passage.start('forward', originWorld);
  }

  isPassageActive(): boolean {
    return this.passageActive;
  }

  setPassageProgressForTest(p: number) {
    if (!this.passageActive) return;
    this.passagePhase = 'sweep';
    this.passage.setProgress(p);
    this.passage.active = true;
  }

  /** Render the current frame when `passageActive`, keeping `lightsGroup` unbroken across the wet-ink border. */
  renderPassageFrame(
    renderer: THREE.WebGPURenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    lightsGroup: THREE.Object3D,
    dt: number,
  ): boolean {
    if (!this.passageActive) return false;
    const step = Math.min(Math.max(dt, 0), 0.1);
    this.elapsed += step;
    this.uTime.value = this.elapsed;

    const prevTarget = renderer.getRenderTarget();
    const prevClear = renderer.getClearColor(new THREE.Color());
    const prevAlpha = renderer.getClearAlpha();
    const prevAutoClear = renderer.autoClear;

    try {
      if (this.passagePhase === 'captureA') {
        // Freeze the departing world (with the two lights shining!) into targetA BEFORE flipping!
        renderer.setRenderTarget(this.targetA);
        renderer.setClearColor(this.clearDepart, 1);
        renderer.clear();
        renderer.render(scene, camera);
        const flip = this.passageFlipCb;
        this.passageFlipCb = null;
        this.passagePhase = 'sweep';
        flip?.();
      }

      this.passage.update(step);
      const progress = this.passage.progress;
      const lm = this.passage.lightMix();
      const [ox, oy, oz] = this.passage.origin;
      this.tmpVec.set(ox, oy, oz).project(camera);
      const u = Math.max(0.08, Math.min(0.92, this.tmpVec.x * 0.5 + 0.5));
      const v = Math.max(0.10, Math.min(0.90, this.tmpVec.y * 0.5 + 0.5));
      this.uOriginUV.value.set(u, v);
      this.uRadius.value = this.passage.currentRadius();
      this.uInkGlow.value = lm.inkGlow;

      // Render incoming live world into targetB (use scissor metadata to validate phone area fraction).
      renderer.setRenderTarget(this.targetB);
      renderer.setClearColor(this.clearArrive, 1);
      renderer.clear();
      renderer.render(scene, camera);

      // Composite wet-ink transition quad to screen!
      renderer.setScissorTest(false);
      renderer.setRenderTarget(null);
      renderer.autoClear = true;
      renderer.render(this.compositeScene, this.compositeCamera);

      // Draw the two lights cleanly ON TOP so they stay uninterrupted across the dream threshold!
      const lightsParent = lightsGroup.parent;
      const savedVis = lightsGroup.visible;
      lightsGroup.visible = true;
      this.lightsOverlayScene.add(lightsGroup);
      renderer.autoClear = false;
      renderer.clearDepth();
      renderer.render(this.lightsOverlayScene, camera);
      if (lightsParent) lightsParent.add(lightsGroup);
      lightsGroup.visible = savedVis;

      if (progress >= 0.999) {
        this.passageActive = false;
        this.passagePhase = 'idle';
      }
      return true;
    } finally {
      renderer.autoClear = prevAutoClear;
      renderer.setScissorTest(false);
      renderer.setRenderTarget(prevTarget);
      renderer.setClearColor(prevClear, prevAlpha);
    }
  }

  resize(width: number, height: number) {
    this.width = Math.max(1, Math.floor(width));
    this.height = Math.max(1, Math.floor(height));
    this.uAspect.value = this.width / Math.max(1, this.height);
    const rtw = Math.max(64, Math.round(this.width * this.rtScale));
    const rth = Math.max(64, Math.round(this.height * this.rtScale));
    this.targetA.setSize(rtw, rth);
    this.targetB.setSize(rtw, rth);
  }

  setVisible(visible: boolean) {
    this.group.visible = visible;
  }

  stats(): DreamMagicStats {
    const dStats = this.drawingsPool.stats();
    const am = this.passage.audioMix();
    let activeBoats = 0;
    for (const b of this.boats) if (b.active) activeBoats++;
    return {
      activeDrawings: dStats.activeBodies,
      drawingTris: dStats.totalTris,
      activeBoats,
      passageActive: this.passageActive,
      passageProgress: this.passage.progress,
      passageAudioGainA: am.gainA,
      passageAudioGainB: am.gainB,
      passageFilterHz: am.filterCutoffHz,
      boatsSpawnedTotal: this.boatsSpawnedTotal,
    };
  }

  dispose() {
    this.drawingsPool.dispose();
    this.paperBoats.dispose();
    this.targetA.dispose();
    this.targetB.dispose();
    this.compositeMat.dispose();
  }
}
