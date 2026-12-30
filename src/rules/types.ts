/**
 * Shared plain-TypeScript types for Mơ (no Three.js or DOM imports).
 */

import type { StreetTrap } from './traps';
import type { RiverBike, ScooterState } from './scooterRiver';

export type WeaponId = 'staff' | 'hat';

export type GiftId =
  | 'twoAsOne'
  | 'warDrum'
  | 'turtleClaw'
  | 'shell'
  | 'risingWater'
  | 'undertow'
  | 'banyanLeaf'
  | 'tallTale'
  | 'beautiful'
  | 'knowThatName'
  | 'someoneBesideMe'
  | 'spaghettiNight'
  | 'fore'
  | 'colorWithMe';

export type RoomKind =
  | 'water_puppet_stage'
  | 'lantern_street'
  | 'giant_kitchen'
  | 'classroom'
  | 'motorbike_river'
  | 'morning_market'
  | 'chapel'
  | 'laughing_pavilion'
  | 'mirror_stage';

export type EnemyKind = 'roll_call' | 'whisper' | 'perfect_score' | 'mirror_girl';

export type GamePhase =
  | 'playing'
  | 'gift_choice'
  | 'door_choice'
  | 'woke_lost'
  | 'woke_won';

export interface Vec2 {
  x: number;
  z: number;
}

export interface InputState {
  moveX: number; // -1..1
  moveZ: number; // -1..1
  aimX: number; // unit or 0 (auto-aim when 0)
  aimZ: number;
  attackPressed: boolean; // edge-triggered press
  attackHeld: boolean; // held for charge
  dashPressed: boolean;
  throwPressed: boolean;
  giftPressed: boolean;
  switchWeaponPressed: boolean;
  interactPressed: boolean;
  chooseIndex: number; // -1 none, 0..2 pick gift or door
}

export const EMPTY_INPUT: InputState = {
  moveX: 0,
  moveZ: 0,
  aimX: 0,
  aimZ: 0,
  attackPressed: false,
  attackHeld: false,
  dashPressed: false,
  throwPressed: false,
  giftPressed: false,
  switchWeaponPressed: false,
  interactPressed: false,
  chooseIndex: -1,
};

export interface RoomProp {
  kind: 'jetty' | 'stepping_stones' | 'reeds' | 'tree_bank' | 'pavilion_apron' | 'lily_cove' | 'shore_fire' | 'bridge_pier' | 'sunken_wall' | 'lantern_gate' | 'spice_rack' | 'chalk_stand' | 'crate';
  x: number;
  z: number;
  w: number;
  h: number;
  rot?: number;
}

export interface RoomPickup {
  id: number;
  kind: 'health' | 'memory';
  x: number;
  z: number;
  collected: boolean;
  note: string;
}

export interface ViewBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface RectObstacle {
  x: number;
  z: number;
  hw: number;
  hh: number;
  kind: 'block' | 'desk' | 'steam' | 'fire' | 'awning';
  hp?: number; // awnings can be cut down!
  fallen?: boolean;
}

export interface HazardLane {
  z: number;
  speed: number;
  x: number;
  halfLen: number;
  halfWidth: number;
}

export interface CrayonLine {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  colorIndex: 0 | 1 | 2 | 3;
  life: number;
}

export interface TelegraphShape {
  kind: 'circle' | 'arc' | 'line' | 'grid';
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  radius: number;
  length: number;
  arcRad: number;
  heavy: boolean;
  elapsed: number;
  duration: number;
  sourceId: number;
}

export interface EnemyState {
  id: number;
  kind: EnemyKind;
  x: number;
  z: number;
  vx: number;
  vz: number;
  facingX: number;
  facingZ: number;
  radius: number;
  hp: number;
  maxHp: number;
  revived: boolean; // Perfect Score revives once at 2 HP!
  slowTimer: number;
  hitFlash: number;
  state: 'chase' | 'windup' | 'recover' | 'offer_hand';
  stateTimer: number;
  cooldown: number;
  telegraph?: TelegraphShape;
  phase: 1 | 2 | 3; // Mirror Girl phases
  moveIndex: number;
  vulnerableTimer: number; // double damage after a well-timed player dodge!
  noticed?: boolean; // revealed by Để ý — stays marked for the rest of the room
  weakCooldown?: number; // seconds before next 3x weak-spot opening on surviving elites/boss
  shadowDelay?: number;
  // Paps · Fore! golf-ball launch arc
  arcTimer?: number;
  arcDur?: number;
  arcHeight?: number;
  arcHitIds?: number[];
}

export interface ProjectileState {
  id: number;
  owner: 'player' | 'enemy';
  kind: 'hat' | 'wave' | 'shadow_slash' | 'mirror_hat';
  x: number;
  z: number;
  vx: number;
  vz: number;
  radius: number;
  damage: number;
  life: number;
  maxLife: number;
  returning: boolean;
  catchable: boolean;
  catchTimer: number;
  empowered: boolean;
  hitIds: number[];
  curveSign: number;
}

export interface DecoyState {
  x: number;
  z: number;
  life: number;
}

