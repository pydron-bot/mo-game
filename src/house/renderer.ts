/**
 * Two-floor measured house renderer (`src/house/renderer.ts`, Job 214 / 224).
 *
 * Built **strictly** from `docs/house.json` (`HOUSE_DATA`) — never traced by eye!
 * Lives as a toggled `THREE.Group` inside the shared `MoRenderer` scene so:
 *   - ZERO extra GPU context, ZERO extra shader compiles when switching to the dream
 *   - Bed launches Level 1 immediately (already loaded!)
 *   - Cut open in front of Ella: walls glide down to a low edge, furniture folds down via `foldAway`
 *   - Build-time vertex AO + `aoBatch` soft piece shadows (fold WITH their piece!)
 *   - One soft round contact shadow directly under Ella (zero extra dynamic lights)
 *   - Dollhouse dark wall-top caps on every cut wall edge
 *   - Gold interactive pips shrink near the camera and show only in the room she is in
 */
import * as THREE from 'three/webgpu';
import { attribute, clamp, float, max, modelWorldMatrix, positionGeometry, smoothstep, step, uniform, varying, vec3, vec4 } from 'three/tsl';
import { isClosedDoor } from './geometry';
import { paintStretch, roomAt } from './paint';
import { HOUSE_DATA, type HouseFloorData, type HouseFloorId } from './data';
import type { HouseTouchState, TouchBox } from './interactions';
import { HouseYard } from './yard';
import { HouseFun } from './fun';
import { isOutside } from './yardPlan';
import { FamilyView } from './familyView';
import { createHouseTouchRig, type HouseTouchRig } from './touchRig';
import { createHouseLivingDetails, type HouseLivingDetails } from './livingDetails';
import {
  asPiece,
  bakeFloorAmbientOcclusion,
  currentPiece,
  HUNG,
  newBatch,
  pushBox,
  pushBranchedTree,
  pushGarland,
  pushGeo,
  pushHouseThing,
  pushPaperFlower,
  pushPlush,
  pushRoundedBox,
  type GeoBatch,
} from './furniture';
import { pushOwnTree, pushQuietCornerWall, pushStairFrontWall } from './pieces';
import {
  createCarpetTexture,
  createEveningLakePaintingTexture,
  createFridgeMagnetsTexture,
  createGeckoTvTexture,
  createSkyBackdropTexture,
  createSoftShadowTexture,
  createStoneCounterTexture,
  createTileFloorTexture,
  createWarmGlowPoolTexture,
  createWinterLawnTexture,
} from './textures';

/** Maps every room's `floor` field in `docs/house.json` strictly to its surface (zero wood floors anywhere!). */
export function resolveHouseFloorKind(roomFloor: string): 'carpet' | 'tile' | 'concrete' | 'closet' | null {
  if (roomFloor === 'carpet') return 'carpet';
  if (roomFloor === 'tile') return 'tile';
  if (roomFloor === 'concrete') return 'concrete';
  if (roomFloor === 'closet') return 'closet';
  return null;
}

const FLOOR_COLORS: Record<string, string> = {
  carpet: '#e2d6c3',
  tile: '#a9a198',
  closet: '#dcd0bd',
  concrete: '#c6c2bc',
};

const WALL_CAP_COLOR = '#4f4944';
const WALL_CAP_HEIGHT = 0.036;

