import * as T from 'three/webgpu';
import { createFamily } from '../src/people/family/model';
import { scenery } from '../src/acting/set';
const w = 1280,
  h = 720;
const stage = scenery();
const scene = new T.Scene();
const camera = new T.OrthographicCamera(-1.7, 1.7, 1.92, 0.0075, 0.01, 12);
camera.position.z = 4;
const renderer = new T.WebGPURenderer({ antialias: true, forceWebGL: true });
await renderer.init();
renderer.setSize(w, h, false);
const amber = new T.DirectionalLight(0xffbb77, 2);
amber.position.set(-2, 4, 3);
scene.add(new T.AmbientLight(0xffdec8, 1.5), amber, stage.room, stage.lights);
for (const [side, who] of [
  [-1, 'mom'],
  [1, 'dad'],
]) {
  const actor = createFamily(who, false);
  scene.add(actor.group);
  actor.group.position.set(side * 1.03, who === 'mom' ? -0.04 : -0.17, -0.9);
  actor.group.rotation.y = -side * 0.62;
  actor.pose(who === 'mom' ? 'mug' : 'breathe', 1);
  actor.bones.head.rotation.x += 0.12;
  actor.group.updateMatrixWorld(true);
}
renderer.render(scene, camera);
const c = document.createElement('canvas');
c.width = w;
c.height = h;
const ctx = c.getContext('2d');
ctx.fillStyle = '#49211b';
ctx.fillRect(0, 0, w, h);
ctx.filter = 'blur(7px)';
ctx.drawImage(renderer.domElement, -9, -9, w + 18, h + 18);
ctx.filter = 'none';
const glow = (x, y, r, col) => {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, col);
  g.addColorStop(1, '#fa813000');
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
};
ctx.fillStyle = '#6b2e1c40';
ctx.fillRect(0, 0, w, h);
ctx.globalCompositeOperation = 'screen';
for (let i = 0; i < 36; i++) {
  const x = 13 + i * 36,
    y = 68 + 72 * Math.cos(x * 0.012 + 1.7),
    r = 6 + Math.sin(i * 6.85) * 3;
  glow(x, y, 58, '#ff9e3eb0');
  ctx.fillStyle = i % 4 === 0 ? '#f8875988' : '#ffdb8392';
  ctx.beginPath();
  ctx.arc(x, y, r * 1.27, 0, Math.PI * 2);
  ctx.fill();
  glow(x, y, r * 1.1, '#fff4bd');
}
glow(160, 226, 300, '#ff90255f');
glow(1100, 190, 240, '#ffe08949');
ctx.globalCompositeOperation = 'source-over';
const dusk = ctx.createLinearGradient(0, 330, 0, h);
dusk.addColorStop(0, '#35141600');
dusk.addColorStop(1, '#351416ab');
ctx.fillStyle = dusk;
ctx.fillRect(0, 330, w, h - 330);
window.plate = c.toDataURL('image/jpeg', 0.94);
