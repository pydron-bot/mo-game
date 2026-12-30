import * as T from 'three/webgpu';
import type { MoState } from '../rules/types';

const count = 128;
const fract = (v: number) => v - Math.floor(v);

/** One soft billboard pool, prepared with the other dream effects. No simulation RNG. */
export function roomWeather() {
  const pixels = new Uint8Array(32 * 32 * 4);
  for (let i = 0; i < 1024; i++) {
    const x = ((i % 32) - 15.5) / 16,
      y = (Math.floor(i / 32) - 15.5) / 16;
    pixels.set([255, 255, 255, Math.round(255 * Math.max(0, 1 - x * x - y * y) ** 2)], 4 * i);
  }
  const map = new T.DataTexture(pixels, 32, 32);
  map.needsUpdate = true;
  map.magFilter = map.minFilter = T.LinearFilter;
  const material = new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false });
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(), material, count);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.name = 'Room weather';
  const pose = new T.Object3D();
  function sync(
    state: Pick<MoState, 'weather' | 'weatherStrength' | 'wind' | 'time' | 'roomHalfW' | 'roomHalfH'>,
    camera: T.Camera,
    calm: boolean,
  ) {
    const mode = state.weather ?? 'clear';
    const strength = T.MathUtils.clamp(state.weatherStrength ?? 0.65, 0, 1);
    const rain = mode === 'rain',
      steam = mode === 'steam';
    mesh.count =
      mode === 'clear' ? 0 : Math.ceil((rain ? count : steam ? 26 : 68) * strength * (calm ? 0.35 : 1));
    mesh.visible = mesh.count > 0;
    if (!mesh.visible) return;
    material.color.setHex(rain ? 0xb2e1ff : steam ? 0xffefda : 0xfff5dc);
    material.opacity = (rain ? 0.54 : steam ? 0.22 : 0.75) * (calm ? 0.5 : 1);
    const wind = state.wind ?? 0.32;
    const time = state.time * (calm ? 0.45 : 1);
    const w = state.roomHalfW * 2,
      h = state.roomHalfH * 2;
    for (let i = 0; i < mesh.count; i++) {
      const phase = fract(i * 0.75487766 + time * (rain ? 1.46 : steam ? 0.23 : 0.11));
      const size = 0.68 + 0.62 * fract(i * 0.56984);
      const drift = steam ? 0.18 * Math.sin(time + i) : rain ? 0 : 0.24 * Math.cos(time * 1.6 + i);
      const x = w * (fract(i * 0.618034 + (time * wind + drift) / w) - 0.5);
      const z = h * (fract(i * 0.41421356 + 0.24) - 0.5);
      pose.position.set(x, steam ? 0.25 + phase * 2.2 : (1 - phase) * (rain ? 6 : 3.8), z);
      pose.quaternion.copy(camera.quaternion);
      if (rain) pose.rotateZ(Math.atan(wind / 8.76));
      const fade = Math.min(1, phase * 8, (1 - phase) * 8);
      const edge = rain ? 0.035 : steam ? (0.65 + phase * 1.35) * fade : 0.082 * fade;
      pose.scale.set(edge * size, rain ? size * 0.58 : edge * size, 1);
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
  return {
    mesh,
    sync,
    dispose() {
      mesh.removeFromParent();
      mesh.dispose();
      mesh.geometry.dispose();
      material.dispose();
      map.dispose();
    },
  };
}