function finalizeBatch(batch: GeoBatch, material: THREE.Material, name: string): THREE.Mesh {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(batch.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(batch.norm, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(batch.col, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(batch.uv, 2));
  geo.setAttribute('piece', new THREE.Float32BufferAttribute(batch.piece, 4));
  geo.setAttribute('pieceTop', new THREE.Float32BufferAttribute(batch.pieceTop, 1));
  geo.setIndex(batch.idx);
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = name;
  return mesh;
}

export type OuterSide = 'north' | 'west' | 'east';

interface FoldingWall {
  mesh: THREE.Mesh;
  /** Panes and lights of this wall. They go when the wall goes, or they would hang in the air. */
  with: THREE.Mesh[];
  /** Its two ends: x, z. */
  from: readonly [number, number];
  to: readonly [number, number];
  /** One whole side of the house, and which. */
  outer: boolean;
  side?: OuterSide;
  floor: HouseFloorId;
  /** 0 stands, 1 is down. */
  down: number;
}

/** Where the outer walls stand that fold as one side. The front folds wall by wall. */
const OUTER_LINE: Record<OuterSide, Pick<FoldingWall, 'from' | 'to'>> = {
  north: { from: [0, 0.05], to: [12.2, 0.05] },
  west: { from: [0.05, 0], to: [0.05, 12.2] },
  east: { from: [12.2, 0], to: [12.2, 12.2] },
};

/** What is left of a wall that is down: a low edge that still shows the plan of the rooms. */
const WALL_STUB = 0.07;

function pushShadowQuad(batch: GeoBatch, x: number, y: number, z: number, sx: number, sz: number) {
  const geo = new THREE.PlaneGeometry(sx, sz);
  geo.rotateX(-Math.PI / 2);
  const mat4 = new THREE.Matrix4().makeTranslation(x, y, z);
  pushGeo(batch, geo, '#ffffff', mat4);
}

/** A stretch of wall with its own color on each side. */
function pushWall(
  batch: GeoBatch, x: number, y: number, z: number, sx: number, sy: number, sz: number, rot: number, front: string, back: string,
) {
  const first = batch.pos.length / 3;
  pushBox(batch, x, y, z, sx, sy, sz, front, rot);
  const color = new THREE.Color(back);
  const nx = Math.sin(rot), nz = Math.cos(rot);
  for (let i = first; i < batch.pos.length / 3; i++) {
    if (batch.norm[i * 3] * nx + batch.norm[i * 3 + 2] * nz < -0.5) color.toArray(batch.col, i * 3);
  }
}

interface RoomChunk {
  id: string;
  floor: HouseFloorId;
  box: THREE.Box3;
  meshes: THREE.Mesh[];
}

function appendTri(dst: GeoBatch, src: GeoBatch, i0: number, i1: number, i2: number) {
  const base = dst.pos.length / 3;
  for (const vi of [i0, i1, i2]) {
    dst.pos.push(src.pos[vi * 3], src.pos[vi * 3 + 1], src.pos[vi * 3 + 2]);
    dst.norm.push(src.norm[vi * 3], src.norm[vi * 3 + 1], src.norm[vi * 3 + 2]);
    dst.col.push(src.col[vi * 3], src.col[vi * 3 + 1], src.col[vi * 3 + 2]);
    dst.uv.push(src.uv[vi * 2], src.uv[vi * 2 + 1]);
    dst.piece.push(src.piece[vi * 4], src.piece[vi * 4 + 1], src.piece[vi * 4 + 2], src.piece[vi * 4 + 3]);
    dst.pieceTop.push(src.pieceTop[vi]);
  }
  dst.idx.push(base, base + 1, base + 2);
}

/**
 * Partition a baked floor batch into per-room meshes (same shared material = +0 shader compiles!)
 * so rooms outside the camera frustum are skipped entirely on phone and High.
 * Keeps `piece`/`pieceTop` intact so through-wall `foldAway` behaves identically.
 */
/**
 * Group rooms into coarse zones (`+4–8` draws vs `+35` per-closet draws). A zone is left out only when it is outside
 * the camera's view. Never by "there is a wall between": walls in front of Ella fold away, and one looks past them.
 */
const ROOM_ZONE: Record<string, string> = {
  // First floor: 4 zones (+ outside)
  living: 'first-main', table: 'first-main', kitchen: 'first-main', pantry: 'first-main', listcloset: 'first-main',
  hall: 'first-front', dining: 'first-front',
  backhall: 'first-back', laundry: 'first-back', bathroom: 'first-back',
  garage: 'first-garage',
  // Upper floor: 3 zones (+ outside)
  parents: 'upper-west', parentsbath: 'upper-west', toilet: 'upper-west', momcloset: 'upper-west',
  upperhall: 'upper-mid', storage: 'upper-mid', storagecloset: 'upper-mid', open: 'upper-mid',
  ella: 'upper-east', linen: 'upper-east', ellacloset: 'upper-east', hallbath: 'upper-east', guest: 'upper-east', guestcloset: 'upper-east',
};

function finalizeBatchByRoom(
  group: THREE.Group,
  batch: GeoBatch,
  material: THREE.Material,
  baseName: string,
  floor: HouseFloorId,
  rooms: readonly HouseFloorData['rooms'][number][],
  chunkMap: Map<string, RoomChunk>,
) {
  if (batch.idx.length === 0) return;
  const perRoom = new Map<string, GeoBatch>();
  for (let i = 0; i < batch.idx.length; i += 3) {
    const i0 = batch.idx[i];
    const i1 = batch.idx[i + 1];
    const i2 = batch.idx[i + 2];
    const cx = (batch.pos[i0 * 3] + batch.pos[i1 * 3] + batch.pos[i2 * 3]) / 3;
    const cz = (batch.pos[i0 * 3 + 2] + batch.pos[i1 * 3 + 2] + batch.pos[i2 * 3 + 2]) / 3;
    const rawId = roomAt(rooms, cx, cz)?.id ?? 'outside';
    const rid = ROOM_ZONE[rawId] ?? 'outside';
    let dst = perRoom.get(rid);
    if (!dst) {
      dst = newBatch();
      perRoom.set(rid, dst);
    }
    appendTri(dst, batch, i0, i1, i2);
  }
  for (const [rid, rb] of perRoom) {
    const mesh = finalizeBatch(rb, material, `${baseName}-${rid}`);
    mesh.geometry.computeBoundingBox();
    const b = mesh.geometry.boundingBox!.clone();
    b.min.x -= 0.45; b.min.z -= 0.45;
    b.max.x += 0.45; b.max.z += 0.45;
    let chunk = chunkMap.get(rid);
    if (!chunk) {
      chunk = { id: rid, floor, box: b, meshes: [] };
      chunkMap.set(rid, chunk);
    } else {
      chunk.box.union(b);
    }
    chunk.meshes.push(mesh);
    group.add(mesh);
  }
}

function buildFloorMesh(
  floor: HouseFloorId,
  data: HouseFloorData,
  mats: {
    solid: THREE.Material;
    carpet: THREE.Material;
    tile: THREE.Material;
    stone: THREE.Material;
    lawn: THREE.Material;
    glass: THREE.Material;
    glow: THREE.Material;
    ao: THREE.Material;
    wall: THREE.Material;
  },
  foldList: FoldingWall[],
  /** A piece of the floor below, seen from above through the opening of the stairs. Nothing in it moves. */
  below = false,
  roomChunksOut?: RoomChunk[],
): THREE.Group {
  const group = new THREE.Group();
  group.name = `house-floor-${floor}`;
  const staticBatch = newBatch();
  const carpetBatch = newBatch();
  const tileBatch = newBatch();
  const stoneBatch = newBatch();
  const lawnBatch = newBatch();
  const glassBatch = newBatch();
  const glowBatch = newBatch();
  const aoBatch = newBatch();
  const ceil = HOUSE_DATA.ceiling;
  const th = HOUSE_DATA.wall;
  /** The outer walls at the back and the sides. Each side folds in one piece when the view is turned. */
  const sides = new Map<OuterSide, { wall: GeoBatch; glass: GeoBatch; glow: GeoBatch }>();
  const outer = (side: OuterSide) => {
    let b = sides.get(side);
    if (!b) sides.set(side, (b = { wall: newBatch(), glass: newBatch(), glow: newBatch() }));
    return b;
  };
  const doorH = HOUSE_DATA.doorHeight;

  // Room floors strictly match `r.floor` in `docs/house.json` (`carpet`, `tile`, `concrete`, `closet`). Zero wood floors!
  for (const r of data.rooms) {
    const kind = resolveHouseFloorKind(r.floor);
    if (!kind) continue;
    const shape = new THREE.Shape(r.outline.map((p) => new THREE.Vector2(p[0], -p[1])));
    const sGeo = new THREE.ShapeGeometry(shape);
    sGeo.rotateX(-Math.PI / 2);
    if (kind === 'carpet') {
      pushGeo(carpetBatch, sGeo, '#ffffff');
    } else if (kind === 'tile') {
      pushGeo(tileBatch, sGeo, '#ffffff');
    } else {
      pushGeo(staticBatch, sGeo, FLOOR_COLORS[kind]);
    }
    if (r.accent) {
      const xs = r.outline.map((p) => p[0]);
      const zs = r.outline.map((p) => p[1]);
      const maxX = Math.max(...xs);
      const minZ = Math.min(...zs);
      const maxZ = Math.max(...zs);
      const midZ = (minZ + maxZ) * 0.5;
      // Full corner-to-corner smooth painted accent wall with a crisp low white baseboard (NO gap at either corner!).
      const spanZ = maxZ - minZ + 0.14;
      const wallX = maxX + 0.005;
      const paint = !below && maxX > 11.5 ? outer('east').wall : staticBatch;
      pushBox(paint, wallX, ceil * 0.5, midZ, 0.028, ceil, spanZ, r.accent.color);
      pushBox(paint, wallX - 0.018, 0.06, midZ, 0.022, 0.12, spanZ, '#f2eee8');
      if (r.id === 'ella') {
        // Big white and gold paper flowers mounted flush on Ella's smooth gold east wall!
        const fx = wallX - 0.026;
        pushPaperFlower(paint, fx, 1.88, 0.80, 0.24, '#faf8f4', '#e0bc5c', -Math.PI / 2);
        pushPaperFlower(paint, fx, 1.56, 1.18, 0.19, '#e4be5e', '#fffdf8', -Math.PI / 2);
        pushPaperFlower(paint, fx, 1.94, 1.62, 0.26, '#faf8f4', '#dcb654', -Math.PI / 2);
        pushPaperFlower(paint, fx, 1.62, 2.02, 0.18, '#e8c468', '#fffdf8', -Math.PI / 2);
        pushPaperFlower(paint, fx, 1.90, 2.38, 0.22, '#faf8f4', '#e0bc5c', -Math.PI / 2);
      }
    }
  }

  // Walls: horizontal & interior vertical walls fade cleanly with windows, bulbs & dollhouse wall-top cap attached!
  for (const w of data.walls) {
    const [px, pz] = w.from;
    const [qx, qz] = w.to;
    const len = Math.hypot(qx - px, qz - pz);
    if (len < 0.01) continue;
    const rot = -Math.atan2(qz - pz, qx - px);
    const isHoriz = Math.abs(qz - pz) < 0.05;
    const isVert = Math.abs(qx - px) < 0.05;
    const isExteriorNorth = isHoriz && Math.min(pz, qz) < 0.4;
    const canFade = !below && ((isHoriz && !isExteriorNorth) || (!isHoriz && !isVert && Math.min(pz, qz) > 1) || (isVert && Math.min(px, qx) > 0.4 && Math.max(px, qx) < 12.2));
    /** What spans a way through sinks under the floor, or a beam would lie across the doorway when the wall is down. */
    const lintel = (push: () => void) => {
      currentPiece.top = 1;
      push();
      currentPiece.top = 0;
    };
    const side = below || canFade ? null : outer(!isVert ? 'north' : Math.max(px, qx) < 6 ? 'west' : 'east');
    const wallBatch = canFade ? newBatch() : side?.wall ?? staticBatch;
    const wallGlass = canFade ? newBatch() : side?.glass ?? glassBatch;
    const wCol = '#f6f4ef';
    const isFrontEntryWall = floor === 'first' && w.openings.some((o) => o.kind === 'sidelight');

    const put = (
      s: number,
      e: number,
      b: number,
      t: number,
      col: string,
      isGlass = false,
      targetOverride?: GeoBatch,
      capWidth = th,
    ) => {
      if (e - s < 0.01) return;
      const top = Math.min(t, ceil);
      if (top <= b) return;
      if (col === wCol) {
        // Bare wall: each side has the color of the room it belongs to (`walls` in `docs/house.json`).
        for (const p of paintStretch(data.rooms, w.from, w.to, s, e, wCol)) {
          const at = (p.from + p.to) * 0.5 / len;
          const long = p.to - p.from + (p.from <= 0 ? 0.02 : 0) + (p.to >= len ? 0.02 : 0);
          pushWall(wallBatch, px + (qx - px) * at, (b + top) * 0.5, pz + (qz - pz) * at, long, top - b, th, rot, p.front, p.back);
        }
        return;
      }
      const d = (s + e) * 0.5 / len;
      const wx = px + (qx - px) * d;
      const wz = pz + (qz - pz) * d;
      const target = targetOverride ?? (isGlass ? wallGlass : wallBatch);
      const sx = e - s + (s <= 0 ? 0.02 : 0) + (e >= len ? 0.02 : 0);
      pushBox(target, wx, (b + top) * 0.5, wz, sx, top - b, capWidth, col, rot);
    };

    const sorted = [...w.openings].sort((a, b) => a.from - b.from);
    let at = 0;
    for (const o of sorted) {
      if (isHoriz) {
        put(at, o.from, 0, 0.12, '#ebe5da', false, staticBatch);
        put(at, o.from, 0.12, ceil, wCol);
      } else {
        put(at, o.from, 0, 0.11, '#e6e0d4', false, staticBatch);
        put(at, o.from, 0.11, ceil, wCol);
      }
      at = Math.max(at, o.to);
      if (o.kind === 'rail') {
        for (let i = o.from; i <= o.to; i += 0.14) put(i, i + 0.035, 0, 0.9, '#3a2320', false, staticBatch);
        put(o.from, o.to, 0.9, 0.97, '#3a2320', false, staticBatch);
      } else if (o.kind === 'window') {
        put(o.from, o.to, 0, 0.78, wCol);
        put(o.from, o.to, 0.75, 0.81, '#e8e2d8');
        put(o.from, o.to, 0.78, 2.02, '#a7cce2', true);
        put((o.from + o.to) * 0.5 - 0.02, (o.from + o.to) * 0.5 + 0.02, 0.78, 2.02, '#f2eee8');
        put(o.from, o.to, 2.02, ceil, wCol);
        // Gray ruffled curtains flanking Ella's north bedroom window (`upper` wall at `z=0.048`, `o.from=9.01..9.95`)!
        if (floor === 'upper' && isExteriorNorth && o.from >= 8.9 && o.to <= 10.2) {
          const x0 = px + o.from, x1 = px + o.to;
          pushBox(wallBatch, (x0 + x1) * 0.5, 2.12, pz + 0.11, (x1 - x0) + 0.36, 0.028, 0.028, '#c8ced4');
          for (const side of [-1, 1]) {
            const cxP = side < 0 ? x0 - 0.02 : x1 + 0.02;
            for (let p = 0; p < 3; p++) {
              pushRoundedBox(wallBatch, cxP + side * (p - 1) * 0.075, 1.32, pz + 0.12 + (p % 2) * 0.018, 0.09, 1.62, 0.055, 0.020, p % 2 === 0 ? '#a4a8b0' : '#b8bcc4', 0, 1);
            }
          }
        }
        // White picture frame with pink bows on north wall beside Ella's window (no letters/names!)
        if (floor === 'upper' && isExteriorNorth && o.from >= 8.9 && o.to <= 10.2) {
          const fx = 10.70, fy = 1.62, fz = pz + 0.105;
          pushRoundedBox(wallBatch, fx, fy, fz, 0.44, 0.52, 0.032, 0.012, '#ffffff', 0, 1);
          pushBox(wallBatch, fx, fy, fz + 0.012, 0.34, 0.42, 0.016, '#f6edf0');
          for (const s of [-1, 1]) {
            pushRoundedBox(wallBatch, fx + s * 0.16, fy + 0.25, fz + 0.025, 0.09, 0.06, 0.03, 0.012, '#eb86ad', 0, 1, 0, s * 0.25);
          }
        }
        if (floor === 'first' && o.to - o.from > 1.2) {
          const bulbs = 7;
          for (let b = 0; b < bulbs; b++) {
            const d = (o.from + 0.15 + ((o.to - o.from - 0.3) * b) / (bulbs - 1)) / len;
            const bx = px + (qx - px) * d;
            const bz = pz + (qz - pz) * d;
            const dip = Math.sin((b / (bulbs - 1)) * Math.PI) * 0.14;
            const bulb = new THREE.SphereGeometry(0.032, 6, 5);
            const mat4 = new THREE.Matrix4().makeTranslation(bx, 1.96 - dip, bz + (bz < 1 ? 0.10 : -0.10));
            pushGeo(canFade ? wallBatch : side?.glow ?? glowBatch, bulb, '#ffe49c', mat4);
          }
        }
      } else if (o.kind === 'glassdoor' || o.kind === 'sidelight') {
        put(o.from, o.from + 0.05, 0.02, doorH, '#e8e2d8');
        put(o.to - 0.05, o.to, 0.02, doorH, '#e8e2d8');
        put(o.from, o.to, 0.02, doorH, '#b8d7ea', true);
        put(o.from, o.to, doorH, ceil, wCol);
        // Family table sliding glass door: thin white curtains + green garland with one big dark red bow!
        if (floor === 'first' && o.kind === 'glassdoor') {
          const x0 = px + o.from, x1 = px + o.to;
          pushBox(wallBatch, (x0 + x1) * 0.5, 2.15, pz + 0.10, (x1 - x0) + 0.32, 0.028, 0.028, '#dcd6ce');
          for (const side of [-1, 1]) {
            const cxC = side < 0 ? x0 + 0.10 : x1 - 0.10;
            for (let p = 0; p < 3; p++) {
              pushRoundedBox(wallBatch, cxC + side * (p - 1) * 0.085, 1.08, pz + 0.11 + (p % 2) * 0.015, 0.105, 2.12, 0.048, 0.018, p % 2 === 0 ? '#faf8f5' : '#f0ede8', 0, 1);
            }
          }
          pushGarland(wallBatch, x0 - 0.10, pz + 0.13, x1 + 0.10, pz + 0.13, 2.16, 0.09, true);
        }
      } else if (o.kind === 'lockeddoor') {
        put(o.from, o.to, 0.02, doorH, '#ebe7e0');
        put(o.from, o.to, doorH, ceil, wCol);
      } else if (o.kind === 'garagedoor') {
        // The door itself rolls up (`yard.ts`).
        put(o.from, o.to, 2.1, ceil, wCol);
      } else if (o.kind === 'slidingdoor') {
        lintel(() => put(o.from, o.to, doorH, ceil, wCol));
      } else {
        const closed = isClosedDoor(floor, w, o);
        const over = closed ? (push: () => void) => push() : lintel;
        if (o.kind === 'door') {
          put(o.from - 0.04, o.from + 0.04, 0, doorH + 0.06, '#e8e2d8');
          put(o.to - 0.04, o.to + 0.04, 0, doorH + 0.06, '#e8e2d8');
          over(() => put(o.from - 0.04, o.to + 0.04, doorH, doorH + 0.07, '#e8e2d8'));
          if (isFrontEntryWall) {
            // The red leaf opens (`yard.ts`).
          } else if (closed) {
            put(o.from + 0.03, o.to - 0.03, 0.02, doorH, '#ebe7e0');
            put(o.to - 0.16, o.to - 0.1, 0.96, 1.02, '#c9b27a', false, undefined, th + 0.07);
          }
          // Walkable interior doors are animated swinging leaves inside `touchRig.ts` (`b2Solid*`).
        }
        over(() => put(o.from, o.to, doorH, ceil, wCol));
      }
    }
    if (isHoriz) {
      put(at, len, 0, 0.12, '#ebe5da', false, staticBatch);
      put(at, len, 0.12, ceil, wCol);
    } else {
      put(at, len, 0, 0.11, '#e6e0d4', false, staticBatch);
      put(at, len, 0.11, ceil, wCol);
    }

    // Thin darker dollhouse top cap along the entire cut wall top edge (fades with its wall!).
    const cap = (s: number, e: number) => {
      if (e - s < 0.01) return;
      const mid = (s + e) * 0.5 / len;
      pushBox(wallBatch, px + (qx - px) * mid, ceil + WALL_CAP_HEIGHT * 0.5 - 0.002, pz + (qz - pz) * mid, e - s, WALL_CAP_HEIGHT, th + 0.014, WALL_CAP_COLOR, rot);
    };
    let capAt = -0.02;
    for (const o of sorted) {
      const way = o.kind === 'open' || o.kind === 'slidingdoor' || o.kind === 'rail' || (o.kind === 'door' && !isClosedDoor(floor, w, o));
      if (!way) continue;
      cap(capAt, o.from);
      lintel(() => cap(o.from, o.to));
      capAt = o.to;
    }
    cap(capAt, len + 0.02);

    // Wall-mounted items attached directly to their wall so they fade cleanly WITH that wall!
    if (floor === 'upper' && isVert && Math.abs(px - 8.732) < 0.05 && pz < 0.2) {
      // Two short white wall shelves with plain stuffed animals above Ella's dresser!
      for (const [sy, zMid] of [[1.38, 1.18], [1.74, 1.24]] as const) {
        pushRoundedBox(wallBatch, px + 0.14, sy, zMid, 0.18, 0.032, 0.78, 0.008, '#ffffff', 0, 1);
      }
      pushPlush(wallBatch, px + 0.14, 1.44, 0.96, 0.055, '#f2c4d4', 'bear', Math.PI / 2);
      pushPlush(wallBatch, px + 0.14, 1.44, 1.22, 0.058, '#c8dced', 'bunny', Math.PI / 2);
      pushPlush(wallBatch, px + 0.14, 1.44, 1.44, 0.052, '#f4e0c0', 'round', Math.PI / 2);
      pushPlush(wallBatch, px + 0.14, 1.80, 1.06, 0.056, '#d4c0e4', 'bear', Math.PI / 2);
      pushPlush(wallBatch, px + 0.14, 1.80, 1.38, 0.054, '#bce4c8', 'bunny', Math.PI / 2);
    }
    if (floor === 'first' && isVert && Math.abs(px - 2.002) < 0.05 && pz > 4.0) {
      // Downstairs bathroom mirror mounted above sink cabinet — fades cleanly WITH its vertical wall!
      pushRoundedBox(wallBatch, px + 0.09, 1.42, 5.62, 0.032, 0.72, 0.62, 0.012, '#dce2e8', 0, 1);
      pushBox(wallBatch, px + 0.105, 1.42, 5.62, 0.016, 0.62, 0.52, '#c6d8e4');
    }
    if (floor === 'upper' && isHoriz && Math.abs(pz - 9.767) < 0.05 && px > 6.0 && qx > 11.5) {
      // Guest room tall silver mirror leans against south fading wall — fades cleanly WITH the wall!
      const tm = data.things.find((thM) => thM.room === 'guest' && thM.name === 'tall mirror');
      if (tm) {
        const mcx = (tm.min[0] + tm.max[0]) * 0.5;
        const mcy = (tm.base + tm.top) * 0.5;
        const msx = tm.max[0] - tm.min[0];
        const mh = tm.top - tm.base;
        pushRoundedBox(wallBatch, mcx, mcy, pz - 0.095, msx, mh, 0.036, 0.014, '#dce2e8', 0, 1);
        pushBox(wallBatch, mcx, mcy, pz - 0.112, msx * 0.82, mh * 0.88, 0.016, '#c6d8e4');
      }
    }
    if (floor === 'upper' && isHoriz && Math.abs(pz - 3.809) < 0.05 && px > 9.2 && qx > 11.5) {
      // Hall bathroom mirror mounted above sink cabinet — fades cleanly with north partition wall!
      pushRoundedBox(wallBatch, 10.04, 1.44, pz + 0.09, 0.88, 0.72, 0.032, 0.012, '#dce2e8', 0, 1);
      pushBox(wallBatch, 10.04, 1.44, pz + 0.105, 0.78, 0.62, 0.016, '#c6d8e4');
    }
    if (floor === 'upper' && isHoriz && Math.abs(pz - 7.618) < 0.05 && px < 0.5 && qx > 5.0) {
      // Parents' bath wide mirror, 4 frosted globe lamps, blank tiny paper notes & red velvet bow garland (fades with south wall!)
      pushRoundedBox(wallBatch, 2.21, 1.46, pz - 0.10, 1.72, 0.88, 0.036, 0.012, '#dce2e8', 0, 1);
      pushBox(wallBatch, 2.21, 1.46, pz - 0.115, 1.60, 0.76, 0.018, '#c6d8e4');
      for (const lx of [1.56, 2.00, 2.42, 2.86]) {
        const bulb = new THREE.SphereGeometry(0.055, 8, 6);
        pushGeo(wallBatch, bulb, '#fff4d4', new THREE.Matrix4().makeTranslation(lx, 2.04, pz - 0.13));
      }
      pushGarland(wallBatch, 1.40, pz - 0.125, 3.02, pz - 0.125, 1.92, 0.05, false);
      // Tiny blank colored paper notes stuck around mirror edge (zero readable words!)
      for (const [nx, ny, col] of [[1.44, 1.38, '#fff4b8'], [1.46, 1.56, '#ffd8e4'], [2.98, 1.42, '#d8f0ff'], [2.96, 1.60, '#fff4b8']] as const) {
        pushBox(wallBatch, nx, ny, pz - 0.128, 0.08, 0.08, 0.008, col);
      }
    }
    if (floor === 'upper' && isHoriz && Math.abs(pz - 5.373) < 0.05 && px > 4.4 && qx < 6.4) pushQuietCornerWall(wallBatch, pz);
    if (floor === 'first' && isHoriz && Math.abs(pz - 5.361) < 0.05 && px < 7 && qx > 7) pushStairFrontWall(wallBatch, pz);
    if (floor === 'upper' && isHoriz && Math.abs(pz - 3.055) < 0.05 && px > 9.2 && qx > 11.5) {
      // Ella's ribbon board hangs on her south fading wall — fades cleanly with it!
      const rb = data.things.find((thR) => thR.room === 'ella' && thR.name.includes('ribbon board'));
      if (rb) {
        const rcx = (rb.min[0] + rb.max[0]) * 0.5;
        const rcy = (rb.base + rb.top) * 0.5;
        const rcz = (rb.min[1] + rb.max[1]) * 0.5;
        const rsx = rb.max[0] - rb.min[0];
        const rh = rb.top - rb.base;
        pushRoundedBox(wallBatch, rcx, rcy, rcz, rsx, rh, 0.04, 0.012, '#ffffff', 0, 1);
        pushBox(wallBatch, rcx, rcy, rcz - 0.018, rsx * 0.86, rh * 0.88, 0.018, '#f2a4c2');
        for (const rz of [-0.45, 0.45]) {
          const rib = new THREE.BoxGeometry(0.020, rh * 0.78, 0.010);
          rib.rotateZ(rz);
          pushGeo(wallBatch, rib, '#fffdf9', new THREE.Matrix4().makeTranslation(rcx, rcy, rcz - 0.03));
        }
        pushRoundedBox(wallBatch, rcx, rcy, rcz - 0.036, 0.036, 0.036, 0.020, 0.010, '#e2be68', 0, 1);
      }
    }

    if (canFade && wallBatch.idx.length > 0) {
      const m = finalizeBatch(wallBatch, mats.wall, `house-hwall-${floor}-${foldList.length}`);
      group.add(m);
      const glass = wallGlass.idx.length > 0 ? finalizeBatch(wallGlass, mats.glass, `house-hglass-${floor}-${foldList.length}`) : null;
      if (glass) group.add(glass);
      foldList.push({
        mesh: m,
        with: glass ? [glass] : [],
        from: [px, pz],
        to: [qx, qz],
        outer: false,
        floor,
        down: 0,
      });
    }
  }

  for (const [side, b] of sides) {
    bakeFloorAmbientOcclusion(data, [b.wall]);
    const mesh = finalizeBatch(b.wall, mats.wall, `house-outer-${floor}-${side}`);
    group.add(mesh);
    const extra: THREE.Mesh[] = [];
    if (b.glass.idx.length) extra.push(finalizeBatch(b.glass, mats.glass, `house-outer-glass-${floor}-${side}`));
    if (b.glow.idx.length) extra.push(finalizeBatch(b.glow, mats.glow, `house-outer-glow-${floor}-${side}`));
    if (extra.length) group.add(...extra);
    foldList.push({ mesh, with: extra, ...OUTER_LINE[side], side, outer: true, floor, down: 0 });
  }

  // Railings
  if (data.railings && floor === 'upper') {
    for (const r of data.railings) {
      const [px, pz] = r.from;
      const [qx, qz] = r.to;
      const len = Math.hypot(qx - px, qz - pz);
      const rot = -Math.atan2(qz - pz, qx - px);
      for (let i = 0; i <= len; i += 0.16) {
        pushBox(staticBatch, px + ((qx - px) * i) / len, 0.45, pz + ((qz - pz) * i) / len, 0.035, 0.9, 0.035, '#3a2320');
      }
      pushBox(staticBatch, (px + qx) * 0.5, 0.93, (pz + qz) * 0.5, len, 0.07, 0.07, '#3a2320', rot);
    }
  }

  // Measured furniture (`things`) + matching soft piece shadows that fold WITH their piece via `foldAway`!
  for (const t of data.things) {
    asPiece(t.min, t.max, t.top + (t.name.startsWith('wall cabinet') ? HUNG : 0), () => {
      pushHouseThing(staticBatch, stoneBatch, glowBatch, t);
      if (t.base < 0.08 && t.top > 0.14) {
        const cx = (t.min[0] + t.max[0]) * 0.5;
        const cz = (t.min[1] + t.max[1]) * 0.5;
        const sx = t.max[0] - t.min[0];
        const sz = t.max[1] - t.min[1];
        pushShadowQuad(aoBatch, cx, 0.014, cz, sx + 0.34, sz + 0.34);
      }
    });
  }

  // Layered evergreen Christmas trees (`trees` — NO flat boards, NO solid cones!) + soft base shadows!
  const landingH = HOUSE_DATA.first.stairs.landing.height;
  for (const t of data.trees) {
    const baseY = t.room === 'stairs' ? landingH : 0;
    const push = () => {
      if (!pushOwnTree(staticBatch, glowBatch, t)) pushBranchedTree(staticBatch, glowBatch, t.at[0], baseY, t.at[1], t.height, t.color);
      pushShadowQuad(aoBatch, t.at[0], baseY + 0.015, t.at[1], t.height * 0.72, t.height * 0.72);
    };
    const landing = HOUSE_DATA.first.stairs.landing;
    if (t.room === 'stairs') asPiece(landing.min, landing.max, baseY + t.height, push);
    else asPiece([t.at[0] - 0.3, t.at[1] - 0.3], [t.at[0] + 0.3, t.at[1] + 0.3], t.height, push);
  }

  // Carpeted stairs (`docs/house.json`: carpet upstairs & on the stairs!)
  if (floor === 'first') {
    const st = HOUSE_DATA.first.stairs;
    const S = HOUSE_DATA.story;
    const n = st.lower.steps;
    const dz = (st.lower.max[1] - st.lower.min[1]) / n;
    const xm = (st.lower.min[0] + st.lower.max[0]) * 0.5;
    const ww = st.lower.max[0] - st.lower.min[0];
    asPiece(st.lower.min, st.lower.max, st.landing.height, () => {
      for (let i = 0; i < n; i++) {
        const top = (st.landing.height * (i + 1)) / (n + 1);
        pushBox(carpetBatch, xm, top * 0.5, st.lower.max[1] - dz * (i + 0.5), ww, top, dz, '#ffffff');
      }
    });
    const treeTop = Math.max(0, ...data.trees.filter((t) => t.room === 'stairs').map((t) => t.height));
    asPiece(st.landing.min, st.landing.max, st.landing.height + treeTop, () => pushBox(
      carpetBatch,
      (st.landing.min[0] + st.landing.max[0]) * 0.5,
      st.landing.height - 0.1,
      (st.landing.min[1] + st.landing.max[1]) * 0.5,
      ww,
      0.2,
      st.landing.max[1] - st.landing.min[1],
      '#ffffff',
    ));
    const k = st.upper.steps;
    const dx = (st.upper.max[0] - st.upper.min[0]) / k;
    asPiece(st.upper.min, st.upper.max, S, () => {
      for (let i = 0; i < k; i++) {
        const top = st.landing.height + ((S - st.landing.height) * (i + 1)) / k;
        pushBox(carpetBatch, st.upper.max[0] - dx * (i + 0.5), top - 0.15, (st.upper.min[1] + st.upper.max[1]) * 0.5, dx, 0.3, st.upper.max[1] - st.upper.min[1], '#ffffff');
      }
    });
    if (!below) pushBox(staticBatch, 6.4, -0.025, 4.9, 13.4, 0.04, 10.6, '#d9d0c2');
    asPiece(st.upper.min, st.upper.max, S, () => pushBox(
      staticBatch,
      (st.upper.min[0] + st.upper.max[0]) * 0.5,
      st.landing.height * 0.5,
      (st.upper.min[1] + st.upper.max[1]) * 0.5,
      st.upper.max[0] - st.upper.min[0],
      st.landing.height,
      st.upper.max[1] - st.upper.min[1],
      '#e6dfd4',
    ));
    asPiece(st.landing.min, st.landing.max, st.landing.height + treeTop, () => pushBox(
      staticBatch,
      (st.landing.min[0] + st.landing.max[0]) * 0.5,
      st.landing.height * 0.5,
      (st.landing.min[1] + st.landing.max[1]) * 0.5,
      ww,
      st.landing.height,
      st.landing.max[1] - st.landing.min[1],
      '#e6dfd4',
    ));

  }
  if (floor === 'first' && !below) {
    // The telephone on the island, for calling Nana and Paps, or Grandma.
    asPiece([10.06, 2.2], [10.26, 2.4], 1.06, () => {
      pushRoundedBox(staticBatch, 10.16, 0.975, 2.3, 0.19, 0.05, 0.17, 0.02, '#e0486f', 0, 2);
      pushRoundedBox(staticBatch, 10.16, 1.035, 2.26, 0.22, 0.036, 0.05, 0.016, '#f2789a', 0, 2);
      for (const s of [-1, 1]) pushRoundedBox(staticBatch, 10.16 + s * 0.085, 1.016, 2.26, 0.05, 0.05, 0.06, 0.018, '#f2789a', 0, 2);
      for (let i = 0; i < 9; i++) pushBox(staticBatch, 10.124 + (i % 3) * 0.036, 1.003, 2.322 + Math.floor(i / 3) * 0.024, 0.022, 0.008, 0.015, '#fff4f7');
    });
    // Outside porch, driveway, herb bed, textured frosty lawns, privacy fence & winter pines!
    const out = HOUSE_DATA.outside;
    // The street lies lower than the snow on both sides of it.
    pushBox(lawnBatch, 6.2, -0.06, 0.29, 68, 0.08, 38.58, '#ffffff');
    pushBox(lawnBatch, 6.2, -0.06, 31.75, 68, 0.08, 10.5, '#ffffff');
    pushBox(staticBatch, (out.porch.min[0] + out.porch.max[0]) * 0.5, 0.04, (out.porch.min[1] + out.porch.max[1]) * 0.5, out.porch.max[0] - out.porch.min[0], 0.12, out.porch.max[1] - out.porch.min[1], '#c9c2b6');
    pushBox(staticBatch, (out.driveway.min[0] + out.driveway.max[0]) * 0.5, -0.01, (out.driveway.min[1] + out.driveway.max[1]) * 0.5, out.driveway.max[0] - out.driveway.min[0], 0.04, out.driveway.max[1] - out.driveway.min[1], '#9a9894');
    pushBox(staticBatch, (out.herbs.min[0] + out.herbs.max[0]) * 0.5, out.herbs.height * 0.5, (out.herbs.min[1] + out.herbs.max[1]) * 0.5, out.herbs.max[0] - out.herbs.min[0], out.herbs.height, out.herbs.max[1] - out.herbs.min[1], '#4e6c4e');
    const fz = -9.6;
    pushBox(staticBatch, 6.2, 0.35, fz, 25.0, 0.09, 0.08, '#7a5c44');
    pushBox(staticBatch, 6.2, 1.48, fz, 25.0, 0.09, 0.08, '#7a5c44');
    for (let fx = -6; fx <= 18.4; fx += 0.44) {
      pushBox(staticBatch, fx, 0.90, fz + 0.04, 0.38, 1.80, 0.04, (Math.round(fx * 2) % 2 === 0) ? '#8d6c50' : '#806046');
    }
    for (let pxPost = -6; pxPost <= 18; pxPost += 3.0) {
      pushBox(staticBatch, pxPost, 0.96, fz - 0.02, 0.14, 1.92, 0.14, '#5e4430');
    }
    for (const [tx, tz, thT] of [[-2.4, -10.8, 3.6], [3.6, -11.2, 4.1], [11.2, -10.9, 3.8], [15.8, -11.3, 3.5]] as const) {
      pushBranchedTree(staticBatch, glowBatch, tx, 0, tz, thT, '#3c5a46');
    }
    const ft = out.frontTree;
    const trunk = new THREE.CylinderGeometry(0.16, 0.24, ft.height * 0.5, 8);
    pushGeo(staticBatch, trunk, '#4e3c32', new THREE.Matrix4().makeTranslation(ft.at[0], ft.height * 0.25, ft.at[1]));
  }

  if (floor === 'upper') {
    // The floor itself, with the opening over the stairs and the hall.
    const [hx0, hz0, hx1, hz1] = STAIR_OPENING;
    const slab = (x0: number, z0: number, x1: number, z1: number, y: number, h: number, col: string) =>
      pushBox(staticBatch, (x0 + x1) * 0.5, y, (z0 + z1) * 0.5, x1 - x0, h, z1 - z0, col);
    for (const [x0, z0, x1, z1] of [[-0.06, -0.02, 12.27, hz0], [hx0, hz1, 12.27, 9.84], [-0.06, hz0, hx0, 7.69], [hx1, hz0, 12.27, hz1]] as const) {
      slab(x0, z0, x1, z1, -0.06, 0.06, '#d6c9b4');
    }
    // The front of the house under it, and the snow on the garage roof.
    slab(hx0 - 0.08, 9.8, 12.27, 9.84, -1.5, 2.86, '#cfc8bc');
    slab(-0.1, 7.69, hx0 - 0.08, 12.3, -0.2, 0.2, '#eef2f6');
    // Its cut edge, as thick as the floor is.
    const deep = HOUSE_DATA.story - HOUSE_DATA.ceiling;
    slab(hx0 - 0.04, hz0 - 0.04, hx1 + 0.04, hz0, -deep / 2 - 0.004, deep, '#f2eee8');
    slab(hx0 - 0.04, hz0, hx0, hz1, -deep / 2 - 0.004, deep, '#f2eee8');
    slab(hx1, hz0, hx1 + 0.04, hz1, -deep / 2 - 0.004, deep, '#f2eee8');
    // Ella's round bedroom ceiling lamp with hanging glass drops (folds away cleanly if blocking camera!)
    asPiece([9.8, 0.9], [11.2, 2.0], 2.35, () => {
      const lx = 10.55, lz = 1.45;
      pushBox(staticBatch, lx, 2.28, lz, 0.02, 0.24, 0.02, '#c8ced4');
      const drum = new THREE.CylinderGeometry(0.24, 0.24, 0.14, 18, 1, true);
      pushGeo(glowBatch, drum, '#fff6dc', new THREE.Matrix4().makeTranslation(lx, 2.12, lz));
      const rim = new THREE.TorusGeometry(0.24, 0.012, 6, 18);
      rim.rotateX(Math.PI / 2);
      pushGeo(staticBatch, rim, '#dce2e8', new THREE.Matrix4().makeTranslation(lx, 2.19, lz));
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const dropLen = 0.07 + (i % 3) * 0.045;
        const drop = new THREE.OctahedronGeometry(0.022);
        pushGeo(glowBatch, drop, '#e8f4fc', new THREE.Matrix4().makeTranslation(lx + Math.cos(a) * 0.21, 2.02 - dropLen, lz + Math.sin(a) * 0.21));
      }
    });
  }

  // Bake build-time soft ambient occlusion directly into vertex colors (self-AO folds cleanly with pieces!).
  bakeFloorAmbientOcclusion(data, [staticBatch, carpetBatch, tileBatch, stoneBatch]);
  if (below) for (const b of [staticBatch, carpetBatch, stoneBatch, glowBatch, aoBatch]) b.pieceTop.fill(0);

  if (roomChunksOut && !below) {
    const validRooms = data.rooms.filter((r) => r.floor !== 'void');
    const chunkMap = new Map<string, RoomChunk>();
    finalizeBatchByRoom(group, staticBatch, mats.solid, `house-static-${floor}`, floor, validRooms, chunkMap);
    finalizeBatchByRoom(group, carpetBatch, mats.carpet, `house-carpet-${floor}`, floor, validRooms, chunkMap);
    finalizeBatchByRoom(group, tileBatch, mats.tile, `house-tile-${floor}`, floor, validRooms, chunkMap);
    finalizeBatchByRoom(group, stoneBatch, mats.stone, `house-stone-${floor}`, floor, validRooms, chunkMap);
    if (lawnBatch.idx.length > 0) group.add(finalizeBatch(lawnBatch, mats.lawn, `house-lawn-${floor}`));
    finalizeBatchByRoom(group, glassBatch, mats.glass, `house-glass-${floor}`, floor, validRooms, chunkMap);
    finalizeBatchByRoom(group, glowBatch, mats.glow, `house-glow-${floor}`, floor, validRooms, chunkMap);
    finalizeBatchByRoom(group, aoBatch, mats.ao, `house-ao-${floor}`, floor, validRooms, chunkMap);
    roomChunksOut.push(...chunkMap.values());
  } else {
    group.add(finalizeBatch(staticBatch, mats.solid, `house-static-${floor}`));
    if (carpetBatch.idx.length > 0) group.add(finalizeBatch(carpetBatch, mats.carpet, `house-carpet-${floor}`));
    if (tileBatch.idx.length > 0) group.add(finalizeBatch(tileBatch, mats.tile, `house-tile-${floor}`));
    if (stoneBatch.idx.length > 0) group.add(finalizeBatch(stoneBatch, mats.stone, `house-stone-${floor}`));
    if (lawnBatch.idx.length > 0) group.add(finalizeBatch(lawnBatch, mats.lawn, `house-lawn-${floor}`));
    if (glassBatch.idx.length > 0) group.add(finalizeBatch(glassBatch, mats.glass, `house-glass-${floor}`));
    if (glowBatch.idx.length > 0) group.add(finalizeBatch(glowBatch, mats.glow, `house-glow-${floor}`));
    if (aoBatch.idx.length > 0) group.add(finalizeBatch(aoBatch, mats.ao, `house-ao-${floor}`));
  }
  return group;
}

interface RoomDimDef {
  id: string;
  idx: number;
  floor: HouseFloorId;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** How far it is from a point of a room to the end of the room, straight towards the camera (`dx`, `dz` of length 1). */
export function roomAhead(outline: ReadonlyArray<readonly [number, number]>, x: number, z: number, dx: number, dz: number): number {
  let ahead = Infinity;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [ax, az] = outline[i], [bx, bz] = outline[j];
    // Beside the way she looks (`a`, `b`) and along it.
    const a = (ax - x) * dz - (az - z) * dx, b = (bx - x) * dz - (bz - z) * dx;
    if (a > 0 === b > 0) continue;
    const t = a / (a - b);
    const d = (ax + (bx - ax) * t - x) * dx + (az + (bz - az) * t - z) * dz;
    if (d > 0) ahead = Math.min(ahead, d);
  }
  return Number.isFinite(ahead) ? ahead : 0;
}

/**
 * Does a wall go down? One that has Ella on one side and the camera on the other does, and so do the walls of the
 * rooms in front of hers. An outer wall belongs to her own room and every other, so only the first counts for it.
 */
export function wallGivesWay(
  wall: Pick<FoldingWall, 'from' | 'to' | 'outer'>,
  x: number, z: number, dx: number, dz: number,
  roomFront: number,
  cameraAt = 4.8,
): boolean {
  const [ax, az] = wall.from, [bx, bz] = wall.to;
  const len = Math.hypot(bx - ax, bz - az) || 1;
  let nx = (bz - az) / len, nz = -(bx - ax) / len;
  if (nx * dx + nz * dz < 0) { nx = -nx; nz = -nz; }
  const faces = nx * dx + nz * dz;
  const off = (ax - x) * nx + (az - z) * nz;
  if (off > 0.02 && (faces > 0.35 || cameraAt * faces > off - 0.15)) return true;
  if (wall.outer) return false;
  const a = (ax - x) * dx + (az - z) * dz, b = (bx - x) * dx + (bz - z) * dz;
  return Math.min(a, b) > roomFront - 0.85 && Math.max(a, b) > 0.3;
}

/** From the yard the house stays whole: only a wall that really stands between her and the camera goes down. */
export function wallHidesHer(wall: Pick<FoldingWall, 'from' | 'to'>, x: number, z: number, dx: number, dz: number, cameraAt = 4.8, beside = 0.55): boolean {
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, px = wall.from[0] + (wall.to[0] - wall.from[0]) * t - x, pz = wall.from[1] + (wall.to[1] - wall.from[1]) * t - z;
    const along = px * dx + pz * dz;
    if (along > 0 && along < cameraAt && Math.abs(px * dz - pz * dx) < beside) return true;
  }
  return false;
}

