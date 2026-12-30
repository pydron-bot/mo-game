import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { HOUSE_DATA, HOUSE_INTERACTIVES, WINTER_LIST_ITEMS } from '../src/house/data';
import { bakeFloorAmbientOcclusion, newBatch, pushBox } from '../src/house/furniture';
import { resolveHouseFloorKind } from '../src/house/renderer';
import {
  FIRST_COLLIDERS,
  ScooterLapTracker,
  UPPER_COLLIDERS,
  findNearestInteractive,
  isStorageRoomBlocked,
  resolveHousePosition,
  roomAtPoint,
  updateStairFloor,
} from '../src/house/geometry';
import {
  FRIDGE_MAGNET_WORDS,
  canOpenWordDoor,
  checkMagnetSpell,
  pictureDictionaryEntries,
  recognizeTone,
  wordsDueForDay,
} from '../src/words/engine';

describe('Job 214 measured house & Job 215 Vietnamese words', () => {
  it('loads docs/house.json directly with >= 25 interactive things and 10 winter items', () => {
    expect(HOUSE_DATA.story).toBe(2.75);
    expect(HOUSE_DATA.first.rooms.length).toBe(11);
    expect(HOUSE_DATA.upper.rooms.length).toBe(14);
    expect(HOUSE_INTERACTIVES.length).toBeGreaterThanOrEqual(25);
    expect(WINTER_LIST_ITEMS.length).toBe(10);
    // Verify left/right layout matches final measured plan: kitchen right, living left, Ella back-right.
    expect(roomAtPoint(10.5, 2.0, 'first')).toBe('Kitchen');
    expect(roomAtPoint(2.2, 2.0, 'first')).toBe('Living room');
    expect(roomAtPoint(10.5, 1.5, 'upper')).toBe("Ella's room");
    expect(roomAtPoint(10.5, 7.5, 'upper')).toBe('Guest room');
  });

  it('keeps the locked storage room strictly sealed and transitions smoothly up measured stairs', () => {
    expect(FIRST_COLLIDERS.length).toBeGreaterThan(20);
    expect(UPPER_COLLIDERS.some((s) => s.locked)).toBe(true);
    expect(isStorageRoomBlocked(7.4, 2.5)).toBe(true);
    // Stepping north toward lockeddoor (`z = 3.224`, `from = 2.55..3.31` along `x = 4.521..7.994`) stops outside!
    const clamped = resolveHousePosition(7.45, 3.35, 'upper', 0.24);
    expect(clamped.z).toBeGreaterThanOrEqual(3.5);

    // Stairs rise smoothly from lower flight -> landing -> upper floor.
    const low = updateStairFloor(7.9, 7.0, 'first');
    expect(low.floor).toBe('first');
    expect(low.y).toBeGreaterThan(0.5);
    const land = updateStairFloor(7.9, 4.9, 'first');
    expect(land.y).toBeCloseTo(1.85, 2);
    const top = updateStairFloor(6.42, 4.8, 'first');
    expect(top.floor).toBe('upper');
    // Six centimetres below the hall on the last step: she walks up to it, she does not jump.
    expect(top.y).toBeLessThanOrEqual(0);
    expect(top.y).toBeGreaterThan(-0.06);
    expect(updateStairFloor(6.2, 4.8, 'upper').y).toBe(0);
  });

  it('finds nearby interactive things and tracks full scooter laps around the stair ring', () => {
    const nearBed = findNearestInteractive(10.3, 1.5, 'upper', 1.65);
    expect(nearBed?.kind).toBe('bed');
    const nearMirror = findNearestInteractive(10.05, 4.7, 'upper', 1.65);
    expect(nearMirror?.kind).toBe('mirror_tones');
    expect(findNearestInteractive(0.5, 11.2, 'first', 1.0)).toBeNull();

    const lap = new ScooterLapTracker();
    expect(lap.observe('Dining room', 1.0).finished).toBe(false);
    expect(lap.observe('Kitchen', 1.5).finished).toBe(false);
    expect(lap.observe('Family table', 1.2).finished).toBe(false);
    expect(lap.observe('Living room', 1.3).finished).toBe(false);
    const done = lap.observe('Hall', 0.8);
    expect(done.finished).toBe(true);
    expect(done.timeSec).toBeCloseTo(5.0, 2);
    expect(lap.bestSec).toBeCloseTo(5.0, 2);
  });

  it('recognizes all 6 Vietnamese tones generously, spells fridge words, and gates word doors', () => {
    expect(recognizeTone([[0.2, 0.5], [0.5, 0.52], [0.8, 0.5]], 'ngang').matched).toBe(true);
    expect(recognizeTone([[0.2, 0.3], [0.5, 0.5], [0.8, 0.72]], 'huyen').matched).toBe(true);
    expect(recognizeTone([[0.2, 0.7], [0.5, 0.45], [0.8, 0.2]], 'sac').matched).toBe(true);
    expect(recognizeTone([[0.2, 0.4], [0.5, 0.78], [0.8, 0.48]], 'hoi').matched).toBe(true);
    expect(recognizeTone([[0.15, 0.55], [0.38, 0.28], [0.58, 0.65], [0.85, 0.18]], 'nga').matched).toBe(true);
    expect(recognizeTone([[0.45, 0.5], [0.47, 0.52]], 'nang').matched).toBe(true);

    const mo = FRIDGE_MAGNET_WORDS.find((w) => w.id === 'mo')!;
    expect(checkMagnetSpell('mơ', 'hoi', mo)).toBe(true);
    expect(checkMagnetSpell('mơ', 'sac', mo)).toBe(false);

    expect(canOpenWordDoor('mo', new Set(['dep']))).toBe(false);
    expect(canOpenWordDoor('mo', new Set(['dep', 'mo']))).toBe(true);
    expect(wordsDueForDay(1, new Set(['dep'])).some((w) => w.id === 'den')).toBe(true);
    expect(pictureDictionaryEntries(new Set(['dep'])).find((w) => w.id === 'dep')?.learned).toBe(true);
  });

  it('maps every room floor strictly to docs/house.json with zero wood floor surfaces remaining', () => {
    for (const room of [...HOUSE_DATA.first.rooms, ...HOUSE_DATA.upper.rooms]) {
      const kind = resolveHouseFloorKind(room.floor);
      if (room.floor === 'void') {
        expect(kind).toBeNull();
      } else {
        expect(kind).toBe(room.floor);
      }
    }
    const rendererSrc = readFileSync(resolve('src/house/renderer.ts'), 'utf8');
    const texturesSrc = readFileSync(resolve('src/house/textures.ts'), 'utf8');
    expect(rendererSrc).not.toMatch(/WOOD_ROOMS|createWoodFloorTexture|house-wood-/);
    expect(texturesSrc).not.toMatch(/createWoodFloorTexture/);
  });

  it('bakes soft ambient occlusion within [0.56, 1.0] near walls and corners', () => {
    const batch = newBatch();
    pushBox(batch, 0.25, 0.0, 0.25, 0.1, 0.02, 0.1, '#ffffff');
    pushBox(batch, 3.0, 1.2, 2.0, 0.2, 0.2, 0.2, '#ffffff');
    const res = bakeFloorAmbientOcclusion(HOUSE_DATA.first, [batch]);
    expect(res.minFactor).toBeGreaterThanOrEqual(0.56);
    expect(res.minFactor).toBeLessThan(0.95);
    expect(res.maxFactor).toBeCloseTo(1.0, 4);
  });
});
