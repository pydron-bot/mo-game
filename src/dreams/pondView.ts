/**
 * Job 267 — Playable 3D Moon Pond viewer (`src/dreams/pondView.ts`).
 *
 * Uses Fresnel Engine's dual WebGPU/WebGL 2 renderer (`gpu.createGpuRenderer`) and
 * `drawings.LivingDrawingPool` (`fresnel-engine/experimental`), Ella (`createEllaActor`),
 * and the two lights (`TwoLights` — company only, never a hint, tool, or reward).
 *
 * Minimal HUD: ONLY Pause, small Hint, and one round picture button when useful.
 * Zero enemies, zero health bars, zero weapons, zero runtime shader compiles.
 */
import * as THREE from 'three/webgpu';
import { gpu } from 'fresnel-engine';
import { drawings } from 'fresnel-engine/experimental';
import { createEllaActor, type EllaActorHandle } from '../people/childAdapter';
import { TwoLights } from '../people/lights/model';
import {
  FRIDGE_DRAWINGS_KEY,
  MOON_POND_DREAM,
  acceptOfferHelp,
  completeCurrentStep,
  createDreamPlayerState,
  createFridgeDrawingRecord,
  createLeafPuzzleState,
  createMoonPuzzleState,
  currentDreamStep,
  dreamSaveKey,
  expectedLeafId,
  isValidPuppetDrawing,
  jumpToDreamStep,
  moveMoonPiece,
  normalizeStrokesForPuppet,
  parseFridgeDrawings,
  requestNextHint,
  restartDream,
  rotateMoonPiece,
  serializeDreamSave,
  tapLeaf,
  tickDreamPlayer,
  tickLeafPuzzle,
  snapNextMoonPiece,
  type DrawingPoint,
  type JoinStep,
  type ListenStep,
} from './index';

export interface MoonPondOptions {
  readonly container: HTMLElement;
  readonly forceWebGL?: boolean;
  readonly startStep?: number;
  readonly onExitToHouse?: () => void;
}

class PondAudio {
  private ctx: AudioContext | null = null;
  private muted = false;

  unlock(): void {
    if (this.muted) return;
    if (!this.ctx && typeof AudioContext !== 'undefined') {
      this.ctx = new AudioContext();
    }
    if (this.ctx?.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  setMuted(m: boolean): void {
    this.muted = m;
  }

  /** Soft wooden marimba/bell tone on the pond's music clock. */
  playNote(hz: number, gainPeak = 0.08, duration = 0.45): void {
    if (this.muted || !this.ctx || hz <= 0) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(hz, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gainPeak, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.04);
  }

  /** Gentle offended frog croak (kid-safe, comic, soft). */
  playFrogCroak(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(125, now + 0.16);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.05, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.2);
    osc.connect(g);
    g.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.24);
  }

  /** Warm harmonic chime when a moon shard snaps into gold veins. */
  playSnapChime(litCount: number): void {
    const scale = [523.25, 587.33, 659.25, 783.99, 1046.5];
    const base = scale[Math.min(scale.length - 1, Math.max(0, litCount - 1))];
    this.playNote(base, 0.09, 0.75);
    this.playNote(base * 1.5, 0.045, 0.85);
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

/** Paint a moon piece with warm ivory grain and glowing gold kintsugi veins. */
function makeMoonShardTexture(seed: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 132);
  grad.addColorStop(0, '#fff7dc');
  grad.addColorStop(0.7, '#eedca8');
  grad.addColorStop(1, '#c9af6b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Soft crater blotches
  ctx.fillStyle = 'rgba(130, 114, 82, 0.14)';
  for (let i = 0; i < 6; i++) {
    const x = 40 + ((seed * 73 + i * 51) % 176);
    const y = 40 + ((seed * 41 + i * 67) % 176);
    ctx.beginPath();
    ctx.arc(x, y, 14 + (i % 3) * 9, 0, Math.PI * 2);
    ctx.fill();
  }

  // Gold kintsugi veins along borders & across shard
  ctx.strokeStyle = '#f8cc4e';
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 246, 246);
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 90 + (seed % 40));
  ctx.quadraticCurveTo(128, 110 - (seed % 30), 256, 150 + (seed % 35));
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class MoonPondView {
  private readonly doc = MOON_POND_DREAM;
  private readonly state = createDreamPlayerState(this.doc, 0);
  private readonly leafStep = this.doc.steps[1] as ListenStep;
  private readonly moonStep = this.doc.steps[2] as JoinStep;
  private readonly leafState = createLeafPuzzleState();
  private readonly moonState = createMoonPuzzleState(this.moonStep);
  private readonly audio = new PondAudio();

  private readonly root = document.createElement('div');
  private readonly uiLayer = document.createElement('div');
  private readonly captionEl = document.createElement('div');
  private readonly pauseOverlay = document.createElement('div');
  private readonly roundBtn = document.createElement('button');
  private readonly drawOverlay = document.createElement('div');
  private readonly drawCanvas = document.createElement('canvas');
  private readonly drawCtx: CanvasRenderingContext2D;
  private readonly toastEl = document.createElement('div');

  private renderer!: THREE.WebGPURenderer;
  private backendName = 'unknown';
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.2, 80);
  private ella!: EllaActorHandle;
  private twoLights!: TwoLights;
  private puppetPool!: drawings.LivingDrawingPool;
  private puppetActive = false;

  private waterMat!: THREE.MeshStandardNodeMaterial;
  private hemi!: THREE.HemisphereLight;
  private moonLight!: THREE.DirectionalLight;
  private bankMat!: THREE.MeshStandardNodeMaterial;
  private leafMeshes: THREE.Mesh[] = [];
  private leafRings: THREE.Mesh[] = [];
  private leafGlowMats: THREE.MeshBasicNodeMaterial[] = [];
  private frogGroup = new THREE.Group();
  private moonMeshes: THREE.Mesh[] = [];
  private moonGlowMats: THREE.MeshStandardNodeMaterial[] = [];
  private goldHintLine!: THREE.Line;
  private goldHintGeo!: THREE.BufferGeometry;

