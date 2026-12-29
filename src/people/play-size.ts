import * as T from 'three/webgpu';
import { OverheadCameraRig } from 'fresnel-engine';
import { createChild } from './child/model';

// A scale check with the pond's landscape phone camera. Keep a single
// sample per screen column and render at the final resolution.
export function playSize(renderer: T.WebGPURenderer, canvas: HTMLCanvasElement) {
  const width = 844,
    height = 390;
  canvas.width = width;
  canvas.height = height;
  renderer.setSize(width, height, false);
  canvas.setAttribute('aria-label', 'Phone distance · daylight, dream and side view');
  const camera = new T.PerspectiveCamera(42, width / height, 0.5, 110);
  new OverheadCameraRig(camera).update(
    1 / 60,
    { x: 0, z: 0, vx: 0, vz: 0, shakeX: 0, shakeZ: 0 },
    { minX: -22, maxX: 22, minZ: -14, maxZ: 14 },
    { height: 4.9 * 0.62, offsetZ: 9.4 * 0.62, lookY: 1.15, leadDist: 1.65, boundsPadX: 2, boundsPadZ: 2.4 },
  );
  const scene = new T.Scene();
  scene.background = new T.Color(0x82a8a1);
  const key = new T.DirectionalLight(0xffecce, 1);
  key.position.set(-3, 6, 4);
  scene.add(key, new T.AmbientLight(0xffecda, 2.32));
  const actors = [createChild('hoodie'), createChild('dream'), createChild('hoodie')];
  const shadow = new T.MeshBasicMaterial({ color: 0x547873 }),
    disc = new T.CircleGeometry(0.32, 24);
  for (const [i, c] of actors.entries()) {
    const x = (i - 1) * 2.45;
    c.group.position.x = x;
    c.group.rotation.y = [0.4, 0, 0.9][i];
    c.stand();
    const foot = new T.Mesh(disc, shadow);
    foot.rotation.x = -Math.PI / 2;
    foot.position.x = x;
    scene.add(c.group, foot);
  }
  renderer.render(scene, camera);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(renderer.domElement, 0, 0);
  const scale = (y: number) => new T.Vector3(0, y, 0).project(camera).y;
  const result = {
    height: Math.round(((scale(1.28) - scale(0)) * height) / 2),
    totals: actors.map((c) => c.stats.triangles + c.stats.outlineTriangles),
  };
  for (const c of actors) c.dispose();
  disc.dispose();
  shadow.dispose();
  return result;
}
