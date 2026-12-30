import * as T from 'three/webgpu';
import { createChild } from '../child/model';
import { createFamily } from './model';
import { measureFace } from './fit';
import { HEAD_BACK, sizeOf } from './rig';
import { relatives, type Relative } from './relatives';
type Action = string;

import house from '../../../docs/house.json';
const bench = house.first.things.find((t) => t.name === 'dark bench');
if (!bench) throw Error('Missing seat for the family study');
const seatTop = bench.top;
const stove = house.first.things.find((t) => t.name === 'stove');
if (!stove) throw Error('Missing stove for the family study');
const table = house.first.things.find((t) => t.name.startsWith('family table'));
if (!table) throw Error('Missing family table');
const surface = new T.Vector3(0, table.top, 0);
const cooker = new T.Vector3(0, stove.top, 0);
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
const key = params.get('person') ?? 'mom';
const person = Object.hasOwn(relatives, key) ? (key as Relative) : 'mom';
const grandma = person === 'grandma';
const actor = createFamily(person, close),
  ella = createChild('hoodie', false);
scene.add(new T.AmbientLight(0xfff5e8, 2.18), sun, actor.group, ella.group);
const extras = params.has('check') ? [createFamily(person), createFamily(person)] : [];
for (const actor of extras) scene.add(actor.group);
const canvas = document.querySelector('canvas')!,
  ctx = canvas.getContext('2d')!;
const status = document.querySelector('p')!,
  sel = document.querySelector<HTMLSelectElement>('select[aria-label="Movement"]')!;
const actions = actor.moves,
  initial = Object.keys(actions).at(-1)!;
const title = actor.group.name;
document.querySelector('h1')!.textContent = title;
document.title = 'Mơ · ' + title;
const picker = document.querySelector('#person') as HTMLSelectElement;
for (const name of ['mom', ...Object.keys(relatives)])
  picker.add(new Option(name === 'mom' ? 'Mom' : relatives[name as Relative].label, name));
picker.value = person;
picker.onchange = () => {
  params.set('person', picker.value);
  location.search = params.toString();
};
const actionList = Object.keys(actions) as Action[];
for (const a of actionList) sel.add(new Option(a, a));
sel.value = initial;
const size = close ? 512 : 320;
const sketch = new Image();
let generation = 0,
  line = false,
  start = 0,
  raf = 0;
const args =
  person === 'paps'
    ? [
        [138, 985, 80, 0.19, 0, 0.06],
        [641, 985, 219, 0.34, -0.04, 0.11],
        [294, 985, 80, 1.5707963267948966, 0, 0],
        [641, 985, 219, 0.34, -0.26, 0.11],
        [294, 985, 80, -1.5707963267948966, 0, 0],
        [443, 985, 83, 3.141592653589793, 0, 0],
      ]
    : person === 'nana'
      ? [
          [137, 668, 83, 0.25, 0, 0.16],
          [644, 675, 223, 0.39, -0.095, 0.22],
          [292, 669, 84, 1.5707963267948966, 0, 0],
          [644, 675, 223, 0.39, -0.29, 0.22],
          [292, 669, 84, -1.5707963267948966, 0, 0],
          [445, 669, 87, 3.141592653589793, 0, 0],
        ]
      : person === 'dad'
        ? [
            [142, 322, 75, 0.22, 0, 0.24],
            [640, 320, 225, -0.12, 0, 0.236],
            [303, 320, 77, 1.5707963267948966, 0, 0],
            [640, 320, 225, -0.12, -0.24, 0.236],
            [303, 320, 77, -1.5707963267948966, 0, 0],
            [446, 322, 80, 3.141592653589793, 0, 0],
          ]
        : grandma
          ? [
              [128, 1297, 78, 0, 0, 0],
              [635, 1291, 213, 0.18, 0, 0],
              [281, 1296, 80, Math.PI / 2, 0, 0],
              [635, 1291, 213, 0.18, -0.24, 0],
              [281, 1296, 80, -Math.PI / 2, 0, 0],
              [432, 1296, 87, Math.PI, 0, 0],
            ]
          : [
              [886, 1294, 208, 0, 0, 0],
              [635, 13, 242, 0.465, -0.153, 0.19],
              [320, 4, 86, Math.PI / 2, 0, 0],
              [635, 13, 242, 0.465, -0.31, 0.19],
              [320, 4, 86, -Math.PI / 2, 0, 0],
              [454, 3, 122, Math.PI, 0, 0],
            ];
