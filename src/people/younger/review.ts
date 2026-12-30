import * as T from 'three/webgpu';
import { createYounger } from './model';
import { sizes, type Age } from './rig';
import { moods } from './face';
import { createFamily } from '../family/model';
import { createChild } from '../child/model';

import { moves, pose, type Move } from './movement';
import { carry, carers } from './hold';
const sketch = new Image();
sketch.src = new URL('../../../docs/art/ella-younger.png', import.meta.url).href;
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
const adults = { mom, dad: createFamily('dad', close), grandma: createFamily('grandma', close) };
const all = [baby, toddler, ella, ...Object.values(adults)];
const move = document.querySelector<HTMLSelectElement>('#move')!;
let raf = 0,
  elapsed = 0;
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
// Warm the drawing prop and every family material before the first clip.
toddler.pencil.visible = true;
cam.position.set(0, 0.8, 4);
// The first real frame also creates the output color transform.
renderer.setSize(size, size, false);
await renderer.compileAsync(scene, cam);
renderer.render(scene, cam);
toddler.pencil.visible = false;
let generation = 0;
async function show(mode = 'turn') {
  const id = ++generation;
  canvas.dataset.ready = '';
  if (mode !== 'play') elapsed = 0;
  await new Promise(requestAnimationFrame);
  if (id !== generation) return;
  cancelAnimationFrame(raf);
  const play = document.querySelector('#play')!;
  play.textContent = mode === 'play' ? 'Pause' : 'Play';
  const age = select.value as Age,
    a = age === 'baby' ? baby : toddler,
    d = sizes[age];
  for (const model of all) {
    model.group.visible =
      (mode === 'family' && (model === mom || model === ella || model === baby || model === toddler)) ||
      model === a;
    model.group.position.set(0, 0, 0);
    model.group.rotation.set(0, 0, 0);
  }
  for (const kid of [baby, toddler]) pose(kid, 'rest', 0);
  mom.pose('stand', 0);
  mom.motion.reset();
  canvas.width = 4 * size;
  canvas.height = 2 * size;
  if (mode === 'turn') {
    for (const [i, angle] of [0, 0.75, Math.PI / 2, Math.PI].entries()) {
      frame(size, size, d.height * 0.0011, d.height * 0.0005, angle, i * size);
      a.expression(moods[i]);
      frame(size, size, 0.39, d.head * 0.001, i % 2 ? 0.36 : 0, i * size, size);
      a.expression('calm');
    }
  } else if (mode === 'compare') {
    await sketch.decode();
    if (id !== generation) return;
    const infant = age === 'baby';
    const xs = infant ? [116, 257, 390, 527] : [708, 866, 1024, 1181];
    const height = infant ? 230 : 298;
    const half = infant ? 66 : 78;
    const w = Math.round((size * 2 * half) / (height + 24));
    canvas.width = w * 8;
    canvas.height = size * 2;
    ctx.fillStyle = '#ffeddb';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < 4; i++) {
      const left = i * w * 2;
      ctx.drawImage(sketch, xs[i] - half, 434 - height - 12, half * 2, height + 24, left, 0, w, size);
      frame(
        w,
        size,
        d.height * 0.001 * (1 + 24 / height),
        d.height * 0.0005,
        [0, -0.76, -Math.PI / 2, Math.PI][i],
        left + w,
      );
    }
    const faceSize = canvas.width / 4;

    for (let i = 0; i < 2; i++) {
      const cx = infant ? 151 : 158;
      const left = i * 2 * faceSize;
      if (i === 0)
        ctx.drawImage(
          sketch,
          cx - 123,
          infant ? 468 : 719,
          246,
          246,
          left + (faceSize - size) / 2,
          size,
          size,
          size,
        );
      else {
        const h = infant ? 90 : 97;
        ctx.drawImage(
          sketch,
          xs[2] - h * 0.64,
          434 - height - h * 0.13,
          h * 1.28,
          h * 1.28,
          left + (faceSize - size) / 2,
          size,
          size,
          size,
        );
      }
      frame(faceSize, size, 0.35, d.head * 0.001, i ? -Math.PI / 2 : 0, left + faceSize, size);
    }
  } else if (mode === 'family') {
    for (const [i, model] of [baby, toddler, ella, mom].entries())
      model.group.position.x = [-0.78, -0.29, 0.23, 0.85][i];
    canvas.height = 3 * size;
    frame(canvas.width, canvas.height, 1.88, 0.86, 0);
  } else {
    const [clip, who] = move.value.split('-') as [Move, (typeof carers)[number]];
    const adult = adults[who];
    if (adult) adult.group.visible = true;
    const height = adult
      ? 2.02
      : clip === 'sleep'
        ? 0.91
        : clip === 'crawl'
          ? 0.92
          : age === 'baby'
            ? 0.71
            : 1.03;
    const y = adult ? 0.86 : clip === 'sleep' ? 0.15 : clip === 'crawl' ? 0.2 : age === 'baby' ? 0.29 : 0.43;
    const start = performance.now() - elapsed;
    function render(time: number, angle: number, col = 0, row = 0) {
      if (adult) carry(adult, baby, time);
      else pose(a, clip, time);
      const cell = mode === 'play' ? size * 2 : size;
      frame(cell, cell, height, y, angle, col * cell, row * cell);
    }
    if (mode === 'play') {
      canvas.width = canvas.height = size * 2;
      function tick() {
        elapsed = performance.now() - start;
        render(elapsed / 1000, 0.53 + 0.45 * Math.sin(elapsed / 1600));
        raf = requestAnimationFrame(tick);
      }
      tick();
    } else {
      const length = (moves[age] as Record<string, number>)[clip];
      for (let i = 0; i < 4; i++) {
        await new Promise(requestAnimationFrame);
        if (id !== generation) return;
        render((i * length) / 4, adult ? -0.47 : 0.26, i);
        render((i * length) / 4, Math.PI / 2, i, 1);
      }
    }
  }
  canvas.dataset.ready = mode;
  for (const b of document.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.id === mode));
  document.querySelector('p')!.textContent =
    `${backend} · ${close ? 'Close' : 'Phone'} · ${age} · ${d.height / 10} cm · ${a.stats.triangles} triangles including ink`;
}
function choose() {
  move.replaceChildren();
  for (const name of Object.keys(moves[select.value as Age])) {
    if (name === 'held')
      for (const carer of carers) move.add(new Option('Held by ' + carer, 'held-' + carer));
    else move.add(new Option(name[0].toUpperCase() + name.slice(1), name));
  }
  show();
}
select.onchange = choose;
move.onchange = () => show('frames');
for (const b of document.querySelectorAll('button'))
  b.onclick = () => {
    if (b.id === 'play' && b.textContent === 'Pause') {
      cancelAnimationFrame(raf);
      b.textContent = 'Resume';
      b.setAttribute('aria-pressed', 'false');
    } else show(b.id);
  };
choose();
if (params.has('check')) {
  const driver = renderer.backend as unknown as { createRenderPipeline: (...args: unknown[]) => void };
  const make = driver.createRenderPipeline.bind(driver);
  let compiled = 0;
  driver.createRenderPipeline = (...args) => {
    compiled++;
    return make(...args);
  };
  Object.assign(window, {
    younger: { backend, stats: [baby.stats, toddler.stats], compiled: () => compiled },
  });
}
