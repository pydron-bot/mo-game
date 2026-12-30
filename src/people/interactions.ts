import * as T from 'three/webgpu';
import { createChild } from './child/model';
import { createRide } from './child/ride';
import {
  createInteractions,
  handContact,
  interactions,
  contactTime,
  gripSpan,
  type Interaction,
} from './child/interactions';

const params = new URLSearchParams(location.search),
  check = params.has('check');
const canvas = document.querySelector('canvas')!;
const renderer = new T.WebGPURenderer({ canvas, forceWebGL: params.has('webgl'), antialias: true, alpha: true });
await renderer.init();
renderer.setPixelRatio(Math.min(2, devicePixelRatio));
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 20);
const key = new T.DirectionalLight(0xffefdc, 1.85),
  rim = new T.DirectionalLight(0xffedb4, 2.2);
key.position.set(-2, 4, 4);
rim.position.set(2, 3, -3);
const ella = createChild('hoodie', !matchMedia('(pointer: coarse)').matches),
  ride = createRide(ella),
  play = createInteractions(ella, ride);
scene.add(key, rim, new T.HemisphereLight(0xfff2e7, 0xffc6ae, 1.55), ella.group);
function add(parent: T.Object3D, geo: T.BufferGeometry, color: number, x = 0, y = 0, z = 0, alpha = 1) {
  const mesh = new T.Mesh(
    geo,
    new T.MeshLambertNodeMaterial({ color, transparent: alpha < 1, opacity: alpha, depthWrite: alpha === 1 }),
  );
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}
function oval(parent: T.Object3D, color: number, x: number, y: number, z: number, w: number, h = w, d = w) {
  const mesh = add(parent, new T.SphereGeometry(1, 22, 14), color, x, y, z);
  mesh.scale.set(w, h, d);
  return mesh;
}
const plum = 0x743954,
  melon = 0xed774a,
  sun = 0xffb230,
  teal = 0x288885,
  cream = 0xffe4ad;
oval(scene, 0xeac49c, 0, -0.016, 0.12, 1.06, 0.018, 0.86);
oval(scene, 0xbc876a, 0, 0.002, 0, 0.235, 0.006, 0.18);
const prop = new T.Group(),
  seat = new T.Group(),
  toy = new T.Group(),
  pane = new T.Group();
scene.add(prop, seat, pane);
const cushion = add(seat, new T.BoxGeometry(0.65, 0.07, 0.44), teal, 0, -0.035, -0.07);
for (const s of [-1, 1])
  for (const d of [-1, 1])
    add(seat, new T.BoxGeometry(0.042, 1, 0.042), 0xa26248, s * 0.246, -0.55, d * 0.145 - 0.07);
const pillow = oval(seat, cream, 0.365, 0.027, -0.11, 0.094, 0.046, 0.165);
const quilt = add(seat, new T.BoxGeometry(0.205, 0.032, 0.45), melon, -0.378, 0.012, -0.07);
const back = add(seat, new T.BoxGeometry(0.54, 0.39, 0.045), teal, 0, 0.174, -0.248);
const legs = seat.children.slice(1, 5);
prop.add(toy);
oval(toy, melon, 0, 0, 0, 0.079, 0.101, 0.065);
oval(toy, melon, 0, 0.108, 0, 0.089, 0.077, 0.072);
for (const s of [-1, 1]) {
  oval(toy, melon, 0.059 * s, 0.165, 0, 0.034);
  oval(toy, plum, 0.039 * s, 0.12, 0.065, 0.008);
  oval(toy, melon, 0.06 * s, -0.072, 0.04, 0.036);
}
oval(toy, cream, 0, 0.086, 0.066, 0.037, 0.03, 0.019);
oval(toy, plum, 0, 0.099, 0.086, 0.011);
const ball = oval(prop, teal, 0, 0, 0, 0.041);
const handle = add(prop, new T.BoxGeometry(0.09, 0.033, 0.04), melon);
const block = add(prop, new T.BoxGeometry(0.153, 0.12, 0.125), sun);
add(pane, new T.BoxGeometry(0.51, 0.45, 0.006), 0x7ed4e6, 0, 0.045, 0.006, 0.18);
for (const s of [-1, 1]) add(pane, new T.BoxGeometry(0.014, 0.46, 0.018), teal, s * 0.255, 0.045, 0);
const trail = Array.from({ length: 62 }, (_, i) => {
  const a = i * 0.102;
  return oval(pane, plum, 0.071 * Math.sin(a), 0.05 * (1 - Math.cos(a)), 0, 0.005);
});
const select = document.querySelector('select')!,
  seek = document.querySelector<HTMLInputElement>('#seek')!,
  height = document.querySelector<HTMLInputElement>('#height')!;
const button = document.querySelector('#play')!,
  label = document.querySelector('h1')!;
const moves = Object.keys(interactions) as Interaction[];
for (const name of moves) select.add(new Option(interactions[name], name));
const heights: Partial<Record<Interaction, number>> = {
  reachLow: 0.24,
  reachHigh: 1.15,
  pickup: 0.31,
  press: 0.92,
  lift: 0.28,
  hug: 0.51,
  crouch: 0.29,
  bed: 0.52,
  chair: 0.41,
  trace: 0.86,
  scooter: 0.79,
};
const aim = new T.Vector3(),
  left = new T.Vector3(),
  grab = new T.Vector3();