export interface HitEvent {
  tick: number;
  kind:
    | 'player_hit'
    | 'enemy_hit'
    | 'enemy_kill'
    | 'dash'
    | 'throw'
    | 'catch'
    | 'revive'
    | 'gift'
    | 'awning_drop'
    | 'phase'
    | 'wake'
    | 'fore_tock'
    | 'beat_hit'
    | 'chorus_beat'
    | 'notice_start'
    | 'notice_end'
    | 'weapon_draw';
  x: number;
  z: number;
  heavy: boolean;
  amount: number;
}

export interface MoSaveData {
  version: 1;
  losses: number;
  wins: number;
  seed: number;
  roomStep: number;
  roomOrder: RoomKind[];
  hp: number;
  weapon: WeaponId;
  gifts: GiftId[];
}

export interface MoState {
  seed: number;
  tick: number;
  time: number;
  phase: GamePhase;
  roomStep: number; // 0..4 normal rooms, 5 = mirror_stage boss
  roomOrder: RoomKind[]; // 5 chosen of 8 + mirror_stage
  currentRoom: RoomKind;
  weather?: import('../schema/types').LevelDoc['weather'];
  weatherStrength?: number;
  wind?: number;
  mood?: Partial<import('../schema/types').LevelMoodColors>;
  doorChoices: RoomKind[];
  giftChoices: GiftId[];
  gifts: GiftId[];
  giftLevels: Partial<Record<GiftId, number>>;
  losses: number;
  wins: number;
  sleepWell: boolean;
  /** 'normal' = child-friendly default (Level 1 ~95%, night ~50% by try 3); 'brave' = 206 c baseline. */
  difficulty: 'normal' | 'brave';

  // Player
  px: number;
  pz: number;
  pvx: number;
  pvz: number;
  facingX: number;
  facingZ: number;
  hp: number;
  maxHp: number;
  weapon: WeaponId;
  nameStages: string[]; // ['Mơ', 'Mo', 'M', '…']
  nameStage: number; // stripped by Roll Call!
  shellReady: boolean;
  beautifulUsedRoom: boolean; // Bà ngoại: once a room below 30 HP
  whisperScatterTimer: number; // Whispers scatter for 4 s after Beautiful!
  someoneBesideMeUsed: boolean; // Ông ngoại: once a night, blow from behind misses
  spaghettiSlowNext: number; // Nana: first 3 enemies of next room slowed 3 s
  crayonColorIdx: 0 | 1 | 2 | 3; // Paps: cycles 4 crayon colors in turn
  crayonLines: CrayonLine[];
  bossEndingTimer: number; // 2 s quiet beat after taking Mirror Girl's hand

  // Combat timers & buffers
  hitstopTimer: number;
  shakeMag: number;
  shakeX: number;
  shakeZ: number;
  hurtInvuln: number;
  dashTimer: number;
  dashCooldown: number;
  dashDirX: number;
  dashDirZ: number;
  attackTimer: number;
  attackCooldown: number;
  comboStep: number; // 0, 1, 2
  comboResetTimer: number;
  chargeTime: number;
  hatOut: boolean;
  hatEmpowered: boolean;
  hatCooldown: number;
  hitCount: number; // for Two as One every 3rd hit
  warDrumTimer: number;
  warDrumLeft: number;
  giftMeter: number;
  bufferedAttack: number;
  bufferedDash: number;
  bufferedThrow: number;
  playerFlash: number;

  // Song beat & weapon chorus (Job 209)
  songTime: number;
  beatIndex: number;
  songBeat: number;
  beatPulse: number;
  lightPulse: number;
  drumPulse: number;
  motionPulse: number;
  fingersOnly: boolean;
  onBeat: boolean;
  chorusTimer: number;
  chorusDuration: number;
  chorusWeapon: WeaponId;
  chorusBeatsFired: number;
  weaponDrawTimer: number;
  lastComboLabel: string;
  lastCatchTimer: number;

  // Ella's own power: Để ý ("to notice" — never named in UI, Job 209)
  stillTimer: number;
  noticeActive: boolean;
  noticeTimer: number;
  noticeCharge: number; // 0..1 (recharges over ~6 s of fighting)
  noticeReadyHitTimer: number; // grace after stepping out so next hit along a line is strong
  noticeWeakTargetId: number;
  noticeLeaderId: number;
  noticedKinds: EnemyKind[]; // kinds Ella has noticed in this room (persist until next room!)

  // Boss Phase 2 ("Everyone's" — variety score vs copying)
  bossScorePlayer: number;
  bossScoreMirror: number;
  lastPlayerMove: string;
  lastMirrorMove: string;

  // Active world entities
  roomHalfW: number;
  roomHalfH: number;
  pieceIds: string[];
  props: RoomProp[];
  pickups: RoomPickup[];
  viewBounds: ViewBounds;
  obstacles: RectObstacle[];
  lanes: HazardLane[];
  enemies: EnemyState[];
  pendingWaves: EnemyKind[][];
  waveBreathTimer: number;
  roomEntryTimer: number;
  rollCallWarnedOnce: boolean;
  projectiles: ProjectileState[];
  decoys: DecoyState[];
  roomClearTime: number;
  roomCleared: boolean;
  roomMessage: string;
  nextEntityId: number;
  events: HitEvent[];
  totalKills: number;
  totalDamageTaken: number;
  totalDamageDealt: number;
  lastWakeSource?: string;
  traps?: StreetTrap[];
  scooter?: ScooterState;
  riverBikes?: RiverBike[];
}
