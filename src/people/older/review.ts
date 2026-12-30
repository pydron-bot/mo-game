import { cheeks, outline, jaw, landmarks } from './fit';
import { createYounger } from '../younger/model';
import { pose as youngerPose } from '../younger/movement';
import { outfitSketch } from './swatches';
import * as T from 'three/webgpu';
import { createChild } from '../child/model';
import { createFamily } from '../family/model';
import { study, years, type Who } from './model';
import { faces, type Expression, type Year } from './portrait';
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
const sketches = [
  new URL('../../../docs/art/ella-older.png', import.meta.url),
  new URL('../../../docs/art/parents-older.png', import.meta.url),
].map((url) => {
  const img = new Image();
  img.src = url.href;
  return img;
});
const people = ['ella', 'mom', 'dad'] as const;
const base = [createChild('hoodie'), createFamily('mom', close), createFamily('dad', close)];
const studies = years.flatMap((year) => people.map((who) => study(who, year, close)));
const younger = [createYounger('baby', close), createYounger('toddler', close)];
for (const child of younger) youngerPose(child, 'rest', 0);
const all = [...base, ...studies, ...younger];
for (const actor of all) scene.add(actor.group);
for (const [idx, model] of studies.entries())
  model.pose(idx % 3 === 0 ? 'draw' : idx % 3 === 1 ? 'mug' : 'stand', 0);
