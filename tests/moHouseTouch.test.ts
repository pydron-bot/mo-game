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
    const bad: string[] = [];
    for (const row of HOUSE_TOUCH_ROWS) {
      if (!isFreeSpot(row.spot[0], row.spot[1], row.floor)) bad.push(`${row.id}:blocked`);
      else if (!findNearestTouchRow(row.spot[0], row.spot[1], row.floor, wallBetween, 1.65)) bad.push(`${row.id}:no-nearest`);
      else if (!places.some((p) => p.floor === row.floor && Math.hypot(p.x - row.spot[0], p.z - row.spot[1]) <= 0.45 && !wallBetween(p.x, p.z, row.spot[0], row.spot[1], row.floor))) {
        bad.push(`${row.id}:unreachable`);
      }
    }
    expect(bad).toEqual([]);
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

  it('triggers every Batch-2 thing with hand moves, plush cycle, chair spin, chimes & scooter toggle', () => {
    const st = createInitialTouchState();

    // Every row has a valid Studio handMove
    for (const row of HOUSE_TOUCH_ROWS) {
      expect(row.handMove.length).toBeGreaterThan(0);
    }

    // Curtains & drawers
    expect(triggerHouseTouch(st, 'curtain_table').handMove).toBe('pull');
    expect(st.curtains.table).toBe(true);
    expect(triggerHouseTouch(st, 'curtain_ella').handled).toBe(true);
    expect(st.curtains.ella).toBe(true);
    triggerHouseTouch(st, 'drawer_parents');
    triggerHouseTouch(st, 'drawer_ella');
    triggerHouseTouch(st, 'drawer_guest');
    triggerHouseTouch(st, 'cupboard_laundry');
    expect(st.drawers).toEqual({ parents: true, ella: true, guest: true, laundry: true });

    // Plush cycle: hug -> toss -> put back
    expect(triggerHouseTouch(st, 'plush_dumpling').handMove).toBe('hug');
    expect(st.plush.dumpling).toBe('hug');
    expect(triggerHouseTouch(st, 'plush_dumpling').handMove).toBe('toss');
    expect(st.plush.dumpling).toBe('tossed');
    expect(triggerHouseTouch(st, 'plush_dumpling').handMove).toBe('pickup');
    expect(st.plush.dumpling).toBe('home');

    // Books, stockings, ringing trees, pot lid
    triggerHouseTouch(st, 'books_living');
    triggerHouseTouch(st, 'books_upperhall');
    expect(st.booksOut).toEqual({ living: true, upperhall: true });
    triggerHouseTouch(st, 'stockings_living');
    expect(st.stockingWave).toBeGreaterThan(1);
    expect(triggerHouseTouch(st, 'tree_dining').sound).toBe('tree_chime');
    expect(st.treeTimers.tree_dining).toBeGreaterThan(1);
    triggerHouseTouch(st, 'pot_kitchen');
    expect(st.potLidOpen).toBe(true);

    // Spinning office chairs
    triggerHouseTouch(st, 'chair_table_l');
    triggerHouseTouch(st, 'chair_table_r');
    stepHouseTouchState(st, 0.2);
    expect(st.chairSpin.left).toBeGreaterThan(0.5);
    expect(st.chairSpin.right).toBeLessThan(-0.5);

    // Toilet lids, shoe rack, scooter
    triggerHouseTouch(st, 'toilet_down');
    triggerHouseTouch(st, 'toilet_up');
    triggerHouseTouch(st, 'toilet_hallbath');
    expect(st.toiletOpen).toEqual({ down: true, up: true, hallbath: true });
    triggerHouseTouch(st, 'shoes_laundry');
    expect(st.shoesTidy).toBe(false);
    triggerHouseTouch(st, 'scooter_first');
    expect(st.ridingScooter).toBe(true);
    triggerHouseTouch(st, 'scooter_first');
    expect(st.ridingScooter).toBe(false);
  });
});
