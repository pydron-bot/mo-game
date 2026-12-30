import { it, expect } from 'vitest';
import { PerspectiveCamera } from 'three/webgpu';
import { MO_DOC_KINDS, createDefaultMoBundle, validateLevelDoc } from '../src/schema';
import { previewGame } from '../src/studio/preview';
import { checkCampaignRooms } from '../src/studio/ship';
import { roomWeather } from '../src/lacquer/weather';

it('places the quiet rooms and mirror opponent from the same layout in rehearsal and campaign', () => {
  const data = createDefaultMoBundle();
  for (const id of ['chapel', 'laughing_pavilion', 'mirror_stage'] as const) {
    const level = data.levels.find((l) => l.id === id)!;
    level.stage = id === 'mirror_stage' ? { x: 2, z: -3 } : { x: 2, z: -3, width: 2, depth: 1.5 };
    level.weather = 'rain';
    level.weatherStrength = 0.45;
    level.wind = -1.6;
    expect(validateLevelDoc(level)).toEqual([]);
    const { state } = previewGame(data, MO_DOC_KINDS.level, id);
    expect(state).toMatchObject({ weather: 'rain', weatherStrength: 0.45, wind: -1.6 });
    if (id === 'mirror_stage') expect(state.enemies[0]).toMatchObject({ x: 2, z: -3 });
    else expect(state.obstacles[0]).toMatchObject({ x: 2, z: -3, hw: 1, hh: 0.75 });
    checkCampaignRooms(data, 1);
    level.stage.x = level.startX;
    level.stage.z = level.startZ;
    expect(validateLevelDoc(level).length).toBeGreaterThan(0);
    expect(() => checkCampaignRooms(data, 1)).toThrow();
    delete level.stage;
  }
});
it('refuses out-of-budget or invalid settings', () => {
  const level = createDefaultMoBundle().levels[0];
  for (const v of [
    { wind: 4 },
    { weatherStrength: -1 },
    { weather: 'windstorm' },
    { stage: { x: 2, z: 4 } },
  ]) {
    expect(validateLevelDoc({ ...level, ...v } as typeof level).length).toBeGreaterThan(0);
  }
});
it('reuses the weather pool through mode changes, reduces motion and disables clear skies', () => {
  const view = roomWeather();
  const camera = new PerspectiveCamera();
  try {
    const pool = view.mesh.instanceMatrix;
    for (const weather of ['rain', 'steam', 'chalk'] as const) {
      const state = { roomHalfW: 11, roomHalfH: 7.5, time: 0, weather, wind: -1, weatherStrength: 1 };
      view.sync(state, camera, false);
      const before = view.mesh.count;
      expect(before).toBeLessThanOrEqual(128);
      expect(view.mesh.visible).toBe(true);
      const first = pool.array.slice();
      view.sync({ ...state, time: 1 }, camera, false);
      expect(view.mesh.instanceMatrix).toBe(pool);
      expect(first).not.toEqual(pool.array);
      expect(pool.array.every(Number.isFinite)).toBe(true);
      view.sync(state, camera, true);
      expect(view.mesh.count).toBeLessThan(before);
      view.sync({ ...state, weather: 'clear' }, camera, false);
      expect(view.mesh.visible).toBe(false);
    }
  } finally {
    view.dispose();
  }
});
