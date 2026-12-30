import * as T from 'three/webgpu';
import { createYounger } from './model';
import { sizes, type Age } from './rig';
import { moods } from './face';
import { createFamily } from '../family/model';
import { createChild } from '../child/model';

const params = new URLSearchParams(location.search);
const close = !params.has('phone');
const renderer = new T.WebGPURenderer({ antialias: true, forceWebGL: params.has('webgl') });
await renderer.init();
const canvas = document.querySelector('canvas')!,
  ctx = canvas.getContext('2d')!;
const scene = new T.Scene(),
  cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 12);
scene.background = new T.Color(0xffeddb);
const sun = new T.DirectionalLight(0xfff4ee, 1.14);
sun.position.set(-3, 5, 4);
scene.add(new T.AmbientLight(0xfff5e8, 2.18), sun);
const baby = createYounger('baby', close),
  toddler = createYounger('toddler', close),
  ella = createChild('hoodie'),
  mom = createFamily('mom', close);
const all = [baby, toddler, ella, mom];
for (const a of all) scene.add(a.group);
const select = document.querySelector<HTMLSelectElement>('#age')!;
const size = close ? 440 : 300;
const backend = renderer.backend instanceof T.WebGLBackend ? 'WebGL 2' : 'WebGPU';
function frame(w: number, h: number, height: number, y: number, angle: number, x = 0, row = 0) {
  const width = (height * w) / h;
  Object.assign(cam, { left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2 });
  cam.position.set(4 * Math.sin(angle), y, 4 * Math.cos(angle));
  cam.lookAt(0, y, 0);
  cam.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  renderer.render(scene, cam);
  ctx.drawImage(renderer.domElement, x, row);
}
function show(mode = 'turn') {
  const age = select.value as Age,
    a = age === 'baby' ? baby : toddler,
    d = sizes[age];
  for (const model of all) {
    model.group.visible = mode === 'family' || model === a;
    model.group.position.set(0, 0, 0);
    model.group.rotation.set(0, 0, 0);
  }
  for (const kid of [baby, toddler]) kid.expression('calm');
  canvas.width = 4 * size;
  canvas.height = 2 * size;
  if (mode === 'turn') {
    for (const [i, angle] of [0, 0.75, Math.PI / 2, Math.PI].entries()) {
      frame(size, size, d.height * 0.0011, d.height * 0.0005, angle, i * size);
      a.expression(moods[i]);
      frame(size, size, 0.39, d.head * 0.001, i % 2 ? 0.36 : 0, i * size, size);
      a.expression('calm');
    }
  } else {
    for (const [i, model] of all.entries()) model.group.position.x = [-0.78, -0.29, 0.23, 0.85][i];
    canvas.height = 3 * size;
    frame(canvas.width, canvas.height, 1.88, 0.86, 0);
  }
  for (const b of document.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.id === mode));
  document.querySelector('p')!.textContent =
    `${backend} · ${close ? 'Close' : 'Phone'} · ${age} · ${d.height / 10} cm · ${a.stats.triangles} triangles including ink`;
}
select.onchange = () => show();
for (const b of document.querySelectorAll('button')) b.onclick = () => show(b.id);
show();
Object.assign(window, { younger: { backend, stats: [baby.stats, toddler.stats] } });
