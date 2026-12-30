import * as T from 'three/webgpu';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Static scenery shares one vertex-colour batch per set. Units in metres. */
export function scenery() {
  const parts: T.BufferGeometry[] = [];
  function shape(g: T.BufferGeometry, hex: number, x: number, y: number, z: number) {
    const color = new T.Color(hex);
    const count = g.attributes.position.count;
    const rgb = new T.BufferAttribute(new Float32Array(count * 3), 3);
    for (let i = 0; i < count; i++) rgb.setXYZ(i, color.r, color.g, color.b);
    g.setAttribute('color', rgb);
    g.translate(x, y, z);
    parts.push(g.index ? g.toNonIndexed() : g);
    return g;
  }
  const box = (hex: number, x: number, y: number, z: number, w: number, h: number, d: number) =>
    shape(new T.BoxGeometry(w, h, d), hex, x, y, z);
  const dot = (hex: number, x: number, y: number, z: number, r: number) =>
    shape(new T.SphereGeometry(r, 10, 7), hex, x, y, z);
  const pot = (hex: number, x: number, y: number, z: number, w: number, h: number) =>
    shape(new T.CylinderGeometry(w, w * 0.93, h, 28), hex, x, y, z);
  const batch = () => {
    const g = mergeGeometries(parts);
    for (const p of parts) p.dispose();
    parts.length = 0;
    return new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true }));
  };
  const wood = 0x874437,
    cream = 0xffddaa,
    teal = 0x33616b;
  box(0xb66a4f, 0, 1.5, -2.6, 16, 7, 0.08);
  box(wood, 0, -0.06, 0, 16, 0.11, 8);
  for (let i = -24; i <= 24; i++) box(0x834339, i * 0.235, 1.45, -2.55, 0.012, 4, 0.027);
  // Blue hour behind the sash, with snowy firs and a crescent of lamplight.
  box(0x24436b, 0, 1.68, -2.42, 2.74, 2.2, 0.1);
  dot(0xffedb8, 0.75, 2.19, -2.36, 0.17);
  for (let i = 0; i < 62; i++)
    dot(
      i % 4 ? 0xc0d3eb : cream,
      Math.sin(i * 78) * 1.27,
      1.75 + Math.cos(i * 35) * 0.88,
      -2.3,
      0.008 + (i % 3) * 0.006,
    );
  for (let i = -3; i <= 3; i++) {
    const h = 0.36 + ((i * i) % 5) * 0.086;
    shape(new T.ConeGeometry(0.32, h, 7), 0x1b3543, i * 0.4, 0.77 + h / 2, -2.28);
    shape(new T.ConeGeometry(0.22, h * 0.7, 7), 0x94b4c9, i * 0.4, 0.83 + h * 0.65, -2.27);
  }
  for (const x of [-1.4, 0, 1.4]) box(cream, x, 1.68, -2.13, 0.074, 2.28, 0.12);
  for (const y of [0.61, 1.78, 2.8]) box(cream, 0, y, -2.13, 2.9, 0.07, 0.14);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++)
      box(i % 2 ? 0xad3441 : 0xd75449, s * (1.32 + i * 0.115), 1.65, -2.02, 0.123, 2.43, i % 2 ? 0.12 : 0.19);
    box(0xf0aa5d, s * 1.55, 1.19, -1.93, 0.615, 0.098, 0.08);
    box(wood, s * 2.2, 0.5, -1.95, 1.3, 1, 0.58);
    box(cream, s * 2.2, 1.03, -1.95, 1.36, 0.083, 0.65);
    for (let i = 0; i < 3; i++) {
      pot(i % 2 ? teal : 0xd37c53, s * (1.89 + 0.31 * i), 1.2, -1.84, 0.12, 0.26);
      pot(cream, s * (1.89 + 0.31 * i), 1.35, -1.84, 0.125, 0.06);
    }
  }
  const room = batch();
  for (let i = -13; i <= 13; i++) {
    const x = i * 0.2,
      y = 2.03 + 0.43 * Math.abs(Math.sin(x * 1.33));
    dot([0xffbd65, 0xfff1ad, 0xff7974, 0x9be7d1][(i + 16) % 4], x, y, -1.78, i % 2 ? 0.045 : 0.058);
  }
  const lights = batch();
  lights.material.dispose();
  lights.material = new T.MeshLambertMaterial({
    vertexColors: true,
    emissive: 0xffab47,
    emissiveIntensity: 0.45,
  });
  box(wood, 0, 0.63, 0.66, 2.95, 0.13, 0.74);
  box(0xc48055, 0, 0.715, 0.66, 3.06, 0.055, 0.79);
  for (let i = 0; i < 7; i++) box(0x9f573c, 0, 0.744, 0.34 + i * 0.11, 3, 0.002, 0.003);
  box(0x468183, 0.085, 0.749, 0.66, 0.56, 0.01, 0.8);
  for (const x of [-0.165, 0.335]) box(0xffcf81, x, 0.755, 0.66, 0.016, 0.003, 0.8);
  const table = batch();
  pot(0xb83237, 0.16, 0.855, 0.47, 0.155, 0.21);
  pot(cream, 0.16, 0.965, 0.47, 0.16, 0.017);
  pot(0xae5c2c, 0.16, 0.977, 0.47, 0.143, 0.008);
  for (const s of [-1, 1]) box(0x452a28, 0.16 + s * 0.185, 0.91, 0.47, 0.082, 0.04, 0.067);
  pot(cream, -0.3, 0.793, 0.52, 0.095, 0.09);
  pot(teal, -0.3, 0.83, 0.52, 0.099, 0.014);
  // Brass rim, two side grips and floating scallions catch light at close range.
  shape(new T.TorusGeometry(0.155, 0.006, 5, 36).rotateX(Math.PI / 2), 0xffc27d, 0.16, 0.974, 0.47);
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4,
      r = 0.033 + (0.081 * (i % 6)) / 5;
    pot(
      i % 3 === 0 ? 0x7e8839 : 0xffb04b,
      0.16 + r * Math.cos(a),
      0.982,
      0.47 + r * Math.sin(a),
      0.009,
      0.003,
    );
  }
  const kitchen = batch();
  kitchen.position.set(-0.12, 0, -0.065);
  const plate =
    typeof document === 'undefined'
      ? null
      : new T.TextureLoader().load(new URL('./christmas-home.jpg', import.meta.url).href);
  if (plate) plate.colorSpace = T.SRGBColorSpace;
  const christmas = new T.Mesh(
    new T.PlaneGeometry(16 / 9, 1),
    new T.MeshBasicMaterial({ map: plate, toneMapped: false }),
  );
  christmas.name = 'Last Christmas';
  christmas.visible = false;
  box(0xffe4b6, -0.25, 0.755, 0.46, 0.34, 0.012, 0.31);
  for (let i = 0; i < 5; i++) box(0x886c75, -0.26, 0.762, 0.35 + i * 0.05, 0.18, 0.002, 0.01);
  box(0x322c3f, 0.18, 0.885, 0.42, 0.152, 0.253, 0.038);
  box(0x9addce, 0.18, 0.89, 0.395, 0.143, 0.229, 0.018);
  dot(0x9887b8, 0.18, 0.964, 0.441, 0.015);
  const letter = batch();
  // The phone call is framed as a portrait so Grandma is never in this room.
  box(0x28243a, 0, 1.19, -0.32, 0.86, 1.07, 0.07);
  box(0x496c79, 0, 1.19, -0.28, 0.79, 0.96, 0.025);
  box(0x28243a, 0, 0.755, 0.24, 0.76, 0.155, 0.043);
  box(cream, 0, 0.786, 0.267, 0.12, 0.012, 0.008);
  dot(0x151724, 0, 1.699, -0.279, 0.019);
  const screen = batch();
  box(wood, 0, 0.31, -0.19, 1.87, 0.3, 0.7);
  box(0xf6cf96, 0, 0.485, -0.19, 1.9, 0.09, 0.72);
  box(0x29807b, -0.62, 0.56, -0.19, 0.67, 0.1, 0.73);
  for (let i = 0; i < 4; i++) box(0xf4ba5e, -0.4 - i * 0.15, 0.566, -0.19, 0.019, 0.105, 0.74);
  box(0xee975e, 0.64, 0.59, -0.22, 0.46, 0.13, 0.46);
  for (const s of [-1, 1]) {
    box(wood, s * 0.88, 0.53, 0.14, 0.087, 1.06, 0.088);
    dot(cream, s * 0.88, 1.07, 0.14, 0.069);
  }
  shape(new T.ConeGeometry(0.287, 0.194, 28).rotateZ(0.24), 0xe3b452, -0.88, 1.15, 0.14);
  for (let i = 0; i < 7; i++) box(0xfbd27e, -0.86 + i * 0.095, 0.622, -0.18, 0.024, 0.008, 0.62);
  const bed = batch();
  pot(0xb57244, 0, 0.149, 0, 0.015, 0.3);
  shape(new T.SphereGeometry(1, 14, 10).scale(0.045, 0.058, 0.017), 0xd99352, 0, 0.008, 0);
  const spoon = batch();
  return { room, lights, table, kitchen, letter, screen, bed, spoon, christmas };
}
