import { face as childFace } from '../child/face';
import { illustration } from './illustration';
import { student, scale as headScale } from './fit';
import * as T from 'three/webgpu';
import { attribute, smoothstep, normalView, texture, uniform, uv, vec2 } from 'three/tsl';
import { Pattern } from '../child/pattern';
import { inkMesh, makeShell } from '../child/ink';
import { gestures } from '../child/gestures';
import { createFamily } from '../family/model';
import { familyRig } from '../family/rig';
import { reachTo } from '../family/reach';
import { animate } from '../family/movement';
import { locks, paint, portrait, type Year, type Expression } from './portrait';
import { wardrobe } from './wardrobe';

export type Who = 'ella' | 'mom' | 'dad';
export const years = [15, 20, 32] as const;
export const moods = ['calm', 'laughing', 'tired'] as const;

// The same roles and rest joints drive each wardrobe. The face, hair length and
// garment cuts are rebuilt only when the author selects a different age.
function daughter(year: Year, close: boolean) {
  const rig = familyRig(),
    group = new T.Group();
  const scale = year === 15 ? 1.57 / 1.6 : 1;
  group.scale.setScalar(scale);
  group.add(rig.rig.root);
  const pattern = new Pattern(close);
  wardrobe(pattern, year);
  locks(pattern, year);
  const fitted = year === 20 ? illustration(close) : null;
  const map = year === 20 ? (fitted?.map ?? null) : paint(year, close);
  let expression: Expression = 'calm';
  const turn = uniform(new T.Vector2(1, 0));
  const profile = uniform(0);
  const attach = (geo: T.BufferGeometry, face = false) => {
    const material = new T.MeshLambertNodeMaterial({
      side: T.DoubleSide,
      vertexColors: !face,
      map: face ? map : null,
    });
    // Soft painted front light shared with the existing family portraits.
    const fromCenter = uv().x.sub(0.5);
    const u = uv().x.sub(fromCenter.mul(13).clamp(-1, 1).mul(profile).mul(0.03));
    const atlas =
      face && map
        ? texture(
            map,
            fitted
              ? vec2(
                  uv()
                    .dot(turn)
                    .mul(1000 / (256 * headScale))
                    .add(0.5),
                  attribute('down', 'float'),
                )
              : vec2(u, uv().y),
          )
        : null;
    if (atlas) atlas.updateMatrix = true;
    const base = atlas ? atlas.rgb : attribute('color', 'vec3');
    Object.assign(material, {
      emissiveNode: base.mul(
        smoothstep(0, 0.3, normalView.z.abs())
          .mul(0.09)
          .add(face ? 0.74 : 0.515),
      ),
    });
    if (atlas) material.colorNode = base.mul(0.19);
    else material.color.setScalar(0.41);
    const obj = new T.SkinnedMesh(geo, material);
    obj.bind(rig.skeleton, new T.Matrix4());
    obj.boundingSphere = new T.Sphere(new T.Vector3(0, 0.85, 0), 1.96);
    group.add(obj);
    return obj;
  };
  const body = attach(pattern.geometry()),
    head = attach(year === 20 ? childFace(close, 'rest', student) : portrait(year, close), true);
  const view = new T.Vector3(),
    origin = new T.Vector3(),
    inverse = new T.Quaternion();
  head.onBeforeRender = (_r, _s, camera) => {
    if (camera instanceof T.OrthographicCamera) camera.getWorldDirection(view).negate();
    else camera.getWorldPosition(view).sub(rig.bones.head.getWorldPosition(origin)).normalize();
    view.applyQuaternion(rig.bones.head.getWorldQuaternion(inverse).invert());
    if (fitted) {
      const angle = Math.atan2(-view.x, view.z);
      turn.value.set(Math.cos(angle), Math.sin(angle));
      fitted.draw(angle, expression);
    }
    profile.value = T.MathUtils.smoothstep(Math.abs(view.x), 0.58, 1);
  };
  const parts = [body.geometry, head.geometry];
  const propGroup = new T.Group();
  const notebook = new T.Mesh(
    new T.BoxGeometry(0.26, 0.034, 0.193),
    new T.MeshLambertMaterial({ color: 0x29465a }),
  );
  const paper = new T.Mesh(
    new T.BoxGeometry(0.246, 0.035, 0.181),
    new T.MeshLambertMaterial({ color: 0xfff0ce }),
  );
  const pencil = new T.Mesh(
    new T.CylinderGeometry(0.005, 0.005, 0.15, 6),
    new T.MeshLambertMaterial({ color: 0xffab32 }),
  );
  const nib = new T.Mesh(new T.ConeGeometry(0.005, 0.016, 6), new T.MeshLambertMaterial({ color: 0x70462d }));
  nib.rotation.z = Math.PI;
  nib.position.y = -0.083;
  pencil.add(nib);
  propGroup.add(notebook, paper, pencil);
  group.add(propGroup);
  const meshes = [body, head, notebook, paper, pencil, nib];
  const solid = meshes.reduce((n, m) => n + m.geometry.index!.count / 3, 0);
  const shell = makeShell(parts, (close ? 30000 : 12000) - solid);
  // The small full-body view needs a legible hem and shoe edge.
  const ink = shell.attributes.inkWidth;
  for (let i = 0; i < ink.count; i++)
    if (shell.attributes.position.getY(i) < 1.275) ink.setX(i, ink.getX(i) * 1.54);
  if (year === 20) {
    // Recess the shell around the bridge without losing the line under the chin.
    const recess = new T.Float32BufferAttribute(new Float32Array(ink.count).fill(0.016), 1);
    const v = shell.attributes.position;
    for (let i = 0; i < ink.count; i++) {
      if (v.getY(i) > 1.36 && v.getY(i) < 1.49 && v.getZ(i) > 0.09 && Math.abs(v.getX(i)) < 0.045) {
        ink.setX(i, ink.getX(i) * 0.66);
        recess.setX(i, 0.053);
      }
    }
    shell.setAttribute('inkRecess', recess);
  }
  const edge = inkMesh(body, shell);
  group.add(edge);
  const acting = gestures(rig);
  const sample = animate(rig, acting, group, notebook);
  const moves: Record<string, number> = { stand: 2, walk: 1.2, sit: 2.5, draw: 3, carry: 2 };
  const b = rig.bones;
  const point = new T.Vector3();
  // Solve the forearm and upper arm toward a point on the notebook in the lap.
  function reach(s: 'R' | 'L', goal: T.Vector3) {
    const upper = b[`upperArm${s}`],
      lower = b[`lowerArm${s}`],
      hand = b[`hand${s}`];
    for (let i = 0; i < 8; i++)
      for (const bone of [lower, upper]) {
        const tip = bone.worldToLocal(hand.getWorldPosition(new T.Vector3())).normalize();
        const to = bone.worldToLocal(goal.clone()).normalize();
        bone.quaternion.multiply(new T.Quaternion().setFromUnitVectors(tip, to));
        bone.updateWorldMatrix(true, true);
      }
  }
  function pose(move: string, time: number, mood: Expression = 'calm') {
    if (!Object.hasOwn(moves, move)) throw Error(move);
    const draw = move === 'draw',
      carry = move === 'carry';
    sample(draw ? 'sit' : carry ? 'stand' : (move as 'stand' | 'walk' | 'sit'), time, 0.45 / scale);
    // Keep the right wrist clear of the bag while stepping.
    if (move === 'stand' || move === 'walk' || carry) {
      b.upperArmL.rotation.z = 0.004;
      b.upperArmR.rotation.z = -0.004;
    }
    if (year !== 32 && (move === 'stand' || move === 'walk')) {
      b.upperArmR.rotation.z -= 0.105;
      b.lowerArmR.rotation.x += 0.1;
    }
    propGroup.visible = draw || carry;
    notebook.visible = true;
    notebook.rotation.set(0, 0, 0);
    paper.rotation.set(0, 0, 0);
    if (carry) {
      notebook.rotation.set(Math.PI / 2, 0, Math.PI / 2 + 0.12, 'ZXY');
      notebook.position.set(-0.054, 1.008, 0.109);
      paper.position.copy(notebook.position);
      paper.rotation.copy(notebook.rotation);
      paper.position.z -= 0.002;
      paper.position.y += 0.009;
      pencil.position.set(0.066, 1.061, 0.188);
      pencil.rotation.z = -0.34;
      group.updateMatrixWorld(true);
      // Aim the elbow outside the book, with the forearm crossing its cover.
      reachTo(
        b.upperArmR,
        b.lowerArmR,
        b.handR,
        group.localToWorld(point.set(0.005, 1.018, 0.182)),
        new T.Vector3(-0.92, -0.71, 0.1),
      );
      b.handR.rotation.z = 0.27;
      if (year !== 15) {
        reachTo(
          b.upperArmL,
          b.lowerArmL,
          b.handL,
          group.localToWorld(point.set(0.136, 0.861, 0.05)),
          new T.Vector3(0.215, -0.48, -0.88),
        );
        b.handL.rotation.x = 0.39;
      }
      acting.detail({ grip: 0.65 });
    }
    if (draw) {
      notebook.position.set(0, 0.605, 0.234);
      paper.position.copy(notebook.position);
      pencil.position.set(
        -0.038 + 0.04 * Math.sin(time * 2 * Math.PI),
        0.697,
        0.24 + 0.024 * Math.cos(time * 4 * Math.PI),
      );
      pencil.rotation.z = 0.41;
      b.chest.rotation.x = 0.18;
      b.head.rotation.x = 0.31;
      group.updateMatrixWorld(true);
      reach('R', group.localToWorld(point.copy(pencil.position).add(new T.Vector3(-0.028, 0.02, 0))));
      reach('L', group.localToWorld(point.set(0.117, 0.663, 0.192)));
      acting.detail({ grip: 0.94 });
    }
    if (mood === 'laughing') b.head.rotation.x -= 0.13;
    if (mood === 'tired') b.head.rotation.x += 0.09;
    expression = mood;
    if (map && !fitted) {
      map.offset.y = (2 - moods.indexOf(mood)) / 3;
      map.updateMatrix();
    }
    group.updateMatrixWorld(true);
  }
  pose('stand', 0);
  return {
    group,
    moves,
    pose,
    head,
    body,
    bones: b,
    triangles: solid + edge.geometry.index!.count / 3,
    dispose() {
      for (const mesh of [...meshes, edge]) {
        mesh.geometry.dispose();
        mesh.material.dispose();
      }
      map?.dispose();
      rig.skeleton.dispose();
      group.removeFromParent();
    },
  };
}

