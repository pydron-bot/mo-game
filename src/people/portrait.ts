import * as T from 'three/webgpu';
import { setStylizedOutlineSize } from 'fresnel-engine/stylized';
import { createChild } from './child/model';
import sheet from '../../docs/art/child-b2.jpg?url';

const params = new URLSearchParams(location.search);
const renderer = new T.WebGPURenderer({ antialias: true, forceWebGL: params.has('webgl') });
const sketch = new Image();
sketch.src = sheet;
await Promise.all([renderer.init(), sketch.decode()]);
const canvas = document.querySelector('canvas')!,
  ctx = canvas.getContext('2d')!;
const size = params.has('small') ? 400 : 960;
canvas.width = size * 4;
canvas.height = size * 2;
renderer.setSize(size, size, false);
const scene = new T.Scene(),
  key = new T.DirectionalLight(0xfff8ee, 0.86);
scene.background = new T.Color(0xffebd3);
scene.add(key, new T.AmbientLight(0xffecda, 2.32));
setStylizedOutlineSize(size, 1.85);
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.02, 6);
camera.position.z = 3;
const poses = [
  ['rest', 231, 3, 140, 0, 0, 0, 1.314, 0.394],
  ['notice', 1307, 502, 246, 0.47, -0.36, 0.06, 1.285, 0.4],
  ['rest', 558, 3, 140, Math.PI / 2, 0, 0, 1.314, 0.394],
  ['smile', 1310, 3, 248, 0.46, -0.3, 0.1, 1.289, 0.409],
] as const;
let current: ReturnType<typeof createChild> | undefined;
function view(i: number, keyX = -3, yaw = 0) {
  const [mood, cx, y, w, a, pitch, tilt, top, h] = poses[i];
  current?.dispose();
  const c = createChild(params.has('night') ? 'dream' : 'hoodie', !params.has('phone'), mood);
  current = c;
  scene.add(c.group);
  c.group.rotation.y = a + yaw;
  c.bones.head.rotation.set(pitch, 0, tilt);
  c.motion.reset();
  camera.left = -h * 0.5;
  camera.right = h * 0.5;
  camera.top = top;
  camera.bottom = top - h;
  camera.updateProjectionMatrix();
  key.position.set(keyX, 6, 4);
  renderer.render(scene, camera);
  const x = (i % 2) * size * 2,
    row = Math.floor(i / 2) * size;
  ctx.drawImage(sketch, cx - w / 2, y, w, w, x, row, size, size);
  ctx.drawImage(renderer.domElement, x + size, row, size, size);
  return c.stats;
}
for (let i = 0; i < 4; i++) view(i);
Object.assign(window, { portrait: view, backend: renderer.backend.constructor.name });
