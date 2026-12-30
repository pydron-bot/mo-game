import * as T from 'three/webgpu';
import { createChild } from '../child/model';
import { createMom } from './model';
import { measureFace } from './fit';
import { actions, type Action } from './movement';

const params = new URLSearchParams(location.search);
const renderer = new T.WebGPURenderer({ antialias: true, forceWebGL: params.has('webgl') });
const close = !params.has('phone');
await renderer.init();
const scene = new T.Scene(),
  cam = new T.OrthographicCamera(-1, 1, 1, -1, 0.03, 8);
cam.position.z = 4;
const sun = new T.DirectionalLight(0xfff4ee, 1.14);
sun.position.set(-3, 5, 4);
scene.background = new T.Color(0xffeddb);
const mom = createMom(close),
  ella = createChild('hoodie', false);
scene.add(new T.AmbientLight(0xfff5e8, 2.18), sun, mom.group, ella.group);
const extras = params.has('check') ? [createMom(), createMom()] : [];
for (const actor of extras) scene.add(actor.group);
const canvas = document.querySelector('canvas')!,
  ctx = canvas.getContext('2d')!;
const status = document.querySelector('p')!,
  sel = document.querySelector('select')!;
const actionList = Object.keys(actions) as Action[];
for (const a of actionList) sel.add(new Option(a, a));
sel.value = 'mug';
const size = close ? 512 : 320;
const sketch = new Image();
let generation = 0,
  line = false,
  start = 0,
  raf = 0;
const args = [
  [886, 1294, 208, 0, 0, 0],
  [635, 13, 242, 0.465, -0.153, 0.19],
  [320, 4, 86, Math.PI / 2, 0, 0],
  [635, 13, 242, 0.465, -0.31, 0.19],
  [320, 4, 86, -Math.PI / 2, 0, 0],
  [454, 3, 122, Math.PI, 0, 0],
];
const measure = measureFace(mom, cam);
const samples: ReturnType<typeof measure>[] = [];
const trace = [
  'M43 117 Q61 155 93 160 Q135 161 145 112 M51 94 Q66 81 81 94 M110 93 Q124 80 140 92 M76 127 Q96 140 121 127',
  'M73 118 Q97 145 130 146 Q174 140 164 72 M93 95 Q105 80 120 92 M140 85 Q153 70 161 82 M121 120 Q141 128 155 116',
  'M124 130 Q148 156 169 155 Q172 144 172 134 L176 123 L188 114 L176 102 Q179 59 157 38 M143 94 Q155 80 166 92',
];
function setFraming(width: number, center: number, aspect = 1) {
  cam.left = -width / 2;
  cam.right = width / 2;
  cam.top = center + width / (2 * aspect);
  cam.bottom = center - width / (2 * aspect);
  cam.updateProjectionMatrix();
}
let lastTick = -1,
  lastMove: Action | undefined;