/** The opening in the upper floor over the stairs and the front hall: x0, z0, x1, z1. */
const STAIR_OPENING = [6.302, 4.33, 8.356, 9.712] as const;

/** The part of the first floor that one sees from upstairs through the opening. */
function hallBelow(): HouseFloorData {
  const d = HOUSE_DATA.first;
  const rooms = ['hall', 'backhall', 'dining'];
  return {
    ...d,
    rooms: d.rooms.filter((r) => rooms.includes(r.id)),
    walls: d.walls.filter((w) => {
      const xs = [w.from[0], w.to[0]], zs = [w.from[1], w.to[1]];
      // The front wall and the garage turn their backs to the camera.
      return Math.min(...xs) > 4 && Math.max(...xs) < 8.5 && Math.min(...zs) > 4.2 && Math.max(...zs) < 9.75 && Math.min(...zs) < 9;
    }),
    things: d.things.filter((t) => t.room === 'hall' || t.name === 'dark bench' || t.name === 'long table'),
    trees: d.trees.filter((t) => t.room === 'stairs' || t.room === 'backhall'),
  };
}

const _unusedColorRef = 0;
void _unusedColorRef;

export class HouseView {
  readonly group = new THREE.Group();
  readonly firstGroup: THREE.Group;
  readonly upperGroup: THREE.Group;
  private readonly foldWalls: FoldingWall[] = [];
  private readonly roomChunks: RoomChunk[] = [];
  private readonly cullFrustum = new THREE.Frustum();
  private readonly cullProjScreen = new THREE.Matrix4();
  private activeRoomId = '';
  private lastVisibleRooms = 0;
  private lastTotalRooms = 0;
  private readonly viewElla = uniform(new THREE.Vector3());
  private readonly viewToCamera = uniform(new THREE.Vector2(0, 1));
  private readonly viewLength = uniform(4.8);
  private readonly viewOpen = uniform(0);
  /** How far in front of Ella her room ends. What stands beyond is in another room. */
  private readonly viewRoomEnd = uniform(9);
  private roomFront = 9;
  private readonly wallMat: THREE.MeshLambertNodeMaterial;
  private readonly activeRoomIdxU = uniform(-1);
  private readonly dimDefs: RoomDimDef[] = [];
  private readonly dimMeshFirst: THREE.Mesh;
  private readonly dimMeshUpper: THREE.Mesh;
  private readonly solidMat: THREE.MeshLambertNodeMaterial;
  private readonly carpetMat: THREE.MeshLambertNodeMaterial;
  private readonly tileMat: THREE.MeshLambertNodeMaterial;
  private readonly stoneMat: THREE.MeshLambertNodeMaterial;
  private readonly lawnMat: THREE.MeshLambertNodeMaterial;
  private readonly glowMat: THREE.MeshBasicNodeMaterial;
  private readonly glassMat: THREE.MeshBasicNodeMaterial;
  private readonly dimMat: THREE.MeshBasicNodeMaterial;
  private readonly aoMat: THREE.MeshBasicNodeMaterial;
  private readonly ellaShadowMat: THREE.MeshBasicNodeMaterial;
  private readonly ellaShadowMesh: THREE.Mesh;
  private readonly glowPoolMat: THREE.MeshBasicNodeMaterial;
  private readonly lakeTex: THREE.Texture;
  private readonly glowPoolTex: THREE.Texture;
  private readonly softShadowTex: THREE.Texture;
  private readonly skyTex: ReturnType<typeof createSkyBackdropTexture>;
  private readonly carpetTex: THREE.Texture;
  private readonly tileTex: THREE.Texture;
  private readonly stoneTex: THREE.Texture;
  private readonly lawnTex: THREE.Texture;
  private readonly fridgeMagTex: ReturnType<typeof createFridgeMagnetsTexture>;
  private readonly geckoTvTex: ReturnType<typeof createGeckoTvTexture>;
  private readonly livingDetails: HouseLivingDetails;
  /** The family, while it goes about. */
  walkers: ReadonlyArray<{ floor: HouseFloorId; at: readonly [number, number] }> = [];
  private lastLearnedKey = '';
  private lastTvTick = -1;
  private readonly ringMesh: THREE.Mesh;
  private readonly touchRig: HouseTouchRig;
  readonly family: FamilyView;
  readonly yard = new HouseYard();
  /** What `fun.ts` knows. The game puts its own here. */
  fun = new HouseFun();
  private activeFloor: HouseFloorId = 'first';
  private timeOfDay: 'morning' | 'evening' = 'morning';
  /** The way she goes, for her tracks in the snow. */
  facing: [number, number] = [0, 1];

