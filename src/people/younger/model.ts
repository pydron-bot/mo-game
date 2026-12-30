import * as T from 'three/webgpu';
import { attribute, normalView, smoothstep, texture, uniform, uv, vec2 } from 'three/tsl';
import { makeShell, inkMesh } from '../child/ink';
import { Pattern } from '../child/pattern';
import { youngerRig, type Age } from './rig';
import { faces, portrait, hair, features, moods, slim, type Mood } from './face';
import { clothes } from './clothes';

export function createYounger(age: Age, close = false) {
  const actor = youngerRig(age),
    group = new T.Group();
  group.add(actor.rig.root);
  // The near eye and the corner of the smile follow the profile as the head
  // turns, just as the older family rigs do with their corrective shapes.
  const profile = uniform(0);
  const attach = (name: string, g: T.BufferGeometry, map: T.Texture | null = null) => {
    const m = new T.MeshLambertNodeMaterial({ side: T.DoubleSide, vertexColors: true });
    const widen = profile.mul(smoothstep(0.33, 0.42, uv().y).mul(-0.22).add(0.42));
    const u = uv().x.sub(0.5).mul(widen.oneMinus()).add(0.5);
    const sample = map ? texture(map, vec2(u, uv().y)) : null;
    if (sample) sample.updateMatrix = true;
    const paint = sample ? sample.rgb : attribute('color', 'vec3');

    const fabric = name === 'Clothes';
    Object.assign(m, {
      emissiveNode: paint.mul(
        smoothstep(0.055, 0.15, normalView.z.abs())
          .mul(fabric ? 0.54 : 0.765)
          .add(0.065),
      ),
    });
    if (map) m.colorNode = paint.mul(0.19);
    else m.color.setScalar(fabric ? 0.41 : 0.19);
    const mesh = new T.SkinnedMesh(g, m);
    mesh.name = name;
    mesh.bind(actor.skeleton, new T.Matrix4());
    mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 0.42, 0), 1.2);
    group.add(mesh);
    return mesh;
  };
  const p = new Pattern(close);
  features(p, age);
  hair(p, age);
  const hairGeometry = slim(p.geometry(), age);
  const { color, uv: coords } = hairGeometry.attributes;
  for (let i = 0; i < color.count; i++) {
    if (hairGeometry.userData.parts[i] !== 'hair') continue;
    const shine =
      0.73 +
      0.34 * Math.sin(coords.getY(i) * Math.PI) +
      0.28 * Math.cos(coords.getX(i) * Math.PI * 8 + coords.getY(i) * 3);
    color.setXYZ(i, color.getX(i) * shine, color.getY(i) * shine, color.getZ(i) * shine);
  }
  const atlas = faces(age, close);
  const body = attach('Clothes', clothes(age, close)),
    head = attach('Portrait', portrait(age, close), atlas),
    locks = attach('Hair and ears', hairGeometry);
  const view = new T.Vector3(),
    origin = new T.Vector3(),
    inverse = new T.Quaternion();
  head.onBeforeRender = (_r, _s, camera) => {
    if (camera instanceof T.OrthographicCamera) camera.getWorldDirection(view).negate();
    else camera.getWorldPosition(view).sub(actor.bones.head.getWorldPosition(origin)).normalize();
    view.applyQuaternion(actor.bones.head.getWorldQuaternion(inverse).invert());
    profile.value = T.MathUtils.smoothstep(Math.abs(view.x), 0.62, 1);
  };
  // Keep the drawing prop in the same material family at both detail levels.
  const crayon = new T.CylinderGeometry(0.006, 0.006, 0.09, 6);
  crayon.translate(0, 0.045, 0);
  const pencil = new T.Mesh(crayon, new T.MeshLambertNodeMaterial({ color: 0xc22932 }));
  pencil.visible = false;
  if (age === 'toddler') group.add(pencil);
  const parts = [body.geometry, head.geometry, locks.geometry];
  const solid =
    (age === 'toddler' ? crayon.index!.count / 3 : 0) + parts.reduce((n, g) => n + g.index!.count / 3, 0);
  const shell = makeShell(parts, (close ? 12000 : 6000) - solid);
  const ink = inkMesh(body, shell);
  group.add(ink);
  const stats = { solid, ink: shell.index!.count / 3, triangles: solid + shell.index!.count / 3 };
  function expression(mood: Mood) {
    const i = moods.indexOf(mood);
    atlas?.offset.set((i % 2) * 0.5, i < 2 ? 0.5 : 0);
    atlas?.updateMatrix();
  }
  expression('calm');
  return {
    ...actor,
    group,
    body,
    head,
    locks,
    age,
    close,
    stats,
    pencil,
    expression,
    dispose() {
      for (const m of [body, head, locks, ink]) {
        m.geometry.dispose();
        m.material.dispose();
      }
      crayon.dispose();
      pencil.material.dispose();
      actor.skeleton.dispose();
      atlas?.dispose();
      group.removeFromParent();
    },
  };
}
export type Younger = ReturnType<typeof createYounger>;