const measure = measureFace(actor, cam);
const samples: ReturnType<typeof measure>[] = [];
const trace =
  person === 'paps'
    ? [
        'M53 118 Q72 172 132 166 Q163 155 165 108 M93 135 Q117 144 139 130',
        'M56 125 Q90 179 128 178 Q164 177 160 101 M96 134 Q116 141 145 127',
        'M98 110 Q124 163 168 155 L170 132 L182 115 L172 90',
      ]
    : person === 'nana'
      ? [
          'M46 117 Q88 171 129 159 Q161 145 154 95 M93 129 Q118 139 139 123',
          'M67 118 Q78 170 129 173 Q177 164 171 102 M104 142 Q131 147 151 132',
          'M99 116 Q128 154 163 153 L170 128 L179 111 L169 105',
        ]
      : person === 'dad'
        ? [
            'M62 129 Q102 209 148 161 L154 114 M92 142 Q118 146 137 134',
            'M62 128 Q102 217 146 160 Q160 144 157 95 M96 151 Q116 156 135 136',
            'M102 126 Q128 163 164 153 L169 135 L184 117 L170 103',
          ]
        : grandma
          ? [
              'M44 116 Q57 162 100 161 Q146 160 154 115 M74 132 Q100 145 126 132',
              'M49 116 Q67 168 109 161 Q155 158 162 111 M82 136 Q108 145 131 134',
              'M110 125 Q133 155 160 158 Q165 141 177 113 L165 98',
            ]
          : [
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
    actor.pose(move, tick / 60, seatTop, move === 'stir' ? cooker : move === 'color' ? surface : undefined);
    actor.motion.reset();
  } else {
    for (let j = lastTick + 1; j <= tick; j++) {
      actor.pose(move, j / 60, seatTop, move === 'stir' ? cooker : move === 'color' ? surface : undefined);
      actor.motion.step(1 / 60);
    }
  }
  lastMove = move;
  lastTick = tick;
}
async function draw(mode = 'pairs', u = 0, move: Action = initial) {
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
  actor.group.visible = !empty;
  ella.group.visible = crowd || mode === 'scene';
  for (const actor of extras) actor.group.visible = crowd;
  actor.group.position.x = together ? 0.285 : 0;
  if (together) {
    setFraming((2.08 * w) / h, 0.95, w / h);
    ella.group.position.x = -0.312;
    ella.group.rotation.y = 0.32;
    ella.motion.reset();
    actor.group.rotation.y = -0.26;
    if (crowd)
      for (const [i, actor] of extras.entries()) {
        actor.group.position.x = i === 0 ? -0.953 : 0.985;
        actor.group.rotation.y = i === 0 ? 0.42 : -0.37;
        actor.pose(move, u + i * 0.47, seatTop, move === 'stir' ? cooker : move === 'color' ? surface : undefined);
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
  actor.pose('stand', 0);
  samples.length = 0;
  for (let i = 0; i < (turn ? 8 : args.length); i++) {
    await new Promise(requestAnimationFrame);
    if (id !== generation) return;
    const [cx, sy, sw, yaw, pitch, roll] = args[turn ? 0 : i];
    // Register each independent crop to its optical centre. No adjustments
    // to the turn, and the body and face always move together.
    const shift = turn ? 0 : [-0.008, 0.041, 0.011, 0.045, -0.011, 0][i];
    actor.group.position.x = shift;
    if (person === 'paps') {
      actor.group.position.x = turn ? 0 : [0.018, 0.012, -0.005, 0.014, 0.005, 0][i];
      setFraming(
        (turn ? 0.41 : [0.395, 0.375, 0.398, 0.375, 0.398, 0.411][i]) * relatives.paps.scale,
        (turn ? 1.47 : [1.465, 1.471, 1.476, 1.491, 1.476, 1.479][i]) * relatives.paps.scale,
      );
    } else if (person === 'nana') {
      actor.group.position.x = turn ? 0 : [0.016, 0.019, 0.006, 0.019, -0.006, 0][i];
      setFraming(
        (turn ? 0.41 : [0.401, 0.38, 0.414, 0.38, 0.414, 0.408][i]) * relatives.nana.scale,
        (turn ? 1.47 : [1.456, 1.486, 1.468, 1.499, 1.468, 1.479][i]) * relatives.nana.scale,
      );
    } else if (person === 'dad') {
      actor.group.position.x = turn ? 0 : [0.031, 0.051, 0.005, 0.054, -0.005, 0][i];
      setFraming(
        (turn ? 0.404 : [0.412, 0.395, 0.404, 0.395, 0.404, 0.41][i]) * relatives.dad.scale,
        (turn ? 1.49 : [1.482, 1.491, 1.484, 1.502, 1.484, 1.485][i]) * relatives.dad.scale,
      );
    } else if (grandma) {
      actor.group.position.x = turn ? 0 : [0, -0.013, 0.006, -0.007, -0.006, 0][i];
      setFraming(
        (turn ? 0.395 : [0.393, 0.381, 0.402, 0.381, 0.402, 0.44][i]) * relatives.grandma.scale,
        (turn ? 1.47 : [1.479, 1.473, 1.474, 1.5, 1.474, 1.453][i]) * relatives.grandma.scale,
      );
    } else if (!turn && i === 5) setFraming(0.675 * sizeOf('mom'), 1.35 * sizeOf('mom'));
    else
      setFraming(
        0.395 * sizeOf('mom'),
        (turn ? 1.462 : [1.462, 1.465, 1.465, 1.479, 1.465, 1.462][i]) * sizeOf('mom'),
      );
    if (!turn) actor.group.position.x += HEAD_BACK * actor.group.scale.x * Math.sin(yaw);
    actor.group.rotation.y = turn ? Math.PI * (i / 7 - 0.5) : yaw;
    actor.bones.head.rotation.set(pitch, 0, roll);
    actor.detail({ vertical: i === 3 && !turn ? 0.73 : 0 });

    actor.group.updateMatrixWorld(true);
    renderer.render(scene, cam);
    const x = (turn ? i % 4 : (i % 2) * 2) * w,
      y = Math.floor(i / (turn ? 4 : 2)) * h;
    if (!turn) {
      ctx.fillStyle = '#fff4e4';
      ctx.fillRect(x, y, w, h);

      ctx.save();
      if (i === 4) {
        ctx.translate(2 * x + w, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(sketch, cx - sw / 2, sy, sw, sw, x, y, w, h);
      ctx.restore();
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
      ? 'Front · three quarters · profile · up · reverse · back. The tilt repeats the three-quarter drawing. The reverse mirrors the profile. Blue marks the drawing, gold marks the model.'
      : mode === 'scene'
        ? 'Ella and ' + title + ' at the same scale. Choose a movement above.'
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
sketch.src = new URL('../../../docs/art/family.jpg', import.meta.url).href;
await sketch.decode();
await draw(extras.length ? 'crowd' : 'scene', 0, initial);
await show(params.has('pairs') ? 'pairs' : 'turn');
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
      stats: actor.stats,
      child: ella.stats,
      play: extras[0].stats,
      backend: backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2',
      actions,
      initial,
      compiled: () => compiled,
      loaded: () => sketch.naturalWidth > 0,
    },
  });
}
