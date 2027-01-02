import * as T from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { solveTwoBone, setWorldQuat } from 'fresnel-engine/characters';
import type { createChild } from './model';
import { Paper, type P } from '../paper';

export const rides = { push: 0.84, coast: 1.26, lean: 1.45, jump: 1.03, pass: 0.72, brake: 1.05 };
export type Ride = keyof typeof rides;
const { sin, cos, PI } = Math,
  ease = T.MathUtils.smoothstep;
const blue = 0x2866b9,
  rose = 0xf95798,
  navy = 0x1d2241,
  milk = 0xffedd0,
  brass = 0xffb039;

function helmet() {
  const g = new Paper();
  const at = (a: number, r: number): P => [
    0.15 * sin(a) * sin(r),
    0.123 * cos(r) + 0.165,
    0.011 + 0.173 * cos(a) * sin(r),
  ];
  for (let i = 0; i < 24; i++) {
    const a = (i * PI) / 12,
      b = ((i + 1) * PI) / 12;
    for (let k = 0; k < 7; k++) {
      const r = k * 0.229;
      g.face(k === 6 ? navy : k === 5 ? 0x5697df : blue, at(a, r), at(b, r), at(b, r + 0.229), at(a, r + 0.229));
    }
  }
  const star = (i: number): P => [
    0.049 * cos((PI * i) / 5 + PI / 10) * (i % 2 ? 0.48 : 1),
    0.218 + 0.049 * sin((PI * i) / 5 + PI / 10) * (i % 2 ? 0.48 : 1),
    0.181,
  ];
  for (let i = 0; i < 10; i++) g.face(brass, [0, 0.218, 0.181], star(i), star(i + 1));
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const a = i * PI * 0.4;
      for (let k = 0; k < 7; k++) {
        const petal = (j: number): P => [
          side * 0.152,
          0.221 + 0.029 * cos(a) + 0.018 * cos((j * PI * 2) / 7),
          0.026 + 0.029 * sin(a) + 0.018 * sin((j * PI * 2) / 7),
        ];
        g.face(i % 2 ? milk : rose, [side * 0.152, 0.221, 0.026], petal(k), petal(k + 1));
      }
    }
    g.box(rose, [0.125 * side, 0.118, 0.026], 0.014, 0.089, 0.024);
  }
  return g.build();
}
function frame() {
  const g = new Paper();
  // Split the deck into two stays around the rear tyre.
  g.box(blue, [0, 0.068, 0.035], 0.133, 0.036, 0.492);
  for (const side of [-1, 1]) g.box(blue, [side * 0.032, 0.064, -0.253], 0.022, 0.026, 0.122);
  g.box(navy, [0, 0.089, 0.019], 0.112, 0.006, 0.448);
  for (let i = 0; i < 7; i++) g.box(milk, [0.044, 0.093, 0.091 - 0.02 * i], 0.012, 0.003, 0.004);
  g.box(brass, [0, 0.098, -0.189], 0.078, 0.023, 0.017);
  g.box(rose, [0, 0.437, 0.273], 0.031, 0.738, 0.031);
  g.box(brass, [0, 0.335, 0.273], 0.045, 0.064, 0.045);
  g.box(blue, [0, 0.79, 0.273], 0.372, 0.026, 0.03);
  for (const s of [-1, 1]) {
    g.box(navy, [s * 0.15, 0.79, 0.273], 0.094, 0.035, 0.037);
    g.box(brass, [s * 0.195, 0.79, 0.273], 0.01, 0.042, 0.042);
    for (const strip of [-1, 1]) {
      const p = (k: number, x: number): P => [
        s * (0.19 + k * 0.006) + x,
        0.79 - k * 0.025,
        0.273 - 0.01 * k * k + 0.013 * strip * k,
      ];
      for (let i = 0; i < 5; i++)
        g.face(strip > 0 ? rose : milk, p(i, -0.008), p(i, 0.008), p(i + 1, 0.008), p(i + 1, -0.008));
    }
  }
  return g.build();
}
function wheel() {
  const g = new Paper();
  for (let i = 0; i < 16; i++) {
    const p = (k: number, s: number, r: number): P => [s * 0.016, r * cos((PI * k) / 8), r * sin((PI * k) / 8)];
    g.face(navy, p(i, 1, 0.064), p(i, -1, 0.064), p(i + 1, -1, 0.064), p(i + 1, 1, 0.064));
    for (const s of [-1, 1]) {
      g.face(i % 4 ? rose : milk, p(i, s, 0), p(i, s, 0.042), p(i + 1, s, 0.042));
      g.face(navy, p(i, s, 0.042), p(i, s, 0.064), p(i + 1, s, 0.064), p(i + 1, s, 0.042));
    }
  }
  return g.build();
}
/** Her scooter while nobody rides it: the same parts in one geometry, with the helmet hung over the handlebar. */
export function parkedScooter() {
  const bar = new Paper();
  bar.box(blue, [0, 0.064, 0.273], 0.236, 0.024, 0.032);
  bar.box(brass, [0, 0.064, 0.291], 0.074, 0.012, 0.006);
  bar.box(rose, [0, 0.106, -0.26], 0.071, 0.013, 0.156);
  const parts = [
    frame(),
    bar.build(),
    ...[[-0.12, 0.273], [0.12, 0.273], [0, -0.286]].map(([x, z]) => wheel().translate(x, 0.064, z)),
    helmet().translate(0, -0.2, 0).rotateX(0.5).rotateZ(0.3).translate(-0.12, 0.74, 0.33),
  ];
  const one = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return one;
}
/** Add once per outdoor outfit. time in seconds, travel in metres. */
export function createRide(actor: ReturnType<typeof createChild>) {
  const b = actor.bones,
    mat = new T.MeshLambertNodeMaterial({ side: T.DoubleSide, vertexColors: true });
  const hat = new T.Mesh(helmet(), mat),
    scooter = new T.Mesh(frame(), mat),
    wheels = wheel();
  const front = new T.Mesh(wheels, mat),
    rear = new T.Mesh(wheels, mat);
  const otherFront = new T.Mesh(wheels, mat);
  const crossbar = new Paper();
  crossbar.box(blue, [0, 0.064, 0], 0.236, 0.024, 0.032);
  crossbar.box(brass, [0, 0.064, 0.018], 0.074, 0.012, 0.006);
  const axle = new T.Mesh(crossbar.build(), mat);
  axle.rotation.order = 'ZYX';
  axle.position.z = 0.273;
  axle.add(front, otherFront);
  front.position.set(-0.12, 0.064, 0);
  otherFront.position.set(0.12, 0.064, 0);
  const flap = new Paper();
  flap.box(rose, [0, 0, -0.077], 0.071, 0.013, 0.156);
  for (let i = 0; i < 4; i++) flap.box(navy, [0, 0.008, -0.078 - 0.016 * i], 0.054, 0.003, 0.006);
  const brakePad = new T.Mesh(flap.build(), mat);
  brakePad.position.set(0, 0.106, -0.189);
  scooter.add(axle, rear, brakePad);
  rear.scale.x = 0.84;
  rear.position.set(0, 0.064, -0.286);
  b.head.add(hat);
  actor.group.add(scooter);
  const target = new T.Vector3(),
    pole = new T.Vector3(),
    q = new T.Quaternion(),
    heading = new T.Quaternion(),
    hand = new T.Quaternion();
  const show = (active: boolean) => {
    scooter.visible = hat.visible = active;
  };
  show(false);
  function pose(move: Ride, time: number, travel: number) {
    show(true);
    const t = T.MathUtils.clamp(time / rides[move], 0, 1);
    const push = move === 'push' ? sin(PI * t) ** 2 : 0;
    const bank = move === 'lean' ? sin(2 * PI * t) * 0.21 : 0;
    const brake = move === 'brake' ? ease(t, 0.1, 0.75) : 0;
    const kick = move === 'pass' ? ease(t, 0.24, 0.42) * (1 - ease(t, 0.47, 0.95)) : 0;
    const flight = move === 'jump' ? T.MathUtils.clamp((t - 0.18) / 0.62, 0, 1) : 0;
    const jump = 4 * flight * (1 - flight);
    const crouch =
      move === 'jump'
        ? 0.083 * (Math.max(0, 1 - Math.abs(t - 0.15) * 7) + Math.max(0, 1 - Math.abs(t - 0.83) * 7))
        : 0;
    scooter.position.y = 0.37 * jump;
    scooter.rotation.set(-0.078 * sin(2 * PI * flight) * jump, 0, bank);
    // Undo the deck roll around the ground contact line before steering.
    axle.rotation.set(0, -bank * 0.4, -bank);
    front.rotation.x = otherFront.rotation.x = rear.rotation.x = travel / 0.064;
    const reach = move === 'brake' ? ease(t, 0.03, 0.45) : 0;
    const press = move === 'brake' ? ease(t, 0.45, 0.75) : 0;
    brakePad.rotation.x = 0.48 - 0.17 * press;
    b.root.position.set(
      -0.47 * bank,
      0.04 + 0.37 * jump - 0.063 * push - crouch - 0.058 * brake,
      -0.053 - 0.028 * brake + 0.017 * jump,
    );
    b.root.rotation.set(0, 0, bank);
    b.hips.rotation.set(0, 0, 0);
    b.spine.rotation.set(0.105 + 0.18 * push + 0.21 * kick, 0.26 * kick, 0);
    b.chest.rotation.set(0.09 + 0.13 * brake, 0.4 * kick, 0);
    b.neck.rotation.set(-0.13, 0, 0);
    b.head.rotation.set(-0.08 - 0.13 * push, -bank - 0.5 * kick, -bank * 0.53);
    actor.group.updateWorldMatrix(true, true);
    actor.group.getWorldQuaternion(heading);
    scooter.getWorldQuaternion(q);
    actor.detail({ grip: 0.87, horizontal: -0.6 * kick - bank * 2, liftBrow: jump - 0.52 * brake });
    for (const s of [-1, 1]) {
      const side = s === 1 ? 'L' : 'R';
      const foot = b[`foot${side}`],
        wrist = b[`hand${side}`];
      target.set(s * 0.025, 0.147, s === 1 ? 0.042 : -0.181);
      if (s === -1) {
        target.x -= 0.151 * push;
        target.z += 0.204 * sin(2 * PI * t) * (move === 'push' ? 1 : 0);
        target.y -= 0.092 * Math.min(1, push * 1.6);
        if (reach > 0) {
          // Arc the heel over the hinge, then let it follow the pad down.
          pole.set(0, 0.009, -0.11).applyQuaternion(brakePad.quaternion).add(brakePad.position);
          pole.y += 0.055;
          target.lerp(pole, reach);
          target.y += 0.049 * sin(PI * reach);
        }
        if (move === 'push') target.y += 0.08 * sin(2 * PI * t) ** 2;
      }
      scooter.localToWorld(target);
      pole.set(s * 0.27, 0, 1).applyQuaternion(heading);
      solveTwoBone(b[`thigh${side}`], b[`shin${side}`], foot, target, pole);
      setWorldQuat(foot, q);
      target.set(0.15 * s, 0.79, 0.273);
      if (s < 0) {
        target.x -= 0.27 * kick;
        target.z -= 0.24 * kick;
        target.y += 0.1 * kick;
      }
      scooter.localToWorld(target);
      hand.copy(q).multiply(new T.Quaternion().setFromAxisAngle(pole.set(1, 0, 0), -PI * 0.5));
      target.sub(pole.set(0, -0.047, 0).applyQuaternion(hand));
      pole.set(0.45 * s, -1, 0).applyQuaternion(q);
      solveTwoBone(b[`upperArm${side}`], b[`lowerArm${side}`], wrist, target, pole);
      setWorldQuat(wrist, hand);
    }
  }
  function dispose() {
    hat.removeFromParent();
    scooter.removeFromParent();
    mat.dispose();
    hat.geometry.dispose();
    scooter.geometry.dispose();
    axle.geometry.dispose();
    brakePad.geometry.dispose();
    wheels.dispose();
  }
  return { pose, show, scooter, hat, axle, front, otherFront, rear, brakePad, dispose };
}
