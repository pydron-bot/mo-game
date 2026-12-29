import * as T from 'three/webgpu';
import { createChild } from './child/model';
import { performer } from './child/perform';
import { durations, type Action, accentAt } from './child/score';
import { setStylizedOutlineSize } from 'fresnel-engine/stylized';
import { daylight, type Move as Original } from './moves';
import { opponent, roles, schoolSeconds, type Act, type Role } from './opponent';

import { createRide, rides, type Ride } from './child/ride';
import { closeActions, moments, type Moment } from './child/quiet';
type Move = Action | Ride | Moment | `${Role}-${Act}`;
const school = new Map<Move, { role: Role; act: Act }>();
const seconds = { ...durations, ...moments, ...rides } as Record<Move, number>;
for (const role of roles)
  for (const act of Object.keys(schoolSeconds) as Act[]) {
    const name: Move = `${role}-${act}`;
    school.set(name, { role, act });
    seconds[name] = schoolSeconds[act];
  }
const dayScene = (move: Move) => move in moments || move in rides || daylight(move as Original);
const $ = (id: string) => document.getElementById(id)!;
const select = document.querySelector('select')!,
  scrub = document.querySelector('input')!,
  out = document.querySelector('output')!;
const params = new URLSearchParams(location.search);
const canvas = document.querySelector('canvas')!;
const renderer = new T.WebGPURenderer({ canvas, antialias: true, forceWebGL: params.has('webgl') });
await renderer.init();
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(42, 1, 0.1, 60);
const key = new T.DirectionalLight(0xffefd6, 2.05);
key.position.set(-3, 5, 4);
const rim = new T.DirectionalLight(0xffd699, 2.4);
rim.position.set(2, 2, -3);
scene.add(key, rim, new T.HemisphereLight(0xfffaff, 0xffd7c2, 1.6));
function make(day: boolean) {
  const actor = createChild(day ? 'hoodie' : 'dream', day);
  scene.add(actor.group);
  return { ...actor, ...performer(actor) };
}
const girl = make(false),
  kitchen = make(true);
const quiet = closeActions(kitchen);
const ride = createRide(kitchen);
const cast = roles.map((role) => ({ role, ...opponent(role) }));
scene.add(...cast.map((c) => c.mesh));
const shade = new T.Mesh(
  new T.CircleGeometry(1, 48),
  new T.MeshBasicMaterial({ color: 0x190f1a, transparent: true, opacity: 0.23 }),
);
shade.rotation.x = -Math.PI / 2;
const bench = new T.Mesh(new T.BoxGeometry(1.24, 0.065, 0.255), new T.MeshStandardMaterial({ color: 0x884623 }));
bench.position.set(0, 0.247, -0.285);
scene.add(shade, bench);
const ground = new T.Color();
scene.background = ground;
const moves = Object.keys(seconds) as Move[];
const inspect = params.has('inspect');
type View = 'side' | 'game' | 'front';
let view: View = 'game',
  m: Move = 'ready',
  playing = !inspect && !matchMedia('(prefers-reduced-motion: reduce)').matches,
  t = 0,
  rate = 1;