let name: Interaction = 'hug',
  angle = -1.04,
  playing = false;
function render() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight;
  if (!w || !h) return;
  if (
    canvas.width !== Math.floor(w * renderer.getPixelRatio()) ||
    canvas.height !== Math.floor(h * renderer.getPixelRatio())
  )
    renderer.setSize(w, h, false);
  const half = Math.max(0.84, (0.72 * h) / w),
    shift = w / h < 1 ? 0.09 : 0;
  camera.top = half + shift;
  camera.bottom = shift - half;
  camera.left = (-half * w) / h;
  camera.right = -camera.left;
  camera.position.set(3 * Math.sin(angle), 1.23, 3 * Math.cos(angle) + 0.12);
  camera.lookAt(0, 0.632, 0.12);
  camera.updateProjectionMatrix();
  ella.skeleton.update();
  renderer.render(scene, camera);
}
function running(on: boolean) {
  playing = on;
  button.textContent = on ? 'Pause' : play.elapsed >= 2.5 ? 'Replay' : 'Play';
}
function frame(t: number, dt = 0) {
  if (play.active) {
    play.sample(t, aim, t * 0.86);
    if (t >= contactTime) {
      handContact(ella, name, 'R', grab);
      if (gripSpan(name)) grab.lerp(handContact(ella, name, 'L', left), 0.5);
      if (name === 'toss' && t > 0.84) {
        play.sample(0.84);
        handContact(ella, name, 'R', grab);
        play.sample(t);
        const dt = t - 0.84;
        grab.y = Math.max(0.04, grab.y + 1.9 * dt - 4.905 * dt * dt);
        grab.z += dt * 1.45;
      }
    } else grab.copy(aim);
    if (dt) ella.motion.step(Math.min(0.05, dt));
    else ella.motion.reset();
    prop.position.copy(grab);
    for (let i = 0; i < trail.length; i++) trail[i].visible = t >= contactTime + (i * 0.102) / 3.2;
  }
  seek.value = String(t);
  document.querySelector('#time')!.textContent = t.toFixed(2) + ' s';
  document.querySelector('#level')!.textContent = Math.round(aim.y * 100) + ' cm';
  render();
}
function choose(move: Interaction, t = 0, y = heights[move] ?? 0.73) {
  name = move;
  select.value = move;
  label.textContent = interactions[name];
  document.querySelector('#counter')!.textContent =
    String(moves.indexOf(name) + 1).padStart(2, '0') + ' / ' + moves.length;
  height.value = String(y);
  aim.set(gripSpan(name) ? 0 : -0.093, y, name === 'scooter' ? 0.273 : name === 'chair' ? -0.16 : 0.245);
  play.begin(name, aim);
  pane.visible = name === 'trace';
  pane.position.copy(aim);
  seat.visible = name === 'chair' || name === 'bed';
  seat.position.copy(aim);
  cushion.scale.set(name === 'bed' ? 1.6 : 1, 1, 1);
  pillow.visible = quilt.visible = name === 'bed';
  back.visible = name === 'chair';
  for (const leg of legs) {
    leg.scale.y = y - 0.07;
    leg.position.y = -(y + 0.07) / 2;
  }
  prop.visible = !pane.visible && !seat.visible && name !== 'scooter';
  toy.visible = name === 'hug';
  block.visible = name === 'carry' || name === 'lift';
  handle.visible = ['pull', 'push', 'press'].includes(name);
  ball.visible = !toy.visible && !block.visible && !handle.visible;
  frame(t);
}
select.onchange = () => {
  choose(select.value as Interaction);
  running(true);
};
button.addEventListener('click', () => {
  if (!play.active || play.elapsed >= 2.5) choose(name, 0, aim.y);
  running(!playing);
});
document.querySelector('#stop')!.addEventListener('click', () => {
  play.cancel();
  running(false);
  prop.visible = seat.visible = pane.visible = false;
  frame(0);
});
seek.oninput = () => {
  choose(name, seek.valueAsNumber, aim.y);
  running(false);
};
height.oninput = () => choose(name, play.active ? play.elapsed : contactTime, height.valueAsNumber);
let last = 0;
canvas.onpointerdown = (e) => {
  last = e.clientX;
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = (e) => {
  if (canvas.hasPointerCapture(e.pointerId)) {
    angle += (e.clientX - last) * 0.012;
    last = e.clientX;
    render();
  }
};
new ResizeObserver(render).observe(canvas);
const initial = moves.find((m) => m === params.get('move')) ?? 'hug';
choose(initial, check ? contactTime : 0);
running(!check && !matchMedia('(prefers-reduced-motion: reduce)').matches);
let previous = performance.now();
function tick(now: number) {
  const dt = Math.min(0.08, (now - previous) * 0.001);
  previous = now;
  if (playing) {
    const t = Math.min(2.5, play.elapsed + dt);
    frame(t, dt);
    if (t >= 2.5) running(false);
  }
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
if (check)
  Object.assign(window, {
    demo: {
      moves,
      backend: (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend ? 'WebGPU' : 'WebGL 2',
      show(move: Interaction, t: number) {
        running(false);
        choose(move, t);
        return grab.distanceTo(aim);
      },
      active: () => play.active,
    },
  });
