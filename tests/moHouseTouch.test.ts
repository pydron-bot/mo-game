import { describe, expect, it } from 'vitest';
import { type HouseFloorId } from '../src/house/data';
import { isFreeSpot, moveInHouse, nearestFreeSpot, updateStairFloor, wallBetween } from '../src/house/geometry';
import {
  HOUSE_TOUCH_ROWS,
  createInitialTouchState,
  findNearestTouchRow,
  stepHouseTouchState,
  triggerHouseTouch,
} from '../src/house/interactions';

const STEP = 0.08;
const key = (f: HouseFloorId, x: number, z: number) => `${f}:${Math.round(x / STEP)}:${Math.round(z / STEP)}`;

function reachablePlaces() {
  const start = nearestFreeSpot(9.2, 3.2, 'first');
  const seen = new Map<string, { floor: HouseFloorId; x: number; z: number }>();
  const open = [{ floor: 'first' as HouseFloorId, ...start }];
  seen.set(key('first', start.x, start.z), open[0]);
  while (open.length) {
    const at = open.pop()!;
    for (const [dx, dz] of [[STEP, 0], [-STEP, 0], [0, STEP], [0, -STEP]]) {
      const next = moveInHouse(at.x, at.z, dx, dz, at.floor);
      if (!isFreeSpot(next.x, next.z, at.floor)) continue;
      const floor = updateStairFloor(next.x, next.z, at.floor).floor;
      const k = key(floor, next.x, next.z);
      if (seen.has(k)) continue;
      seen.set(k, { floor, x: next.x, z: next.z });
      open.push({ floor, x: next.x, z: next.z });
    }
  }
  return [...seen.values()];
}

describe('Job 226 Batch 1 · data-driven house touch interactions', () => {
  it('excludes the home altar and nativity from playful interactions', () => {
    for (const row of HOUSE_TOUCH_ROWS) {
      expect(row.id.toLowerCase()).not.toContain('altar');
      expect(row.id.toLowerCase()).not.toContain('nativity');
      expect(row.thing.toLowerCase()).not.toContain('altar');
      expect(row.thing.toLowerCase()).not.toContain('nativity');
    }
  });

  it('keeps every standing spot free and reachable by walking from the kitchen', () => {
    const places = reachablePlaces();
    for (const row of HOUSE_TOUCH_ROWS) {
      expect(isFreeSpot(row.spot[0], row.spot[1], row.floor), `${row.id} spot blocked`).toBe(true);
      const near = findNearestTouchRow(row.spot[0], row.spot[1], row.floor, wallBetween, 1.65);
      expect(near, `${row.id} unreachable from own spot`).not.toBeNull();
      const canWalk = places.some(
        (p) => p.floor === row.floor && Math.hypot(p.x - row.spot[0], p.z - row.spot[1]) <= 0.45 && !wallBetween(p.x, p.z, row.spot[0], row.spot[1], row.floor),
      );
      expect(canWalk, `${row.id} unreachable walking from kitchen`).toBe(true);
    }
  });

  it('triggers every Batch-1 thing synchronously with toggles and 3rd-time surprises', () => {
    const st = createInitialTouchState();

    // 1. TV off -> on -> off? Actually starts ON: off, on, off (Wait: 1 off, 2 on, 3 off)
    expect(triggerHouseTouch(st, 'tv_living').handled).toBe(true);
    expect(st.tvOn).toBe(false);
    triggerHouseTouch(st, 'tv_living');
    expect(st.tvOn).toBe(true);

    // 2. Lamps & string lights twinkle
    triggerHouseTouch(st, 'lamp_living');
    expect(st.lamps.living).toBe(false);
    triggerHouseTouch(st, 'lamp_parents');
    expect(st.lamps.parents).toBe(false);
    triggerHouseTouch(st, 'lamp_ella');
    expect(st.lamps.ella).toBe(false);
    triggerHouseTouch(st, 'lamp_string');
    triggerHouseTouch(st, 'lamp_string');
    expect(st.stringMode).toBe('twinkle');

    // 3. Tap & steam + mirror drawing
    triggerHouseTouch(st, 'tap_hallbath');
    expect(st.tapOn).toBe(true);
    stepHouseTouchState(st, 2.0);
    expect(st.steamLevel).toBeGreaterThan(0.5);
    expect(triggerHouseTouch(st, 'mirror_hallbath').openMirrorDraw).toBe(true);

    // 4. Washer: off -> normal -> fast -> off
    triggerHouseTouch(st, 'washer_laundry');
    expect(st.washerMode).toBe('normal');
    const w2 = triggerHouseTouch(st, 'washer_laundry');
    expect(st.washerMode).toBe('fast');
    expect(w2.toast).toContain('Fast spin');
    triggerHouseTouch(st, 'washer_laundry');
    expect(st.washerMode).toBe('off');

    // 5. Fridge opens, snacks rotate
    const f1 = triggerHouseTouch(st, 'fridge_kitchen');
    expect(st.fridgeOpen).toBe(true);
    expect(f1.toast).toContain('mandarin');
    triggerHouseTouch(st, 'fridge_kitchen');
    expect(st.fridgeOpen).toBe(false);

    // 6. Snack truck bell, shutter & lights
    expect(triggerHouseTouch(st, 'truck_living').sound).toBe('truck_bell');
    expect(st.truckOpen).toBe(true);

    // 7. Fish come to her finger + swirl on 3rd call
    triggerHouseTouch(st, 'fish_living', 0.6);
    expect(st.fishTargetX).toBeCloseTo(0.6);
    expect(st.fishCallTimer).toBeGreaterThan(0);
    triggerHouseTouch(st, 'fish_living', -0.4);
    triggerHouseTouch(st, 'fish_living', 0.1);
    expect(st.fishSwirlTimer).toBeGreaterThan(0);

    // 8. Bed: 1st press sits, 2nd press starts dream
    const b1 = triggerHouseTouch(st, 'bed_ella');
    expect(st.sittingOnBed).toBe(true);
    expect(b1.startDream).toBeUndefined();
    const b2 = triggerHouseTouch(st, 'bed_ella');
    expect(b2.startDream).toBe(true);
  });
});
