import { createStage } from './acting/stage';
import type { Take } from './acting/take';
import type { StoryBeatKind } from './shell/story';
import { speech } from './acting/direction';
/**
 * Fresnel Engine renderer for Mơ (Jobs 205 b follow-up + 207 a + 208):
 *  - Stands on `GamePipeline` (`src/webgpu/game/gamePipeline.ts`: tiers, prewarming, subtle glow, loss recovery).
 *  - Uses `OverheadCameraRig` (`src/core/overheadCamera.ts`): strictly level horizon in EVERY room,
 *    closer framing (~1/6 viewport height for Mơ), soft 1.75 m velocity lead, still when standing,
 *    clamped strictly inside room bounds, zero jump on wave start, off-screen gold marker projection.
 *  - Uses standalone `examples/mo/lacquer/` (zero imports from rules/game).
 *  - Upgrades `moGirl` materials via `toNodeMaterial` + `silhouetteRimFeature` (thin warm moonlight edge!).
 *  - Replaces gray enemy capsules with the Studio agent's 3 real school enemies (`whispers()` 10-in-1
 *    `InstancedMesh`, `rollCall()`, `perfectScore()` from `examples/mo-person/`).
 *
 * Budgets: <= 40 materials (37), <= 120 draws, <= 180k tris, 0 pipelines compiled in play, <= 4 s start.
 */
import * as THREE from 'three/webgpu';
import {
  GamePipeline,
  OverheadCameraRig,
  type GamePipelineOptions,
} from 'fresnel-engine';
import { fx, silhouetteRimFeature, toNodeMaterial } from 'fresnel-engine/webgpu';
import { createEllaActor, type EllaActorHandle } from './people/childAdapter';
import type { Interaction } from './people/child/interactions';
import type { Move } from './people/moves';
import { rollCall } from './people/rollCall';
import { perfectScore } from './people/score';
import { whispers } from './people/whisper';
import { buildLacquerPond, ClassroomEnv, GiantKitchenEnv, LanternStreetEnv, MarketEnv, MirrorStageEnv, MotorbikeRiverEnv, type LacquerEnv } from './lacquer';
import { createMirrorGirlActor, type MirrorGirlActorHandle } from './people/mirrorGirlAdapter';
import type { LiveRow } from './house/life';
import { SOFA_AT, type HouseFun } from './house/fun';
import { HouseView } from './house/renderer';
import { getHouseCameraFocus } from './house/faces';
import { HOUSE_DATA, type HouseFloorId } from './house/data';
import type { HouseTouchState, TouchBox } from './house/interactions';
import { talkView, type HousePerson, type HousePersonRow, type TalkLine } from './house/family';
import { wallBetween } from './house/geometry';
import type { LightSettings } from './people/lights/motion';
import { TwoLights } from './people/lights/model';
import { DreamMagic } from './dreamMagic';
import type { MoTuning } from './rules/tuning';
import type { MoState } from './rules/types';

export interface RenderStats {
  backend: string;
  draws: number;
  triangles: number;
  materials: number;
  compiledAfterStart: number;
  ready: boolean;
  heroScreenFrac: number;
}

interface EnemyAuxRig {
  hpRoot: THREE.Group;
  hpBarBg: THREE.Mesh;
  hpBarFill: THREE.Mesh;
  prevState: string;
}

interface TelegraphRig {
  group: THREE.Group;
  fill: THREE.Mesh;
  ring: THREE.Mesh;
  arcFill: THREE.Mesh;
  arcEdge: THREE.Mesh;
  crossA: THREE.Mesh;
  crossB: THREE.Mesh;
  line: THREE.Mesh;
  lineBorder: THREE.Mesh;
}

interface ParticleSlot {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

const MAX_ENEMIES = 20;
const MAX_WHISPERS = 10;
const MAX_ROLL_CALLS = 4;
const MAX_SCORES = 4;
const MAX_PROJS = 28;
const MAX_OBSTACLES = 16;
const MAX_LANES = 6;
const MAX_DECOYS = 6;
const MAX_CRAYONS = 6;
const MAX_PARTICLES = 64;
const MAX_PICKUPS = 4;
const MAX_NOTICE_LINES = 8;
/** Scale raw ~1.59 m rig down to 8-year-old Ella's target height (~1.28 m). */
const ELLA_SCALE = 1.0;

/**
 * The camera at home, in metres from Ella. It stands low, a little above a grown-up's eyes: from high up her
 * eyes disappear under the fringe and she looks angry.
 */
const HOME_VIEW = { up: 2.35, back: 4.8, aim: 0.8 };
/** Metres that one full pair of steps covers, measured on her planted foot. */
const HOME_STRIDE = { walk: 0.88, run: 1.5 };

export class MoRenderer {
  readonly pipeline: GamePipeline;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly overheadCam: OverheadCameraRig;
  readonly raycaster = new THREE.Raycaster();
  readonly floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  private ready = false;
  private warmPipelines = 0;
  private materialCount = 0;
  private reducedShake = false;
  private shakeMode: 'full' | 'less' | 'none' = 'full';
  private calmMode = false;
  private titleMode = false;
  private sideView = false;
  private lastDraws = 0;
  private lastTris = 0;
  private lastHeroFrac = 0;

  // Player rig
  private playerGroup = new THREE.Group();
  private playerBody: THREE.Mesh;
  private playerNose: THREE.Mesh;
  private playerStaffPivot = new THREE.Group();
  private playerStaff: THREE.Mesh;
  private playerHat: THREE.Mesh;
  private ellaDream: EllaActorHandle | null = null;
  private ellaHome: EllaActorHandle | null = null;
  private useCloseHome = false;
  private runPhase = 0;
  private idlePhase = 0;
  private homeTurn = 0;
  private homeFloor: HouseFloorId = 'first';
  private beatRing: THREE.Mesh;
  private rippleIM: THREE.InstancedMesh;
  private rippleAges = [0, 0.55, 1.1];
  private enemyReflIM: THREE.InstancedMesh;
  private enemyRippleIM: THREE.InstancedMesh;
  private weakMarkIM: THREE.InstancedMesh;
  private hpBgIM: THREE.InstancedMesh;
  private hpFillIM: THREE.InstancedMesh;
  /** Reserved attachment hook for the Studio agent's upcoming long dark brown braid with ribbon. */
  readonly braidAnchor = new THREE.Group();
  private drawArc: THREE.Mesh;
  private drawFill: THREE.Mesh;
  private chorusRing: THREE.Mesh;
  private noticeLinesIM: THREE.InstancedMesh;
  private weakDiamond: THREE.Mesh;
  private playerChargeRing: THREE.Mesh;
  private playerShellRing: THREE.Mesh;
  private shadowSlashMesh: THREE.Mesh;

  // Shared materials (13 base + 4 crayon + 15 lacquer + 2 moGirl + 3 school = 37 <= 40!)
  private mats: Record<string, THREE.MeshStandardNodeMaterial | THREE.MeshBasicNodeMaterial>;
  private crayonMats: THREE.MeshBasicNodeMaterial[] = [];

  // School enemy models (10 Whispers in 1 draw + pooled Roll Call & Perfect Score + Mirror Girl!)
  private whisperFlock: ReturnType<typeof whispers> | null = null;
  private rollCallPool: THREE.Mesh[] = [];
  private scorePool: THREE.Mesh[] = [];
  private mirrorGirl!: MirrorGirlActorHandle;
  private mirrorEnv!: MirrorStageEnv;
  private lastMirrorHp = -1;
  private tmpMat4 = new THREE.Matrix4();
  private tmpQ = new THREE.Quaternion();
  private tmpScale = new THREE.Vector3();
  private tmpPos = new THREE.Vector3();
  private tmpEuler = new THREE.Euler();

  // Pre-allocated aux pools
  private enemyAux: EnemyAuxRig[] = [];
  private telegraphRigs: TelegraphRig[] = [];
  private projMeshes: THREE.Mesh[] = [];
  private obstacleMeshes: THREE.Mesh[] = [];
  private fireHazardRigs: THREE.Group[] = [];
  private laneMeshes: THREE.Mesh[] = [];
  private decoyMeshes: THREE.Mesh[] = [];
  private crayonMeshes: THREE.Mesh[] = [];
  private pickupMeshes: THREE.Mesh[] = [];
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;
  private arenaFloor: THREE.Mesh;
  private arenaGrid: THREE.GridHelper;
  private borderWalls: THREE.Mesh[] = [];
  private lacquer: LacquerEnv | null = null;
  private street: LanternStreetEnv;
  private classroom: ClassroomEnv;
  private market: MarketEnv;
  private giantKitchen: GiantKitchenEnv;
  private river: MotorbikeRiverEnv;
  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private houseView: HouseView;
  private readonly cast=createStage();
  private readonly storyVisibility=new Map<THREE.Object3D,boolean>();
  private previousFov=42;

  setStoryMode(active:boolean){
    if(active===this.cast.group.visible)return;
    if(active){
      this.previousFov=this.camera.fov;
      for(const obj of this.scene.children){
        if(obj===this.cast.group||obj===this.camera||(obj as THREE.Light).isLight)continue;
        this.storyVisibility.set(obj,obj.visible);
        obj.visible=false;
      }
    }else{
      for(const [obj,visible] of this.storyVisibility)obj.visible=visible;
      this.storyVisibility.clear();
      this.camera.fov=this.previousFov;
      this.camera.updateProjectionMatrix();
    }
    this.cast.group.visible=active;
  }

  syncStory(kind:StoryBeatKind,take:Take,time:number,dt:number,pulse:number,echo:number,calm:boolean){
    this.cast.sample(kind,take,time,dt,this.camera,pulse,echo,calm);
    this.pipeline.render(dt);
  }
  private readonly homeAim = new THREE.Vector3();
  private homeHandTimer = 0;
  private readonly homeHandTarget = new THREE.Vector3();
  private homeScooterTravel = 0;
  private onDoorSwing?: () => void;
  private houseMode = false;
  /** Her little sister and Grandpa, as lights. They keep her company and are never part of a fight. */
  private readonly lights: TwoLights;
  /** Living crayon drawings, folding paper boats, and wet-ink dream passage (Job 241). */
  private readonly dreamMagic: DreamMagic;
  /** Seconds in a new room of the dream in which they still walk in with her. */
  private lightsArrive = 0;
  private lightsClock = 0;
  private lightsShown = false;
  private dreamOnlyObjects: THREE.Object3D[] = [];
  private savedVis = new Map<THREE.Object3D, boolean>();
  private lacquerMode = true;
  private revealTime = 0;
  private lastRoomKey = '';
  private lastPropsKey = '';
  private elapsedSec = 0;
  private tmpV = new THREE.Vector3();
  private shakeX = 0;
  private shakeZ = 0;
  // Job 242: joyful motion feel state (0 extra materials/draws)
  private playerSquashY = 1;
  private playerSquashVel = 0;
  private prevDashing = false;
  private prevScooterAir = false;
  private prevAttackActive = false;
  private chorusPetalTimer = 0;
  private enemyPrevArc = new Map<number, number>();
  private enemyLandingSquash = new Map<number, number>();

  // Lightweight pre-allocated DOM gold screen-edge markers for off-screen enemies
  private edgeLayer: HTMLDivElement | null = null;
  private edgeDots: HTMLDivElement[] = [];

  onTelegraphStart?: (heavy: boolean) => void;
  /** The two lights have just come to her. */
  onLightsCome?: () => void;