function parent(who: 'mom' | 'dad', year: Year, close: boolean) {
  const actor = createFamily(
    who,
    close,
    year === 15
      ? undefined
      : {
          neck: who === 'dad' ? (year === 20 ? 'crew' : 'zip') : undefined,
          fabric: who === 'mom' ? (year === 20 ? [0x396862, 0xe7cd98] : [0x873b29, 0xffc797]) : undefined,
        },
  );
  const silver = new T.Color(0xd1c5ba);
  const age = year === 32 ? 1 : year === 20 ? 0.46 : 0.12;
  const colors: Record<string, number> =
    year === 15
      ? {}
      : who === 'mom'
        ? { rib: year === 20 ? 0xc8c59b : 0xf5b682, pleats: year === 20 ? 0x223049 : 0x603934 }
        : {
            hoodie: year === 20 ? 0x385779 : 0x5d7056,
            sleeve: year === 20 ? 0x486380 : 0x63745a,
            hood: year === 20 ? 0x233a51 : 0x37463a,
            rib: 0x2e3233,
            pouch: year === 20 ? 0x2e475e : 0x435444,
            trousers: year === 20 ? 0x493d3c : 0x293247,
          };
  for (const mesh of [actor.body, actor.portrait]) {
    const geo = mesh.geometry;
    const { color, position, uv } = geo.attributes;
    const col = new T.Color();
    for (let i = 0; i < position.count; i++) {
      const part = geo.userData.parts[i];
      const x = Math.abs(position.getX(i)),
        y = position.getY(i),
        z = position.getZ(i);
      col.fromBufferAttribute(color, i);
      if (part === 'hair' || part === 'tuft') {
        const stripe = Math.pow(
          Math.max(0, Math.cos(uv.getX(i) * 2 * Math.PI * 12 + Math.sin(uv.getY(i) * 5))),
          4,
        );
        const temple = T.MathUtils.smoothstep(x, 0.064, 0.107) * T.MathUtils.smoothstep(z, -0.12, 0.016);
        const top = T.MathUtils.smoothstep(y, 1.31, 1.47);
        const band = 1 - T.MathUtils.smoothstep(y, 1.49, 1.57);
        col.lerp(silver, age * temple * top * (who === 'dad' ? 0.06 + 0.7 * band : 0.04 + 0.63 * stripe));
      } else if (Object.hasOwn(colors, part)) {
        if (part === 'trousers' && (y < 0.145 || col.r < 0.021)) continue;
        col.setHex(colors[part]);
        if (part === 'pleats') col.multiplyScalar(0.74 + 0.25 * Math.cos(uv.getX(i) * Math.PI * 24));
      }
      color.setXYZ(i, col.r, col.g, col.b);
    }
    color.needsUpdate = true;
  }
  function pose(move: string, time: number, mood: Expression = 'calm') {
    actor.pose(move, time);
    if (mood !== 'calm')
      actor.detail({
        blink: mood === 'laughing' ? 0.85 : 0.48,
        openMouth: mood === 'laughing' ? 1 : 0,
        liftBrow: mood === 'laughing' ? 0.75 : -0.22,
      });
    if (mood === 'tired') actor.bones.head.rotation.x += 0.095;
    if (mood === 'laughing') actor.bones.head.rotation.x -= 0.1;
    if (mood === 'calm' && move === 'stand') actor.detail({ blink: 0.085 * age, grip: 0.18 });
    actor.bones.mouth.scale.x = 1 + age * 0.036;
    actor.group.updateMatrixWorld(true);
  }
  return {
    group: actor.group,
    moves: actor.moves,
    head: actor.portrait,
    body: actor.body,
    bones: actor.bones,
    pose,
    triangles: actor.stats.triangles + actor.stats.outlineTriangles,
    dispose: () => {
      actor.group.removeFromParent();
      actor.dispose();
    },
  };
}
export function study(who: Who, year: Year, close = false) {
  return who === 'ella' ? daughter(year, close) : parent(who, year, close);
}
