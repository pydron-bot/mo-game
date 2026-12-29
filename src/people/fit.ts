import * as T from 'three/webgpu';
import { createMoGirl } from './model';
import { setStylizedOutlineSize } from 'fresnel-engine/stylized';
import sheet from '../../docs/art/girl-b.jpg?url';

const picture = new Image();
picture.src = sheet;
const params = new URLSearchParams(location.search);
const renderer = new T.WebGPURenderer({ alpha: true, antialias: true, forceWebGL: params.has('webgl') });
await Promise.all([renderer.init(), picture.decode()]);
const canvas = document.querySelector('canvas')!;
const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
const scene = new T.Scene(),
  camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.01, 10);
const key = new T.DirectionalLight(0xfff8ee, 0.86);
key.position.set(-3, 6, 4);
const girl = createMoGirl(true, true);
const portraits = [girl, createMoGirl(true, true, 'anger'), createMoGirl(true, true, 'laugh')];
const phone = createMoGirl(false, true);
scene.add(...portraits.map((p) => p.group), key, new T.AmbientLight(0xffecda, 2.32));
// Native sheet coordinates. Align the floor, center line and crown. No
// stretching, per-row alignment, mask cleanup or omissions for accessories.
const views = [
  ['Day front', 255, 433, 422, 0],
  ['Day side', 596, 432, 422, -Math.PI / 2],
  ['Day back', 925, 432, 422, Math.PI],
  ['Night front', 252, 983, 525, 0],
  ['Night side', 590, 983, 525, -Math.PI / 2],
  ['Night back', 920, 983, 525, Math.PI],
] as const;
function draw(i: number) {
  const face = i >= 6;
  const mood = ['Smile', 'Anger', 'Laugh'][i - 6];
  const [label, cx, base, height, angle] = views[face ? 0 : i];
  const name = face ? mood : label;
  const current = face ? portraits[i - 6] : girl;
  for (const person of portraits) person.group.visible = current === person;
  const night = !face && i >= 3;
  const width = face ? 408 : 316,
    h = face ? 320 : night ? 566 : 452,
    top = face ? [0, 320, 650][i - 6] : night ? 445 : 0;
  const size = 1.6 / height;
  canvas.width = 2 * width;
  canvas.height = h;
  ctx.drawImage(picture, face ? 1128 : cx - width / 2, top, width, h, 0, 0, width, h);
  const ref = ctx.getImageData(0, 0, width, h).data;
  renderer.setSize(width, h, false);
  camera.position.set(0, 0, 4);
  camera.left = (-width * size) / 2;
  camera.right = -camera.left;
  camera.top = (base - top) * size;
  camera.bottom = camera.top - h * size;
  camera.updateProjectionMatrix();
  current.group.rotation.y = face ? 0.47 : -angle;
  const stats = current.dress(night);
  const phoneStats = phone.dress(night);
  if (face) {
    // The drawings nod in different directions.
    const k = i - 6;
    current.rig.bones.head.rotation.set([-0.13, 0.21, -0.3][k], [-0.08, 0.02, -0.03][k], [0.12, -0.04, 0.06][k]);
    const center = [1.416, 1.447, 1.416][k];
    camera.top = center + 0.18;
    camera.bottom = center - 0.18;
    camera.left = -0.269;
    camera.right = 0.19;
    camera.updateProjectionMatrix();
  }
  setStylizedOutlineSize(h, (1.65 * 720) / h);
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
    b.setAttribute('aria-pressed', String(i === views.length + 3 ? difference : index === i));
  draw(index);
}
views.forEach(([name], i) => button(name, () => (index = i)));
['Smile', 'Anger', 'Laugh'].forEach((name, k) => button(name, () => (index = 6 + k)));
button('Difference', () => (difference = !difference));
update();
if (params.has('inspect')) Object.assign(window, { fit: draw });