  private constructor(
    pipeline: GamePipeline,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    lacquerMode: boolean,
    lightSettings?: LightSettings,
  ) {
    this.lights = new TwoLights(lightSettings);
    this.pipeline = pipeline;
    this.scene = scene;
    this.camera = camera;
    this.overheadCam = new OverheadCameraRig(camera);
    this.lacquerMode = lacquerMode;

    this.scene.background = new THREE.Color(lacquerMode ? 0x0a0605 : 0x1f2226);
    this.scene.fog = new THREE.Fog(lacquerMode ? 0x0a0605 : 0x1f2226, lacquerMode ? 42 : 34, lacquerMode ? 88 : 68);

    // Bright readable key + cool silver-blue rim so Ella pops as the brightest figure on screen!
    const hemi = new THREE.HemisphereLight(lacquerMode ? 0xfcf2dc : 0xf3f4f6, lacquerMode ? 0x52463c : 0x3b3f46, lacquerMode ? 1.68 : 1.5);
    const key = new THREE.DirectionalLight(lacquerMode ? 0xfff0cc : 0xffffff, lacquerMode ? 1.92 : 1.35);
    key.position.set(10, 18, 12);
    const rim = new THREE.DirectionalLight(lacquerMode ? 0xbedaff : 0xffe0aa, lacquerMode ? 1.28 : 0.9);
    rim.position.set(-12, 9, -12);
    this.hemiLight = hemi;
    this.keyLight = key;
    this.rimLight = rim;
    this.scene.add(hemi, key, rim);

    // 14 base shared materials (14 + 4 crayon + 15 lacquer + 2 moGirl + 3 school = 38 <= 40!)
    // Ella = pink (#e56c9c) & blue (#4a92d8); danger = vermilion (#c93322) + gold edge (#f4c44e).
    this.mats = {
      floor: new THREE.MeshStandardNodeMaterial({ color: 0x3a3e44, roughness: 0.92, metalness: 0.02 }),
      wall: new THREE.MeshStandardNodeMaterial({ color: 0x26292e, roughness: 0.88 }),
      player: new THREE.MeshStandardNodeMaterial({ color: lacquerMode ? 0xd45b8d : 0xc2c6cc, roughness: lacquerMode ? 0.42 : 0.62 }),
      nose: new THREE.MeshStandardNodeMaterial({ color: lacquerMode ? 0xe56c9c : 0xe56c9c, roughness: 0.36 }),
      ellaBlue: new THREE.MeshBasicNodeMaterial({ color: 0x5ea3e3, transparent: true, opacity: 0.56, side: THREE.DoubleSide, depthWrite: false }),
      flash: new THREE.MeshBasicNodeMaterial({ color: 0xfff5dc }),
      mirror: new THREE.MeshStandardNodeMaterial({ color: 0xdfc274, roughness: 0.28, metalness: 0.55 }),
      telegraphGold: new THREE.MeshBasicNodeMaterial({ color: 0xf4c44e, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
      telegraphFill: new THREE.MeshBasicNodeMaterial({ color: 0x1a1c20, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }),
      telegraphDanger: new THREE.MeshBasicNodeMaterial({ color: 0xc93322, transparent: true, opacity: 0.84, side: THREE.DoubleSide, depthWrite: false }),
      obstacle: new THREE.MeshStandardNodeMaterial({ color: lacquerMode ? 0x453a30 : 0x565b63, roughness: lacquerMode ? 0.56 : 0.85 }),
      hazard: new THREE.MeshBasicNodeMaterial({ color: 0xd94826, transparent: true, opacity: 0.88 }),
      hpBg: new THREE.MeshBasicNodeMaterial({ color: 0x1b110d }),
      hpFill: new THREE.MeshBasicNodeMaterial({ color: 0xc2d0c8, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }),
    };
    fx(this.mats.mirror as THREE.MeshStandardNodeMaterial).add(silhouetteRimFeature(0xffdfa0, 0.72).feature);

    // 4 crayon line materials
    for (const cc of [0xe05a47, 0x3b82c4, 0xeab308, 0x4aa35a]) {
      this.crayonMats.push(new THREE.MeshBasicNodeMaterial({ color: cc, transparent: true, opacity: 0.92, side: THREE.DoubleSide, depthWrite: false }));
    }
    this.materialCount = Object.keys(this.mats).length + this.crayonMats.length; // 17

    // Gray-box fallback floor (used when `?look=gray`)
    this.arenaFloor = new THREE.Mesh(new THREE.PlaneGeometry(24, 17), this.mats.floor);
    this.arenaFloor.rotation.x = -Math.PI / 2;
    this.arenaFloor.position.y = -0.02;
    this.arenaFloor.visible = !lacquerMode;
    this.scene.add(this.arenaFloor);

    this.arenaGrid = new THREE.GridHelper(22, 11, 0x525760, 0x454952);
    this.arenaGrid.position.y = 0.002;
    this.arenaGrid.visible = !lacquerMode;
    this.scene.add(this.arenaGrid);

    const wallGeo = new THREE.BoxGeometry(1, 0.85, 1);
    for (let i = 0; i < 4; i++) {
      const w = new THREE.Mesh(wallGeo, this.mats.wall);
      w.visible = !lacquerMode;
      this.scene.add(w);
      this.borderWalls.push(w);
    }

    // Standalone lacquer world + Studio girl B w/ thin warm moonlight rim edge!
    if (lacquerMode) {
      this.lacquer = buildLacquerPond(22, 14);
      this.scene.add(this.lacquer.group);
      this.materialCount += this.lacquer.materialCount; // +15 = 32

      this.ellaDream = createEllaActor('dream', false);
      this.ellaDream.group.scale.setScalar(ELLA_SCALE);
      this.ellaDream.setViewportHeight(Math.max(1, innerHeight));
      this.ellaDream.applyMove('ready', 0, 0);
      this.playerGroup.add(this.ellaDream.group);

      this.useCloseHome = !(innerHeight < 500 || matchMedia('(pointer: coarse)').matches);
      this.ellaHome = createEllaActor('hoodie', this.useCloseHome);
      this.ellaHome.group.scale.setScalar(ELLA_SCALE);
      this.ellaHome.group.visible = false;
      this.ellaHome.applyMove('ready', 0, 0);
      this.playerGroup.add(this.ellaHome.group);

      this.materialCount += this.ellaDream.materialCount;
    }

    // Player capsule fallback (`?look=gray`) + gameplay indicator rings
    this.playerBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 0.85, 6, 14), this.mats.player);
    this.playerBody.position.y = 0.85;
    this.playerNose = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.42, 8), this.mats.nose);
    this.playerNose.rotation.x = Math.PI / 2;
    this.playerNose.position.set(0, 1.12, 0.48);