  private raycaster = new THREE.Raycaster();
  private waterPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.08);
  private hitPt = new THREE.Vector3();
  private ndc = new THREE.Vector2();

  private paused = false;
  private disposed = false;
  private rafId = 0;
  private elapsed = 0;
  private lastBeatTick = -1;
  private compiledAtStart = 0;
  private compiledAfterStart = 0;
  private filmTimer = 0;
  private startTracking = false;

  private ellaTarget = new THREE.Vector3(-2.2, 0.08, 2.5);
  private ellaPos = new THREE.Vector3(-2.2, 0.08, 2.5);
  private ellaYaw = Math.PI;
  private draggingMoonId: number | null = null;
  private activePointers = new Map<number, { x: number; y: number }>();
  private lastPinchAngle: number | null = null;

  private strokes: DrawingPoint[][] = [];
  private drawingNow = false;
  private currentStroke: DrawingPoint[] = [];

  private readonly onExitToHouse?: () => void;

  constructor(private readonly opts: MoonPondOptions) {
    this.onExitToHouse = opts.onExitToHouse;
    if (typeof opts.startStep === 'number' && Number.isFinite(opts.startStep)) {
      jumpToDreamStep(this.doc, this.state, opts.startStep);
    }

    this.root.style.cssText = 'position:fixed;inset:0;z-index:500;background:#09111f;overflow:hidden;touch-action:none;user-select:none;-webkit-user-select:none;';
    opts.container.appendChild(this.root);

    this.drawCtx = this.drawCanvas.getContext('2d')!;
    this.buildMinimalUi();
  }

  async init(): Promise<void> {
    const info = await gpu.createGpuRenderer({ forceWebGL: Boolean(this.opts.forceWebGL), antialias: true });
    this.renderer = info.renderer;
    this.backendName = info.backendName;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = 1.15;
    this.renderer.domElement.style.cssText = 'display:block;width:100%;height:100%;';
    this.root.insertBefore(this.renderer.domElement, this.uiLayer);

    // Track WebGPU pipeline compiles strictly after startup finishes.
    const dev = (this.renderer.backend as { device?: { createRenderPipeline(d: unknown): unknown } }).device;
    if (dev) {
      const origSync = dev.createRenderPipeline.bind(dev);
      dev.createRenderPipeline = (d: unknown) => {
        if (this.startTracking) this.compiledAfterStart++;
        else this.compiledAtStart++;
        return origSync(d);
      };
    }

    this.buildScene();
    this.syncStepUi();

    // Warm everything (including hidden moon shards, hint line, two lights & puppet pool) before revealing.
    this.moonMeshes.forEach((m) => (m.visible = true));
    this.goldHintLine.visible = true;
    this.puppetPool.spawnFromStroke(normalizeStrokesForPuppet([[{ x: 0, y: 0 }]]).points, {
      position: [0, 0.35, 0],
      scale: 0.001,
      fillColor: '#f2b8c9',
      inkColor: '#2a221d',
      accentColor: '#f4c44e',
    });
    this.puppetPool.group.visible = true;
    this.twoLights.sync(0.016, true, { x: this.ellaPos.x, y: this.ellaPos.y, z: this.ellaPos.z, facingX: 0, facingZ: 1 });
    await this.renderer.compileAsync(this.scene, this.camera);
    this.renderer.render(this.scene, this.camera);
    this.puppetPool.clearAll();
    this.puppetPool.group.visible = false;
    this.goldHintLine.visible = false;
    this.applyStepVisibility();
    this.renderer.render(this.scene, this.camera);

    this.bindEvents();
    this.startTracking = true;
    this.installDebugHandle();

    let last = performance.now();
    const loop = (now: number) => {
      if (this.disposed) return;
      this.rafId = requestAnimationFrame(loop);
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
      last = now;
      if (!this.paused) this.tick(dt);
      this.renderer.render(this.scene, this.camera);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  private buildScene(): void {
    this.scene.background = new THREE.Color(0x0c182a);
    this.scene.fog = new THREE.FogExp2(0x0f1f36, 0.036);

    this.camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    this.camera.updateProjectionMatrix();
    this.camera.position.set(0, 6.2, 7.6);
    this.camera.lookAt(0, 0.2, 0.0);

    this.hemi = new THREE.HemisphereLight(0x6e8cb8, 0x162230, 0.85);
    this.moonLight = new THREE.DirectionalLight(0xfff1cc, 1.35);
    this.moonLight.position.set(3.5, 9.0, -5.0);
    this.scene.add(this.hemi, this.moonLight);

    // Pond water plane
    this.waterMat = new THREE.MeshStandardNodeMaterial({
      color: 0x12263d,
      roughness: 0.22,
      metalness: 0.18,
    });
    const water = new THREE.Mesh(new THREE.CircleGeometry(10.5, 48), this.waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.0;
    this.scene.add(water);

    // Curved pond bank & stepping edge
    this.bankMat = new THREE.MeshStandardNodeMaterial({ color: 0x344a3f, roughness: 0.9, metalness: 0.0 });
    const rim = new THREE.Mesh(new THREE.RingGeometry(4.4, 12.0, 48), this.bankMat);
    rim.rotation.x = -Math.PI / 2;
    rim.position.y = 0.06;
    this.scene.add(rim);

    // Subtle lacquer pavilion silhouette across the water (timber curved roof, respectful & secular)
    const pavMat = new THREE.MeshStandardNodeMaterial({ color: 0x452f27, roughness: 0.78 });
    const pavGroup = new THREE.Group();
    pavGroup.position.set(0, 0.08, -5.6);
    const base = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.35, 2.4), pavMat);
    base.position.y = 0.17;
    const roof = new THREE.Mesh(new THREE.ConeGeometry(3.0, 1.15, 4), pavMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.y = 2.45;
    pavGroup.add(base, roof);
    for (const [px, pz] of [[-1.3, -0.8], [1.3, -0.8], [-1.3, 0.8], [1.3, 0.8]]) {
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.0, 8), pavMat);
      col.position.set(px, 1.1, pz);
      pavGroup.add(col);
    }
    this.scene.add(pavGroup);

    // Instanced reeds along the pond edge (1 draw call!)
    const reedGeo = new THREE.ConeGeometry(0.055, 1.15, 5);
    reedGeo.translate(0, 0.55, 0);
    const reedMat = new THREE.MeshStandardNodeMaterial({ color: 0x487659, roughness: 0.86 });
    const reeds = new THREE.InstancedMesh(reedGeo, reedMat, 48);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2 + Math.sin(i * 3.1) * 0.08;
      const r = 4.2 + (i % 4) * 0.32;
      dummy.position.set(Math.cos(a) * r, 0.02, Math.sin(a) * r);
      dummy.rotation.set(Math.sin(i) * 0.12, a, Math.cos(i * 1.7) * 0.15);
      dummy.scale.set(1, 0.65 + ((i * 7) % 5) * 0.14, 1);
      dummy.updateMatrix();
      reeds.setMatrixAt(i, dummy.matrix);
    }
    reeds.instanceMatrix.needsUpdate = true;
    this.scene.add(reeds);

    // 6 lily pads + soft humming glow rings (shared leaf material)
    const leafGeo = new THREE.CylinderGeometry(1, 1, 0.08, 22, 1, false, 0.12, Math.PI * 1.88);
    const leafMat = new THREE.MeshStandardNodeMaterial({ color: 0x356e4d, roughness: 0.68 });
    const ringGeo = new THREE.RingGeometry(0.96, 1.12, 28);
    for (const def of this.leafStep.leaves) {
      const pad = new THREE.Mesh(leafGeo, leafMat);
      pad.scale.set(def.radius, 1, def.radius);
      pad.position.set(def.x, 0.05, def.z);
      pad.userData.leafId = def.id;
      this.scene.add(pad);
      this.leafMeshes.push(pad);

      const gMat = new THREE.MeshBasicNodeMaterial({
        color: 0xf7d778,
        transparent: true,
        opacity: 0.0,
        depthWrite: false,
      });
      const ring = new THREE.Mesh(ringGeo, gMat);
      ring.rotation.x = -Math.PI / 2;
      ring.scale.setScalar(def.radius);
      ring.position.set(def.x, 0.095, def.z);
      this.scene.add(ring);
      this.leafRings.push(ring);
      this.leafGlowMats.push(gMat);
    }

    // Small jade-green frog perched near leaf 2 (looks offended on wrong tap!)
    const frogMat = new THREE.MeshStandardNodeMaterial({ color: 0x5ab068, roughness: 0.55 });
    const eyeMat = new THREE.MeshBasicNodeMaterial({ color: 0x101815 });
    const fBody = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), frogMat);
    fBody.scale.set(1.1, 0.72, 1.25);
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), eyeMat);
    eyeL.position.set(-0.09, 0.14, 0.14);
    const eyeR = eyeL.clone();
    eyeR.position.x = 0.09;
    this.frogGroup.add(fBody, eyeL, eyeR);
    this.frogGroup.position.set(0.35, 0.22, 1.45);
    this.scene.add(this.frogGroup);

    // 5 interlocking 72-degree wedge moon shards forming a seamless full moon with gold kintsugi seams
    const moonR = 1.28;
    const seamGlowMat = new THREE.MeshBasicNodeMaterial({ color: 0xf9d25c });
    for (const def of this.moonStep.pieces) {
      const a0 = (def.id / 5) * Math.PI * 2;
      const a1 = ((def.id + 1) / 5) * Math.PI * 2;
      const midA = (a0 + a1) * 0.5;
      const wedge = new THREE.Shape();
      // Slight organic kintsugi wave along radial edges keeps the pieces hand-mended
      wedge.moveTo(0, 0);
      for (let s = 1; s <= 4; s++) {
        const rr = (s / 4) * moonR;
        const wob = Math.sin(s * 1.4 + def.id) * 0.03;
        wedge.lineTo(Math.cos(a0) * rr - Math.sin(a0) * wob, Math.sin(a0) * rr + Math.cos(a0) * wob);
      }
      const arcSegs = 12;
      for (let s = 1; s <= arcSegs; s++) {
        const aa = a0 + ((a1 - a0) * s) / arcSegs;
        wedge.lineTo(Math.cos(aa) * moonR, Math.sin(aa) * moonR);
      }
      for (let s = 3; s >= 1; s--) {
        const rr = (s / 4) * moonR;
        const wob = Math.sin(s * 1.4 + (def.id + 1) % 5) * 0.03;
        wedge.lineTo(Math.cos(a1) * rr - Math.sin(a1) * wob, Math.sin(a1) * rr + Math.cos(a1) * wob);
      }
      wedge.closePath();

      const shardGeo = new THREE.ExtrudeGeometry(wedge, {
        depth: 0.075,
        bevelEnabled: true,
        bevelThickness: 0.018,
        bevelSize: 0.012,
        bevelSegments: 2,
      });
      shardGeo.rotateX(-Math.PI / 2);
      const tex = makeMoonShardTexture(def.id + 1);
      const mat = new THREE.MeshStandardNodeMaterial({
        map: tex,
        emissive: new THREE.Color(0xf8cf63),
        emissiveIntensity: 0.3,
        roughness: 0.34,
        metalness: 0.08,
      });
      const mesh = new THREE.Mesh(shardGeo, mat);
      // Add a crisp gold kintsugi seam strip along the leading radial edge so each join glows
      const seam = new THREE.Mesh(new THREE.BoxGeometry(moonR * 0.99, 0.095, 0.038), seamGlowMat);
      seam.position.set(Math.cos(a0) * moonR * 0.495, 0.05, -Math.sin(a0) * moonR * 0.495);
      seam.rotation.y = a0;
      mesh.add(seam);
      mesh.position.set(def.startX, 0.09, def.startZ);
      mesh.rotation.y = def.startAngle;
      mesh.userData.moonId = def.id;
      mesh.userData.midA = midA;
      this.scene.add(mesh);
      this.moonMeshes.push(mesh);
      this.moonGlowMats.push(mat);
    }

    // Gold guidance line for the 45 s hint (`gold_line`).
    this.goldHintGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0.2, 0),
      new THREE.Vector3(0, 0.2, 0),
    ]);
    const hintLineMat = new THREE.LineBasicMaterial({ color: 0xf6c94c, transparent: true, opacity: 0.85 });
    this.goldHintLine = new THREE.Line(this.goldHintGeo, hintLineMat);
    this.goldHintLine.visible = false;
    this.scene.add(this.goldHintLine);

    // Ella in pajamas (no weapons, level head at rest!)
    this.ella = createEllaActor('pajamas', false);
    this.ella.group.position.copy(this.ellaPos);
    this.ella.group.rotation.y = this.ellaYaw;
    this.ella.setCamera(this.camera);
    this.ella.setViewportHeight(window.innerHeight);
    this.scene.add(this.ella.group);

    // The two lights — gentle company for the whole dream (never a hint, tool, or reward!)
    this.twoLights = new TwoLights();
    this.scene.add(this.twoLights.group);

    // Fresnel LivingDrawingPool for the player's drawn puppet (with welded ink edge!)
    this.puppetPool = new drawings.LivingDrawingPool({
      tier: 'phone',
      inkWidth: 0.028,
      boilStrength: 0.35,
      wobbleStrength: 0.45,
      castShadow: false,
      inkColor: '#2a221d',
    });
    this.puppetPool.group.position.set(1.35, 0.45, -1.6);
    this.puppetPool.group.scale.setScalar(0.95);
    this.puppetPool.group.visible = false;
    this.scene.add(this.puppetPool.group);
  }

  private buildMinimalUi(): void {
    this.uiLayer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:125;font-family:var(--font-body, system-ui, sans-serif);';

    // Top-left: Pause only
    const pauseBtn = document.createElement('button');
    pauseBtn.setAttribute('aria-label', 'Pause');
    pauseBtn.textContent = '‖';
    pauseBtn.style.cssText = 'position:fixed;top:max(12px,env(safe-area-inset-top));left:max(12px,env(safe-area-inset-left));width:44px;height:44px;border-radius:999px;border:1.5px solid rgba(244,235,216,0.4);background:rgba(12,20,34,0.68);color:#f4ebd8;font-size:18px;font-weight:700;cursor:pointer;pointer-events:auto;';
    pauseBtn.onclick = () => this.togglePause();

    // Top-right: small Hint button only
    const hintBtn = document.createElement('button');
    hintBtn.setAttribute('aria-label', 'Hint');
    hintBtn.textContent = '?';
    hintBtn.style.cssText = 'position:fixed;top:max(12px,env(safe-area-inset-top));right:max(12px,env(safe-area-inset-right));width:40px;height:40px;border-radius:999px;border:1.5px solid rgba(244,196,78,0.5);background:rgba(12,20,34,0.68);color:#f4c44e;font-size:18px;font-weight:700;cursor:pointer;pointer-events:auto;';
    hintBtn.onclick = () => {
      this.audio.unlock();
      const stage = requestNextHint(this.state);
      this.syncStepUi();
      this.showToast(stage === 'offer_help' ? 'Tap the gold button to let Ella try.' : stage === 'gold_line' ? 'Follow the gold line.' : 'Look where Ella turns.');
    };

    // Single gentle caption line (for still films and soft step cues)
    this.captionEl.style.cssText = 'position:fixed;bottom:max(22px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);padding:8px 18px;border-radius:999px;background:rgba(9,16,28,0.72);color:#f6ebd2;font-family:var(--font-display, Georgia, serif);font-size:clamp(16px,2.4vw,22px);text-align:center;max-width:86vw;text-shadow:0 2px 10px rgba(0,0,0,0.85);';

    // One round picture button (bottom-right, shown only when useful)
    this.roundBtn.style.cssText = 'position:fixed;bottom:max(18px,env(safe-area-inset-bottom));right:max(18px,env(safe-area-inset-right));width:60px;height:60px;border-radius:999px;border:2px solid #f4c44e;background:rgba(18,28,46,0.86);color:#f4c44e;font-size:24px;font-weight:700;cursor:pointer;pointer-events:auto;display:none;box-shadow:0 6px 22px rgba(0,0,0,0.45);';
    this.roundBtn.onclick = () => this.onRoundButton();

    this.toastEl.style.cssText = 'position:fixed;top:max(16px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);padding:6px 14px;border-radius:999px;background:rgba(15,24,38,0.78);color:#f4c44e;font-size:13px;opacity:0;transition:opacity 180ms ease;pointer-events:none;';

    // Pause menu
    this.pauseOverlay.style.cssText = 'position:fixed;inset:0;background:rgba(7,12,22,0.72);display:none;align-items:center;justify-content:center;pointer-events:auto;z-index:135;';
    const pCard = document.createElement('div');
    pCard.style.cssText = 'display:flex;flex-direction:column;gap:10px;padding:20px 24px;border-radius:18px;background:rgba(16,24,38,0.95);border:1px solid rgba(244,235,216,0.28);min-width:220px;text-align:center;';
    const pTitle = document.createElement('div');
    pTitle.textContent = 'The Moon Pond';
    pTitle.style.cssText = 'color:#f4ebd8;font-size:20px;font-family:var(--font-display, Georgia, serif);';
    const mkBtn = (label: string, onClick: () => void) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.cssText = 'padding:10px 14px;border-radius:12px;border:1px solid rgba(244,196,78,0.4);background:rgba(28,40,62,0.92);color:#f4ebd8;font-size:15px;cursor:pointer;';
      b.onclick = onClick;
      return b;
    };
    pCard.append(
      pTitle,
      mkBtn('Keep going', () => this.togglePause()),
      mkBtn('Start over', () => { this.restartFromBeginning(); this.togglePause(); }),
      mkBtn('Back home', () => this.exit()),
    );
    this.pauseOverlay.appendChild(pCard);

    // Drawing paper sheet (Step 3 — any drawing, even 1 dot, is right!)
    this.drawOverlay.style.cssText = 'position:fixed;inset:0;background:rgba(8,14,24,0.68);display:none;align-items:center;justify-content:center;pointer-events:auto;z-index:130;';
    const sheetWrap = document.createElement('div');
    sheetWrap.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:8px;padding:12px 14px;border-radius:18px;background:#f4ecd8;box-shadow:0 14px 40px rgba(0,0,0,0.55);border:2px solid #c9b998;';
    const sheetTitle = document.createElement('div');
    sheetTitle.textContent = 'Draw a friend for the pond.';
    sheetTitle.style.cssText = 'color:#3d3226;font-family:var(--font-display, Georgia, serif);font-size:18px;font-weight:700;';
    this.drawCanvas.width = 360;
    this.drawCanvas.height = 220;
    this.drawCanvas.style.cssText = 'width:min(360px,78vw);height:min(220px,48vh);background:#fbf5e6;border-radius:10px;border:1.5px dashed #b9a684;touch-action:none;cursor:crosshair;';
    const sheetRow = document.createElement('div');
    sheetRow.style.cssText = 'display:flex;gap:14px;';
    const clearBtn = document.createElement('button');
    clearBtn.setAttribute('aria-label', 'Clear');
    clearBtn.textContent = '↺';
    clearBtn.style.cssText = 'width:46px;height:46px;border-radius:999px;border:1.5px solid #8a795d;background:#efe4cb;color:#3d3226;font-size:21px;cursor:pointer;';
    clearBtn.onclick = () => this.clearSheet();
    const okBtn = document.createElement('button');
    okBtn.setAttribute('aria-label', 'Done');
    okBtn.textContent = '✓';
    okBtn.style.cssText = 'width:50px;height:50px;border-radius:999px;border:2px solid #2c5b43;background:#3a7d5c;color:#fff8e6;font-size:23px;font-weight:700;cursor:pointer;';
    okBtn.onclick = () => this.commitPuppetDrawing();
    sheetRow.append(clearBtn, okBtn);
    sheetWrap.append(sheetTitle, this.drawCanvas, sheetRow);
    this.drawOverlay.appendChild(sheetWrap);
    this.bindDrawCanvas();

    this.uiLayer.append(pauseBtn, hintBtn, this.captionEl, this.roundBtn, this.toastEl, this.drawOverlay, this.pauseOverlay);
    this.root.appendChild(this.uiLayer);
  }

  private bindDrawCanvas(): void {
    const toLocal = (e: PointerEvent): DrawingPoint => {
      const r = this.drawCanvas.getBoundingClientRect();
      return {
        x: ((e.clientX - r.left) / Math.max(1, r.width)) * 2 - 1,
        y: -(((e.clientY - r.top) / Math.max(1, r.height)) * 2 - 1),
      };
    };
    const redraw = () => {
      const ctx = this.drawCtx;
      ctx.clearRect(0, 0, this.drawCanvas.width, this.drawCanvas.height);
      ctx.fillStyle = '#fbf5e6';
      ctx.fillRect(0, 0, this.drawCanvas.width, this.drawCanvas.height);
      ctx.strokeStyle = '#2d241e';
      ctx.fillStyle = '#2d241e';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const all = this.currentStroke.length ? [...this.strokes, this.currentStroke] : this.strokes;
      for (const stroke of all) {
        if (stroke.length === 1) {
          const sx = (stroke[0].x * 0.5 + 0.5) * this.drawCanvas.width;
          const sy = (-stroke[0].y * 0.5 + 0.5) * this.drawCanvas.height;
          ctx.beginPath();
          ctx.arc(sx, sy, 6, 0, Math.PI * 2);
          ctx.fill();
        } else if (stroke.length > 1) {
          ctx.beginPath();
          stroke.forEach((p, i) => {
            const sx = (p.x * 0.5 + 0.5) * this.drawCanvas.width;
            const sy = (-p.y * 0.5 + 0.5) * this.drawCanvas.height;
            if (i === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          });
          ctx.stroke();
        }
      }
    };
    this.drawCanvas.addEventListener('pointerdown', (e) => {
      this.audio.unlock();
      this.drawingNow = true;
      this.currentStroke = [toLocal(e)];
      this.drawCanvas.setPointerCapture(e.pointerId);
      redraw();
    });
    this.drawCanvas.addEventListener('pointermove', (e) => {
      if (!this.drawingNow) return;
      this.currentStroke.push(toLocal(e));
      redraw();
    });
    const end = () => {
      if (!this.drawingNow) return;
      this.drawingNow = false;
      if (this.currentStroke.length) this.strokes.push(this.currentStroke);
      this.currentStroke = [];
      redraw();
    };
    this.drawCanvas.addEventListener('pointerup', end);
    this.drawCanvas.addEventListener('pointercancel', end);
    redraw();
  }

  private clearSheet(): void {
    this.strokes = [];
    this.currentStroke = [];
    this.drawCtx.fillStyle = '#fbf5e6';
    this.drawCtx.fillRect(0, 0, this.drawCanvas.width, this.drawCanvas.height);
  }

  private commitPuppetDrawing(): void {
    if (!isValidPuppetDrawing(this.strokes)) {
      this.showToast('Make a dot or a line.');
      return;
    }
    this.spawnPuppetFromStrokes(this.strokes);
    try {
      const prev = parseFridgeDrawings(localStorage.getItem(FRIDGE_DRAWINGS_KEY));
      prev.unshift(createFridgeDrawingRecord('pond', this.strokes));
      localStorage.setItem(FRIDGE_DRAWINGS_KEY, JSON.stringify(prev.slice(0, 12)));
    } catch {
      // Storage may be unavailable in private browsing.
    }
    this.advanceStep();
  }

  private spawnPuppetFromStrokes(strokes: readonly (readonly DrawingPoint[])[]): void {
    const norm = normalizeStrokesForPuppet(strokes);
    this.puppetPool.clearAll();
    this.puppetPool.spawnFromStroke(norm.points, {
      position: [0, 0.35, 0],
      scale: 1.0,
      fillColor: '#f2b8c9',
      inkColor: '#2a221d',
      accentColor: '#f4c44e',
    });
    this.puppetActive = true;
    this.puppetPool.group.visible = true;
    this.audio.playSnapChime(4);
  }

  private bindEvents(): void {
    const el = this.renderer.domElement;
    const onResize = () => {
      this.camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(window.innerWidth, window.innerHeight, false);
      this.ella.setViewportHeight(window.innerHeight);
    };
    window.addEventListener('resize', onResize);

    const setNdc = (cx: number, cy: number) => {
      const r = el.getBoundingClientRect();
      this.ndc.set(((cx - r.left) / Math.max(1, r.width)) * 2 - 1, -(((cy - r.top) / Math.max(1, r.height)) * 2 - 1));
      this.raycaster.setFromCamera(this.ndc, this.camera);
    };

    el.addEventListener('pointerdown', (e) => {
      if (this.paused) return;
      this.audio.unlock();
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const step = currentDreamStep(this.doc, this.state);

      if (step.kind === 'film') {
        // Every film offers a gentle touch response (`docs/dreams.md` rule 6).
        this.audio.playNote(659.25 + (this.state.stepIndex * 60), 0.055, 0.55);
        this.leafGlowMats.forEach((m) => { m.opacity = 0.72; });
        return;
      }

      if (step.kind === 'listen') {
        setNdc(e.clientX, e.clientY);
        const hits = this.raycaster.intersectObjects(this.leafMeshes, false);
        if (hits.length > 0) {
          const leafId = hits[0].object.userData.leafId as number;
          this.handleLeafTap(leafId);
          return;
        }
        // Otherwise tap anywhere on bank/water to walk gently
        if (this.raycaster.ray.intersectPlane(this.waterPlane, this.hitPt)) {
          this.ellaTarget.set(Math.max(-3.6, Math.min(3.6, this.hitPt.x)), 0.08, Math.max(-2.6, Math.min(3.2, this.hitPt.z)));
        }
      } else if (step.kind === 'join') {
        setNdc(e.clientX, e.clientY);
        const hits = this.raycaster.intersectObjects(this.moonMeshes, false);
        if (hits.length > 0) {
          const id = hits[0].object.userData.moonId as number;
          if (!this.moonState.pieces[id]?.snapped) {
            this.draggingMoonId = id;
            el.setPointerCapture(e.pointerId);
          }
        }
        if (this.activePointers.size === 2) {
          const pts = [...this.activePointers.values()];
          this.lastPinchAngle = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
        }
      }
    });

    el.addEventListener('pointermove', (e) => {
      if (this.paused || !this.activePointers.has(e.pointerId)) return;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const step = currentDreamStep(this.doc, this.state);

      if (step.kind === 'join' && this.draggingMoonId !== null) {
        if (this.activePointers.size >= 2 && this.lastPinchAngle !== null) {
          const pts = [...this.activePointers.values()];
          const ang = Math.atan2(pts[1].y - pts[0].y, pts[1].x - pts[0].x);
          const dAng = ang - this.lastPinchAngle;
          this.lastPinchAngle = ang;
          if (rotateMoonPiece(this.moonStep, this.moonState, this.draggingMoonId, -dAng)) {
            this.onMoonPieceSnapped();
          }
        } else {
          setNdc(e.clientX, e.clientY);
          if (this.raycaster.ray.intersectPlane(this.waterPlane, this.hitPt)) {
            if (moveMoonPiece(this.moonStep, this.moonState, this.draggingMoonId, this.hitPt.x, this.hitPt.z, 0.06)) {
              this.onMoonPieceSnapped();
            }
          }
        }
      }
    });

    const release = (e: PointerEvent) => {
      this.activePointers.delete(e.pointerId);
      if (this.activePointers.size < 2) this.lastPinchAngle = null;
      if (this.draggingMoonId !== null && this.activePointers.size === 0) this.draggingMoonId = null;
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);

    el.addEventListener('wheel', (e) => {
      if (this.draggingMoonId === null) return;
      e.preventDefault();
      if (rotateMoonPiece(this.moonStep, this.moonState, this.draggingMoonId, e.deltaY * 0.0025)) {
        this.onMoonPieceSnapped();
      }
    }, { passive: false });
  }

  private handleLeafTap(leafId: number): void {
    const res = tapLeaf(this.leafStep, this.leafState, leafId);
    const leaf = this.leafStep.leaves.find((l) => l.id === leafId);
    if (leaf) this.ellaTarget.set(leaf.x, 0.10, leaf.z);
    if (res.correct) {
      this.audio.playNote(res.noteHz, 0.085, 0.55);
      if (res.completed) {
        this.audio.playSnapChime(3);
        this.advanceStep();
      }
    } else {
      this.audio.playFrogCroak();
    }
  }

  private onMoonPieceSnapped(): void {
    this.draggingMoonId = null;
    this.audio.playSnapChime(this.moonState.litCount);
    if (this.moonState.done) {
      this.advanceStep();
    }
  }

  private onRoundButton(): void {
    this.audio.unlock();
    const step = currentDreamStep(this.doc, this.state);
    if (this.state.hintStage === 'offer_help' && step.kind !== 'film' && step.kind !== 'draw') {
      if (step.kind === 'listen') {
        const next = expectedLeafId(this.leafStep, this.leafState);
        if (next !== null) this.handleLeafTap(next);
        else acceptOfferHelp(this.doc, this.state);
      } else if (step.kind === 'join') {
        if (snapNextMoonPiece(this.moonStep, this.moonState)) this.onMoonPieceSnapped();
      }
      this.syncStepUi();
      return;
    }
    if (step.kind === 'film') {
      if (this.state.stepIndex === this.doc.steps.length - 1) {
        this.exit();
      } else {
        this.advanceStep();
      }
    } else if (step.kind === 'draw') {
      this.commitPuppetDrawing();
    }
  }

  private advanceStep(): void {
    const done = completeCurrentStep(this.doc, this.state);
    this.filmTimer = 0;
    this.saveProgress();
    if (done) {
      this.exit();
      return;
    }
    this.applyStepVisibility();
    this.syncStepUi();
  }

  private applyStepVisibility(): void {
    const step = currentDreamStep(this.doc, this.state);
    const showMoon = step.kind === 'join' || step.id === 'ending';
    this.moonMeshes.forEach((m) => (m.visible = showMoon));
    this.drawOverlay.style.display = step.kind === 'draw' ? 'flex' : 'none';
    this.puppetPool.group.visible = this.puppetActive && (step.id === 'ending' || step.kind === 'draw');
    this.goldHintLine.visible = false;
  }

  private syncStepUi(): void {
    const step = currentDreamStep(this.doc, this.state);
    if (step.kind === 'film') {
      this.captionEl.style.display = 'block';
      this.captionEl.textContent = step.caption;
      this.roundBtn.style.display = 'block';
      this.roundBtn.textContent = '▶';
    } else if (step.kind === 'draw') {
      this.captionEl.style.display = 'none';
      this.roundBtn.style.display = 'none';
    } else {
      this.captionEl.style.display = 'block';
      this.captionEl.textContent = step.line ?? '';
      if (this.state.hintStage === 'offer_help') {
        this.roundBtn.style.display = 'block';
        this.roundBtn.textContent = '✦';
      } else {
        this.roundBtn.style.display = 'none';
      }
    }
    this.applyStepVisibility();
  }

  private showToast(msg: string): void {
    this.toastEl.textContent = msg;
    this.toastEl.style.opacity = '1';
    window.setTimeout(() => { this.toastEl.style.opacity = '0'; }, 2400);
  }

  private saveProgress(): void {
    try {
      localStorage.setItem(dreamSaveKey(this.doc.id), serializeDreamSave(this.state));
    } catch {
      // Ignore unavailable storage.
    }
  }

  private togglePause(): void {
    this.paused = !this.paused;
    this.pauseOverlay.style.display = this.paused ? 'flex' : 'none';
  }

  private restartFromBeginning(): void {
    const fresh = restartDream(this.doc);
    this.state.stepIndex = fresh.stepIndex;
    this.state.idleSec = 0;
    this.state.hintStage = 'none';
    this.state.completedStepIds = [];
    this.state.finished = false;
    Object.assign(this.leafState, createLeafPuzzleState());
    const mFresh = createMoonPuzzleState(this.moonStep);
    this.moonState.pieces.forEach((p, i) => Object.assign(p, mFresh.pieces[i]));
    this.moonState.litCount = 0;
    this.moonState.pondLight = 0;
    this.moonState.done = false;
    this.ellaTarget.set(-2.2, 0.08, 2.5);
    this.ellaPos.copy(this.ellaTarget);
    this.clearSheet();
    this.puppetActive = false;
    this.saveProgress();
    this.syncStepUi();
  }

  private tick(dt: number): void {
    this.elapsed += dt;
    const step = currentDreamStep(this.doc, this.state);
    tickDreamPlayer(this.state, dt);
    tickLeafPuzzle(this.leafState, dt);

    if (step.kind === 'film') {
      this.filmTimer += dt;
    }

    // Move Ella softly toward her tapped spot (level head at rest!)
    const dx = this.ellaTarget.x - this.ellaPos.x;
    const dz = this.ellaTarget.z - this.ellaPos.z;
    const dist = Math.hypot(dx, dz);
    const moving = dist > 0.06;
    if (moving) {
      const spd = Math.min(dist, dt * 3.1);
      this.ellaPos.x += (dx / dist) * spd;
      this.ellaPos.z += (dz / dist) * spd;
      this.ellaYaw = Math.atan2(dx, dz);
    }
    const hopY = moving ? Math.sin(Math.min(1, dist) * Math.PI) * 0.24 : 0;
    const wobble = this.leafState.wobbleTimer > 0 ? Math.sin(this.elapsed * 22) * 0.24 : 0;
    this.ella.group.position.set(this.ellaPos.x, this.ellaPos.y + hopY, this.ellaPos.z);
    this.ella.group.rotation.set(0, this.ellaYaw, wobble);
    this.ella.applyMove(moving ? 'walk' : 'ready', (this.elapsed * 1.4) % 1, dt, 0);

    // Hint stage 1 (20 s): Ella turns gently toward next target
    if (this.state.hintStage !== 'none' && step.kind === 'listen') {
      const nextId = expectedLeafId(this.leafStep, this.leafState);
      const leaf = this.leafStep.leaves.find((l) => l.id === nextId);
      if (leaf && !moving) {
        this.ella.applyLook('look', Math.atan2(leaf.x - this.ellaPos.x, leaf.z - this.ellaPos.z), 0, this.elapsed, dt);
      }
      // Hint stage 2 (45 s): soft gold line guiding to the next leaf
      if (leaf && (this.state.hintStage === 'gold_line' || this.state.hintStage === 'offer_help')) {
        this.goldHintGeo.setFromPoints([
          new THREE.Vector3(this.ellaPos.x, 0.35, this.ellaPos.z),
          new THREE.Vector3(leaf.x, 0.22, leaf.z),
        ]);
        this.goldHintLine.visible = true;
      } else {
        this.goldHintLine.visible = false;
      }
    } else if (this.state.hintStage === 'gold_line' || this.state.hintStage === 'offer_help') {
      if (step.kind === 'join') {
        const unsnapped = this.moonState.pieces.find((p) => !p.snapped);
        const def = unsnapped ? this.moonStep.pieces[unsnapped.id] : null;
        if (unsnapped && def) {
          this.goldHintGeo.setFromPoints([
            new THREE.Vector3(unsnapped.x, 0.25, unsnapped.z),
            new THREE.Vector3(def.targetX, 0.25, def.targetZ),
          ]);
          this.goldHintLine.visible = true;
        }
      }
    } else {
      this.goldHintLine.visible = false;
    }

    // Update leaf bobbing, dip, and humming beat ring (`tap · tap · · tap`)
    const beatLen = 60 / this.leafStep.tempoBpm;
    const beatPos = (this.elapsed / beatLen) % 4;
    const beatIdx = Math.floor(beatPos);
    const activeSlot = this.leafStep.rhythmBeats.indexOf(beatIdx);
    if (beatIdx !== this.lastBeatTick && step.kind === 'listen') {
      this.lastBeatTick = beatIdx;
      this.leafState.humBeat = beatIdx;
      if (activeSlot >= 0) {
        const seqId = this.leafStep.sequence[activeSlot];
        const lDef = this.leafStep.leaves.find((l) => l.id === seqId);
        if (lDef && this.leafState.progress <= activeSlot) {
          this.audio.playNote(lDef.noteHz, 0.025, 0.28);
        }
      }
    }

    const nextSeq = expectedLeafId(this.leafStep, this.leafState);
    this.leafMeshes.forEach((pad, idx) => {
      const def = this.leafStep.leaves[idx];
      const dipping = this.leafState.dipLeafId === def.id && this.leafState.dipTimer > 0;
      const dipT = dipping ? 1 - this.leafState.dipTimer / 0.65 : 0;
      const dip = dipping ? -Math.sin(dipT * Math.PI) * 0.14 : 0;
      pad.position.y = 0.05 + Math.sin(this.elapsed * 1.4 + def.id) * 0.015 + dip;
      const isHumNow = step.kind === 'listen' && activeSlot >= 0 && this.leafStep.sequence[activeSlot] === def.id;
      const isNextHint = step.kind === 'listen' && this.state.hintStage !== 'none' && def.id === nextSeq;
      const rippleOp = dipping ? (1 - dipT) * 0.78 : 0;
      const targetOp = Math.max(rippleOp, isHumNow ? 0.85 : isNextHint ? 0.52 : step.kind === 'listen' ? 0.14 : 0.0);
      this.leafGlowMats[idx].opacity += (targetOp - this.leafGlowMats[idx].opacity) * Math.min(1, dt * (dipping ? 18 : 8));
      this.leafRings[idx].position.y = dipping ? 0.05 : pad.position.y + 0.05;
      const ringScale = def.radius * (dipping ? 1.0 + dipT * 0.65 : 1.0);
      this.leafRings[idx].scale.set(ringScale, ringScale, 1);
    });

    // Frog turns away & puffs slightly when offended on a wrong leaf tap
    const offended = this.leafState.frogOffendedTimer > 0;
    this.frogGroup.rotation.y = offended ? Math.PI : 0.15 * Math.sin(this.elapsed * 0.7);
    this.frogGroup.scale.setScalar(offended ? 1.18 : 1.0 + Math.sin(this.elapsed * 2.2) * 0.04);

    // Update 5 moon shards & progressive pond moonlight (`0..1`)
    const lit = this.state.stepIndex >= 3 ? 1.0 : this.moonState.pondLight;
    this.moonMeshes.forEach((m, i) => {
      const p = this.moonState.pieces[i];
      m.position.set(p.x, 0.09 + Math.sin(this.elapsed * 1.5 + i) * 0.02, p.z);
      m.rotation.y = p.angle;
      this.moonGlowMats[i].emissiveIntensity = p.snapped ? 0.92 : 0.25 + 0.1 * Math.sin(this.elapsed * 2 + i);
    });
    const skyColor = new THREE.Color().setRGB(0.05 + lit * 0.07, 0.09 + lit * 0.11, 0.16 + lit * 0.14);
    this.scene.background = skyColor;
    this.waterMat.color.setRGB(0.07 + lit * 0.14, 0.14 + lit * 0.22, 0.24 + lit * 0.22);
    this.moonLight.intensity = 1.05 + lit * 1.55;
    this.hemi.intensity = 0.7 + lit * 0.65;

    // Gentle puppet hop in the pond water
    if (this.puppetActive && this.puppetPool.group.visible) {
      this.puppetPool.update(dt);
      this.puppetPool.group.position.set(1.25 + Math.sin(this.elapsed * 0.9) * 0.35, 0.42 + Math.abs(Math.sin(this.elapsed * 3.1)) * 0.28, -1.6);
    }

    // Two lights stay quietly beside Ella the whole dream (company only!)
    this.twoLights.sync(dt, true, {
      x: this.ellaPos.x,
      y: this.ellaPos.y + hopY,
      z: this.ellaPos.z,
      facingX: Math.sin(this.ellaYaw),
      facingZ: Math.cos(this.ellaYaw),
      quiet: step.kind === 'film',
      near: null,
    });

    if (this.state.hintStage === 'offer_help' && step.kind !== 'film' && step.kind !== 'draw') {
      this.roundBtn.style.display = 'block';
      this.roundBtn.textContent = '✦';
    }
  }

  private exit(): void {
    this.dispose();
    this.onExitToHouse?.();
  }

  private installDebugHandle(): void {
    (window as unknown as { __moPond?: unknown }).__moPond = {
      stats: () => ({
        backend: this.backendName,
        stepIndex: this.state.stepIndex,
        stepId: currentDreamStep(this.doc, this.state).id,
        hintStage: this.state.hintStage,
        draws: this.renderer.info.render.drawCalls,
        triangles: this.renderer.info.render.triangles,
        compiledAtStart: this.compiledAtStart,
        compiledAfterStart: this.compiledAfterStart,
        leafProgress: this.leafState.progress,
        frogOffended: this.leafState.frogOffendedTimer > 0,
        wobbling: this.leafState.wobbleTimer > 0,
        moonLitCount: this.moonState.litCount,
        pondLight: this.moonState.pondLight,
        puppetActive: this.puppetActive,
        puppetTris: this.puppetPool.stats().totalTris,
      }),
      jumpStep: (i: number) => {
        jumpToDreamStep(this.doc, this.state, i);
        this.syncStepUi();
      },
      tapLeaf: (id: number) => this.handleLeafTap(id),
      snapAllMoon: () => {
        while (!this.moonState.done) snapNextMoonPiece(this.moonStep, this.moonState);
        this.onMoonPieceSnapped();
      },
      snapMoonCount: (n: number) => {
        for (let i = 0; i < n && !this.moonState.done; i++) snapNextMoonPiece(this.moonStep, this.moonState);
        this.syncStepUi();
      },
      submitDrawing: (strokes: DrawingPoint[][]) => {
        this.strokes = strokes;
        this.commitPuppetDrawing();
      },
      advanceFilm: () => this.onRoundButton(),
      requestHint: () => requestNextHint(this.state),
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.audio.dispose();
    this.ella?.dispose();
    this.twoLights?.dispose();
    this.puppetPool?.dispose();
    this.renderer?.dispose();
    this.root.remove();
  }
}
