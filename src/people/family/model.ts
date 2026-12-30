import * as T from 'three/webgpu';
import { attribute, mix, normalView, smoothstep, texture, uv, vec3 } from 'three/tsl';
import { applyBandedRimShader, createStylizedRimController } from 'fresnel-engine/stylized';
import { gestures } from '../child/gestures';
import { weightsFor } from '../child/correctives';
import { inkMesh, makeShell } from '../child/ink';
import { fade } from '../child/pattern';
import { familyRig } from './rig';
import { portrait } from './head';
import { outfit, knit, cupGeometry } from './clothes';
import { drape } from './cloth';
import { animate } from './movement';

function knitMask(geometry: T.BufferGeometry) {
  const { uv: coords, position } = geometry.attributes;
  const fibers = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    if (geometry.userData.parts[i] === 'pleats') {
      const stripe = 0.72 + 0.28 * (0.5 + 0.5 * Math.cos(coords.getX(i) * Math.PI * 24));
      const color = geometry.attributes.color;
      color.setXYZ(i, color.getX(i) * stripe, color.getY(i) * stripe, color.getZ(i) * stripe);
    }
    if (geometry.userData.parts[i] !== 'sweater') continue;
    fibers[i] = 1;

    coords.setXY(i, position.getX(i) * 5.5 + position.getZ(i) * 0.35, position.getY(i) * 4.8);
  }
  geometry.setAttribute('knit', new T.BufferAttribute(fibers, 1));
}
// Shape in head-local space, so turning her neck moves the part, ears and eyes
// together. Side views open up the near eye and tuck the far lid into the cheek.
function key(geometry: T.BufferGeometry, index: number) {
  const side = index === 1 || index === 3 ? -1 : 1,
    profile = index === 1 || index === 2,
    up = index >= 3;
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const name: string = geometry.userData.parts[i];
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const near = x * side > 0;
    if (name.startsWith('eye')) {
      const delta = Math.abs(x) - 0.053;
      p.setX(i, x + (profile ? (near ? 0.008 : -0.016) * Math.sign(x) : delta * 0.075 * Math.sign(x)));
      p.setZ(i, z + (profile ? (near ? -0.16 * delta : -0.041) : 0.002));
      p.setY(i, y + (up ? 0.004 : 0));
    } else if (name.startsWith('ear')) {
      p.setX(
        i,
        x * (profile ? 1.115 : 1.03) +
          (name === 'earL' ? 1 : -1) * Math.max(0, z - 0.03) * (profile ? 1.24 : 0.17),
      );
      p.setZ(i, z + (profile ? (near ? 0.028 : -0.009) : 0.006));
    } else if (name === 'hair' || name === 'clip') {
      const part = name === 'clip';
      const blend = fade(y, 1.249, 1.427);
      p.setX(i, x + blend * (profile ? side * (part ? 0.008 : 0.005) : Math.sign(x) * 0.004));
      p.setY(i, y + blend * (part && up ? 0.008 : profile ? 0.004 : 0));
      // Tuck the clip behind the front wave in the reverse profile.
      const shift = part ? (side > 0 && profile ? -0.06 : profile ? -0.017 : 0.002) : profile ? -0.008 : 0.001;
      p.setZ(i, z + blend * shift);
    } else if (name === 'skull' || name === 'mouth' || name === 'nose') {
      const jaw = 1 - fade(y, 1.367, 1.456);
      p.setY(i, y + jaw * (up ? 0.017 : profile ? 0.01 : 0.003));
      p.setX(i, x * (1 + jaw * (profile ? -0.024 : 0.032)));
      p.setZ(i, z + (profile ? 0.019 : up ? 0.008 : 0) * jaw);
    }
  }
  return geometry;
}
function shapes(head: T.Object3D, body: T.SkinnedMesh, face: T.SkinnedMesh, shell: T.SkinnedMesh, budget: number) {
  const meshes = [body, face, shell],
    weights = [0, 0, 0, 0, 0];
  function delta(
    a: T.BufferAttribute | T.InterleavedBufferAttribute,
    b: T.BufferAttribute | T.InterleavedBufferAttribute,
  ) {
    const data = new Float32Array(a.count * 3);
    for (let i = 0; i < data.length; i++) data[i] = a.array[i] - b.array[i];
    return new T.BufferAttribute(data, 3);
  }
  for (let i = 0; i < 5; i++) {
    const a = key(body.geometry.clone(), i),
      b = key(face.geometry.clone(), i),
      edge = makeShell([a, b], budget);
    for (const [j, g] of [a, b, edge].entries()) {
      const base = meshes[j].geometry;
      (base.morphAttributes.position ??= []).push(delta(g.attributes.position, base.attributes.position));
      if (j === 2) (base.morphAttributes.normal ??= []).push(delta(g.attributes.normal, base.attributes.normal));
      g.dispose();
    }
  }
  const rot = new T.Quaternion(),
    dir = new T.Vector3(),
    origin = new T.Vector3();
  function faceCamera(cam: T.Camera) {
    if ((cam as T.OrthographicCamera).isOrthographicCamera) cam.getWorldDirection(dir).negate();
    else dir.setFromMatrixPosition(cam.matrixWorld).sub(head.getWorldPosition(origin)).normalize();
    return weightsFor(dir.applyQuaternion(head.getWorldQuaternion(rot).invert()), weights);
  }
  for (const mesh of meshes) {
    mesh.geometry.morphTargetsRelative = true;
    mesh.updateMorphTargets();
    mesh.morphTargetInfluences = weights;
    mesh.onBeforeRender = (_r, _s, cam) => {
      faceCamera(cam);
    };
  }
  return faceCamera;
}
export function createMom(close = false) {
  const actor = familyRig(),
    { bones, skeleton } = actor;
  const group = new T.Group();
  group.name = 'Mom';
  group.add(actor.rig.root);
  const light = createStylizedRimController(0, 0, 1),
    fabric = knit();
  const attach = (name: string, g: T.BufferGeometry, soft: boolean) => {
    const m = new T.MeshLambertNodeMaterial({ vertexColors: true, side: T.DoubleSide });
    if (soft) {
      Object.assign(m, {
        emissiveNode: attribute('color', 'vec3').mul(
          smoothstep(0.055, 0.15, normalView.z.abs()).mul(0.765).add(0.065),
        ),
      });
      m.color.setScalar(0.19);
    } else {
      knitMask(g);
      applyBandedRimShader(m, light, { wear: { value: 0 }, shadowEdge: 0.066 });
      m.colorNode = mix(vec3(1), texture(fabric, uv()).rgb, attribute('knit', 'float'));
    }
    const mesh = new T.SkinnedMesh(g, m);
    mesh.name = name;
    mesh.bind(skeleton, new T.Matrix4());
    mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 0.87, 0), 1.95);
    group.add(mesh);
    return mesh;
  };
  const body = attach('Winter knit', outfit(close), false),
    head = attach('Portrait', portrait(close), true);
  const cup = new T.Mesh(cupGeometry(), new T.MeshLambertNodeMaterial({ vertexColors: true, side: T.DoubleSide }));
  group.add(cup);
  const triangles = [body, head, cup].reduce((n, m) => n + m.geometry.index!.count / 3, 0);
  const budget = (close ? 30000 : 12000) - triangles;
  const outline = inkMesh(body, makeShell([body.geometry, head.geometry], budget));
  group.add(outline);
  const faceCamera = shapes(bones.head, body, head, outline, budget);
  const acting = gestures(actor);
  const pose = animate(actor, acting, group, cup);
  pose('stand', 0);
  const motion = drape(group, actor);
  motion.reset();
  return {
    ...actor,
    group,
    body,
    portrait: head,
    cup,
    pose,
    motion,
    faceCamera,
    detail: acting.detail,
    stats: { triangles, outlineTriangles: outline.geometry.index!.count / 3, draws: 4 },
    dispose() {
      for (const m of [body, head, outline, cup]) {
        m.geometry.dispose();
        m.material.dispose();
      }
      motion.dispose();
      fabric.dispose();
      skeleton.dispose();
      group.removeFromParent();
    },
  };
}
export type Mother = ReturnType<typeof createMom>;
