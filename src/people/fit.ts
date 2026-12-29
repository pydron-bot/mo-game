import * as T from 'three/webgpu';
import { createChild, type Outfit } from './child/model';
import type { Expression } from './child/face';
import wardrobe from '../../docs/art/child-wardrobe.jpg?url';
import sheet from '../../docs/art/child-b2.jpg?url';

const clothes = new Image();
clothes.src = wardrobe;
const picture = new Image();
picture.src = sheet;
const params = new URLSearchParams(location.search);
const renderer = new T.WebGPURenderer({ alpha: true, antialias: true, forceWebGL: params.has('webgl') });
await Promise.all([renderer.init(), picture.decode(), clothes.decode()]);
const canvas = document.querySelector('canvas')!;
const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 10);
const key = new T.DirectionalLight(0xfff8ee, 0.86);
key.position.set(-3, 6, 4);
const extras = ['plaid', 'green', 'santa', 'pajamas'] as const;
const faces: Expression[] = ['smile', 'stubborn', 'notice', 'laugh'];
scene.add(key, new T.AmbientLight(0xffecda, 2.32));
let active: ReturnType<typeof createChild> | undefined;
let selected = '';
const low = params.has('phone');
const numbers = new Map<Outfit, ReturnType<typeof createChild>['stats']>();
// Native sheet coordinates. Align the floor, center line and crown. No
// stretching, per-row alignment, mask cleanup or omissions for accessories.
const views = [
  ['Day front', 231, 469, 455, 0],
  ['Day side', 559, 469, 455, -Math.PI / 2],
  ['Day back', 852, 469, 455, Math.PI],
  ['Night front', 232, 1001, 496, 0],
  ['Night side', 540, 1001, 496, -Math.PI / 2],
  ['Night back', 849, 1001, 496, Math.PI],
] as const;
function draw(i: number) {
  const face = i >= 6 && i < 10;
  const garment = i - 10;
  const home = garment >= 0;
  const mood = ['Smile', 'Stubborn', 'Notice', 'Laugh'][i - 6];
  const [label, cx, base, height, angle] = home
    ? ([extras[garment], [476, 775, 1073, 1377][garment], 496, 482, 0] as const)
    : views[face ? 0 : i];
  const name = face ? mood : label;
  const night = !home && !face && i >= 3;
  const outfit = home ? extras[garment] : night ? 'dream' : 'hoodie';
  const moodKey = face ? faces[i - 6] : 'rest';
  if (!active || selected !== outfit + moodKey) {
    active?.dispose();
    if (!numbers.has(outfit) && !low) {
      const preview = createChild(outfit);
      numbers.set(outfit, preview.stats);
      preview.dispose();
    }
    active = createChild(outfit, !low, moodKey);
    scene.add(active.group);
    selected = outfit + moodKey;
  }
  const current = active;
  const width = face ? 388 : 300,
    h = home ? 512 : face ? 256 : night ? 541 : 483,
    top = face ? 256 * (i - 6) : night ? 483 : 0;
  const size = 1.28 / height;
  canvas.width = 2 * width;
  canvas.height = h;
  ctx.drawImage(home ? clothes : picture, face ? 1148 : cx - width / 2, top, width, h, 0, 0, width, h);
  const ref = ctx.getImageData(0, 0, width, h).data;
  renderer.setSize(width, h, false);
  camera.position.set(0, 0, 4);
  camera.left = (-width * size) / 2;
  camera.right = -camera.left;
  camera.top = (base - top) * size;
  camera.bottom = camera.top - h * size;
  camera.updateProjectionMatrix();
  current.group.rotation.y = face ? [0.31, 0.47, 0.36, 0.31][i - 6] : -angle;
  current.stand();
  const stats = current.stats;
  const phoneStats = low ? stats : numbers.get(outfit)!;
  if (face) {
    // The drawings nod in different directions.
    const k = i - 6;
    current.rig.bones.head.rotation.set(
      [-0.19, 0.18, -0.2, -0.19][k],
      [0, -0.24, 0, 0][k],
      [0.18, -0.04, 0.27, 0.18][k],
    );
    if (k !== 1) current.detail({ vertical: 0.75 });
    const center = [1.115, 1.086, 1.108, 1.115][k];
    camera.top = center + 0.182;
    camera.bottom = center - 0.182;
    const pan = k === 1 ? 0 : 0.032;
    camera.left = -0.275 - pan;
    camera.right = 0.277 - pan;
    camera.updateProjectionMatrix();
  }
  current.motion.reset();
  renderer.render(scene, camera);
  ctx.drawImage(renderer.domElement, width, 0);
  const img = ctx.getImageData(width, 0, width, h);
  const overlay = ctx.createImageData(width, h);
  let intersection = 0,
    union = 0,
    reference = 0,
    model = 0;
  for (let k = 0; k < ref.length; k += 4) {
    const a = ref[k] < 214 || ref[k + 1] < 175 || ref[k + 2] < 153,
      b = img.data[k + 3] >= 128;
    if (a) reference++;
    if (b) model++;
    if (a || b) union++;
    if (a && b) intersection++;
    const rgb = a && b ? [53, 45, 45] : a ? [212, 45, 60] : b ? [29, 133, 168] : [255, 231, 193];
    overlay.data.set([...rgb, 255], k);
  }
  ctx.fillStyle = '#ffe7c1';
  ctx.fillRect(width, 0, width, h);
  ctx.drawImage(renderer.domElement, width, 0);
  const pair = canvas.toDataURL('image/jpeg', 0.965);
  ctx.putImageData(overlay, width, 0);
  const diff = canvas.toDataURL('image/png');
  if (!difference) {
    ctx.clearRect(width, 0, width, h);
    ctx.fillRect(width, 0, width, h);
    ctx.drawImage(renderer.domElement, width, 0);
  }
  return {
    name,
    stats,
    phoneStats,
    reference,
    model,
    iou: intersection / union,
    dice: (2 * intersection) / (reference + model),
    pair,
    diff,
  };
}
let index = 0,
  difference = false;
function button(label: string, action: () => void) {
  const el = document.createElement('button');
  el.textContent = label;
  el.onclick = () => {
    action();
    update();
  };
  document.querySelector('nav')!.append(el);
}
function update() {
  for (const [i, b] of [...document.querySelectorAll('button')].entries())
    b.setAttribute('aria-pressed', String(i === views.length + 4 + extras.length ? difference : index === i));
  draw(index);
}
views.forEach(([name], i) => button(name, () => (index = i)));
['Smile', 'Stubborn', 'Notice', 'Laugh'].forEach((name, k) => button(name, () => (index = 6 + k)));
extras.forEach((name, k) => button(name, () => (index = k + 10)));
button('Difference', () => (difference = !difference));
update();
if (params.has('inspect')) Object.assign(window, { fit: draw });