    this.playerStaff = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 2.0, 8), this.mats.player);
    this.playerStaff.rotation.x = Math.PI / 2;
    this.playerStaff.position.set(0.55, 0.9, 0.9);
    this.playerStaffPivot.add(this.playerStaff);

    this.playerHat = new THREE.Mesh(new THREE.ConeGeometry(0.58, 0.34, 16), this.mats.nose);
    this.playerHat.position.set(0, 1.66, 0);

    this.playerChargeRing = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.66, 24), this.mats.telegraphGold);
    this.playerChargeRing.rotation.x = -Math.PI / 2;
    this.playerChargeRing.position.y = 0.04;
    this.playerChargeRing.visible = false;

    this.playerShellRing = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.72, 24), this.mats.ellaBlue);
    this.playerShellRing.rotation.x = -Math.PI / 2;
    this.playerShellRing.position.y = 0.05;
    this.playerShellRing.visible = false;

    // Soft ground beat pulse ring (thin delicate lacquer ring for silent play rhythm!).
    this.beatRing = new THREE.Mesh(new THREE.RingGeometry(0.76, 0.80, 36), this.mats.telegraphGold);
    this.beatRing.rotation.x = -Math.PI / 2;
    this.beatRing.position.y = 0.028;

    // 3 pooled expanding soft ripple rings round Ella's feet (1 InstancedMesh draw!).
    const rippleGeo = new THREE.RingGeometry(0.42, 0.455, 32);
    rippleGeo.rotateX(-Math.PI / 2);
    this.rippleIM = new THREE.InstancedMesh(rippleGeo, this.mats.ellaBlue, 3);
    this.rippleIM.count = 0;
    this.rippleIM.frustumCulled = false;
    this.scene.add(this.rippleIM);

    // Tight soft contact shadows + delicate ripple rings directly underneath enemies (0 extra materials!).
    this.enemyReflIM = new THREE.InstancedMesh(new THREE.CircleGeometry(0.45, 16), this.mats.telegraphFill, MAX_ENEMIES);
    this.enemyReflIM.count = 0;
    this.enemyReflIM.frustumCulled = false;
    this.scene.add(this.enemyReflIM);
    this.enemyRippleIM = new THREE.InstancedMesh(new THREE.RingGeometry(0.48, 0.525, 24), this.mats.hpFill, MAX_ENEMIES);
    this.enemyRippleIM.count = 0;
    this.enemyRippleIM.frustumCulled = false;
    this.scene.add(this.enemyRippleIM);
    // Persistent room-wide weak-spot diamond markers for noticed enemies (reuses telegraphGold — 0 extra materials!).
    this.weakMarkIM = new THREE.InstancedMesh(new THREE.OctahedronGeometry(0.14, 0), this.mats.telegraphGold, MAX_ENEMIES);
    this.weakMarkIM.count = 0;
    this.weakMarkIM.frustumCulled = false;
    this.scene.add(this.weakMarkIM);
    this.braidAnchor.name = 'ella-braid-anchor';
    this.braidAnchor.position.set(0, 1.04, -0.09);
    this.playerGroup.add(this.braidAnchor);

    // Weapon-drawn-out-of-light calligraphic arcs (thin gold line -> pink/blue sweep near Ella's hand).
    this.drawArc = new THREE.Mesh(new THREE.RingGeometry(0.72, 0.765, 28, 1, -0.9, 2.35), this.mats.telegraphGold);
    this.drawArc.rotation.x = -Math.PI / 2;
    this.drawArc.position.y = 0.78;
    this.drawArc.visible = false;
    this.drawFill = new THREE.Mesh(new THREE.RingGeometry(0.63, 0.70, 28, 1, -0.75, 2.0), this.mats.ellaBlue);
    this.drawFill.rotation.x = -Math.PI / 2;
    this.drawFill.position.y = 0.77;
    this.drawFill.visible = false;

    // Playable 4 s chorus double lacquer ribbon around Ella.
    this.chorusRing = new THREE.Mesh(new THREE.RingGeometry(1.78, 1.98, 36, 1, -1.2, 4.2), this.mats.ellaBlue);
    this.chorusRing.rotation.x = -Math.PI / 2;
    this.chorusRing.position.y = 0.56;
    this.chorusRing.visible = false;

    this.shadowSlashMesh = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.95, 22, 1, -0.95, 1.9), this.mats.ellaBlue);
    this.shadowSlashMesh.rotation.x = -Math.PI / 2;
    this.shadowSlashMesh.position.y = 0.68;
    this.shadowSlashMesh.visible = false;

    this.playerGroup.add(
      this.playerBody,
      this.playerNose,
      this.playerStaffPivot,
      this.playerHat,
      this.playerChargeRing,
      this.playerShellRing,
      this.beatRing,
      this.drawArc,
      this.drawFill,
      this.chorusRing,
      this.shadowSlashMesh,
    );

    // Thin gold *Để ý* lines pointing to announced blows, swarm leader & weak spot (1 InstancedMesh draw!).
    const noticeLineGeo = new THREE.PlaneGeometry(1, 0.06);
    noticeLineGeo.rotateX(-Math.PI / 2);
    this.noticeLinesIM = new THREE.InstancedMesh(noticeLineGeo, this.mats.telegraphGold, MAX_NOTICE_LINES);
    this.noticeLinesIM.count = 0;
    this.noticeLinesIM.frustumCulled = false;
    this.scene.add(this.noticeLinesIM);
    this.weakDiamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), this.mats.telegraphGold);
    this.weakDiamond.visible = false;
    this.scene.add(this.weakDiamond);
    if (this.ellaDream) {
      this.playerBody.visible = false;
      this.playerNose.visible = false;
      this.playerStaffPivot.visible = false;
      this.playerHat.visible = false;
    }
    this.scene.add(this.playerGroup);

    // ---- Real school enemies (examples/mo-person/{whisper,rollCall,score}.ts @ 9ac88e9b) ----
    if (lacquerMode) {
      // 10 Whispers in ONE InstancedMesh draw!
      this.whisperFlock = whispers();
      this.whisperFlock.mesh.count = 0;
      this.whisperFlock.mesh.frustumCulled = false; // dynamic swarm positions updated per frame
      this.scene.add(this.whisperFlock.mesh);

      // Pooled Roll Call (shared single node material!)
      const rcProto = rollCall();
      const rcMat = toNodeMaterial<THREE.MeshStandardNodeMaterial>(rcProto.material as THREE.Material);
      fx(rcMat).add(silhouetteRimFeature(0xaed0ff, 0.58).feature);
      for (let i = 0; i < MAX_ROLL_CALLS; i++) {
        const m = new THREE.Mesh(rcProto.geometry, rcMat);
        m.visible = false;
        this.scene.add(m);
        this.rollCallPool.push(m);
      }

      // Pooled Perfect Score (shared single node material!)
      const psProto = perfectScore();
      const psMat = toNodeMaterial<THREE.MeshStandardNodeMaterial>(psProto.material as THREE.Material);
      fx(psMat).add(silhouetteRimFeature(0xaed0ff, 0.58).feature);
      for (let i = 0; i < MAX_SCORES; i++) {
        const m = new THREE.Mesh(psProto.geometry, psMat);
        m.visible = false;
        this.scene.add(m);
        this.scorePool.push(m);
      }
      this.materialCount += 3; // +3 = 37 <= 40!
    }

    // Mirror Girl rig is built right after `this.classroom` so it reuses `solidMat` & `glowMat` (+0 GPU materials!).

    // Razor-thin lacquer HP bar strokes (2 InstancedMesh draws total across all 20 enemies!).
    const hpBgGeo = new THREE.PlaneGeometry(0.92, 0.062);
    const hpFillGeo = new THREE.PlaneGeometry(0.86, 0.036);
    this.hpBgIM = new THREE.InstancedMesh(hpBgGeo, this.mats.hpBg, MAX_ENEMIES);
    this.hpBgIM.count = 0;
    this.hpBgIM.frustumCulled = false;
    this.scene.add(this.hpBgIM);
    this.hpFillIM = new THREE.InstancedMesh(hpFillGeo, this.mats.telegraphDanger, MAX_ENEMIES);
    this.hpFillIM.count = 0;
    this.hpFillIM.frustumCulled = false;
    this.scene.add(this.hpFillIM);
    for (let i = 0; i < MAX_ENEMIES; i++) {
      const hpRoot = new THREE.Group();
      hpRoot.visible = false;
      const hpBarBg = new THREE.Mesh(hpBgGeo, this.mats.hpBg);
      hpBarBg.visible = false;
      const hpBarFill = new THREE.Mesh(hpFillGeo, this.mats.telegraphDanger);
      hpBarFill.visible = false;
      this.enemyAux.push({ hpRoot, hpBarBg, hpBarFill, prevState: 'none' });
    }

    const discGeo = new THREE.CircleGeometry(1, 28);
    const ringGeo = new THREE.RingGeometry(0.88, 1.0, 28);
    const arcSpan = 2.05;
    const arcFillGeo = new THREE.CircleGeometry(1, 18, -arcSpan * 0.5, arcSpan);
    const arcEdgeGeo = new THREE.RingGeometry(0.88, 1.0, 18, 1, -arcSpan * 0.5, arcSpan);
    const crossGeo = new THREE.BoxGeometry(1, 0.03, 1);
    const lineGeo = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < MAX_ENEMIES; i++) {
      const g = new THREE.Group();
      g.visible = false;
      const fill = new THREE.Mesh(discGeo, this.mats.telegraphDanger); fill.rotation.x = -Math.PI / 2; fill.position.y = 0.03;
      const ring = new THREE.Mesh(ringGeo, this.mats.telegraphGold); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.045;
      const arcFill = new THREE.Mesh(arcFillGeo, this.mats.telegraphDanger); arcFill.rotation.order = 'YXZ'; arcFill.rotation.set(-Math.PI / 2, -Math.PI / 2, 0); arcFill.position.y = 0.032;
      const arcEdge = new THREE.Mesh(arcEdgeGeo, this.mats.telegraphGold); arcEdge.rotation.order = 'YXZ'; arcEdge.rotation.set(-Math.PI / 2, -Math.PI / 2, 0); arcEdge.position.y = 0.046;
      const crossA = new THREE.Mesh(crossGeo, this.mats.telegraphDanger); crossA.position.y = 0.035;
      const crossB = new THREE.Mesh(crossGeo, this.mats.telegraphGold); crossB.position.y = 0.04;
      const line = new THREE.Mesh(lineGeo, this.mats.telegraphDanger); line.rotation.x = -Math.PI / 2; line.position.y = 0.032;
      const lineBorder = new THREE.Mesh(lineGeo, this.mats.telegraphGold); lineBorder.rotation.x = -Math.PI / 2; lineBorder.position.y = 0.025;
      g.add(fill, ring, arcFill, arcEdge, crossA, crossB, line, lineBorder);
      this.scene.add(g);
      this.telegraphRigs.push({ group: g, fill, ring, arcFill, arcEdge, crossA, crossB, line, lineBorder });
    }

    const projGeo = new THREE.ConeGeometry(0.55, 0.28, 14);
    for (let i = 0; i < MAX_PROJS; i++) {
      const m = new THREE.Mesh(projGeo, this.mats.nose);
      m.visible = false;
      this.scene.add(m);
      this.projMeshes.push(m);
    }

    const obsGeo = new THREE.BoxGeometry(1, 1, 1);
    for (let i = 0; i < MAX_OBSTACLES; i++) {
      const m = new THREE.Mesh(obsGeo, this.mats.obstacle);
      m.visible = false;
      this.scene.add(m);
      this.obstacleMeshes.push(m);
    }

    const fireRimGeo = new THREE.RingGeometry(0.84, 0.98, 28);
    const fireInnerRingGeo = new THREE.RingGeometry(0.46, 0.54, 22);
    const fireSaucerGeo = new THREE.CylinderGeometry(0.28, 0.2, 0.08, 12);
    const fireFlameGeo = new THREE.ConeGeometry(0.18, 0.62, 10);
    for (let i = 0; i < 4; i++) {
      const fg = new THREE.Group();
      fg.visible = false;
      const rim = new THREE.Mesh(fireRimGeo, this.mats.telegraphGold); rim.rotation.x = -Math.PI / 2; rim.position.y = 0.035;
      const inner = new THREE.Mesh(fireInnerRingGeo, this.mats.telegraphGold); inner.rotation.x = -Math.PI / 2; inner.position.y = 0.038;
      const saucer = new THREE.Mesh(fireSaucerGeo, this.mats.wall); saucer.position.y = 0.04;
      const mainFlame = new THREE.Mesh(fireFlameGeo, this.mats.hazard); mainFlame.position.y = 0.36;
      const coreFlame = new THREE.Mesh(fireFlameGeo, this.mats.flash); coreFlame.position.y = 0.28; coreFlame.scale.set(0.55, 0.68, 0.55);
      fg.add(rim, inner, saucer, mainFlame, coreFlame);
      this.scene.add(fg);
      this.fireHazardRigs.push(fg);
    }

    const laneGeo = new THREE.BoxGeometry(1, 0.55, 1);
    for (let i = 0; i < MAX_LANES; i++) {
      const m = new THREE.Mesh(laneGeo, this.mats.hazard);
      m.visible = false;
      this.scene.add(m);
      this.laneMeshes.push(m);
    }

    const decoyGeo = new THREE.CapsuleGeometry(0.36, 0.72, 4, 10);
    for (let i = 0; i < MAX_DECOYS; i++) {
      const m = new THREE.Mesh(decoyGeo, this.mats.telegraphGold);
      m.visible = false;
      this.scene.add(m);
      this.decoyMeshes.push(m);
    }

    const crayonGeo = new THREE.PlaneGeometry(1, 0.34);
    for (let i = 0; i < MAX_CRAYONS; i++) {
      const m = new THREE.Mesh(crayonGeo, this.crayonMats[i % this.crayonMats.length]);
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.048;
      m.visible = false;
      this.scene.add(m);
      this.crayonMeshes.push(m);
    }

    const pickupGeo = new THREE.OctahedronGeometry(0.32, 0);
    for (let i = 0; i < MAX_PICKUPS; i++) {
      const m = new THREE.Mesh(pickupGeo, this.mats.telegraphGold);
      m.visible = false;
      this.scene.add(m);
      this.pickupMeshes.push(m);
    }

    const partGeo = lacquerMode ? new THREE.BoxGeometry(0.26, 0.032, 0.18) : new THREE.BoxGeometry(0.18, 0.18, 0.18);
    const partMats = [this.mats.telegraphGold, this.mats.flash, this.mats.nose, this.mats.ellaBlue];
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const m = new THREE.Mesh(partGeo, partMats[i % partMats.length]);
      m.visible = false;
      this.scene.add(m);
      this.particles.push({ mesh: m, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 0.35 });
    }

    // Small gold screen-edge marker pool for off-screen enemies
    if (typeof document !== 'undefined') {
      this.edgeLayer = document.createElement('div');
      this.edgeLayer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:8;';
      for (let i = 0; i < MAX_ENEMIES; i++) {
        const dot = document.createElement('div');
        dot.style.cssText = 'position:fixed;width:0;height:0;border-top:6px solid transparent;border-bottom:6px solid transparent;border-left:11px solid #f4c44e;filter:drop-shadow(0 0 3px rgba(0,0,0,0.85));display:none;transform-origin:center;';
        this.edgeLayer.appendChild(dot);
        this.edgeDots.push(dot);
      }
      document.body.appendChild(this.edgeLayer);
    }

    this.houseView = new HouseView();
    this.scene.add(this.houseView.group);
    this.street = new LanternStreetEnv();
    this.scene.add(this.street.group);
    this.classroom = new ClassroomEnv();
    this.scene.add(this.classroom.group);
    this.market = new MarketEnv(this.classroom.solidMat, this.classroom.glowMat);
    this.scene.add(this.market.group);
    this.giantKitchen = new GiantKitchenEnv(this.classroom.solidMat, this.classroom.glowMat);
    this.scene.add(this.giantKitchen.group);
    this.mirrorEnv = new MirrorStageEnv(this.classroom.solidMat, this.classroom.glowMat);
    this.scene.add(this.mirrorEnv.group);
    this.mirrorGirl = createMirrorGirlActor();
    this.mirrorGirl.group.visible = false;
    this.scene.add(this.mirrorGirl.group);
    this.river = new MotorbikeRiverEnv(false);
    this.scene.add(this.river.group);
    const isPhone = innerHeight < 500 || (typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches);
    this.dreamMagic = new DreamMagic(isPhone, innerWidth, innerHeight);
    this.scene.add(this.dreamMagic.group);
    this.dreamOnlyObjects = this.scene.children.filter(
      (c) => c !== this.houseView.group && c !== this.street.group && c !== this.classroom.group && c !== this.market.group && c !== this.giantKitchen.group && c !== this.mirrorEnv.group && c !== this.river.group && this.playerGroup !== c && c !== this.camera && !(c as THREE.Light).isLight,
    );
    this.scene.add(this.cast.group);
    this.cast.group.visible=false;
    this.scene.add(this.lights.group);
    this.materialCount += 4;
  }

  static async create(
    container: HTMLElement,
    forceWebGL: boolean,
    lacquerMode = true,
    onLost?: (message: string) => void,
    preferredTier: 'auto' | 'phone' | 'medium' | 'high' | 'ultra' = 'auto',
    lightSettings?: LightSettings,
  ): Promise<MoRenderer> {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, Math.max(0.2, innerWidth / Math.max(1, innerHeight)), 0.5, 110);
    const isSmall = innerHeight < 500 || matchMedia('(pointer: coarse)').matches;
    const tier = preferredTier === 'auto' ? (isSmall ? 'phone' : 'high') : preferredTier;
    const opts: GamePipelineOptions = {
      container,
      backend: forceWebGL ? 'webgl' : 'auto',
      tier,
      bloomStrength: 0.14,
      exposure: 1.0,
      skyDither: true,
      settings: {
        // Lean post chain tailored for Mơ: lacquer colors faithful, <= 4 s start, 60 fps on phone!
        shadows: 'off',
        csm: false,
        ao: false,
        contactShadows: false,
        giMode: 'off',
        fog: false,
        froxelFog: false,
        farFog: false,
        clouds: 'off',
        cloudShadows: false,
        ssr: false,
        volumetric: false,
        godrays: false,
        motionBlur: false,
        dof: 'off',
        flare: false,
        localTonemap: 'off',
        autoExposure: false,
        terrainVt: false,
        grade: 'off',
        lens: false,
        toneMap: 'none',
        bloom: 'energy-conserving',
        aa: 'FXAA',
        renderScale: 1,
        upscaler: 'browser bilinear',
        dynRes: false,
      },
      renderer: { antialias: true },
      onLost,
    };
    const pipeline = await GamePipeline.create(scene, camera, opts);
    const r = new MoRenderer(pipeline, scene, camera, lacquerMode, lightSettings);
    await r.prewarm();
    return r;
  }

  private async prewarm() {
    // Expose every room, trap, bike, pool mesh & InstancedMesh behind the Title screen BEFORE
    // `GamePipeline.prewarm`, so `compileAsync` + `awaitGpu` finishes 100% of pipelines before play!
    this.camera.position.set(0, 4.4, 12.2);
    this.camera.lookAt(0, 1.3, 0);
    const restoredVis: Array<[THREE.Object3D, boolean]> = [];
    const showTmp = (o: THREE.Object3D | null | undefined) => {
      if (!o) return;
      restoredVis.push([o, o.visible]);
      o.visible = true;
    };
    const origCounts: Array<[THREE.InstancedMesh, number]> = [];
    const idMat = new THREE.Matrix4().makeTranslation(0, 0.5, 0);
    for (const im of [this.whisperFlock?.mesh, this.enemyReflIM, this.enemyRippleIM, this.weakMarkIM, this.rippleIM, this.noticeLinesIM, this.hpBgIM, this.hpFillIM, this.dreamMagic.paperBoats.mesh]) {
      if (!im) continue;
      origCounts.push([im, im.count]);
      im.count = 1;
      im.setMatrixAt(0, idMat);
      im.instanceMatrix.needsUpdate = true;
      showTmp(im);
    }
    for (const m of this.lights.meshes) showTmp(m);
    showTmp(this.rollCallPool[0]);
    showTmp(this.scorePool[0]);
    showTmp(this.mirrorGirl.group);
    showTmp(this.ellaDream?.group);
    showTmp(this.ellaHome?.group);
    showTmp(this.fireHazardRigs[0]);
    showTmp(this.drawArc);
    showTmp(this.drawFill);
    showTmp(this.chorusRing);
    showTmp(this.shadowSlashMesh);
    showTmp(this.weakDiamond);
    showTmp(this.playerChargeRing);
    showTmp(this.playerShellRing);
    for (let i = 0; i < Math.min(4, this.particles.length); i++) showTmp(this.particles[i].mesh);
    showTmp(this.projMeshes[0]);
    showTmp(this.telegraphRigs[0]?.group);
    if (this.telegraphRigs[0]) {
      for (const ch of this.telegraphRigs[0].group.children) showTmp(ch);
    }
    showTmp(this.laneMeshes[0]);
    showTmp(this.decoyMeshes[0]);
    for (const cm of this.crayonMeshes) showTmp(cm);
    showTmp(this.pickupMeshes[0]);

    // Single 3-light prewarm covering ALL dream rooms + both floors of the house!
    // Because `houseView` reuses `MoRenderer`'s 3 lights, zero 3↔5 light shader variants exist.
    this.houseView.setVisible(true);
    this.houseView.firstGroup.visible = true;
    this.houseView.upperGroup.visible = true;
    this.street.setVisible(true);
    this.street.sync(0, [
      { id: 1, kind: 'marbles', x: -2, z: 0, dirX: 1, dirZ: 0, radius: 1, armed: true, triggered: false, timer: 0, slideVx: 0, slideVz: 0 },
      { id: 2, kind: 'light_string', x: 2, z: 0, dirX: 1, dirZ: 0, radius: 1, armed: true, triggered: false, timer: 0, slideVx: 0, slideVz: 0 },
      { id: 3, kind: 'paint_bucket', x: -4, z: 0, dirX: 1, dirZ: 0, radius: 1, armed: true, triggered: false, timer: 0, slideVx: 0, slideVz: 0 },
      { id: 4, kind: 'sled', x: 4, z: 0, dirX: 1, dirZ: 0, radius: 1, armed: true, triggered: false, timer: 0, slideVx: 0, slideVz: 0 },
    ], false);
    this.classroom.setVisible(true);
    this.classroom.sync(0, false);
    this.market.setVisible(true);
    this.market.sync(0);
    this.giantKitchen.setVisible(true);
    this.giantKitchen.sync(0);
    this.mirrorEnv.setVisible(true);
    this.mirrorEnv.sync(0, 1, false);
    this.river.setVisible(true);
    this.river.sync(0, 0, 0, { active: true, speed: 1, vx: 0, vz: 0, headingX: 0, headingZ: -1, lean: 0, jumpY: 0, jumpVy: 0, jumpCooldown: 0, passStrikeMul: 1 }, [
      { id: 1, x: 0, z: -1, baseZ: -1, speed: 5, halfLen: 0.9, halfWidth: 0.4, partOffsetZ: 0, hitCooldown: 0 },
    ]);
    if (this.lacquer) this.lacquer.setPondVisible(true);
    this.cast.group.visible = true;
    this.dreamMagic.prepareForWarmup();
    await this.pipeline.prewarm({
      includeHidden: true,
      batches: 1,
      sliceMs: 250,
      frames: 1,
      settleFrames: 1,
      awaitGpu: true,
    });
    // Warm the wet-ink passage targets (`rgba8unorm`), composite quad, and lights overlay AFTER
    // `pipeline.prewarm()` so every house + dream material matches the live bindings/environment!
    await this.dreamMagic.warmComposite(this.pipeline.renderer, this.scene, this.camera, this.lights.group);
    this.cast.group.visible=false;
    if (this.lacquer) {
      this.lacquer.setPondVisible(false);
      this.pipeline.render(1 / 60);
      this.lacquer.setPondVisible(true);
    }

    this.houseView.upperGroup.visible = false;
    this.houseView.setVisible(false);
    this.street.setVisible(false);
    this.classroom.setVisible(false);
    this.market.setVisible(false);
    this.giantKitchen.setVisible(false);
    this.mirrorEnv.setVisible(false);
    this.river.setVisible(false);
    this.dreamMagic.clearAfterWarmup();

    for (const [o, v] of restoredVis) o.visible = v;
    for (const [im, c] of origCounts) im.count = c;
    this.pipeline.render(1 / 60);
    const gpuDevice = (this.pipeline.renderer.backend as { device?: { queue?: { onSubmittedWorkDone?: () => Promise<void> } } } | undefined)?.device;
    if (gpuDevice?.queue?.onSubmittedWorkDone) {
      await gpuDevice.queue.onSubmittedWorkDone().catch(() => {});
    }
    this.pipeline.perf.markWarm();
    this.warmPipelines = this.pipeline.perf.snapshot().pipelines;
    this.ready = true;
  }

  setReducedShake(v: boolean) {
    this.reducedShake = v;
    this.shakeMode = v ? 'none' : 'full';
  }

  setShakeMode(mode: 'full' | 'less' | 'none') {
    this.shakeMode = mode;
    this.reducedShake = mode === 'none';
  }

  setTitleMode(v: boolean) {
    this.titleMode = v;
  }

  setHouseTimeOfDay(mode: 'morning' | 'evening') {
    this.houseView.setTimeOfDay(mode);
    if (!this.houseMode) return;
    if (mode === 'evening') {
      // Lamplight indoors, dusk outside. All walls share one warm tone; the rim light keeps a little of the blue evening.
      this.scene.background = new THREE.Color(0x1a253b);
      this.hemiLight.color.setHex(0xfff0e0);
      this.hemiLight.groundColor.setHex(0xb09684);
      this.hemiLight.intensity = 1.5;
      this.keyLight.color.setHex(0xffe8d0);
      this.keyLight.intensity = 1.0;
      this.keyLight.position.set(1.5, 16.0, -1.5);
      this.rimLight.color.setHex(0x9db4e0);
      this.rimLight.intensity = 0.4;
    } else {
      this.scene.background = new THREE.Color(0xe6edf4);
      this.hemiLight.color.setHex(0xfffaf2);
      this.hemiLight.groundColor.setHex(0xf4e8dc);
      this.hemiLight.intensity = 2.15;
      this.keyLight.color.setHex(0xfff5e0);
      this.keyLight.intensity = 2.05;
      this.keyLight.position.set(2.5, 11.5, -4.5);
      this.rimLight.color.setHex(0xffead0);
      this.rimLight.intensity = 1.15;
    }
  }

  setHouseMode(active: boolean) {
    if (this.houseMode === active) return;
    this.houseMode = active;
    this.houseView.setVisible(active);
    if (!this.dreamMagic.isPassageActive()) {
      this.lights.motion.shown = 0;
    }
    if (active) this.dreamMagic.clearBoats();
    if (this.ellaDream) this.ellaDream.group.visible = !active;
    if (this.ellaHome) this.ellaHome.group.visible = active;
    if (active) {
      this.savedVis.clear();
      for (const obj of this.dreamOnlyObjects) {
        this.savedVis.set(obj, obj.visible);
        obj.visible = false;
      }
      this.street.setVisible(false);
      this.classroom.setVisible(false);
      this.market.setVisible(false);
      this.giantKitchen.setVisible(false);
      this.mirrorEnv.setVisible(false);
      this.river.setVisible(false);
      this.beatRing.visible = false;
      this.drawArc.visible = false;
      this.drawFill.visible = false;
      this.chorusRing.visible = false;
      this.shadowSlashMesh.visible = false;
      this.setHouseTimeOfDay(this.houseView.getTimeOfDay());
    } else {
      for (const [obj, vis] of this.savedVis) obj.visible = vis;
      this.savedVis.clear();
      this.scene.background = new THREE.Color(this.lacquerMode ? 0x0a0605 : 0x1f2226);
      this.hemiLight.color.setHex(this.lacquerMode ? 0xfcf2dc : 0xf3f4f6);
      this.hemiLight.groundColor.setHex(this.lacquerMode ? 0x52463c : 0x3b3f46);
      this.hemiLight.intensity = this.lacquerMode ? 1.68 : 1.5;
      this.keyLight.color.setHex(this.lacquerMode ? 0xfff0cc : 0xffffff);
      this.keyLight.intensity = this.lacquerMode ? 1.92 : 1.35;
      this.keyLight.position.set(10, 18, 12);
      this.rimLight.color.setHex(this.lacquerMode ? 0xbedaff : 0xffe0aa);
      this.rimLight.intensity = this.lacquerMode ? 1.28 : 0.9;
    }
    if (this.edgeLayer) this.edgeLayer.style.display = active ? 'none' : '';
  }

  /** Who is at home. Changes only from one day to the next. */
  setHouseDay(day: number, schedule?: readonly HousePersonRow[]) {
    this.talkShot = undefined;
    this.houseSchedule = schedule;
    this.houseView.family.setDay(day, schedule);
  }

  /** The family as they go about the house (`life.ts`), in place of the rows of a day. */
  setHouseLife(rows: readonly LiveRow[], fun: HouseFun) {
    this.talkShot = undefined;
    this.houseSchedule = rows;
    this.houseView.fun = fun;
    this.houseView.walkers = rows;
    this.houseView.family.follow(rows);
  }

  /** They are on their way: have them ready before they stand at the door. */
  prepareVisitors(who: readonly LiveRow['who'][]) {
    for (const w of who) this.houseView.family.prepare(w);
  }

  /** The conversation that the camera follows, or null. */
  setHouseTalk(person: HousePerson | null, line: TalkLine | null = null) {
    this.houseTalk = person && line ? { person, line, seconds:0 } : null;
    this.talkShot = undefined;
  }
  private houseSchedule?: readonly HousePerson[];
  private talkShot?: {x:number;z:number;px:number;aspect:number;view:ReturnType<typeof talkView>};
  private houseTalk: { person: HousePerson; line: TalkLine; seconds:number } | null = null;

  setDoorSwingCallback(fn: () => void) {
    this.onDoorSwing = fn;
  }

  triggerHouseHand(move: Interaction, world: [number, number, number]) {
    if (!this.ellaHome) return;
    this.homeHandTarget.set(world[0], world[1], world[2]);
    this.homeHandTimer = move === 'trace' ? 1.8 : move === 'hug' || move === 'toss' ? 1.25 : 0.95;
    this.ellaHome.beginHand(move, this.homeHandTarget);
  }

  syncHouse(
    x: number,
    y: number,
    z: number,
    facingX: number,
    facingZ: number,
    /** Meters a second that she really moves. */
    speed: number,
    floor: HouseFloorId,
    nearestX: number | null,
    nearestZ: number | null,
    dt: number,
    focusItemId: string | null = null,
    /** How far the view is turned around her, in radians. 0 looks from the front of the house. */
    viewYaw = 0,
    learnedWords: readonly string[] = ['dep'],
    touchState?: HouseTouchState,
    activeTouchBox: TouchBox | null = null,
    lookOverride: [number, number, number] | null = null,
  ) {
    this.elapsedSec += dt;
    const moving = speed > 0.15;
    const viewX = Math.sin(viewYaw), viewZ = Math.cos(viewYaw);
    const nearWasher = Boolean(touchState && touchState.looksInWasher && touchState.washerMode !== 'off' && floor === 'first' && Math.hypot(x - 1.38, z - 4.82) < 1.45);
    const autoFocus = touchState?.fridgeOpen && touchState.looksInFridge && floor === 'first' ? 'kitchen_fridge' : nearWasher ? 'laundry_washer' : null;
    const talk = this.houseTalk?.person.floor === floor ? this.houseTalk : null;
    const aspect=this.camera.aspect;
    if(talk&&(!this.talkShot||this.talkShot.x!==x||this.talkShot.z!==z||this.talkShot.px!==talk.person.at[0]||this.talkShot.aspect!==aspect)){
      this.talkShot={x,z,aspect,px:talk.person.at[0],view:talkView(talk.person,x,z,aspect,this.houseSchedule)};
    }
    const view=talk?this.talkShot?.view:null;
    const mouth=talk?speech(talk.seconds+=dt,talk.line.text):0;
    const focus = view
      ? {
          floor, ellaX: x, ellaZ: z, lookX: view.look[0], lookY: view.look[1], lookZ: view.look[2],
          camX: view.camera[0], camY: view.camera[1], camZ: view.camera[2],
        }
      : getHouseCameraFocus(focusItemId ?? autoFocus);
    const inFocus = Boolean(focus && focus.floor === floor);
    const sitting = Boolean(touchState?.sittingOnBed && floor === 'upper' && !moving && !inFocus);
    const riding = Boolean(touchState?.ridingScooter && floor === 'first' && !inFocus && !sitting);
    // When camera swings close to a back-facing object, Ella steps cleanly to the side so she never blocks it!
    const drawX = inFocus ? focus!.ellaX : sitting ? 10.22 : x;
    const drawZ = inFocus ? focus!.ellaZ : sitting ? 1.40 : z;
    const drawY = sitting ? 0.21 : y;
    const drawFX = talk ? talk.person.at[0] - x : inFocus ? focus!.lookX - focus!.ellaX : sitting ? -1 : facingX;
    const drawFZ = talk ? talk.person.at[1] - z : inFocus ? focus!.lookZ - focus!.ellaZ : sitting ? 0 : facingZ;
    const jump = this.houseView.fun.jumping && !inFocus ? this.houseView.fun.jumpHeight : 0;
    this.playerGroup.position.set(jump ? SOFA_AT[0] : drawX, drawY + jump, jump ? SOFA_AT[1] : drawZ);
    this.houseView.facing = [facingX, facingZ];
    const turn = Math.atan2(drawFX, drawFZ);
    const left = Math.atan2(Math.sin(turn - this.homeTurn), Math.cos(turn - this.homeTurn));
    this.homeTurn += left * (dt === 0 || (inFocus && !talk) ? 1 : Math.min(1, dt * (talk ? 7 : 13)));
    this.playerGroup.rotation.y = this.homeTurn;
    this.lightsAtHome(dt, drawX, drawY, drawZ, drawFX, drawFZ, floor, activeTouchBox, Boolean(talk) || sitting, inFocus && !talk);
    if (this.ellaHome) {
      this.ellaHome.setCamera(this.camera);
      this.idlePhase = (this.idlePhase + dt * (moving && !inFocus ? speed / (speed > 1.7 ? HOME_STRIDE.run : HOME_STRIDE.walk) : 0.3)) % 1;
      this.ellaHome.group.rotation.z = 0;
      this.ellaHome.group.scale.setScalar(ELLA_SCALE);
      if (moving && this.homeHandTimer > 0 && !riding && this.ellaHome.handActive !== 'scooter') {
        this.homeHandTimer = 0;
        this.ellaHome.cancelHand();
      }
      if (riding) {
        this.homeScooterTravel += speed * dt;
        this.homeHandTarget.set(drawX + drawFX * 0.32, 0.78, drawZ + drawFZ * 0.32);
        if (this.ellaHome.handActive !== 'scooter') this.ellaHome.beginHand('scooter', this.homeHandTarget);
        this.ellaHome.stepHand(dt, this.homeHandTarget, this.homeScooterTravel);
      } else if (this.homeHandTimer > 0 && this.ellaHome.handActive && !talk && !sitting) {
        if (this.ellaHome.handActive === 'scooter') this.ellaHome.cancelHand();
        this.homeHandTimer = Math.max(0, this.homeHandTimer - dt);
        this.ellaHome.stepHand(dt, this.homeHandTarget);
        if (this.homeHandTimer === 0) this.ellaHome.cancelHand();
      } else {
        if (this.ellaHome.handActive) this.ellaHome.cancelHand();
        if (talk) {
          // She faces the person, and looks up at those who stand.
          this.ellaHome.applyLook(talk.line.who === 'ella' ? 'talk' : 'look', 0, talk.person.seat === undefined ? 0.5 : 0.3, this.elapsedSec, dt, talk.line.who === 'ella' ? mouth : 0);
        } else if (sitting) {
          this.ellaHome.applyMove('sit', this.idlePhase, dt);
        } else if (lookOverride) {
          const side = this.toHerSide(lookOverride[0] - drawX, lookOverride[2] - drawZ);
          const height = THREE.MathUtils.clamp((lookOverride[1] - drawY) * 0.45, -0.3, 0.85);
          this.ellaHome.applyLook('look', side, height, this.elapsedSec, dt);
        } else if (inFocus || (!moving && nearestX !== null && nearestZ !== null)) {
          const tx = inFocus ? focus!.lookX : nearestX!;
          const side = this.toHerSide(tx - drawX, (inFocus ? focus!.lookZ : nearestZ!) - drawZ);
          const height = inFocus ? (focusItemId === 'kitchen_fridge' || focusItemId === 'christmas_photo' ? 0.8 : 0.45) : 0;
          this.ellaHome.applyLook(inFocus ? 'talk' : 'look', side, height, this.elapsedSec, dt);
        } else if (!moving) {
          // With nothing else to look at, her eyes go after her sister.
          const { shown, sister } = this.lights.motion;
          const c = Math.cos(this.homeTurn), s = Math.sin(this.homeTurn);
          const dx = sister.x - drawX, dz = sister.z - drawZ;
          const front = dx * s + dz * c;
          const see = shown > 0.9 && sister.mode !== 'hood' && front > -0.15;
          this.ellaHome.applyLook(
            'look',
            see ? THREE.MathUtils.clamp((dx * c - dz * s) * 1.1, -0.8, 0.8) : 0,
            see ? THREE.MathUtils.clamp((sister.y - drawY - 1.12) * 1.2, -0.25, 0.6) : 0,
            this.elapsedSec, dt,
          );
        } else {
          this.ellaHome.applyMove(speed > 1.7 ? 'run' : 'walk', this.idlePhase, dt);
        }
      }
      // Facing the camera she lifts her chin and eyes a little. From behind there is nothing to see.
      this.ellaHome.lookUp(inFocus || sitting || riding || this.homeHandTimer > 0 ? 0 : THREE.MathUtils.clamp((drawFX * viewX + drawFZ * viewZ) * 1.4 - 0.4, 0, 1));
    }
    const camX = inFocus ? focus!.camX : x + viewX * HOME_VIEW.back;
    const camY = inFocus ? focus!.camY : y + HOME_VIEW.up;
    const camZ = inFocus ? focus!.camZ : z + viewZ * HOME_VIEW.back;
    const lookX = inFocus ? focus!.lookX : x;
    const lookY = inFocus ? focus!.lookY : y + HOME_VIEW.aim;
    const lookZ = inFocus ? focus!.lookZ : z;
    this.houseView.updateFridgeMagnets(learnedWords);
    this.houseView.sync(drawX, drawY, drawZ, floor, nearestX, nearestZ, this.elapsedSec, dt, camZ, camX, inFocus ? 0 : viewX, inFocus ? (camZ >= drawZ ? 1 : -1) : viewZ, touchState, activeTouchBox, !inFocus || Boolean(talk), this.onDoorSwing);
    this.houseView.family.sync(floor, dt, drawX, drawZ, talk ? { who: talk.person.who, line: talk.line, mouth } : null, this.camera.position.x, this.camera.position.z);
    // Both floors are drawn at height 0. On the stairs the camera goes along, or it would swoop a whole story.
    if (floor !== this.homeFloor && dt > 0) this.camera.position.y += floor === 'upper' ? -HOUSE_DATA.story : HOUSE_DATA.story;
    this.homeFloor = floor;
    this.camera.position.lerp(this.tmpV.set(camX, camY, camZ), dt === 0 ? 1 : Math.min(1, dt * (talk ? 4.5 : 8)));
    // The look follows like the camera, or the picture would jerk when a talk begins.
    this.homeAim.lerp(this.tmpV.set(lookX, lookY, lookZ), dt === 0 || focusItemId ? 1 : Math.min(1, dt * (talk ? 5 : 14)));
    this.camera.lookAt(this.homeAim);
    this.houseView.cullRoomsByCamera(this.camera);
    this.camera.up.set(0, 1, 0);
    this.houseView.setView(drawX, y, drawZ, camX, camZ, !inFocus || Boolean(talk));
    if (this.dreamMagic.isPassageActive()) {
      this.lights.motion.shown = 1;
      this.dreamMagic.renderPassageFrame(this.pipeline.renderer, this.scene, this.camera, this.lights.group, dt);
    } else {
      this.pipeline.render(dt);
    }
    const st = this.pipeline.stats;
    this.lastDraws = st.draws;
    this.lastTris = st.triangles;
  }

  /** How far to her left or right (-1 to 1) something lies, as she stands now. */
  private toHerSide(dx: number, dz: number) {
    return THREE.MathUtils.clamp((dx * Math.cos(this.homeTurn) - dz * Math.sin(this.homeTurn)) * 0.65, -1, 1);
  }

  /** At home they come when it gets dark (or stay visible right through a dream passage). */
  private lightsAtHome(dt: number, x: number, y: number, z: number, facingX: number, facingZ: number, floor: HouseFloorId, near: TouchBox | null, quiet: boolean, hide: boolean) {
    const evening = this.houseView.getTimeOfDay() === 'evening' || this.dreamMagic.isPassageActive();
    this.lights.sync(dt, evening && (!hide || this.dreamMagic.isPassageActive()), {
      x, y, z, facingX, facingZ, quiet, calm: this.calmMode,
      near: near ? [(near.min[0] + near.max[0]) / 2, near.top, (near.min[1] + near.max[1]) / 2] : null,
      free: (ax, az, bx, bz) => !wallBetween(ax, az, bx, bz, floor),
    });
    this.greet(evening);
  }

  /** In a dream they come in with her, leave before the fight, and are back when it is over or when she wakes. */
  private lightsInDream(dt: number, state: MoState, y: number) {
    // The dream's own clock: it stands still behind the title, and starts again with a new night.
    if (state.time < this.lightsClock) this.lightsArrive = 1.6;
    else this.lightsArrive = Math.max(0, this.lightsArrive - (state.time - this.lightsClock));
    this.lightsClock = state.time;
    const passage = this.dreamMagic.isPassageActive();
    const here = passage || (!this.titleMode && (this.lightsArrive > 0.7 || state.roomCleared || state.phase !== 'playing'));
    if (passage) this.lights.motion.shown = 1;
    this.lights.sync(dt, here, { x: state.px, y, z: state.pz, facingX: state.facingX, facingZ: state.facingZ, calm: this.calmMode, quiet: state.phase === 'woke_lost' }, 1.6);
    this.greet(here);
  }

  private greet(here: boolean) {
    if (here && !this.lightsShown) this.onLightsCome?.();
    this.lightsShown = here;
  }

  /** For checks: where they are and how much of them is there. */
  lightsStats() {
    const { shown, star, sister, settings } = this.lights.motion;
    return { shown, sparks: settings.sparks, radius: settings.sister.ring, star: { ...star }, sister: { ...sister }, triangles: this.lights.triangles };
  }

  setCalm(v: boolean) {
    this.calmMode = v;
  }

  setSideView(v: boolean) {
    this.sideView = v;
  }

  drawHouseMirrorStroke(u0: number, v0: number, u1: number, v1: number) {
    this.houseView.drawMirrorStroke(u0, v0, u1, v1);
  }

  resize(w: number, h: number) {
    this.ellaDream?.setViewportHeight(h);
    this.dreamMagic.resize(w, h);
    this.pipeline.resize(w, h);
  }

  aimFromPointer(clientX: number, clientY: number, px: number, pz: number): [number, number] {
    const ndcX = (clientX / Math.max(1, innerWidth)) * 2 - 1;
    const ndcY = -(clientY / Math.max(1, innerHeight)) * 2 + 1;
    this.raycaster.setFromCamera(new THREE.Vector2(ndcX, ndcY), this.camera);
    const hit = this.raycaster.ray.intersectPlane(this.floorPlane, this.tmpV);
    if (!hit) return [0, -1];
    const dx = hit.x - px;
    const dz = hit.z - pz;
    const l = Math.hypot(dx, dz);
    return l > 0.15 ? [dx / l, dz / l] : [0, -1];
  }

  spawnBurst(x: number, z: number, count: number, heavy: boolean, kind: 'default' | 'water' | 'draw' | 'beat' = 'default') {
    const n = this.calmMode ? Math.max(2, Math.round(count * 0.4)) : count;
    for (let i = 0; i < n; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
      const a = Math.random() * Math.PI * 2;
      const spd = (heavy ? 5.2 : 3.0) * (0.4 + Math.random() * 0.9);
      slot.mesh.visible = true;
      slot.mesh.material =
        kind === 'water'
          ? (i % 2 === 0 ? this.mats.ellaBlue : this.mats.flash)
          : kind === 'draw'
            ? (i % 3 === 0 ? this.mats.telegraphGold : i % 3 === 1 ? this.mats.nose : this.mats.ellaBlue)
            : kind === 'beat'
              ? (i % 2 === 0 ? this.mats.telegraphGold : this.mats.nose)
              : (i % 4 === 0 ? this.mats.telegraphGold : i % 4 === 1 ? this.mats.nose : i % 4 === 2 ? this.mats.ellaBlue : this.mats.flash);
      slot.mesh.position.set(x, 0.58 + Math.random() * 0.36, z);
      slot.mesh.scale.setScalar(heavy ? 1.15 : 0.78);
      slot.vx = Math.cos(a) * spd;
      slot.vz = Math.sin(a) * spd;
      slot.vy = 2.2 + Math.random() * 3.4;
      slot.maxLife = 0.24 + Math.random() * 0.24;
      slot.life = slot.maxLife;
    }
  }

  sync(state: MoState, tuning: MoTuning, dt: number): { minX: number; maxX: number; minZ: number; maxZ: number } {
    const hw = state.roomHalfW;
    const hh = state.roomHalfH;
    const roomKey = `${state.roomStep}:${state.currentRoom}`;
    const isPondRoom = state.currentRoom === 'water_puppet_stage';
    const isMirror = state.currentRoom === 'mirror_stage';
    const isStreet = state.currentRoom === 'lantern_street';
    const isClassroom = state.currentRoom === 'classroom';
    const isMarket = state.currentRoom === 'morning_market';
    const isGiantKitchen = state.currentRoom === 'giant_kitchen';
    const isRiver = state.currentRoom === 'motorbike_river';
    const isNewRoom = roomKey !== this.lastRoomKey;
    if (isNewRoom) {
      this.lastRoomKey = roomKey;
      this.revealTime = 0;
      this.overheadCam.snap();
      this.lacquer?.setRoomSize(hw, hh);
      this.lastPropsKey = '';
      this.lightsArrive = 1.6;
    }

    const propsKey = `${roomKey}:${state.props.length}`;
    if (this.lacquer && propsKey !== this.lastPropsKey) {
      this.lastPropsKey = propsKey;
      this.lacquer.setProps(state.props, isPondRoom);
    }

    this.arenaFloor.scale.set(hw / 11, hh / 7.5, 1);
    this.borderWalls[0].position.set(0, 0.42, -hh - 0.5); this.borderWalls[0].scale.set(hw * 2 + 2, 0.85, 1);
    this.borderWalls[1].position.set(0, 0.42, hh + 0.5); this.borderWalls[1].scale.set(hw * 2 + 2, 0.85, 1);
    this.borderWalls[2].position.set(-hw - 0.5, 0.42, 0); this.borderWalls[2].scale.set(1, 0.85, hh * 2 + 2);
    this.borderWalls[3].position.set(hw + 0.5, 0.42, 0); this.borderWalls[3].scale.set(1, 0.85, hh * 2 + 2);

    // Strictly level-horizon soft-follow OverheadCameraRig:
    // Brought closer for 8-year-old Ella (1.28 m) so she still fills ~1/6 viewport height!
    const shakeMul = this.calmMode || this.shakeMode === 'none' ? 0.0 : this.shakeMode === 'less' ? 0.35 : 1.0;
    this.shakeX += (state.shakeX * shakeMul - this.shakeX) * Math.min(1, 24 * dt);
    this.shakeZ += (state.shakeZ * shakeMul - this.shakeZ) * Math.min(1, 24 * dt);
    const chorusZoom = state.chorusTimer > 0 && shakeMul > 0 ? 0.82 : 1.0;
    if (this.titleMode) {
      // Gentle living moonlit pond vista behind the creeping lacquer "Mơ" title.
      const driftX = Math.sin(this.elapsedSec * 0.16) * 2.2;
      const driftY = 4.6 + Math.sin(this.elapsedSec * 0.12) * 0.28;
      this.camera.position.set(driftX, driftY, 10.6);
      this.camera.lookAt(driftX * 0.35, 0.85, -3.5);
      this.camera.up.set(0, 1, 0);
    } else if (this.sideView) {
      const sideX = state.px + 0.0;
      const sideZ = state.pz + 6.4;
      this.camera.position.set(sideX, 1.55, sideZ);
      this.camera.lookAt(state.px, 0.85, state.pz);
      this.camera.up.set(0, 1, 0);
    } else {
      const isPhone = innerHeight < 500;
      const phoneMul = isPhone ? 0.62 : 1.0;
      this.overheadCam.update(
        dt,
        { x: state.px, z: state.pz, vx: state.pvx, vz: state.pvz, shakeX: this.shakeX, shakeZ: this.shakeZ },
        { minX: -hw, maxX: hw, minZ: -hh, maxZ: hh },
        isPondRoom
          ? { height: 4.9 * chorusZoom * phoneMul, offsetZ: 9.4 * chorusZoom * phoneMul, lookY: isPhone ? 1.15 : 1.48, leadDist: 1.65, boundsPadX: 2.0, boundsPadZ: 2.4 }
          : isMirror
            ? { height: 4.15 * chorusZoom * phoneMul, offsetZ: 9.4 * chorusZoom * phoneMul, lookY: isPhone ? 1.28 : 1.72, leadDist: 1.35, boundsPadX: 1.8, boundsPadZ: 2.0 }
            : isStreet || isClassroom || isMarket || isGiantKitchen || isRiver
            ? { height: (isRiver ? 4.45 : 4.15) * chorusZoom * phoneMul, offsetZ: (isRiver ? 10.2 : 9.8) * chorusZoom * phoneMul, lookY: isPhone ? 1.28 : isClassroom ? 1.78 : isRiver ? 1.5 : isGiantKitchen ? 2.05 : 1.88, leadDist: isRiver ? 2.1 : 1.65, boundsPadX: 2.0, boundsPadZ: 2.4 }
            : { height: 5.8 * chorusZoom * phoneMul, offsetZ: 6.9 * chorusZoom * phoneMul, lookY: 0.16, leadDist: 1.65, boundsPadX: 1.2, boundsPadZ: 1.4 },
      );
    }

    // Measure 8-year-old Ella's height fraction of viewport honestly (~1/6 = 0.167!)
    const pFoot = this.tmpV.set(state.px, 0, state.pz).project(this.camera).y;
    const pHead = this.tmpPos.set(state.px, 1.28, state.pz).project(this.camera).y;
    this.lastHeroFrac = Math.abs(pHead - pFoot) * 0.5;

    // Rubbed-in room arrival (gold first, then lacquer color over 1.25 s!)
    this.elapsedSec += dt;
    this.revealTime = Math.min(1.25, this.revealTime + dt);
    if (this.lacquer) {
      this.lacquer.setPondVisible(isPondRoom);
      this.lacquer.setReveal(this.revealTime / 1.25);
      const amplitude = this.calmMode ? 0.22 : 1;
      this.lacquer.update(this.elapsedSec, this.camera.position.x, this.camera,
        state.lightPulse * amplitude, state.drumPulse * amplitude);
    }
    // Expanding soft ripple rings around Ella's feet on the pond water (1 InstancedMesh draw!).
    let ripCount = 0;
    const moveBoost = Math.hypot(state.pvx, state.pvz) > 0.4 ? 1.55 : 0.72;
    if (isPondRoom) {
      this.tmpQ.identity();
      for (let i = 0; i < 3; i++) {
        this.rippleAges[i] = (this.rippleAges[i] + dt * moveBoost * (state.noticeActive ? 0.5 : 1.0)) % 1.65;
        const u = this.rippleAges[i] / 1.65;
        if (u <= 0.04) continue;
        this.tmpPos.set(state.px, 0.016, state.pz);
        this.tmpScale.setScalar(0.75 + u * 2.15);
        this.tmpMat4.compose(this.tmpPos, this.tmpQ, this.tmpScale);
        this.rippleIM.setMatrixAt(ripCount++, this.tmpMat4);
      }
    }
    this.rippleIM.count = ripCount;
    this.rippleIM.visible = ripCount > 0;
    if (ripCount > 0) this.rippleIM.instanceMatrix.needsUpdate = true;

    // Job 242: damped spring squash & stretch on dash launch, dash/scooter landing & swings (0 steady tilt!).
    const isDashing = state.dashTimer > 0;
    const scooterAir = isRiver && Boolean(state.scooter?.active && state.scooter.jumpY > 0.04);
    const attackNow = state.attackTimer > 0;
    if (isDashing && !this.prevDashing) {
      this.playerSquashY = 1.16;
      this.playerSquashVel = -0.4;
      this.spawnBurst(state.px, state.pz, 6, false, 'water');
    } else if (!isDashing && this.prevDashing) {
      this.playerSquashY = 0.84;
      this.playerSquashVel = 0.8;
      this.spawnBurst(state.px, state.pz, 4, false, 'default');
    }
    if (!scooterAir && this.prevScooterAir) {
      this.playerSquashY = 0.78;
      this.playerSquashVel = 1.4;
      this.spawnBurst(state.px, state.pz, 8, false, 'beat');
    }
    if (attackNow && !this.prevAttackActive) {
      this.playerSquashY = state.comboStep === 2 ? 1.18 : 1.09;
      this.playerSquashVel = -0.6;
    }
    this.prevDashing = isDashing;
    this.prevScooterAir = scooterAir;
    this.prevAttackActive = attackNow;
    const sqForce = (1 - this.playerSquashY) * 140 - this.playerSquashVel * 16;
    this.playerSquashVel += sqForce * dt;
    this.playerSquashY = THREE.MathUtils.clamp(this.playerSquashY + this.playerSquashVel * dt, 0.72, 1.24);
    const sqXZ = this.calmMode ? 1.0 : 1 / Math.sqrt(Math.max(0.5, this.playerSquashY));
    const sqY = this.calmMode ? 1.0 : this.playerSquashY;
    this.playerGroup.scale.set(sqXZ, sqY, sqXZ);

    // Update player with fluid bone-level pose blending (`createPoseBlender`).
    const scJumpY = isRiver && state.scooter?.active ? state.scooter.jumpY : 0;
    const scLean = isRiver && state.scooter?.active ? state.scooter.lean : 0;
    this.playerGroup.position.set(state.px, scJumpY + (isRiver && state.scooter?.active ? 0.12 : 0), state.pz);
    this.playerGroup.rotation.set(0, Math.atan2(state.facingX, state.facingZ), 0);
    if (this.ellaDream) this.ellaDream.group.rotation.z = 0;
    const speed = Math.hypot(state.pvx, state.pvz);
    if (this.ellaDream) {
      this.ellaDream.setCamera(this.camera);
      if (isRiver && state.scooter?.active) {
        this.ellaDream.group.scale.setScalar(ELLA_SCALE);
        this.ellaDream.applyScooter(scLean, speed, scJumpY, dt);
      } else {
        let moveName: Move = 'ready';
        let moveFrac = 0;
        const offerNear = state.enemies.some((e) => e.kind === 'mirror_girl' && e.state === 'offer_hand');
        if (state.phase === 'woke_lost') {
          moveName = 'beaten';
          moveFrac = 0.88;
        } else if (offerNear || state.bossEndingTimer > 0) {
          moveName = 'offer';
          moveFrac = state.bossEndingTimer > 0 ? Math.min(1, 1 - state.bossEndingTimer / Math.max(0.1, tuning.bossEndingBeatSec)) : 0.45;
        } else if (state.playerFlash > 0 && !this.calmMode) {
          moveName = 'hit';
          moveFrac = 1 - Math.min(1, state.playerFlash / 0.18);
        } else if (isDashing) {
          moveName = 'dash';
          moveFrac = 1 - Math.min(1, state.dashTimer / Math.max(0.05, tuning.dashDuration));
        } else if (state.lastCatchTimer > 0) {
          moveName = 'catch';
          moveFrac = 1 - Math.min(1, state.lastCatchTimer / 0.34);
        } else if (state.chargeTime > 0.08) {
          moveName = 'charge';
          moveFrac = Math.min(1, state.chargeTime / Math.max(0.1, tuning.chargeTimeSec));
        } else if (state.chorusTimer > 0) {
          moveName = state.chorusWeapon === 'hat' ? 'throw' : 'spin';
          moveFrac = ((state.chorusDuration - state.chorusTimer) * 2.0) % 1;
        } else if (state.attackTimer > 0) {
          if (state.hatOut && state.weapon === 'hat') {
            moveName = 'throw';
            moveFrac = 1 - Math.min(1, state.attackTimer / 0.25);
          } else {
            const swingIdx = (state.comboStep + 2) % 3;
            moveName = swingIdx === 0 ? 'left' : swingIdx === 1 ? 'right' : 'spin';
            const dur = tuning.staffSwingDuration * (swingIdx === 2 ? 1.25 : 1.0);
            moveFrac = 1 - Math.min(1, state.attackTimer / Math.max(0.05, dur));
          }
        } else if (speed > 0.35) {
          this.runPhase = (this.runPhase + dt * (speed / 3.4)) % 1;
          moveName = 'run';
          moveFrac = this.runPhase;
        } else {
          this.idlePhase = (this.idlePhase + dt * (state.noticeActive ? 0.24 : 0.48)) % 1;
          moveName = 'ready';
          moveFrac = this.idlePhase;
        }
        this.ellaDream.group.scale.setScalar(ELLA_SCALE);
        this.ellaDream.applyMove(moveName, moveFrac, dt, state.songBeat);
        // A small nod on authored accents without sliding the planted feet.
        if (moveName === 'ready') {
          this.ellaDream.actor.bones.head.rotation.x += state.motionPulse * (this.calmMode ? 0.012 : 0.057);
        }
        // Apply the same gentle `lookUp` in Levels 1-5 when Ella faces the elevated camera.
        if (moveName !== 'beaten') {
          this.ellaDream.lookUp(THREE.MathUtils.clamp(state.facingZ * 1.4 - 0.35, 0, 1));
        }
      }

      // Swing ribbon slash (pink for hat/combo finisher, blue for staff).
      this.shadowSlashMesh.visible = state.attackTimer > 0 && !this.calmMode;
      if (this.shadowSlashMesh.visible) {
        const frac = 1 - Math.min(1, state.attackTimer / Math.max(0.05, tuning.staffSwingDuration));
        this.shadowSlashMesh.material = state.comboStep === 0 ? this.mats.nose : this.mats.ellaBlue;
        this.shadowSlashMesh.rotation.z = frac * 0.6;
        this.shadowSlashMesh.scale.setScalar(state.comboStep === 0 ? 1.25 : 1.0);
      }
    } else {
      this.playerBody.material = state.playerFlash > 0 && !this.calmMode ? this.mats.flash : this.mats.player;
      this.playerHat.visible = !state.hatOut;
      this.playerStaff.visible = state.weapon === 'staff' || state.attackTimer > 0;
    }

    // Ground beat pulse ring (stays planted on the road even when Ella bunny-hops on her scooter!).
    const bp = this.calmMode ? state.beatPulse * 0.35 : state.beatPulse;
    this.beatRing.visible = !state.roomCleared;
    this.beatRing.scale.setScalar(0.88 + (1 - state.beatPulse) * (state.noticeActive ? 0.65 : 0.42));
    this.beatRing.position.y = (state.noticeActive ? 0.045 : 0.028) - (isRiver && state.scooter?.active ? state.scooter.jumpY + 0.12 : 0);
    this.beatRing.material = state.noticeActive ? this.mats.ellaBlue : bp > 0.35 ? this.mats.telegraphGold : this.mats.ellaBlue;

    // Weapon drawn out of light (gold leading line + pink/blue leaf fill).
    const drawing = state.weaponDrawTimer > 0 && !this.calmMode;
    this.drawArc.visible = drawing;
    this.drawFill.visible = drawing;
    if (drawing) {
      const u = 1 - Math.min(1, state.weaponDrawTimer / 0.32);
      this.drawArc.rotation.z = u * Math.PI * 1.4;
      this.drawArc.scale.setScalar(0.55 + u * 0.72);
      this.drawFill.rotation.z = u * Math.PI * 1.2;
      this.drawFill.scale.setScalar(0.45 + u * 0.68);
      this.drawFill.material = state.weapon === 'hat' ? this.mats.nose : this.mats.ellaBlue;
    }

    // Playable 4 s chorus whirlwind ring — joyful grand celebration with petal fountain & counter-rotating beat ring!
    this.chorusRing.visible = state.chorusTimer > 0 && !this.calmMode;
    if (this.chorusRing.visible) {
      this.chorusRing.rotation.z = this.elapsedSec * 10.5;
      this.chorusRing.material = state.chorusWeapon === 'hat' ? this.mats.nose : this.mats.ellaBlue;
      this.chorusRing.scale.setScalar(0.95 + state.beatPulse * 0.34);
      this.beatRing.scale.setScalar(1.22 + Math.sin(this.elapsedSec * 9.0) * 0.22);
      this.beatRing.material = this.mats.telegraphGold;
      this.chorusPetalTimer -= dt;
      if (this.chorusPetalTimer <= 0) {
        this.chorusPetalTimer = 0.16;
        this.spawnBurst(state.px, state.pz, 9, true, 'beat');
      }
      this.keyLight.intensity = (this.lacquerMode ? 1.92 : 1.35) * (1.16 + state.beatPulse * 0.12);
    } else if (!this.houseMode) {
      this.chorusPetalTimer = 0;
      this.keyLight.intensity = this.lacquerMode ? 1.92 : 1.35;
    }

    // Thin gold *Để ý* sight lines to announced blows, swarm leader & weak spot (1 InstancedMesh draw!).
    let nlIdx = 0;
    const showNotice = state.noticeActive || state.noticeReadyHitTimer > 0;
    let weakEnemyPos: { x: number; z: number } | null = null;
    if (showNotice) {
      const targets: Array<{ x: number; z: number }> = [];
      for (const e of state.enemies) {
        if (e.telegraph) targets.push({ x: e.telegraph.x, z: e.telegraph.z });
        else if (e.id === state.noticeLeaderId || e.id === state.noticeWeakTargetId) targets.push({ x: e.x, z: e.z });
        if (e.id === state.noticeWeakTargetId) weakEnemyPos = { x: e.x, z: e.z };
      }
      for (const tg of targets) {
        if (nlIdx >= MAX_NOTICE_LINES) break;
        const dx = tg.x - state.px;
        const dz = tg.z - state.pz;
        const len = Math.hypot(dx, dz);
        if (len < 0.2) continue;
        this.tmpPos.set((state.px + tg.x) * 0.5, 0.58, (state.pz + tg.z) * 0.5);
        this.tmpEuler.set(0, -Math.atan2(dz, dx), 0);
        this.tmpQ.setFromEuler(this.tmpEuler);
        this.tmpScale.set(len, 1, 1);
        this.tmpMat4.compose(this.tmpPos, this.tmpQ, this.tmpScale);
        this.noticeLinesIM.setMatrixAt(nlIdx++, this.tmpMat4);
      }
    }
    this.noticeLinesIM.count = nlIdx;
    this.noticeLinesIM.visible = nlIdx > 0;
    if (nlIdx > 0) this.noticeLinesIM.instanceMatrix.needsUpdate = true;
    this.weakDiamond.visible = Boolean(weakEnemyPos);
    if (weakEnemyPos) {
      this.weakDiamond.position.set(weakEnemyPos.x, 1.9 + Math.sin(this.elapsedSec * 5) * 0.1, weakEnemyPos.z);
      this.weakDiamond.rotation.y = this.elapsedSec * 3.0;
    }

    this.playerChargeRing.visible = state.chargeTime > 0.08;
    if (this.playerChargeRing.visible) {
      const c = Math.min(1, state.chargeTime / Math.max(0.1, tuning.chargeTimeSec));
      this.playerChargeRing.scale.setScalar(0.8 + c * 2.4);
    }
    this.playerShellRing.visible = state.shellReady;

    // Update obstacles + floating gold-ringed water fire hazards
    let fireIdx = 0;
    for (let i = 0; i < MAX_OBSTACLES; i++) {
      const o = state.obstacles[i];
      const m = this.obstacleMeshes[i];
      if (!o || (o.kind === 'awning' && o.fallen)) {
        m.visible = false;
        continue;
      }
      if (o.kind === 'fire' && this.lacquerMode && fireIdx < this.fireHazardRigs.length) {
        m.visible = false;
        const fg = this.fireHazardRigs[fireIdx++];
        fg.visible = true;
        fg.position.set(o.x, 0.01, o.z);
        fg.scale.set(o.hw, 1, o.hh);
        const flick = 0.88 + Math.sin(this.elapsedSec * 7.5 + fireIdx * 1.9) * 0.14 + Math.cos(this.elapsedSec * 12.1 + fireIdx) * 0.07;
        fg.children[3].scale.set(1.0, flick, 1.0);
        fg.children[4].scale.set(0.55, 0.68 * flick, 0.55);
        fg.children[1].scale.setScalar(0.94 + Math.sin(this.elapsedSec * 2.2 + fireIdx) * 0.06);
        continue;
      }
      // Hide duplicate box mesh when lacquer env already renders interactive awnings or breathing steam!
      if (this.lacquerMode && ((o.kind === 'block' && state.props.length > 0) || (isMarket && o.kind === 'awning') || (isGiantKitchen && o.kind === 'steam'))) {
        m.visible = false;
        continue;
      }
      m.visible = true;
      if (o.kind === 'steam') {
        m.material = this.mats.telegraphFill;
        m.position.set(o.x, 0.25, o.z);
        m.scale.set(o.hw * 2, 0.5, o.hh * 2);
      } else if (o.kind === 'fire') {
        m.material = this.mats.telegraphDanger;
        m.position.set(o.x, 0.14, o.z);
        m.scale.set(o.hw * 2, 0.28, o.hh * 2);
      } else if (o.kind === 'awning') {
        m.material = this.mats.telegraphGold;
        m.position.set(o.x, 2.2, o.z);
        m.scale.set(o.hw * 2, 0.22, o.hh * 2);
      } else {
        m.material = this.mats.obstacle;
        const h = o.kind === 'desk' ? 0.92 : 1.3;
        m.position.set(o.x, h * 0.5, o.z);
        m.scale.set(o.hw * 2, h, o.hh * 2);
      }
    }
    for (let i = fireIdx; i < this.fireHazardRigs.length; i++) this.fireHazardRigs[i].visible = false;

    // Pickups (gentle floating gold bead off the main path)
    for (let i = 0; i < MAX_PICKUPS; i++) {
      const pk = state.pickups[i];
      const m = this.pickupMeshes[i];
      if (!pk || pk.collected) {
        m.visible = false;
        continue;
      }
      m.visible = true;
      m.position.set(pk.x, 0.55 + Math.sin(this.elapsedSec * 2.8 + i) * 0.12, pk.z);
      m.rotation.y = this.elapsedSec * 1.4;
    }

    // Motorbike lanes (hidden when MotorbikeRiverEnv draws real parting bikes!)
    for (let i = 0; i < MAX_LANES; i++) {
      const l = state.lanes[i];
      const m = this.laneMeshes[i];
      if (!l || isRiver) { m.visible = false; continue; }
      m.visible = true;
      m.position.set(l.x, 0.35, l.z);
      m.scale.set(l.halfLen * 2, 0.7, l.halfWidth * 2);
    }

    // Tall Tale decoys
    for (let i = 0; i < MAX_DECOYS; i++) {
      const d = state.decoys[i];
      const m = this.decoyMeshes[i];
      if (!d) { m.visible = false; continue; }
      m.visible = true;
      m.position.set(d.x, 0.72, d.z);
    }

    // Crayon lines
    for (let i = 0; i < MAX_CRAYONS; i++) {
      const cl = state.crayonLines[i];
      const m = this.crayonMeshes[i];
      if (!cl) { m.visible = false; continue; }
      const dx = cl.x2 - cl.x1;
      const dz = cl.z2 - cl.z1;
      m.visible = true;
      m.material = this.crayonMats[cl.colorIndex];
      m.position.set((cl.x1 + cl.x2) * 0.5, 0.048, (cl.z1 + cl.z2) * 0.5);
      m.rotation.set(-Math.PI / 2, 0, -Math.atan2(dz, dx));
      m.scale.set(Math.max(0.2, Math.hypot(dx, dz)), 1, 1);
    }

    // ---- Enemies: 10 Whispers (1 InstancedMesh draw!), Roll Call, Perfect Score, Mirror Girl ----
    let wCount = 0;
    let rcCount = 0;
    let psCount = 0;
    let hpCount = 0;
    let hasMirror = false;
    const vw = Math.max(1, innerWidth);
    const vh = Math.max(1, innerHeight);
    if (this.whisperFlock) this.whisperFlock.setTime(this.elapsedSec);

    for (let i = 0; i < MAX_ENEMIES; i++) {
      const e = state.enemies[i];
      const aux = this.enemyAux[i];
      const tgRig = this.telegraphRigs[i];
      const edgeDot = this.edgeDots[i];
      if (!e) {
        aux.hpRoot.visible = false;
        tgRig.group.visible = false;
        aux.prevState = 'none';
        if (edgeDot) edgeDot.style.display = 'none';
        continue;
      }
      if (e.state === 'windup' && aux.prevState !== 'windup' && e.telegraph) {
        this.onTelegraphStart?.(e.telegraph.heavy);
      }
      aux.prevState = e.state;

      let arcY = 0;
      if (e.arcTimer && e.arcTimer > 0 && e.arcDur) {
        const u = 1 - Math.min(1, e.arcTimer / e.arcDur);
        arcY = 4 * (e.arcHeight ?? 2.4) * u * (1 - u);
      }
      const prevArc = this.enemyPrevArc.get(e.id) ?? 0;
      if (prevArc > 0.25 && arcY <= 0.04) {
        this.enemyLandingSquash.set(e.id, 1.0);
        this.spawnBurst(e.x, e.z, 6, false, 'default');
      }
      this.enemyPrevArc.set(e.id, arcY);
      const lSq = Math.max(0, (this.enemyLandingSquash.get(e.id) ?? 0) - dt * 4.5);
      if (lSq > 0) this.enemyLandingSquash.set(e.id, lSq);
      else this.enemyLandingSquash.delete(e.id);

      const eYaw = Math.atan2(e.facingX, e.facingZ);
      const windup = e.state === 'windup';
      const hitRecoil = e.hitFlash > 0;
      const moveSpd = Math.hypot(e.vx, e.vz);
      const walkBob = Math.min(1, moveSpd / 2.2);
      const calmMul = this.calmMode ? 0.25 : 1.0;

      // Volume-preserving squash/stretch: recoil squash on hit, anticipation coil on windup, spring on land!
      const recoilY = hitRecoil ? 0.78 : windup ? 0.88 : 1 - lSq * 0.24;
      const recoilXZ = 1 / Math.sqrt(Math.max(0.5, recoilY));

      if (e.kind === 'whisper' && this.whisperFlock && wCount < MAX_WHISPERS) {
        const baseSc = 1.78;
        const jiggle = windup ? Math.sin(this.elapsedSec * 28 + e.id * 3) * 0.14 * calmMul : 0;
        const bob = Math.sin(this.elapsedSec * (5.2 + walkBob * 3.0) + e.id) * 0.11;
        const tilt = Math.sin(this.elapsedSec * 6.4 + e.id) * 0.12 * walkBob;
        this.tmpPos.set(e.x, 0.72 + arcY + bob, e.z);
        this.tmpEuler.set(windup ? -0.34 : 0.1 * walkBob, eYaw + jiggle, tilt);
        this.tmpQ.setFromEuler(this.tmpEuler);
        this.tmpScale.set(baseSc * recoilXZ, baseSc * recoilY, baseSc * recoilXZ);
        this.tmpMat4.compose(this.tmpPos, this.tmpQ, this.tmpScale);
        this.whisperFlock.mesh.setMatrixAt(wCount++, this.tmpMat4);
        aux.hpRoot.position.set(e.x, 1.38 + arcY, e.z);
      } else if (e.kind === 'roll_call' && rcCount < MAX_ROLL_CALLS) {
        const m = this.rollCallPool[rcCount++];
        m.visible = true;
        const waddle = Math.sin(this.elapsedSec * 7.5 + e.id) * 0.13 * walkBob * calmMul;
        const hop = Math.abs(Math.sin(this.elapsedSec * 7.5 + e.id)) * 0.08 * walkBob;
        m.position.set(e.x, arcY + hop, e.z);
        m.rotation.set(windup ? -0.26 : hitRecoil ? -0.18 : 0.04 * walkBob, eYaw, waddle);
        m.scale.set(1.02 * recoilXZ, 1.02 * recoilY, 1.02 * recoilXZ);
        aux.hpRoot.position.set(e.x, 1.98 + arcY, e.z);
      } else if (e.kind === 'perfect_score' && psCount < MAX_SCORES) {
        const m = this.scorePool[psCount++];
        m.visible = true;
        const stompHover = windup ? 0.68 + Math.sin(this.elapsedSec * 16 + e.id) * 0.08 * calmMul : Math.abs(Math.sin(this.elapsedSec * 4.2 + e.id)) * 0.14 * walkBob;
        const rock = windup ? Math.sin(this.elapsedSec * 12 + e.id) * 0.12 * calmMul : Math.sin(this.elapsedSec * 4.2 + e.id) * 0.08 * walkBob;
        m.position.set(e.x, stompHover + arcY, e.z);
        m.rotation.set(windup ? -0.12 : 0, eYaw, rock);
        m.scale.set(1.22 * recoilXZ, 1.22 * recoilY, 1.22 * recoilXZ);
        aux.hpRoot.position.set(e.x, 2.15 + arcY + stompHover * 0.4, e.z);
      } else if (e.kind === 'mirror_girl') {
        hasMirror = true;
        this.mirrorGirl.group.visible = true;
        this.mirrorGirl.group.position.set(e.x, arcY, e.z);
        this.mirrorGirl.group.rotation.y = eYaw;
        const hpLost = Math.max(0, 1 - e.hp / Math.max(1, e.maxHp));
        if (this.lastMirrorHp > 0 && e.hp < this.lastMirrorHp) {
          this.mirrorEnv.spawnHitFlakes(e.x, e.z, 14);
        }
        this.lastMirrorHp = e.hp;
        this.mirrorGirl.setCamera(this.camera);
        this.mirrorGirl.sync({
          flakeAmount: hpLost,
          offerHand: e.state === 'offer_hand',
          windup,
          hitFlash: hitRecoil,
          moving: moveSpd > 0.25,
          elapsed: this.elapsedSec,
          dt,
        });
        aux.hpRoot.position.set(e.x, 1.55 + arcY, e.z);
      }

      // Thin crisp lacquer HP stroke (hidden until first hit, batched across all enemies!).
      if (e.state !== 'offer_hand' && e.hp < e.maxHp && hpCount < MAX_ENEMIES) {
        const hpFrac = Math.max(0.02, e.hp / Math.max(1, e.maxHp));
        this.tmpQ.copy(this.camera.quaternion);
        this.tmpScale.set(1, 1, 1);
        this.tmpMat4.compose(aux.hpRoot.position, this.tmpQ, this.tmpScale);
        this.hpBgIM.setMatrixAt(hpCount, this.tmpMat4);
        this.tmpV.set(-(1 - hpFrac) * 0.43, 0, 0.012).applyQuaternion(this.camera.quaternion).add(aux.hpRoot.position);
        this.tmpScale.set(hpFrac, 1, 1);
        this.tmpMat4.compose(this.tmpV, this.tmpQ, this.tmpScale);
        this.hpFillIM.setMatrixAt(hpCount, this.tmpMat4);
        hpCount++;
      }

      // Off-screen gold edge marker
      if (edgeDot) {
        const proj = this.overheadCam.projectToEdge(e.x, 0.8, e.z, vw, vh, 24);
        if (proj.onScreen) {
          edgeDot.style.display = 'none';
        } else {
          edgeDot.style.display = 'block';
          edgeDot.style.left = `${proj.x - 5}px`;
          edgeDot.style.top = `${proj.y - 6}px`;
          edgeDot.style.transform = `rotate(${proj.angle.toFixed(3)}rad)`;
        }
      }

      // Telegraph floor indicator — pulsing gold edge snaps to bright cream flash in final 28% ("NOW dodge!")
      const tg = e.telegraph;
      if (!tg) {
        tgRig.group.visible = false;
      } else {
        const frac = Math.min(1, tg.elapsed / Math.max(0.05, tg.duration));
        const imminent = frac > 0.72 && !this.calmMode;
        const edgeMat = imminent ? this.mats.flash : this.mats.telegraphGold;
        const rimPulse = 1 + (this.calmMode ? 0 : Math.sin(frac * Math.PI * (imminent ? 8 : 3)) * 0.06);
        const easedFrac = 1 - (1 - frac) * (1 - frac);
        tgRig.group.visible = true;
        tgRig.group.position.set(tg.x, 0, tg.z);
        tgRig.group.rotation.y = Math.atan2(tg.dirX, tg.dirZ);
        tgRig.fill.visible = tgRig.ring.visible = tgRig.arcFill.visible = tgRig.arcEdge.visible = false;
        tgRig.crossA.visible = tgRig.crossB.visible = tgRig.line.visible = tgRig.lineBorder.visible = false;
        if (tg.kind === 'circle') {
          tgRig.ring.visible = tgRig.fill.visible = true;
          tgRig.ring.material = edgeMat;
          tgRig.ring.scale.setScalar(tg.radius * rimPulse);
          tgRig.fill.scale.setScalar(tg.radius * (0.22 + 0.78 * easedFrac));
        } else if (tg.kind === 'arc') {
          tgRig.arcEdge.visible = tgRig.arcFill.visible = true;
          tgRig.arcEdge.material = edgeMat;
          tgRig.arcEdge.scale.setScalar(tg.radius * rimPulse);
          tgRig.arcFill.scale.setScalar(tg.radius * (0.22 + 0.78 * easedFrac));
        } else if (tg.kind === 'grid') {
          tgRig.crossA.visible = tgRig.crossB.visible = true;
          tgRig.crossB.material = edgeMat;
          tgRig.crossA.scale.set(tg.length * 2, 1, 2.15 * (0.28 + 0.72 * easedFrac));
          tgRig.crossB.scale.set(2.15 * (0.28 + 0.72 * easedFrac) * rimPulse, 1, tg.length * 2);
        } else {
          // Vermilion center fill bordered by crisp gold->cream flash outer edge!
          tgRig.line.visible = tgRig.lineBorder.visible = true;
          tgRig.lineBorder.material = edgeMat;
          tgRig.lineBorder.position.set(0, 0.025, tg.length * 0.5);
          tgRig.lineBorder.scale.set((tg.radius * 2 + 0.28) * rimPulse, tg.length + 0.18, 1);
          tgRig.line.position.set(0, 0.038, tg.length * 0.5 * easedFrac);
          tgRig.line.scale.set(tg.radius * 1.92, tg.length * easedFrac, 1);
        }
      }
    }
    this.hpBgIM.count = hpCount;
    this.hpBgIM.visible = hpCount > 0;
    this.hpFillIM.count = hpCount;
    this.hpFillIM.visible = hpCount > 0;
    if (hpCount > 0) {
      this.hpBgIM.instanceMatrix.needsUpdate = true;
      this.hpFillIM.instanceMatrix.needsUpdate = true;
    }
    if (this.whisperFlock) {
      this.whisperFlock.mesh.count = wCount;
      this.whisperFlock.mesh.visible = wCount > 0;
      this.whisperFlock.mesh.instanceMatrix.needsUpdate = true;
    }
    // Tight contact shadow + subtle expanding ripple ring right beneath every enemy's body + persistent weak-spot diamonds!
    let reflCount = 0;
    let weakCount = 0;
    for (const e of state.enemies) {
      if ((isPondRoom || isMirror) && reflCount < MAX_ENEMIES) {
        const sc = e.kind === 'perfect_score' ? 1.25 : e.kind === 'roll_call' ? 0.92 : e.kind === 'mirror_girl' ? 0.85 : 0.48;
        this.tmpEuler.set(-Math.PI / 2, 0, 0);
        this.tmpQ.setFromEuler(this.tmpEuler);
        // Tight contact directly below the paper body (no drifting gray oval off to the front!)
        this.tmpPos.set(e.x, 0.011, e.z);
        this.tmpScale.set(sc * 0.62, sc * 0.54, 1);
        this.tmpMat4.compose(this.tmpPos, this.tmpQ, this.tmpScale);
        this.enemyReflIM.setMatrixAt(reflCount, this.tmpMat4);

        const rPulse = ((this.elapsedSec * 0.7 + e.id * 0.37) % 1);
        this.tmpPos.set(e.x, 0.015, e.z);
        this.tmpScale.setScalar(sc * (0.78 + rPulse * 0.38));
        this.tmpMat4.compose(this.tmpPos, this.tmpQ, this.tmpScale);
        this.enemyRippleIM.setMatrixAt(reflCount, this.tmpMat4);
        reflCount++;
      }
      if (e.noticed && (e.weakCooldown ?? 0) <= 0 && e.state !== 'offer_hand' && e.id !== state.noticeWeakTargetId && weakCount < MAX_ENEMIES) {
        const wy = e.kind === 'mirror_girl' ? 2.15 : e.kind === 'perfect_score' ? 1.92 : e.kind === 'roll_call' ? 1.76 : 1.18;
        this.tmpPos.set(e.x, wy + Math.sin(this.elapsedSec * 5.0 + e.id) * 0.07, e.z);
        this.tmpEuler.set(0, this.elapsedSec * 3.0 + e.id, 0);
        this.tmpQ.setFromEuler(this.tmpEuler);
        this.tmpScale.setScalar(1.0);
        this.tmpMat4.compose(this.tmpPos, this.tmpQ, this.tmpScale);
        this.weakMarkIM.setMatrixAt(weakCount++, this.tmpMat4);
      }
    }
    this.enemyReflIM.count = reflCount;
    this.enemyReflIM.visible = reflCount > 0;
    this.enemyReflIM.instanceMatrix.needsUpdate = true;
    this.enemyRippleIM.count = reflCount;
    this.enemyRippleIM.visible = reflCount > 0;
    this.enemyRippleIM.instanceMatrix.needsUpdate = true;
    this.weakMarkIM.count = weakCount;
    this.weakMarkIM.visible = weakCount > 0;
    this.weakMarkIM.instanceMatrix.needsUpdate = true;
    for (let i = rcCount; i < MAX_ROLL_CALLS; i++) this.rollCallPool[i].visible = false;
    for (let i = psCount; i < MAX_SCORES; i++) this.scorePool[i].visible = false;
    if (!hasMirror) { this.mirrorGirl.group.visible = false; this.lastMirrorHp = -1; }

    for (let i = 0; i < MAX_PROJS; i++) {
      const p = state.projectiles[i];
      const m = this.projMeshes[i];
      if (!p) { m.visible = false; continue; }
      m.visible = true;
      m.position.set(p.x, p.kind === 'wave' ? 0.2 : 0.95, p.z);
      m.scale.set(p.radius * 1.4, p.kind === 'wave' ? 0.65 : 1.0, p.radius * 1.4);
      m.rotation.y += dt * 12;
      m.material = p.owner === 'enemy' ? this.mats.mirror : p.empowered || p.kind === 'wave' ? this.mats.ellaBlue : this.mats.nose;
    }

    for (const slot of this.particles) {
      if (slot.life <= 0) continue;
      slot.life -= dt;
      if (slot.life <= 0) { slot.mesh.visible = false; continue; }
      slot.mesh.position.x += slot.vx * dt;
      slot.mesh.position.y = Math.max(0.08, slot.mesh.position.y + slot.vy * dt);
      slot.mesh.position.z += slot.vz * dt;
      slot.mesh.rotation.x += dt * 7;
      slot.mesh.rotation.y += dt * 9;
      slot.vy -= 14 * dt;
      slot.mesh.scale.setScalar((slot.life / slot.maxLife) * 1.1);
    }

    this.street.setVisible(isStreet);
    this.classroom.setVisible(isClassroom);
    this.market.setVisible(isMarket);
    this.giantKitchen.setVisible(isGiantKitchen);
    this.mirrorEnv.setVisible(isMirror);
    this.river.setVisible(isRiver);
    if (this.lacquer) this.lacquer.group.visible = !isStreet && !isClassroom && !isMarket && !isGiantKitchen && !isMirror && !isRiver;
    if (isMirror) {
      const mirrorEnemy = state.enemies.find((e) => e.kind === 'mirror_girl');
      const mPhase = mirrorEnemy?.state === 'offer_hand' ? 3 : (mirrorEnemy?.phase ?? 1);
      if (this.scene.background instanceof THREE.Color) this.scene.background.setHex(0x1f2236);
      this.rimLight.color.setHex(0xffdf96);
      this.rimLight.intensity = 1.52;
      this.mirrorEnv.sync(dt, mPhase, this.calmMode, state.px);
    } else if (isMarket) {
      if (this.scene.background instanceof THREE.Color) this.scene.background.setHex(0x181a30);
      this.rimLight.color.setHex(0xffca78);
      this.rimLight.intensity = 1.62;
      this.keyLight.color.setHex(0xffe2b4);
      this.hemiLight.color.setHex(0xcbd4f0);
      if (this.scene.fog) this.scene.fog.color.setHex(0x1e1f36);
      if (state.chorusTimer > 0) this.market.triggerAwningDrop(state.px, state.pz);
      this.market.sync(dt, state.obstacles);
    } else if (isGiantKitchen) {
      if (this.scene.background instanceof THREE.Color) this.scene.background.setHex(0x241e19);
      this.rimLight.color.setHex(0xffdca0);
      this.rimLight.intensity = 1.58;
      this.keyLight.color.setHex(0xffe8c4);
      this.hemiLight.color.setHex(0xa8c0d8);
      if (this.scene.fog) this.scene.fog.color.setHex(0x241e19);
      this.giantKitchen.sync(dt, state.obstacles, state.time);
    } else if (isStreet) {
      if (this.scene.background instanceof THREE.Color) this.scene.background.setHex(0x0e1120);
      this.rimLight.color.setHex(0xffd896);
      this.rimLight.intensity = 1.48;
      if (state.attackTimer > 0.14 || state.dashTimer > 0.08 || state.chorusTimer > 0) {
        this.street.gust(state.px, state.pz, state.chorusTimer > 0 ? 4.5 : 2.2);
      }
      this.street.sync(dt, state.traps ?? [], this.calmMode, state.lightPulse);
    } else if (isClassroom) {
      if (this.scene.background instanceof THREE.Color) this.scene.background.setHex(0x1c2f4c);
      this.rimLight.color.setHex(0xc8e4ff);
      this.rimLight.intensity = 1.42;
      if (state.shakeMag > 0.08 || state.chorusTimer > 0) {
        this.classroom.triggerFoldWave(state.px, state.pz, state.chorusTimer > 0 ? 1.25 : 0.9);
      } else {
        for (const e of state.enemies) {
          if (e.kind === 'perfect_score' && e.state === 'recover' && e.stateTimer > 0.4) {
            this.classroom.triggerFoldWave(e.x, e.z, 1.3);
            break;
          }
        }
      }
      this.classroom.sync(dt, this.calmMode, state.px, state.pz, state.dashTimer > 0);
    } else if (isRiver) {
      if (this.scene.background instanceof THREE.Color) this.scene.background.setHex(this.river.grayMode ? 0x2a2d32 : 0x1c2438);
      // Warm golden rim on Ella straight from the oncoming motorbike headlights (0 shader recompiles!)
      this.rimLight.color.setHex(0xffd27a);
      this.rimLight.intensity = 1.62;
      this.river.sync(dt, state.px, state.pz, state.scooter, state.riverBikes ?? []);
    } else if (!this.houseMode && this.scene.background instanceof THREE.Color) {
      this.rimLight.color.setHex(this.lacquerMode ? 0xbedaff : 0xffe0aa);
      this.rimLight.intensity = this.lacquerMode ? 1.28 : 0.9;
      this.scene.background.setHex(this.lacquerMode ? 0x0a0605 : 0x1f2226);
    }
    const mood = state.mood;
    if (mood?.background && this.scene.background instanceof THREE.Color) this.scene.background.set(mood.background);
    if (mood?.rim) this.rimLight.color.set(mood.rim);
    if (mood?.key) this.keyLight.color.set(mood.key);
    else this.keyLight.color.setHex(this.lacquerMode ? 0xfff0cc : 0xffffff);
    if (mood?.ambient) this.hemiLight.color.set(mood.ambient);
    else this.hemiLight.color.setHex(this.lacquerMode ? 0xfcf2dc : 0xf3f4f6);
    if (this.scene.fog) {
      if (mood?.fog) this.scene.fog.color.set(mood.fog);
      else this.scene.fog.color.setHex(this.lacquerMode ? 0x0a0605 : 0x1f2226);
    }
    this.dreamMagic.setVisible(!this.titleMode && !this.houseMode);
    if (!this.titleMode && !this.houseMode) {
      this.dreamMagic.updateDream(dt, `${state.roomStep}:${state.currentRoom}`, state.roomHalfW, state.roomHalfH, state.enemies);
    }
    this.lightsInDream(dt, state, this.playerGroup.position.y);
    if (this.dreamMagic.isPassageActive()) {
      this.lights.motion.shown = 1;
      this.dreamMagic.renderPassageFrame(this.pipeline.renderer, this.scene, this.camera, this.lights.group, dt);
    } else {
      this.pipeline.render(dt);
    }
    const st = this.pipeline.stats;
    this.lastDraws = st.draws;
    this.lastTris = st.triangles;

    return this.overheadCam.getVisibleBounds(0.6);
  }

  beginDreamPassage(direction: 'toDream' | 'toHouse', originWorld: readonly [number, number, number], onFlip: () => void) {
    this.dreamMagic.beginPassage(direction, originWorld, onFlip);
  }

  setPassageProgressForTest(p: number) {
    this.dreamMagic.setPassageProgressForTest(p);
  }

  spawnPaperBoatForTest(x: number, z: number) {
    this.dreamMagic.spawnPaperBoat(x, z, Math.random() * 10);
  }

  dreamMagicStats() {
    return this.dreamMagic.stats();
  }

  setRevealForTest(t01: number, roomKey?: string) {
    if (roomKey !== undefined) this.lastRoomKey = roomKey;
    this.revealTime = t01 * 1.25;
    this.lacquer?.setReveal(t01);
  }

  stats(): RenderStats {
    const snap = this.pipeline.perf.snapshot();
    return {
      backend: this.pipeline.isWebGPU ? 'WebGPU' : 'WebGL2',
      draws: this.lastDraws,
      triangles: this.lastTris,
      materials: this.materialCount,
      compiledAfterStart: Math.max(0, snap.pipelines - this.warmPipelines),
      ready: this.ready,
      heroScreenFrac: this.lastHeroFrac,
    };
  }

  triggerDeskFold(x: number, z: number, strength = 1.25) {
    this.classroom.triggerFoldWave(x, z, strength);
  }

  triggerAwningDrop(x: number, z: number) {
    this.market.triggerAwningDrop(x, z);
  }

  ellaStats() {
    return {
      dream: this.ellaDream ? { tris: this.ellaDream.triangles, inkTris: this.ellaDream.outlineTriangles, draws: this.ellaDream.draws, mats: this.ellaDream.materialCount } : null,
      home: this.ellaHome ? { close: this.useCloseHome, tris: this.ellaHome.triangles, inkTris: this.ellaHome.outlineTriangles, draws: this.ellaHome.draws, mats: this.ellaHome.materialCount } : null,
    };
  }

  dispose(): void {
    this.edgeLayer?.remove();
    this.cast.dispose();
    this.ellaDream?.dispose();
    this.ellaHome?.dispose();
    this.lacquer?.dispose();
    this.street.dispose();
    this.classroom.dispose();
    this.market.dispose();
    this.giantKitchen.dispose();
    this.mirrorEnv.dispose();
    this.mirrorGirl.dispose();
    this.river.dispose();
    this.dreamMagic.dispose();
    this.lights.dispose();
    this.pipeline.dispose();
  }
}
