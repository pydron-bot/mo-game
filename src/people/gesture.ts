import * as T from 'three/webgpu';
import { setStylizedOutlineSize } from 'fresnel-engine/stylized';
import { createChild } from './child/model';

const params = new URLSearchParams(location.search);
const canvas = document.querySelector('canvas')!;
const renderer = new T.WebGPURenderer({ canvas, forceWebGL: params.has('webgl'), antialias: true });
await renderer.init();
renderer.setSize(960, 540, false);
renderer.setClearColor(0xf8e0bf);
const scene = new T.Scene();
const camera = new T.PerspectiveCamera(29, 16 / 9, 0.01, 5);
const actor = createChild('hoodie', true);
const key = new T.DirectionalLight(0xffedd2, 0.87);
key.position.set(-3, 4, 5);
scene.add(actor.group, key, new T.AmbientLight(0xfff7ee, 2.46));
const vessel = new T.Group();
scene.add(vessel);
function glaze(color: number, profile: number[][]) {
  const geometry = new T.LatheGeometry(
    profile.map(([r, y]) => new T.Vector2(r, y)),
    56,
  );
  const surface = new T.Mesh(geometry, new T.MeshLambertNodeMaterial({ color, side: T.DoubleSide }));
  vessel.add(surface);
}
glaze(0xfff6dd, [
  [0.001, -0.057],
  [0.055, -0.057],
  [0.076, -0.044],
  [0.097, -0.012],
  [0.106, 0.023],
  [0.109, 0.037],
  [0.104, 0.041],
  [0.099, 0.038],
  [0.085, -0.009],
  [0.071, -0.032],
  [0.05, -0.044],
  [0.001, -0.044],
]);
glaze(0x255680, [
  [0.106, 0.021],
  [0.109, 0.032],
  [0.108, 0.035],
]);
glaze(0x324866, [
  [0.097, -0.015],
  [0.101, -0.006],
]);
glaze(0xd98b38, [
  [0.001, 0.021],
  [0.095, 0.021],
]);
const play = document.querySelector<HTMLButtonElement>('#play')!,
  hand = document.querySelector<HTMLButtonElement>('#hand')!;
const scrub = document.querySelector<HTMLInputElement>('input')!,
  out = document.querySelector('output')!;
const inspect = params.has('inspect');
let active = !inspect && !matchMedia('(prefers-reduced-motion: reduce)').matches;
let hands = false,
  beat = 0;
setStylizedOutlineSize(540, 1.65);
function draw(t: number, close = hands, dt = 0) {
  beat = t;
  hands = close;
  const pulse = Math.sin(t * Math.PI * 0.5),
    breath = Math.cos(t * Math.PI * 0.5);
  vessel.position.set(0.013 * pulse, 0.793 + 0.01 * breath, 0.275 + 0.009 * pulse);
  vessel.rotation.y = pulse * 0.042;
  actor.bones.head.rotation.set(0.22 + 0.125 * breath, -0.19 * pulse, 0.048 * pulse);
  const blink = Math.max(0, 1 - Math.abs(t - 2.45) * 7.5);
  actor.detail({
    horizontal: -0.92 * pulse,
    vertical: -0.28 - 0.71 * breath,
    liftBrow: 0.72 * pulse,
    blink,
    grip: 0.9,
    beat,
    openMouth: 0.5 * pulse,
  });
  actor.holdBowl(vessel);
  if (dt) actor.motion.step(dt);
  else actor.motion.reset();
  if (close) {
    camera.position.set(-0.38, 0.956, 0.586);
    camera.lookAt(-0.046, 0.782, 0.25);
  } else {
    camera.position.set(-0.233, 1.14, 1.45);
    camera.lookAt(0, 0.989, 0.128);
  }
  renderer.render(scene, camera);
  scrub.value = String(t);
  out.value = t.toFixed(2);
  play.textContent = active ? 'Pause' : 'Play';
  hand.setAttribute('aria-pressed', String(hands));
}
play.onclick = () => {
  active = !active;
  draw(beat);
};
hand.onclick = () => draw(beat, !hands);
scrub.oninput = () => {
  active = false;
  draw(scrub.valueAsNumber);
};
let last = 0;
function frame(ms: number) {
  const dt = Math.min(1 / 20, (ms - last) / 1000);
  last = ms;
  if (active && !document.hidden) draw((beat + dt * 1.6) % 4, hands, dt);
  requestAnimationFrame(frame);
}
draw(0);
if (inspect)
  Object.assign(window, { pose: draw, backend: 'isWebGPUBackend' in renderer.backend ? 'WebGPU' : 'WebGL2' });
else requestAnimationFrame(frame);
