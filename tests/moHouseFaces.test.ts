import { describe, expect, it } from 'vitest';
import { HOUSE_DATA } from '../src/house/data';
import { findHouseThing, getHouseCameraFocus, isSoftNoColliderThing, normalizeFaces } from '../src/house/faces';
import { resolveHousePosition } from '../src/house/geometry';

describe('House furniture facing & rainbow dumpling (docs/house.json)', () => {
  it('marks the fridge, living/parents TVs, and plant table as facing back toward the window side', () => {
    expect(normalizeFaces(findHouseThing('first', 'fridge')?.faces)).toEqual(['back']);
    expect(normalizeFaces(findHouseThing('first', 'television')?.faces)).toEqual(['back']);
    expect(normalizeFaces(findHouseThing('first', 'plant table')?.faces)).toEqual(['back']);
    expect(normalizeFaces(findHouseThing('upper', 'television')?.faces)).toEqual(['back']);
    expect(normalizeFaces(findHouseThing('upper', 'white shelf desk with television')?.faces)).toEqual(['right']);
  });

  it('swings the camera to the window (-z) side for back-facing interactives', () => {
    const f = getHouseCameraFocus('kitchen_fridge')!;
    expect(f.face).toBe('back');
    expect(f.camZ).toBeLessThan(f.lookZ);

    const tv = getHouseCameraFocus('living_tv')!;
    expect(tv.face).toBe('back');
    expect(tv.camZ).toBeLessThan(tv.lookZ);

    const pt = getHouseCameraFocus('plant_table')!;
    expect(pt.face).toBe('back');
    expect(pt.camZ).toBeLessThan(pt.lookZ);

    expect(getHouseCameraFocus('kitchen_bear')).toBeNull();
  });

  it('includes the soft rainbow dumpling on the sofa long seat with no collider', () => {
    const d = findHouseThing('first', 'rainbow dumpling');
    expect(d).toBeDefined();
    expect(isSoftNoColliderThing(d!)).toBe(true);
    const cx = (d!.min[0] + d!.max[0]) * 0.5;
    const cz = (d!.min[1] + d!.max[1]) * 0.5;
    const resolved = resolveHousePosition(cx, cz, 'first', 0.24);
    expect(Math.hypot(resolved.x - cx, resolved.z - cz)).toBeLessThan(0.01);
  });
});