for (const name of moves) {
  const label = name.replace(/([A-Z])/g, ' $1').replace('-', ' · ');
  select.add(new Option(label[0].toUpperCase() + label.slice(1), name));
}
function draw(move: Move, phase: number, side: View, dt = 0) {
  const day = dayScene(move);
  ground.setHex(day ? 0xf5dcbd : 0x534556);
  kitchen.group.visible = day;
  const enemy = school.get(move);
  girl.group.visible = !day && !enemy;
  for (const c of cast) {
    c.mesh.visible = enemy?.role === c.role;
    if (enemy && c.mesh.visible) c.pose(enemy.act, phase * seconds[move]);
  }
  const model = day ? kitchen : girl;
  quiet.reset();
  ride.show(move in rides);
  if (move in rides) {
    const time = phase * seconds[move];
    ride.pose(move as Ride, time, 3 * time * (move === 'brake' ? 1 - phase * 0.5 : 1));
    if (dt) kitchen.motion.step(dt);
    else kitchen.motion.reset();
  } else if (move in moments) {
    kitchen.pose(['listen', 'tapBack', 'sketch'].includes(move) ? 'table' : 'pocket', 1.45, dt);
    quiet.pose(move as Moment, phase * seconds[move]);
    if (!dt) kitchen.motion.reset();
  } else if (!enemy) model.pose(move as Action, phase * seconds[move], dt);
  setStylizedOutlineSize(canvas.height, 1.25);
  shade.scale.set(move === 'beaten' ? 0.85 : 0.45, 0.33, 1);
  if (enemy) shade.position.set(0, 0, 0);
  else shade.position.set(model.rig.root.position.x, 0, model.rig.root.position.z);
  bench.visible = ['chapel', 'table', 'laugh', 'wake', 'listen', 'tapBack', 'sketch'].includes(move);
  const aspect = camera.aspect;
  if (side === 'game') {
    // The game's 16:9 room camera with a centered crop for review.
    camera.position.set(0, 17.5, 13.65);
    camera.lookAt(0, 0, 0.2);
    camera.setViewOffset(canvas.width, canvas.height, 0, -canvas.height * 0.11, canvas.width, canvas.height);
    camera.zoom = 7.7 * Math.min(1, aspect * 0.95);
  } else {
    camera.position.set(
      side === 'side' && move === 'beaten' ? 5 : side === 'side' ? -5 : 0,
      1.34,
      side === 'side' ? 0 : 5,
    );
    camera.clearViewOffset();
    const tall = ['charge', 'fore', 'hit'].includes(move);
    camera.lookAt(0, tall ? 0.76 : 0.61, 0);
    camera.zoom = (tall ? 2.02 : move === 'beaten' ? 1.98 : 2.3) * Math.min(1, aspect * 0.62);
  }
  if (move === 'hatChorus' || move === 'throw' || move === 'catch') {
    camera.zoom *= side === 'game' ? 0.76 : 0.75;
    if (side === 'side') camera.lookAt(0, 0.74, 0.27);
  }
  if (move in rides) {
    camera.zoom *= move === 'jump' ? 0.705 : 0.84;
    if (side !== 'game') camera.lookAt(0, 0.818, 0);
  }
  if ((move === 'inspect' || move === 'align') && side === 'front') {
    camera.position.set(-2.7, 2.1, -3.2);
    camera.lookAt(0, 0.81, 0.12);
    camera.zoom = 1.92 * Math.min(1, aspect * 0.62);
  }
  if (enemy) {
    camera.zoom *= enemy.role === 'rollCall' ? 0.59 : 0.74;
    if (side !== 'game') camera.lookAt(0, enemy.role === 'rollCall' ? 1.03 : 0.82, 0.12);
  }
  if (!inspect) camera.zoom *= innerHeight < 460 ? 0.78 : innerWidth < 540 ? 1.28 : 0.86;
  camera.updateProjectionMatrix();
  renderer.render(scene, camera);
}
// Skinning refreshes once per animation frame. Only draw the final pose
// when several input events and a pause arrive before the next frame.
let dirty = true;
function refresh(dt = 0) {
  draw(m, t, view, dt);
  document.body.classList.toggle('night', !dayScene(m));
  scrub.value = String(Math.round(t * 1000));
  out.value =
    (seconds[m] * t).toFixed(3) +
    ' / ' +
    seconds[m].toFixed(3) +
    ' s' +
    (accentAt(m as Action, seconds[m] * t) ? ' · ' + accentAt(m as Action, seconds[m] * t)!.kind : '');
  $('play').textContent = playing ? 'Pause' : 'Play';
  for (const name of ['front', 'side', 'game']) $(name).setAttribute('aria-pressed', String(view === name));
}
function resize() {
  renderer.setPixelRatio(inspect ? 1 : Math.min(devicePixelRatio, 2));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  camera.aspect = canvas.clientWidth / canvas.clientHeight;
  dirty = true;
}
resize();
for (const move of [
  'ready',
  'coast',
  'sketch',
  'trace',
  'headphones',
  'chapel',
  'pocket',
  'table',
  'rollCall-idle',
  'perfectScore-idle',
  'whispers-idle',
] as const)
  for (const side of ['side', 'game'] as const) draw(move, 0, side);
if (inspect) {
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
    film: {
      seconds,
      backend: backend.isWebGPUBackend ? 'WebGPU' : 'WebGL 2',
      async frame(move: Move, phase: number, side: View, dt = 0) {
        await new Promise(requestAnimationFrame);
        draw(move, phase, side, dt);
        return { compiled, jpg: canvas.toDataURL('image/jpeg', 0.95).split(',')[1] };
      },
    },
  });
} else {
  window.addEventListener('resize', resize);
  select.onchange = () => {
    m = select.value as Move;
    t = 0;
    playing = true;
    dirty = true;
  };
  $('play').onclick = () => {
    playing = !playing;
    dirty = true;
  };
  $('rate').onclick = () => {
    rate = rate === 1 ? 0.25 : 1;
    $('rate').textContent = rate + '×';
  };
  for (const name of ['front', 'side', 'game'] as const)
    $(name).onclick = () => {
      view = name;
      dirty = true;
    };
  scrub.oninput = () => {
    playing = false;
    t = Number(scrub.value) / 1000;
    dirty = true;
  };
  let last = performance.now();
  function tick(now: number) {
    const dt = rate * Math.max(0, Math.min(0.05, (now - last) / 1000));
    if (playing) {
      t = (t + dt / seconds[m]) % 1;
      dirty = true;
    }
    if (dirty) {
      refresh(playing ? dt : 0);
      dirty = false;
    }
    last = now;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
