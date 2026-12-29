import * as T from 'three/webgpu';
import type { HumanoidRig } from 'fresnel-engine/characters';
import { Pattern, type Point } from './pattern';
import { joints } from './skeleton';
export function props(rig: HumanoidRig, close: boolean) {
  const g = new Pattern(close);
  const mm = (b: T.Object3D) => b.getWorldPosition(new T.Vector3()).multiplyScalar(1000);
  const right = mm(rig.gripR),
    left = mm(rig.gripL);
  const dark = 0x47261b;
  const shaft = (y: number, r: number): [number, number, number, number, number] => [y, r, r, right.x, right.z];
  g.ink = 'gear';
  g.loft('handR', 0xe2a448, [shaft(1299, 1), shaft(1298, 12), shaft(4, 12), shaft(3, 1)], 10);
  g.ink = undefined;
  for (let i = 0; i < 8; i++) {
    const h = 40 + 163 * i;
    g.loft('handR', dark, [shaft(h + 11, 12), shaft(h + 7, 15), shaft(h + 3, 14)], close ? 8 : 5);
    g.loft('handR', 0xeab950, [shaft(h + 7, 16), shaft(h + 4, 15)], close ? 8 : 5);
  }
  for (const s of [-1, 1])
    g.stroke(
      'handR',
      dark,
      [1298, 3].map((y) => [right.x + s * 11, y, right.z + 6]),
      3.6,
      3.6,
    );
  // The cone leans away from the wrist. Its near edge tucks into her fingers.
  const brim = (u: number, t: number): Point => {
    const a = u * 2 * Math.PI;
    return [
      left.x + 37 + 128 * (1 - t) + t * (87 * Math.sin(a) - 31 * Math.cos(a)),
      left.y - 104 + 154 * t * Math.cos(a) + 19 * (1 - t),
      left.z - 24 + 102 * (1 - t) + t * (-151 * Math.sin(a) + 21 * Math.cos(a)),
    ];
  };
  const sides = close ? 42 : 18;
  const crown = g.vertexCount;
  g.ink = 'gear';
  g.surface(sides, 1, 'handL', 0xf6c978, (u, v) => brim(u, v), true);
  g.ink = undefined;
  for (const r of [0.25, 0.46, 0.68, 0.86, 1]) {
    g.surface(
      sides,
      1,
      'handL',
      r === 1 ? dark : 0xa97039,
      (u, v) => {
        const p = brim(u, r - v * (r === 1 ? 0.033 : 0.011));
        p[0] += 2;
        p[2] += 2;
        return p;
      },
      true,
    );
  }
  for (let i = 0; i < 16; i++) {
    const p = brim(i / 16, 0.04),
      q = brim(i / 16, 1);
    g.stroke('handL', i % 4 ? 0x85401a : dark, [p, q], 1.3, 1.8, 3);
  }
  for (const s of [-1, 1]) {
    const [x, y, z] = brim(0.492 + s * 0.039, 0.99);
    g.loft(
      'handL',
      s > 0 ? 0x354779 : 0x28325c,
      [
        [y + 51, 13, 5, x, z],
        [y + 3, 13, 5, x + s * 6, z],
        [y - 87, 12, 4, x + s * 8, z + 7],
        [y - 108 - s * 19, 15, 4, x + s * 12, z + 10],
      ],
      5,
    );
  }
  const geo = g.geometry();
  geo.userData.shaft = { butt: (right.y - 3) / 1000, tip: (1299 - right.y) / 1000 };
  // A seam-free disc with its upper edge next to the hand. The rest of
  // the combined draw samples white from the unpainted lower corner.
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0, 0);
  for (let i = 0; i < sides; i++) {
    const a = (i * 2 * Math.PI) / sides;
    uv.setXY(crown + i, 0.5, 0.5);
    uv.setXY(crown + sides + i, 0.5 + 0.46 * Math.sin(a), 0.5 + 0.46 * Math.cos(a));
  }
  // Put both props in the bind frame, centered on their sockets.
  const p = geo.attributes.position,
    ids = geo.attributes.skinIndex;
  const point = new T.Vector3();
  const socket = (name: 'handR' | 'handL', grip: T.Object3D, origin: T.Vector3) => {
    const v = grip.position.clone();
    for (let b: T.Object3D | null = rig.bones[name]; b && b !== rig.root; b = b.parent) v.add(b.position);
    return v.addScaledVector(origin, -0.001);
  };
  const stick = socket('handR', rig.gripR, right),
    hat = socket('handL', rig.gripL, left);
  for (let i = 0; i < p.count; i++) {
    const staff = joints[ids.getX(i)] === 'handR';
    point.fromBufferAttribute(p, i).add(staff ? stick : hat);
    p.setXYZ(i, point.x, point.y, point.z);
    ids.setX(i, joints.indexOf(staff ? 'staff' : 'hat'));
  }
  geo.computeVertexNormals();
  return geo;
}
