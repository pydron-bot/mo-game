import * as T from 'three/webgpu';
import { createStylizedRimController, applyBandedRimShader, addStylizedOutline } from 'fresnel-engine/stylized';
import { childRig } from './skeleton';
import { Pattern } from './pattern';
import { face, type Expression } from './face';
import { hair } from './hair';
import { tunic } from './body';
import { fabric } from './fabric';
import { pajamas, hoodie } from './home';
import { paint } from './prints';
import { props } from './gear';

export type Outfit = 'dream' | 'pajamas' | 'hoodie';
export function createChild(outfit: Outfit, close = false, expression: Expression = 'smile') {
  const child = childRig(),
    { rig, bones: b, skeleton } = child;
  const dream = outfit === 'dream';
  const group = new T.Group();
  group.add(rig.root);
  const light = createStylizedRimController(0, 0, 1);
  function attach(name: string, geometry: T.BufferGeometry) {
    const material = new T.MeshLambertNodeMaterial({ vertexColors: true, side: T.DoubleSide });
    applyBandedRimShader(material, light, { wear: { value: 0 }, ...{ shadowEdge: 0.066 } });
    const mesh = new T.SkinnedMesh(geometry, material);
    mesh.name = name;
    mesh.bind(skeleton, new T.Matrix4());
    mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 0.72, 0), 2.35);
    group.add(mesh);
    return mesh;
  }
  const g = new Pattern(close);
  face(g, expression);
  hair(g, dream);
  if (dream) tunic(g);
  const mark = outfit === 'pajamas' ? pajamas(g) : outfit === 'hoodie' ? hoodie(g) : null;
  const body = attach(outfit, g.geometry());
  if (mark) body.material.map = paint(body.geometry, mark);
  const [outline] = addStylizedOutline(body, 0x321911);
  outline.geometry.setDrawRange(0, body.geometry.userData.hull);
  const motion = fabric(group, child, close, outfit);
  function stand() {
    for (const joint of Object.values(b)) joint.quaternion.identity();
    b.upperArmL.rotation.z = dream ? 0.046 : 0.045;
    b.upperArmR.rotation.z = dream ? -0.124 : -0.045;
    b.upperArmR.rotation.y = dream ? -0.242 : 0;
    b.upperArmR.rotation.x = dream ? 0.029 : 0;
    b.lowerArmR.rotation.x = dream ? -2.107 : -0.022;
    b.lowerArmL.rotation.x = dream ? 0.175 : -0.022;
    b.lowerArmL.rotation.z = dream ? 0.128 : 0;
    b.footL.rotation.y = dream ? 0.33 : 0.39;
    b.footR.rotation.y = -b.footL.rotation.y;
    group.updateMatrixWorld(true);
    for (const prop of [b.hat, b.staff])
      prop
        .parent!.getWorldQuaternion(prop.quaternion)
        .invert()
        .multiply(group.getWorldQuaternion(new T.Quaternion()));
    motion.reset();
  }
  stand();
  const gear = dream ? attach('Hat and staff', props(rig, close)) : null;
  const active = [body, ...motion.cloth, ...(gear ? [gear] : [])];
  const stats = {
    triangles: active.reduce((sum, mesh) => sum + mesh.geometry.index!.count / 3, 0),
    outlineTriangles: outline.geometry.drawRange.count / 3,
    draws: active.length + 1,
  };
  return {
    ...child,
    group,
    body,
    stand,
    motion,
    stats,
    paintHat(texture: T.Texture) {
      if (gear) {
        gear.material.map = texture;
        gear.material.needsUpdate = true;
      }
    },
    dispose() {
      motion.dispose();
      body.material.map?.dispose();
      for (const mesh of [body, gear, outline])
        if (mesh) {
          mesh.geometry.dispose();
          if (mesh !== outline) (mesh.material as T.Material).dispose();
        }
      skeleton.dispose();
      group.removeFromParent();
    },
  };
}