  /**
   * A piece that stands between the camera and Ella, and is tall enough to hide more than her legs, sinks to the
   * floor as a whole. It costs no extra draw and no transparency, and nothing is ever cut open.
   */
  private foldAway(mat: THREE.MeshLambertNodeMaterial | THREE.MeshBasicNodeMaterial) {
    const piece = attribute<'vec4'>('piece', 'vec4');
    const tagged = attribute<'float'>('pieceTop', 'float');
    const hung = step(HUNG / 2, tagged);
    const top = tagged.sub(hung.mul(HUNG));
    const dir = this.viewToCamera;
    const away = piece.xy.sub(this.viewElla.xz);
    // A wall cabinet is thin across its wall. Is that wall between her and the camera?
    const alongZ = piece.z.lessThan(piece.w);
    const faces = alongZ.select(dir.x.abs(), dir.y.abs());
    const between = alongZ.select(away.x.mul(dir.x), away.y.mul(dir.y));
    const wallGone = hung.mul(step(0.35, faces)).mul(smoothstep(0, 0.1, between));
    const nearEdge = away.dot(dir).sub(dir.x.abs().mul(piece.z)).sub(dir.y.abs().mul(piece.w));
    const sideGap = away.x.mul(dir.y).sub(away.y.mul(dir.x)).abs().sub(dir.y.abs().mul(piece.z)).sub(dir.x.abs().mul(piece.w));
    const sight = this.viewElla.y.add(0.75).add(max(nearEdge, 0).mul(0.33));
    const hides = smoothstep(-0.25, 0.05, nearEdge)
      .mul(float(1).sub(smoothstep(this.viewLength.sub(0.2), this.viewLength.add(0.3), nearEdge)))
      .mul(float(1).sub(smoothstep(0.3, 0.6, sideGap)))
      .mul(smoothstep(0, 0.12, top.sub(sight)));
    // Furniture of the rooms in front goes with their walls, and her own room is seen whole.
    const beyond = smoothstep(this.viewRoomEnd.sub(0.3), this.viewRoomEnd.add(0.05), nearEdge)
      .mul(float(1).sub(smoothstep(4.5, 5.5, sideGap)))
      .mul(smoothstep(0.2, 0.3, top));
    const stands = varying(clamp(float(1).sub(max(max(hides, beyond), wallGone).mul(this.viewOpen)), 0, 1));
    mat.positionNode = vec3(positionGeometry.x, positionGeometry.y.mul(stands), positionGeometry.z);
    mat.maskNode = stands.greaterThan(0.06);
  }

