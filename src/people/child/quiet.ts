import * as T from 'three/webgpu';
import { solveTwoBone, setWorldQuat } from 'fresnel-engine/characters';
import type { createChild } from './model';
import { upwardGlance } from './gestures';
import { Paper } from '../paper';

export const moments = {
  listen: 2.32,
  tapBack: 2,
  sketch: 2.8,
  trace: 1.72,
  align: 1.57,
  inspect: 1.73,
  headphones: 2.15,
  look: 1.38,
  talk: 2.4,
};
export type Moment = keyof typeof moments;
type Actor = ReturnType<typeof createChild>;
const { sin, cos, PI } = Math;
const ease = T.MathUtils.smoothstep;
const paper = 0xffefd5,
  rose = 0xe83a79,
  blue = 0x244781;
function table() {
  const g = new Paper();
  g.box(0xb46d45, [0, 0.488, 0.144], 0.715, 0.032, 0.336);
  g.box(paper, [-0.051, 0.508, 0.093], 0.26, 0.009, 0.199);
  for (const s of [-1, 1]) g.box(0x75472d, [s * 0.309, 0.236, 0.14], 0.054, 0.472, 0.253);
  return g.build();
}
function earcups() {
  const g = new Paper();
  for (let k = 0; k < 20; k++) {
    const p = (j: number, z: number): [number, number, number] => [
      0.152 * cos((PI * j) / 20),
      0.205 * sin((PI * j) / 20),
      z,
    ];
    g.face(k % 2 ? blue : 0x254476, p(k, -0.022), p(k, 0.022), p(k + 1, 0.022), p(k + 1, -0.022));
  }
  for (const s of [-1, 1]) {
    g.box(blue, [s * 0.142, 0, 0], 0.059, 0.123, 0.12);
    g.box(rose, [s * 0.172, 0, 0], 0.02, 0.094, 0.094);
    g.box(paper, [s * 0.183, 0, 0], 0.009, 0.04, 0.04);
  }
  return g.build();
}
function picture() {
  const g = new Paper();
  g.box(0x985530, [0, 0, 0], 0.254, 0.217, 0.018);
  g.box(paper, [0, 0, -0.012], 0.215, 0.175, 0.01);
  g.ring(0xffa331, [0.031, 0.019, -0.019], 0.042, 0, 18);
  g.face(blue, [-0.104, -0.085, -0.02], [0.01, 0.032, -0.02], [0.102, -0.085, -0.02]);
  return g.build();
}
export function closeActions(actor: Actor) {
  const b = actor.bones,
    mat = new T.MeshLambertNodeMaterial({ vertexColors: true, side: T.DoubleSide });
  const desk = new T.Mesh(table(), mat),
    music = new T.Mesh(earcups(), mat),
    frame = new T.Mesh(picture(), mat);
  const path = new T.BufferGeometry();
  const points = Array.from({ length: 101 }, (_, i) => {
    const a = i * 0.04 * PI,
      r = 0.076 * (1 - i * 0.008);
    return new T.Vector3(cos(a) * r, 0, sin(a) * r);
  });
  path.setFromPoints(points);
  const stroke = new T.Line(path, new T.LineBasicNodeMaterial({ color: rose }));
  const pen = new T.Mesh(
    new T.CylinderGeometry(0.005, 0.002, 0.126, 6),
    new T.MeshLambertNodeMaterial({ color: blue }),
  );
  const stage = new T.Group();
  stage.add(desk, music, frame, stroke, pen);
  actor.group.add(stage);
  const pole = new T.Vector3(),
    hand = new T.Vector3(),
    head = new T.Vector3(),
    aim = new T.Vector3(),
    axis = new T.Vector3(),
    orient = new T.Quaternion(),
    base = new T.Quaternion();
  function reach(s: number, target: T.Vector3, pitch = -PI / 2) {
    const side = s === 1 ? 'L' : 'R';
    orient.setFromAxisAngle(axis.set(1, 0, 0), pitch).premultiply(base);
    hand.copy(target).applyMatrix4(actor.group.matrixWorld);
    hand.sub(pole.set(0, -0.046, 0).applyQuaternion(orient));
    pole.set(s * 0.81, -1, -0.13).applyQuaternion(base);
    solveTwoBone(b[`upperArm${side}`], b[`lowerArm${side}`], b[`hand${side}`], hand, pole);
    setWorldQuat(b[`hand${side}`], orient);
  }
  function pose(move: Moment, time: number) {
    const t = T.MathUtils.clamp(time / moments[move], 0, 1);
    const seated = move === 'tapBack' || move === 'sketch' || move === 'listen';
    const air = move === 'trace',
      draw = move === 'sketch' || air;
    stage.visible = true;
    desk.visible = seated;
    music.visible = move === 'headphones';
    frame.visible = move === 'align' || move === 'inspect';
    stroke.visible = draw;
    pen.visible = move === 'sketch';
    const guess = ease(t, 0.18, 0.38) - ease(t, 0.52, 0.71);
    const sigh = ease(t, 0.56, 0.86);
    const lean = move === 'inspect' ? ease(t, 0.03, 0.42) - ease(t, 0.76, 0.98) : 0;
    const fit = move === 'headphones' ? ease(t, 0.08, 0.58) : 0;
    const rest = move === 'headphones' ? ease(t, 0.65, 0.92) : 0;
    const nod = move === 'tapBack' ? sin(8 * PI * t) * 0.055 : 0;
    const listen = move === 'listen';
    const talk = move === 'talk';
    const upward = move === 'look' || talk;
    const syllable = talk ? (ease(t, 0.12, 0.22) - ease(t, 0.68, 0.86)) * Math.sin(11 * PI * t) ** 2 : 0;
    const glance = upward
      ? upwardGlance(
          0.62 + 0.38 * guess - 0.23 * syllable - 0.18 * sigh,
          (talk ? -0.78 : 0.84) * (1 - 0.23 * sigh),
        )
      : undefined;
    b.head.rotation.set(
      listen ? 0.15 * sigh : draw ? (air ? 0.16 : 0.49) : nod + lean * 0.25,
      listen ? 0.25 * guess - 0.62 * sigh : 0,
      listen ? 0.17 * guess : lean * 0.17,
    );
    if (glance) {
      b.neck.rotation.set(0, 0, 0);
      b.head.rotation.set(glance.pitch, glance.yaw, glance.lean, 'YXZ');
    }
    b.spine.rotation.x = seated ? (29 * 0.46 * PI) / 180 : lean * 0.41;
    if (listen || music.visible) {
      b.chest.position.y = 0.137 + (listen ? 0.012 * guess - 0.009 * sigh : 0.009 * fit - 0.022 * rest);
    }
    actor.detail({
      horizontal: glance?.horizontal ?? (listen ? guess - sigh : 0),
      vertical: glance?.vertical ?? (seated ? -0.65 : 0),
      openMouth: syllable,
      blink: listen ? Math.max(0, 1 - Math.abs(t - 0.65) * 20) : 0,
      liftBrow: upward ? 0.64 + 0.35 * guess : listen ? guess - 0.42 * sigh : lean,
      grip: draw ? 0.84 : 0.26,
      beat: move === 'tapBack' ? time * 2 : undefined,
    });
    actor.group.updateWorldMatrix(true, true);
    actor.group.getWorldQuaternion(base);

    if (frame.visible) {
      frame.position.set(0.005, 0.908, move === 'inspect' ? 0.397 : 0.31);
      const straighten = ease(t, 0.19, 0.72);
      frame.rotation.z = move === 'align' ? 0.21 * (1 - straighten) : 0;
      if (move === 'align') {
        for (const s of [-1, 1]) {
          aim
            .set(0.128 * s, -0.03, 0)
            .applyQuaternion(frame.quaternion)
            .add(frame.position);
          aim.z -= 0.04 + 0.19 * (1 - ease(t, 0, 0.19) + ease(t, 0.72, 1));
          reach(s, aim);
        }
      }
    }
    if (music.visible) {
      actor.group.worldToLocal(b.head.getWorldPosition(head));
      music.position.copy(head).add(aim.set(0, 0.078 - 0.21 * (1 - fit), 0.012 + 0.258 * (1 - fit)));
      for (const s of [-1, 1]) {
        aim.set(s * 0.194, -rest * 0.319, -rest * 0.024).add(music.position);
        reach(s, aim, -PI * 0.86);
      }
    }
    if (seated) {
      reach(1, aim.set(0.17, 0.557, 0.018));
      if (!draw) {
        const knock = move === 'tapBack' ? Math.sin(time * 2 * PI) ** 2 : 1;
        reach(-1, aim.set(-0.135, 0.55 + 0.012 * knock, 0.02), -PI / 2);
        // The outer edge of the finger moves perpendicular to the page.
        if (move === 'tapBack') {
          b.indexR.rotation.set(0.83 * (1 - knock), 0, -0.1 * knock);
        }
      }
    }
    if (draw) {
      const j = Math.floor(ease(t, 0.04, 0.92) * 100);
      stroke.position.set(-0.058, air ? 0.915 : 0.515, air ? 0.281 : 0.096);
      stroke.scale.setScalar(air ? 1.46 : 1);
      stroke.rotation.x = air ? -PI / 2 : 0;
      stroke.material.color.setHex(air ? 0xffbc19 : rose);
      path.setDrawRange(0, j + 1);
      aim.copy(points[j]).multiplyScalar(stroke.scale.x).applyQuaternion(stroke.quaternion).add(stroke.position);
      if (air) {
        aim.z -= 0.079;
        reach(-1, aim);
      } else {
        pen.rotation.x = -0.32;
        pen.position.copy(aim).add(axis.set(0, 0.063, 0).applyQuaternion(pen.quaternion));
        aim.add(axis.set(-0.026, 0.048, -0.021));
        reach(-1, aim);
      }
    }
  }
  function reset() {
    stage.visible = false;
    b.chest.position.y = 0.137;
  }
  function dispose() {
    reset();
    stage.removeFromParent();
    for (const m of [music, desk, stroke, frame, pen]) m.geometry.dispose();
    mat.dispose();
    stroke.material.dispose();
    pen.material.dispose();
  }
  reset();
  return { stage, pose, reset, dispose };
}
