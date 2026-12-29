import * as T from 'three/webgpu';
import { createChild } from './child/model';

import sheet from '../../docs/art/child-b2.jpg?url';

const params = new URLSearchParams(location.search);
const renderer = new T.WebGPURenderer({ antialias: true, forceWebGL: params.has('webgl') });
const sketch = new Image();
sketch.src = sheet;
await Promise.all([renderer.init(), sketch.decode()]);
const canvas = document.querySelector('canvas')!,
  ctx = canvas.getContext('2d')!;
const size = params.has('small') ? 640 : 960;
canvas.width = size * 4;
canvas.height = size * 2;
renderer.setSize(size, size, false);
const scene = new T.Scene(),
  key = new T.DirectionalLight(0xfff8ee, 0.86);
scene.background = new T.Color(0xffebd3);
scene.add(key, new T.AmbientLight(0xffecda, 2.32));
const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.02, 6);
camera.position.z = 3;
const poses = [
  ['rest', 231, 3, 140, 0.1, 0, 0, 1.317, 0.394],
  ['notice', 1307, 502, 246, 0.36, -0.2, 0.27, 1.281, 0.411],
  ['rest', 558, 3, 140, Math.PI / 2, 0, 0, 1.307, 0.394],
  ['smile', 1310, 3, 248, 0.31, -0.19, 0.18, 1.291, 0.409],
] as const;
// Traced on the four approved 384-square crops above. The same guide is
// repeated on both panels without fitting it to the mesh or to its pose.
const contours = [
  'M99 233 Q96 269 119 293 Q146 325 193 327 Q230 325 265 293 Q290 268 287 220 M118 223 Q137 187 164 221 M225 220 Q245 183 274 213 M166 275 Q198 291 231 273',
  'M148 238 Q187 267 241 265 Q291 264 306 217 Q318 190 299 146 Q292 104 261 76 M159 185 Q172 146 205 166 M258 145 Q270 110 286 138 M251 174 Q269 176 260 187 M250 220 L268 209',
  'M225 301 Q258 318 287 315 Q309 313 310 290 Q311 285 316 279 L317 270 Q324 266 320 260 Q318 254 325 249 Q332 242 323 237 Q306 230 311 212 Q319 183 310 153 M268 204 Q288 185 297 197 M295 268 Q304 273 317 270',
  'M143 244 Q194 302 242 290 Q309 274 305 202 Q301 164 282 144 M155 184 Q172 147 204 168 M259 157 Q278 127 295 149 M200 228 Q241 222 288 207 Q280 256 247 257 Q219 257 200 228',
];
function trace() {
  for (let i = 0; i < 4; i++)
    for (let side = 0; side < 2; side++) {
      ctx.save();
      ctx.translate(((i % 2) * 2 + side) * size, Math.floor(i / 2) * size);
      ctx.scale(size / 384, size / 384);
      ctx.strokeStyle = '#00b2c6';
      ctx.lineWidth = 1.4;
      ctx.stroke(new Path2D(contours[i]));
      ctx.restore();
    }
}
let current: ReturnType<typeof createChild> | undefined;
function view(i: number, keyX = -3, yaw = 0) {
  const [mood, cx, y, w, a, pitch, tilt, top, h] = poses[i];
  current?.dispose();
  const c = createChild(params.has('night') ? 'dream' : 'hoodie', !params.has('phone'), mood, params.has('plain'));
  current = c;
  scene.add(c.group);
  for (const n of (params.get('hide') ?? '').split(','))
    c.group.traverse((o) => {
      if (n && o.name === n) o.visible = false;
    });
  c.group.rotation.y = a + yaw;
  c.bones.head.rotation.set(pitch, 0, tilt);
  if (params.has('night')) c.bones.staff.rotation.z = 1.35;
  if (i % 2) c.detail({ vertical: 0.75 });
  c.motion.reset();
  const pan = [0, 0.032, -0.003, 0.033][i];
  camera.left = -h * 0.5 - pan;
  camera.right = h * 0.5 - pan;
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
async function turn() {
  current?.dispose();
  const actor = createChild(
    params.has('night') ? 'dream' : 'hoodie',
    !params.has('phone'),
    'rest',
    params.has('plain'),
  );
  current = actor;
  scene.add(actor.group);
  camera.left = -0.212;
  camera.right = 0.212;
  camera.top = 1.325;
  camera.bottom = 0.901;
  camera.updateProjectionMatrix();
  key.position.set(-3, 6, 4);
  const weights = [];
  for (let i = 0; i < 8; i++) {
    await new Promise(requestAnimationFrame);
    actor.group.rotation.y = (i / 7 - 0.5) * Math.PI;
    if (params.has('night')) actor.bones.staff.rotation.z = 1.35;
    actor.motion.reset();
    renderer.render(scene, camera);
    ctx.drawImage(renderer.domElement, (i % 4) * size, Math.floor(i / 4) * size, size, size);
    weights.push(actor.body.morphTargetInfluences?.slice());
  }
  return weights;
}
if (params.has('turn')) {
  Object.assign(window, { turnWeights: await turn() });
} else if (params.has('play')) {
  const { playSize } = await import('./play-size');
  const details = playSize(renderer, canvas);
  Object.assign(window, { playSize: details });
} else for (let i = 0; i < 4; i++) view(i);
if (params.has('overlay')) trace();
Object.assign(window, { trace, portrait: view, backend: renderer.backend.constructor.name });