  constructor() {
    this.group.name = 'mo-measured-house';
    this.group.visible = false;

    this.carpetTex = createCarpetTexture();
    this.tileTex = createTileFloorTexture();
    this.stoneTex = createStoneCounterTexture();
    this.lawnTex = createWinterLawnTexture();
    this.lakeTex = createEveningLakePaintingTexture();
    this.glowPoolTex = createWarmGlowPoolTexture();
    this.softShadowTex = createSoftShadowTexture();
    this.skyTex = createSkyBackdropTexture();

    // Baked vertex-color AO applies smoothly across walls, furniture, carpet, laminate tile & countertops!
    this.solidMat = new THREE.MeshLambertNodeMaterial({ vertexColors: true, side: THREE.FrontSide });
    this.carpetMat = new THREE.MeshLambertNodeMaterial({ map: this.carpetTex, vertexColors: true, side: THREE.FrontSide });
    this.tileMat = new THREE.MeshLambertNodeMaterial({ map: this.tileTex, vertexColors: true, side: THREE.FrontSide });
    this.stoneMat = new THREE.MeshLambertNodeMaterial({ map: this.stoneTex, vertexColors: true, side: THREE.FrontSide });
    this.lawnMat = new THREE.MeshLambertNodeMaterial({ map: this.lawnTex, side: THREE.FrontSide });
    this.glowMat = new THREE.MeshBasicNodeMaterial({ vertexColors: true });
    this.glassMat = new THREE.MeshBasicNodeMaterial({ vertexColors: true, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });
    this.dimMat = new THREE.MeshBasicNodeMaterial({ color: 0x262e3e, transparent: true, opacity: 0.36, side: THREE.DoubleSide, depthWrite: false });
    this.dimMat.maskNode = attribute<'float'>('roomIdx', 'float').sub(this.activeRoomIdxU).abs().greaterThan(0.25);
    this.aoMat = new THREE.MeshBasicNodeMaterial({ map: this.softShadowTex, transparent: true, opacity: 0.65, side: THREE.DoubleSide, depthWrite: false });
    this.ellaShadowMat = new THREE.MeshBasicNodeMaterial({ map: this.softShadowTex, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false });
    this.glowPoolMat = new THREE.MeshBasicNodeMaterial({ map: this.glowPoolTex, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false });

    for (const mat of [this.solidMat, this.carpetMat, this.stoneMat, this.glowMat, this.aoMat]) this.foldAway(mat);

    // Walls go down as a whole: `scale.y` of the mesh is what is left of their height.
    this.wallMat = new THREE.MeshLambertNodeMaterial({ vertexColors: true, side: THREE.FrontSide });
    const left = modelWorldMatrix.mul(vec4(0, 1, 0, 0)).y;
    const spans = attribute<'float'>('pieceTop', 'float');
    const under = float(1).sub(left).div(1 - WALL_STUB).mul(spans);
    this.wallMat.positionNode = vec3(positionGeometry.x, positionGeometry.y.mul(float(1).sub(under)).sub(under.mul(0.08).div(left)), positionGeometry.z);

    const mats = {
      wall: this.wallMat,
      solid: this.solidMat,
      carpet: this.carpetMat,
      tile: this.tileMat,
      stone: this.stoneMat,
      lawn: this.lawnMat,
      glass: this.glassMat,
      glow: this.glowMat,
      ao: this.aoMat,
    };

    this.firstGroup = buildFloorMesh('first', HOUSE_DATA.first, mats, this.foldWalls, false, this.roomChunks);
    this.upperGroup = buildFloorMesh('upper', HOUSE_DATA.upper, mats, this.foldWalls, false, this.roomChunks);
    const hall = buildFloorMesh('first', hallBelow(), mats, [], true);
    hall.name = 'house-hall-below';
    hall.position.y = -HOUSE_DATA.story;
    this.upperGroup.add(hall);
    this.upperGroup.visible = false;
    this.group.add(this.firstGroup, this.upperGroup);

    // One soft round shadow directly beneath Ella (zero extra dynamic lights!).
    this.ellaShadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 0.92), this.ellaShadowMat);
    this.ellaShadowMesh.rotation.x = -Math.PI / 2;
    this.ellaShadowMesh.name = 'house-ella-shadow';
    this.group.add(this.ellaShadowMesh);
    this.family = new FamilyView({ first: this.firstGroup, upper: this.upperGroup }, this.ellaShadowMat);

    // The yard. Its two doors hang in the front walls and go down with them.
    this.firstGroup.add(this.yard.group);
    this.group.add(this.yard.little);
    const hangs = (x: number, z: number, door: THREE.Mesh) => this.foldWalls.find((w) => w.floor === 'first' && w.from[1] === w.to[1]
      && Math.abs(w.from[1] - z) < 0.1 && Math.min(w.from[0], w.to[0]) < x && Math.max(w.from[0], w.to[0]) > x)?.with.push(door);
    hangs(7.36, 9.73, this.yard.doorLeaf);
    hangs(3.2, 12.19, this.yard.garageDoor);

    // One large black-framed evening lake painting (no people!) hung on the smooth red dining wall.
    const diningRoom = HOUSE_DATA.first.rooms.find((r) => r.id === 'dining');
    if (diningRoom) {
      const maxX = Math.max(...diningRoom.outline.map((p) => p[0]));
      const minZ = Math.min(...diningRoom.outline.map((p) => p[1]));
      const maxZ = Math.max(...diningRoom.outline.map((p) => p[1]));
      const artZ = minZ + (maxZ - minZ) * 0.34;
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 1.08, 1.78),
        new THREE.MeshLambertNodeMaterial({ color: 0x1a181c }),
      );
      frame.position.set(maxX - 0.135, 1.56, artZ);
      const art = new THREE.Mesh(
        new THREE.PlaneGeometry(1.62, 0.94),
        new THREE.MeshBasicNodeMaterial({ map: this.lakeTex }),
      );
      art.position.set(maxX - 0.168, 1.56, artZ);
      art.rotation.y = -Math.PI / 2;
      this.firstGroup.add(frame, art);
      this.foldWalls.find((w) => w.floor === 'first' && w.side === 'east')?.with.push(frame, art);
    }

    // Soft warm glow pools merged into ONE draw around the living room fireplace & two bay-window lamps.
    const poolBatch = newBatch();
    const fp = HOUSE_DATA.first.things.find((th) => th.name.includes('fireplace'));
    if (fp) {
      const pg = new THREE.PlaneGeometry(3.2, 3.0);
      pg.rotateX(-Math.PI / 2);
      pushGeo(poolBatch, pg, '#ffffff', new THREE.Matrix4().makeTranslation(fp.max[0] + 0.95, 0.024, (fp.min[1] + fp.max[1]) * 0.5));
    }
    for (const lp of HOUSE_DATA.first.things.filter((th) => th.name.startsWith('lamp '))) {
      const pg = new THREE.PlaneGeometry(2.1, 2.1);
      pg.rotateX(-Math.PI / 2);
      pushGeo(poolBatch, pg, '#ffffff', new THREE.Matrix4().makeTranslation((lp.min[0] + lp.max[0]) * 0.5, 0.024, (lp.min[1] + lp.max[1]) * 0.5 + 0.35));
    }
    if (poolBatch.idx.length > 0) this.firstGroup.add(finalizeBatch(poolBatch, this.glowPoolMat, 'house-glow-pools'));

    // Winter sky backdrop planes merged into ONE draw outside bay window, patio door & horizons!
    const skyMat = new THREE.MeshBasicNodeMaterial({ map: this.skyTex.texture, side: THREE.DoubleSide });
    const skyBatch = newBatch();
    // All the way round, for the view can be turned.
    for (const [x, z, turn] of [[6.2, -13, 0], [30.2, 11, -Math.PI / 2], [6.2, 35, Math.PI], [-17.8, 11, Math.PI / 2]] as const) {
      pushGeo(skyBatch, new THREE.PlaneGeometry(48, 16), '#ffffff', new THREE.Matrix4().makeRotationY(turn).setPosition(x, 6.2, z));
    }
    this.firstGroup.add(finalizeBatch(skyBatch, skyMat, 'house-sky'));

    // Dynamic magnetic **letters** on fridge front (`faces: "back"` = window side `-z`!)
    this.fridgeMagTex = createFridgeMagnetsTexture();
    const fridgeThing = HOUSE_DATA.first.things.find((th) => th.name === 'fridge');
    let fridgeMagMesh: THREE.Mesh | null = null;
    if (fridgeThing) {
      const fw = fridgeThing.max[0] - fridgeThing.min[0];
      const fh = fridgeThing.top - fridgeThing.base;
      fridgeMagMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(fw * 0.96, fh * 0.96),
        new THREE.MeshBasicNodeMaterial({ map: this.fridgeMagTex.texture }),
      );
      fridgeMagMesh.position.set((fridgeThing.min[0] + fridgeThing.max[0]) * 0.5, fridgeThing.base + fh * 0.5, fridgeThing.min[1] - 0.015);
      fridgeMagMesh.rotation.y = Math.PI;
      this.firstGroup.add(fridgeMagMesh);
    }

    // Animated soft gecko family CanvasTexture on living room TV screen (`faces: "back"` = `-z`!)
    this.geckoTvTex = createGeckoTvTexture();
    const tvThing = HOUSE_DATA.first.things.find((th) => th.room === 'living' && th.name === 'television');
    if (tvThing) {
      const tw = tvThing.max[0] - tvThing.min[0];
      const thH = tvThing.top - tvThing.base;
      const tvMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(tw * 0.90, thH * 0.84),
        new THREE.MeshBasicNodeMaterial({ map: this.geckoTvTex.texture }),
      );
      tvMesh.position.set((tvThing.min[0] + tvThing.max[0]) * 0.5, tvThing.base + thH * 0.52, tvThing.min[1] - 0.015);
      tvMesh.rotation.y = Math.PI;
      this.firstGroup.add(tvMesh);
    }

    // Per-room dim veils batched into ONE draw per floor using `roomIdx` attribute + `activeRoomIdxU`!
    let nextDimIdx = 0;
    const buildDimBatch = (fId: HouseFloorId, fData: HouseFloorData): THREE.Mesh => {
      const pos: number[] = [];
      const roomIdx: number[] = [];
      const idx: number[] = [];
      for (const r of fData.rooms) {
        if (r.floor === 'void') continue;
        const xs = r.outline.map((p) => p[0]);
        const zs = r.outline.map((p) => p[1]);
        const shape = new THREE.Shape(r.outline.map((p) => new THREE.Vector2(p[0], -p[1])));
        const vGeo = new THREE.ShapeGeometry(shape);
        vGeo.rotateX(-Math.PI / 2);
        const pAttr = vGeo.getAttribute('position') as THREE.BufferAttribute;
        const gIdx = vGeo.getIndex();
        const base = pos.length / 3;
        const rId = nextDimIdx++;
        for (let i = 0; i < pAttr.count; i++) {
          pos.push(pAttr.getX(i), pAttr.getY(i) + 0.035, pAttr.getZ(i));
          roomIdx.push(rId);
        }
        if (gIdx) for (let i = 0; i < gIdx.count; i++) idx.push(base + gIdx.getX(i));
        else for (let i = 0; i < pAttr.count; i++) idx.push(base + i);
        vGeo.dispose();
        this.dimDefs.push({
          id: r.id,
          idx: rId,
          floor: fId,
          minX: Math.min(...xs),
          maxX: Math.max(...xs),
          minZ: Math.min(...zs),
          maxZ: Math.max(...zs),
        });
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setAttribute('roomIdx', new THREE.Float32BufferAttribute(roomIdx, 1));
      geo.setIndex(idx);
      const m = new THREE.Mesh(geo, this.dimMat);
      m.name = `house-dim-${fId}`;
      return m;
    };
    this.dimMeshFirst = buildDimBatch('first', HOUSE_DATA.first);
    this.dimMeshUpper = buildDimBatch('upper', HOUSE_DATA.upper);
    this.firstGroup.add(this.dimMeshFirst);
    this.upperGroup.add(this.dimMeshUpper);
    this.livingDetails = createHouseLivingDetails();
    this.firstGroup.add(this.livingDetails.group);

    // Subtle soft gold glow ring under nearest interactive object
    this.ringMesh = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.44, 32),
      new THREE.MeshBasicNodeMaterial({ color: 0xf4c44e, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }),
    );
    this.ringMesh.rotation.x = -Math.PI / 2;
    this.ringMesh.visible = false;
    this.group.add(this.ringMesh);

    // Job 226 Batch 1 in-room interactive animations + soft outline on the thing itself (replaces floating diamond pips!).
    this.touchRig = createHouseTouchRig(fridgeMagMesh, this.glowPoolTex);
    this.firstGroup.add(this.touchRig.firstGroup);
    this.upperGroup.add(this.touchRig.upperGroup);
    this.group.add(this.touchRig.outlineMesh);
  }

  setVisible(v: boolean) {
    this.group.visible = v;
  }

  setTimeOfDay(mode: 'morning' | 'evening') {
    if (this.timeOfDay === mode) return;
    this.timeOfDay = mode;
    this.skyTex.draw(mode);
    this.dimMat.color.setHex(mode === 'evening' ? 0x0e1424 : 0x262e3e);
    this.dimMat.opacity = mode === 'evening' ? 0.44 : 0.32;
    this.glassMat.color.setHex(mode === 'evening' ? 0x9abbe4 : 0xffffff);
    this.glassMat.opacity = mode === 'evening' ? 0.42 : 0.30;
    this.glowPoolMat.opacity = mode === 'evening' ? 0.78 : 0.16;
  }

  getTimeOfDay(): 'morning' | 'evening' {
    return this.timeOfDay;
  }

  updateFridgeMagnets(learnedWords: readonly string[]) {
    const key = learnedWords.join(',');
    if (key === this.lastLearnedKey) return;
    this.lastLearnedKey = key;
    this.fridgeMagTex.draw(learnedWords);
  }

  sync(
    ellaX: number,
    ellaY: number,
    ellaZ: number,
    floor: HouseFloorId,
    nearestX: number | null,
    nearestZ: number | null,
    elapsed: number,
    dt: number,
    camZ = ellaZ + 6.4,
    camX = ellaX,
    /** The way from her to the camera, seen from above. */
    dirX = 0,
    dirZ = 1,
    touchState?: HouseTouchState,
    activeTouchBox: TouchBox | null = null,
    openView = true,
    onDoorSwing?: () => void,
  ) {
    this.activeFloor = floor;
    this.firstGroup.visible = floor === 'first';
    this.upperGroup.visible = floor === 'upper';
    // Move Ella's soft contact shadow directly beneath her feet (clears 0.020 m rugs cleanly!).
    this.ellaShadowMesh.position.set(ellaX, ellaY + 0.028, ellaZ);

    const tvOn = touchState ? touchState.tvOn : true;
    const tvBoost = touchState && (touchState.counts.tv_living ?? 0) % 3 === 0 && (touchState.counts.tv_living ?? 0) > 0 ? 1.8 : 1.0;
    const tvStep = Math.floor(elapsed * 12);
    if (floor === 'first' && tvOn && tvStep !== this.lastTvTick) {
      this.lastTvTick = tvStep;
      this.geckoTvTex.draw(elapsed * tvBoost);
    }

    // Only the room Ella currently stands in shines at full brightness (1 batched draw per floor!).
    const room = roomAt(HOUSE_DATA[floor].rooms.filter((r) => r.floor !== 'void'), ellaX, ellaZ);
    const activeRoomId = room?.id ?? '';
    this.activeRoomId = activeRoomId;
    this.activeRoomIdxU.value = this.dimDefs.find((d) => d.floor === floor && d.id === activeRoomId)?.idx ?? -1;
    this.dimMeshFirst.visible = floor === 'first';
    this.dimMeshUpper.visible = floor === 'upper';

    // The house is cut open in front of Ella like a dollhouse: every wall between her and the camera glides down to a
    // low edge, and the furniture of those rooms with it. Her own room and all behind it stay whole. In a doorway the
    // room she left still counts.
    const inYard = floor === 'first' && isOutside(ellaX, ellaZ);
    const onStairs = Math.abs(ellaY) > 0.05 && !inYard;
    if (onStairs) this.roomFront = 0.9;
    else if (inYard) this.roomFront = 9;
    else if (room) this.roomFront = roomAhead(room.outline, ellaX, ellaZ, dirX, dirZ);
    const ease = dt === 0 ? 1 : Math.min(1, dt * 7);
    this.viewRoomEnd.value += ((onStairs && floor === 'first' ? 9 : this.roomFront) - this.viewRoomEnd.value) * ease;
    const step = dt === 0 ? 1 : dt / 0.32;
    for (const fw of this.foldWalls) {
      if (fw.floor !== floor) continue;
      const down = wallGivesWay(fw, ellaX, ellaZ, dirX, dirZ, this.roomFront) && (!inYard || wallHidesHer(fw, ellaX, ellaZ, dirX, dirZ));
      fw.down = Math.max(0, Math.min(1, fw.down + (down ? step : -step)));
      const left = 1 - (1 - WALL_STUB) * fw.down * fw.down * (3 - 2 * fw.down);
      fw.mesh.scale.y = left;
      for (const m of fw.with) {
        m.scale.y = left;
        m.visible = fw.down < 0.9;
      }
    }

    if (nearestX !== null && nearestZ !== null && !activeTouchBox) {
      this.ringMesh.visible = true;
      this.ringMesh.position.set(nearestX, ellaY * 0 + 0.04, nearestZ);
      const pulse = 1 + Math.sin(elapsed * 4.5) * 0.08;
      this.ringMesh.scale.setScalar(pulse);
    } else {
      this.ringMesh.visible = false;
    }

    if (touchState) {
      this.touchRig.sync(floor, touchState, activeTouchBox, this.timeOfDay, elapsed, dt, activeRoomId, ellaX, ellaZ, camX, camZ, dirX, dirZ, openView, onDoorSwing, this.walkers.filter((r) => r.floor === floor).map((r) => r.at));
    }
    if (floor === 'first') this.livingDetails.sync(elapsed, this.timeOfDay, this.touchRig.tankAway);
    this.yard.sync({
      dt, elapsed, floor, x: ellaX, y: ellaY, z: ellaZ, facingX: this.facing[0], facingZ: this.facing[1], camX, camZ, dirZ,
      riding: Boolean(touchState?.ridingScooter), parked: touchState?.scooterParked ?? [7.36, 8.65, 0], evening: this.timeOfDay === 'evening', fun: this.fun,
    });
  }

  /** Hide room-zone meshes outside the camera frustum (keeping active zone & exterior shown). */
  cullRoomsByCamera(camera: THREE.Camera) {
    camera.updateMatrixWorld();
    this.cullProjScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.cullFrustum.setFromProjectionMatrix(this.cullProjScreen);
    const activeZone = ROOM_ZONE[this.activeRoomId] ?? '';
    let shown = 0;
    let total = 0;
    for (const chunk of this.roomChunks) {
      if (chunk.floor !== this.activeFloor) continue;
      total++;
      const vis = chunk.id === 'outside' || chunk.id === activeZone || this.cullFrustum.intersectsBox(chunk.box);
      if (vis) shown++;
      for (const m of chunk.meshes) m.visible = vis;
    }
    this.lastVisibleRooms = shown;
    this.lastTotalRooms = total;
  }

  roomCullStats() {
    return { floor: this.activeFloor, visible: this.lastVisibleRooms, total: this.lastTotalRooms };
  }

  drawMirrorStroke(u0: number, v0: number, u1: number, v1: number) {
    this.touchRig.drawMirrorStroke(u0, v0, u1, v1);
  }

  clearMirrorStrokes() {
    this.touchRig.clearMirrorStrokes();
  }

  /** Where Ella stands and where the camera is. Pieces between the two fold away (`foldAway`). */
  setView(ellaX: number, ellaY: number, ellaZ: number, camX: number, camZ: number, open: boolean) {
    this.viewElla.value.set(ellaX, ellaY, ellaZ);
    const vx = camX - ellaX;
    const vz = camZ - ellaZ;
    const vLen = Math.hypot(vx, vz) || 1;
    const dx = vx / vLen;
    const dz = vz / vLen;
    this.viewToCamera.value.set(dx, dz);
    this.viewLength.value = vLen;
    this.viewOpen.value = open ? 1 : 0;
  }

  get floor(): HouseFloorId {
    return this.activeFloor;
  }

  dispose() {
    this.group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        (o as THREE.Mesh).geometry.dispose();
      }
    });
    this.yard.dispose();
    this.solidMat.dispose();
    this.carpetMat.dispose();
    this.tileMat.dispose();
    this.stoneMat.dispose();
    this.lawnMat.dispose();
    this.glowMat.dispose();
    this.glassMat.dispose();
    this.dimMat.dispose();
    this.aoMat.dispose();
    this.ellaShadowMat.dispose();
    this.glowPoolMat.dispose();
    this.wallMat.dispose();
    this.carpetTex.dispose();
    this.tileTex.dispose();
    this.stoneTex.dispose();
    this.lawnTex.dispose();
    this.lakeTex.dispose();
    this.glowPoolTex.dispose();
    this.softShadowTex.dispose();
    this.skyTex.texture.dispose();
    this.fridgeMagTex.texture.dispose();
    this.geckoTvTex.texture.dispose();
    this.touchRig.dispose();
    this.livingDetails.dispose();
    this.family.dispose();
  }
}