cam.position.set(0, 0.8, 4);
renderer.setSize(300, 300, false);
await renderer.compileAsync(scene, cam);
renderer.render(scene, cam);
const driver = renderer.backend as unknown as { createRenderPipeline: (...args: unknown[]) => void };
const make = driver.createRenderPipeline.bind(driver);
let late = 0;
driver.createRenderPipeline = (...a) => {
  late++;
  return make(...a);
};
const backend = renderer.backend instanceof T.WebGLBackend ? 'WebGL 2' : 'WebGPU';
const select = (s: string) => document.querySelector<HTMLSelectElement>('#' + s)!;
const person = select('who'),
  age = select('age'),
  move = select('move'),
  mood = select('mood');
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
const unit = close ? 360 : 260;
const yaw = [0, -0.71, -Math.PI / 2, Math.PI];
let raf = 0;
let view = 'turn';
function show(mode: string) {
  cancelAnimationFrame(raf);
  view = mode;
  const fitting = ['fit', 'trace', 'recognition', 'edge'].includes(mode);
  if (fitting) {
    age.value = '20';
    person.value = 'ella';
    move.value = 'stand';
  }
  const year = +age.value as Year,
    who = person.value as Who;
  const row = years.indexOf(year),
    i = people.indexOf(who),
    actor = studies[row * 3 + i];
  const action = Object.hasOwn(actor.moves, move.value) ? move.value : 'stand';
  move.replaceChildren(...Object.keys(actor.moves).map((s) => new Option(s, s, false, s === action)));
  for (const a of all) {
    a.group.visible = a === actor;
    a.group.position.set(0, 0, 0);
  }
  for (const b of document.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.id === mode));
  document.querySelector('#play')!.textContent = mode === 'play' ? 'Pause' : 'Play';
  actor.pose(action, 0.42, mood.value as Expression);
  const size = unit;
  const height = [1.6, 1.63, 1.75][i] - (i === 0 && year === 15 ? 0.03 : 0);
  const chin =
    i === 0
      ? (faces[year].height / 1000) * actor.group.scale.y
      : (i === 1 ? 0.311 : 0.331) * actor.group.scale.y;
  const crown = i === 2 ? 1.658 * actor.group.scale.y : height;
  if (fitting) {
    const w = close ? 416 : 288,
      paper = sketches[0];
    const caption = (s: string, x: number, y: number) => {
      ctx.fillStyle = '#532d24';
      ctx.textAlign = 'center';
      ctx.font = '600 ' + Math.round(w * 0.044) + 'px system-ui';
      ctx.fillText(s, x, y);
    };
    actor.pose('stand', 0, mood.value as Expression);
    // Eliminate the idle lean for the orthographic registration.
    actor.head.skeleton.pose();
    actor.group.updateMatrixWorld(true);
    if (mode === 'edge') {
      canvas.width = 4 * w;
      canvas.height = w;
      actor.group.position.x = 0.565;
      frame(4 * w, w, 0.4, 1.45, 0);
      actor.group.position.x = 0;
      caption('20   /   Right edge of a wide frame', w, w * 0.52);
    } else if (mode === 'recognition') {
      canvas.width = 3 * w;
      canvas.height = 2 * w + 80;
      ctx.fillStyle = '#ffeddb';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      for (const [j, model] of [base[0], actor].entries()) {
        actor.group.visible = !!j;
        base[0].group.visible = !j;
        for (const [k, a] of yaw.slice(0, 3).entries()) {
          const x = k * w,
            y = j * (w + 40);
          frame(w, w, j ? 0.384 : 0.408, j ? 1.46 : 1.129, a, x, y);
          caption(j ? '20 years' : '8 years', x + w / 2, y + w + 24);
        }
      }
    } else {
      canvas.width = 4 * w;
      canvas.height = 2 * (w + 40);
      ctx.fillStyle = '#ffeddb';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      // The sheet supplies a back view only after profile. Show it with
      // its real angle rather than pretending it is a second side drawing.
      for (const [k, [cx, cy, h, a]] of [
        [562, 860, 169, 0],
        [196.5, 834, 56, -0.71],
        [298, 835, 55, -Math.PI / 2],
        [399, 834, 55, (-3 * Math.PI) / 4],
      ].entries()) {
        const size = h * 1.37,
          x = (k % 2) * 2 * w,
          y = Math.floor(k / 2) * (w + 40);
        ctx.drawImage(paper, cx - size / 2, cy + (h - size) / 2, size, size, x, y, w, w);
        frame(w, w, 0.28 * 1.37, 1.46, a, x + w, y);
        if (mode === 'trace') {
          ctx.save();
          ctx.globalAlpha = 0.5;
          if (k === 1) ctx.drawImage(canvas, x, y, w, w, x + w, y, w, w);
          if (k === 0 || k === 2) {
            ctx.translate(x + 1.5 * w, y + w / 2);
            const mm = w / (220 * 1.37);
            ctx.scale(mm, mm);
            ctx.translate(0, -110);
            ctx.lineWidth = 1.6;
            ctx.strokeStyle = '#007c79';
            ctx.fillStyle = '#bd183d';
            for (const path of k === 0
              ? [cheeks, cheeks.map(([d, r]) => [d, -r])]
              : [outline, jaw.map(([r, d]) => [d, r])]) {
              ctx.beginPath();
              for (const [d, r] of path) ctx.lineTo(r, d);
              ctx.stroke();
            }
            for (const [name, [r, d]] of Object.entries(landmarks)) {
              if (name.startsWith('side') !== (k === 2)) continue;
              ctx.beginPath();
              ctx.arc(r, d, 1.8, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.restore();
        }
        caption(
          k === 3 ? 'Drawing · back (180°)' : 'Drawing · ' + ['front', 'three quarters', 'profile'][k],
          x + w / 2,
          y + w + 25,
        );
        caption(
          k === 3
            ? 'Model · 135°'
            : mode === 'fit'
              ? 'Model · 20 years'
              : k === 1
                ? 'Half-strength drawing'
                : 'Trace · 50%',
          x + 1.5 * w,
          y + w + 25,
        );
      }
    }
  } else if (mode === 'years') {
    // All ages use the same scale and ground line. Render separately so each side
    // view has the same camera distance and doesn't overlap its neighbours.
    const w = close ? 300 : 190,
      h = w * 3;
    canvas.width = 6 * w;
    canvas.height = 2 * h;
    const order = [...younger, base[0], studies[0], studies[3], studies[6]];
    for (const j of [0, 1])
      for (const [k, model] of order.entries()) {
        for (const a of all) a.group.visible = a === model;
        if (k >= 3) studies[3 * (k - 3)].pose('stand', 0);
        frame(w, h, 1.92, 0.8, (-j * Math.PI) / 2, k * w, j * h);
        ctx.fillStyle = '#743c33';
        ctx.font = 'italic ' + Math.round(w * 0.126) + 'px Georgia';
        ctx.textAlign = 'center';
        ctx.fillText(
          ['9 months', '2 years', '8 years', '15 years', '20 years', '32 years'][k],
          (k + 0.5) * w,
          (j + 1) * h - w * 0.065,
        );
      }
  } else if (mode === 'family') {
    const w = close ? 880 : 560,
      h = Math.round(w * 0.95);
    canvas.width = w * 2;
    canvas.height = h * 2;
    for (let j = 0; j < 4; j++) {
      for (const a of all) a.group.visible = false;
      for (let k = 0; k < 3; k++) {
        const a = all[j * 3 + k];
        a.group.visible = true;
        a.group.position.x = k === 0 ? 0 : k === 1 ? -0.57 : 0.57;
        if (j) studies[(j - 1) * 3 + k].pose(k === 0 ? 'carry' : k === 1 ? 'mug' : 'stand', 0);
      }
      const x = (j % 2) * w,
        y = Math.floor(j / 2) * h;
      frame(w, h, 2.11, 0.945, 0, x, y);
      ctx.textAlign = 'center';
      ctx.fillStyle = '#743c33';
      ctx.font = 'italic ' + Math.round(h * 0.045) + 'px Georgia';
      ctx.fillText('Ella at ' + [8, ...years][j], x + w / 2, y + 0.069 * h);
    }
  } else if (mode === 'compare' || mode === 'overlay') {
    actor.pose(i === 0 ? 'carry' : 'stand', 0);
    const img = sketches[i ? 1 : 0],
      dy = 384 * (row + 1);
    const [fx, fy, fh, sx, sy, sh] =
      i === 0
        ? [
            [565, 525, 159, 302, 492, 55],
            [564, 860, 170, 302, 835, 55],
            [565, 1210, 171, 302, 1191, 59],
          ][row]
        : i === 1
          ? [426, 40 + dy, 185, 248, 38 + dy, 67]
          : [905, 23 + dy, 208, 755, 16 + dy, 75];
    canvas.width = 4 * size;
    canvas.height = 2.5 * size;
    ctx.fillStyle = '#ffeddb';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (const [k, [cx, cy, d]] of [
      [fx, fy, fh],
      [sx, sy, sh],
    ].entries()) {
      const box = d * 1.24;
      ctx.drawImage(
        img,
        cx - box * 0.415,
        cy + d / 2 - box * 0.43,
        box * 0.83,
        box * 0.86,
        k * size * 2 + size * 0.085,
        size * 0.07,
        size * 0.83,
        size * 0.86,
      );
      frame(size, size, chin * 1.24, crown - chin / 2, (-k * Math.PI) / 2, (k * 2 + 1) * size);
    }
    if (mode === 'overlay') {
      ctx.globalAlpha = 0.5;
      for (const j of [0, 1])
        ctx.drawImage(canvas, j * 2 * size, 0, size, size, (j * 2 + 1) * size, 0, size, size);
      ctx.globalAlpha = 1;
    }
    const top = i ? dy : [492, 834, 1190][row],
      len = i ? 384 : [314, 324, 336][row];
    for (const [k, a] of yaw.entries()) {
      const left = i === 0 ? [10, 129, 245, 348][k] : i === 1 ? [32, 166][k] : [541, 681][k];
      const width = i ? 134 : 112;
      if (left !== undefined) {
        const h = i ? size * 1.4 : (size * 1.5) / 1.08;
        const w = (width / len) * h;
        ctx.drawImage(
          img,
          left,
          top,
          width,
          len,
          Math.round(size * (k + 0.25) - w / 2),
          size * 1.75 - h / 2,
          w,
          h,
        );
      } else if (k === 2) {
        outfitSketch(ctx, who, year, size * k, size, size / 2);
      } else {
        ctx.textAlign = 'center';
        ctx.font = 'italic ' + size * 0.076 + 'px Georgia';
        ctx.fillStyle = '#6b3d38';
        ctx.fillText('Back', 3.25 * size, size * 1.74);
      }
      frame(size / 2, size * 1.5, height * 1.08, height / 2, a, k * size + size / 2, size);
    }
  } else if (mode === 'turn') {
    canvas.width = 4 * size;
    canvas.height = 2.5 * size;
    ctx.fillStyle = '#ffeddb';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const drop = action === 'sit' || action === 'draw' ? 0.28 : 0;
    for (const [k, a] of yaw.entries()) {
      frame(size, size * 1.5, 1.92, 0.875, a, k * size);
      frame(size, size, 0.52, crown - chin / 2 - drop, a, k * size, size * 1.5);
    }
  } else {
    canvas.width = size;
    canvas.height = 1.55 * size;
    const start = performance.now();
    const tick = () => {
      actor.pose(action, (performance.now() - start) / 1000, mood.value as Expression);
      frame(canvas.width, canvas.height, 1.9, 0.875, 0.6);
      raf = requestAnimationFrame(tick);
    };
    tick();
  }
  canvas.dataset.ready = mode;
  canvas.dataset.late = String(late);
  document.querySelector('p')!.textContent =
    backend + ' · ' + actor.triangles + ' triangles including ink · ' + late + ' pipelines after warmup';
}
await Promise.all(sketches.map((s) => s.decode()));
for (const b of document.querySelectorAll('button'))
  b.onclick = () => show(b.id === 'play' && view === 'play' ? 'turn' : b.id);
for (const s of [move, age, person, mood]) s.onchange = () => show(s === move || s === mood ? 'turn' : view);
show('turn');