function advance(move: Action, u: number) {
  const tick = Math.round(u * 60);
  if (lastMove !== move || lastTick < 0 || tick < lastTick || tick - lastTick > 6) {
    mom.pose(move, tick / 60);
    mom.motion.reset();
  } else {
    for (let j = lastTick + 1; j <= tick; j++) {
      mom.pose(move, j / 60);
      mom.motion.step(1 / 60);
    }
  }
  lastMove = move;
  lastTick = tick;
}
async function draw(mode = 'pairs', u = 0, move: Action = 'mug') {
  const id = ++generation;
  const crowd = mode === 'crowd',
    empty = mode === 'empty',
    together = mode === 'scene' || crowd || mode === 'solo' || empty,
    turn = mode === 'turn';
  const w = together ? (close ? 960 : 844) : size,
    h = together ? (close ? 660 : 390) : size;
  const columns = together ? 1 : 4;
  const rows = together ? 1 : turn ? 2 : 3;
  if (canvas.width !== columns * w || canvas.height !== rows * h) {
    canvas.width = columns * w;
    canvas.height = h * rows;
    renderer.setSize(w, h, false);
  }
  mom.group.visible = !empty;
  ella.group.visible = crowd || mode === 'scene';
  for (const actor of extras) actor.group.visible = crowd;
  mom.group.position.x = together ? 0.285 : 0;
  if (together) {
    setFraming((1.94 * w) / h, 0.86, w / h);
    ella.group.position.x = -0.312;
    ella.group.rotation.y = 0.32;
    ella.motion.reset();
    mom.group.rotation.y = -0.26;
    if (crowd)
      for (const [i, actor] of extras.entries()) {
        actor.group.position.x = i === 0 ? -0.953 : 0.985;
        actor.group.rotation.y = i === 0 ? 0.42 : -0.37;
        actor.pose(move, u + i * 0.47);
        if (!u) actor.motion.reset();
        else actor.motion.step(1 / 60);
      }
    advance(move, u);
    renderer.info.reset();
    renderer.render(scene, cam);
    ctx.drawImage(renderer.domElement, 0, 0);
    const { drawCalls, triangles } = renderer.info.render;
    return { drawCalls, triangles };
  }
  lastTick = -1;
  mom.pose('stand', 0);
  samples.length = 0;
  for (let i = 0; i < (turn ? 8 : args.length); i++) {
    await new Promise(requestAnimationFrame);
    if (id !== generation) return;
    const [cx, sy, sw, yaw, pitch, roll] = args[turn ? 0 : i];
    // Register each independent crop to its optical centre. No adjustments
    // to the turn, and the body and face always move together.
    const shift = turn ? 0 : [-0.008, 0.041, 0.011, 0.045, -0.011, 0][i];
    mom.group.position.x = shift;
    if (!turn && i === 5) setFraming(0.675, 1.35);
    else setFraming(0.395, turn ? 1.462 : [1.462, 1.465, 1.465, 1.479, 1.465, 1.462][i]);
    mom.group.rotation.y = turn ? Math.PI * (i / 7 - 0.5) : yaw;
    mom.bones.head.rotation.set(pitch, 0, roll);
    mom.detail({ vertical: i === 3 && !turn ? 0.73 : 0 });

    mom.group.updateMatrixWorld(true);
    renderer.render(scene, cam);
    const x = (turn ? i % 4 : (i % 2) * 2) * w,
      y = Math.floor(i / (turn ? 4 : 2)) * h;
    if (!turn) {
      ctx.fillStyle = '#fff4e4';
      ctx.fillRect(x, y, w, h);
      if (sketch.naturalWidth) {
        ctx.save();
        if (i === 4) {
          ctx.translate(2 * x + w, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(sketch, cx - sw / 2, sy, sw, sw, x, y, w, h);
        ctx.restore();
      } else {
        ctx.fillStyle = '#643d32';
        ctx.font = '22px system-ui';
        ctx.fillText('Load family.jpg', x + 24, y + h / 2);
      }
    }
    ctx.drawImage(renderer.domElement, x + (turn ? 0 : w), y);
    if (!turn && i < 5) samples.push(measure(i));
    if (!turn && line && i < 5)
      for (let j = 0; j < 2; j++) {
        ctx.save();
        ctx.translate(x + j * w, y);
        ctx.scale(w / 200, h / 200);
        ctx.strokeStyle = '#008ca6';
        ctx.lineWidth = 1.15;
        ctx.save();
        if (i === 4) {
          ctx.translate(200, 0);
          ctx.scale(-1, 1);
        }
        ctx.stroke(new Path2D(trace[[0, 1, 2, 1, 2][i]]));
        ctx.restore();
        for (const {
          reference: [rx, ry],
          x: px,
          y: py,
        } of samples[i]) {
          ctx.fillStyle = '#007989';
          ctx.beginPath();
          ctx.arc(rx, ry, 1.6, 0, 2 * Math.PI);
          ctx.fill();
          if (j === 1) {
            ctx.strokeStyle = '#942843';
            ctx.beginPath();
            ctx.moveTo(rx, ry);
            ctx.lineTo(px, py);
            ctx.stroke();
            ctx.fillStyle = '#ffb747';
            ctx.beginPath();
            ctx.arc(px, py, 1.3, 0, 2 * Math.PI);
            ctx.fill();
          }
        }
        ctx.restore();
      }
  }
}
async function show(mode: string) {
  cancelAnimationFrame(raf);
  lastTick = -1;
  status.dataset.ready = '';
  for (const id of ['pairs', 'turn', 'scene'])
    document.getElementById(id)!.setAttribute('aria-pressed', String(mode === id));
  status.textContent =
    mode === 'pairs'
      ? sketch.naturalWidth
        ? 'Front · three quarters · profile · up · reverse · back. The tilt repeats the three-quarter drawing. The reverse mirrors the profile. Blue marks the drawing, gold marks the model.'
        : 'Choose family.jpg for the drawing and fixed contours.'
      : mode === 'scene'
        ? 'Ella and Mom at the same scale. Choose a movement above.'
        : 'One rig from −90° to +90°.';
  start = performance.now();
  function play(t: number) {
    draw('scene', (t - start) / 1000, sel.value as Action);
    raf = requestAnimationFrame(play);
  }
  if (mode === 'scene' && !params.has('check')) play(start);
  else await draw(mode);
  if (document.getElementById(mode)?.getAttribute('aria-pressed') === 'true') status.dataset.ready = mode;
}
for (const id of ['pairs', 'turn', 'scene']) document.getElementById(id)!.onclick = () => show(id);
sel.onchange = () => show('scene');
document.getElementById('lines')!.onclick = (e) => {
  line = !line;
  (e.currentTarget as HTMLElement).setAttribute('aria-pressed', String(line));
  show('pairs');
};
document.querySelector('input')!.onchange = async (e) => {
  const file = (e.currentTarget as HTMLInputElement).files?.[0];
  if (!file) return;
  const url = URL.createObjectURL(file);
  try {
    sketch.src = url;
    await sketch.decode();
    show('pairs');
  } finally {
    URL.revokeObjectURL(url);
  }
};
await draw(extras.length ? 'crowd' : 'scene', 0, 'mug');
await show('turn');
if (params.has('check')) {
  const backend = renderer.backend as unknown as {
    isWebGPUBackend?: boolean;
    createRenderPipeline: (...a: unknown[]) => void;
  };
  const create = backend.createRenderPipeline.bind(backend);
  let compiled = 0;
  backend.createRenderPipeline = (...a) => {
    compiled++;
    return create(...a);
  };
  Object.assign(window, {
    study: {
      draw,
      samples,
      stats: mom.stats,
      child: ella.stats,
      play: extras[0].stats,
      backend: backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2',
      actions,
      compiled: () => compiled,
      loaded: () => sketch.naturalWidth > 0,
    },
  });
}
