import * as T from 'three/webgpu';
import { uv, step, float, vec3, attribute, normalView, smoothstep } from 'three/tsl';
import { createStylizedRimController, applyBandedRimShader } from 'fresnel-engine/stylized';
import { correctives } from './correctives';
import { inkMesh, makeShell } from './ink';
import { childRig } from './skeleton';
import { Pattern } from './pattern';
import { face, type Expression } from './face';
import { hair } from './hair';
import { tunic } from './body';
import { dresses, type Dress } from './dresses';
import { gestures } from './gestures';
import { fabric } from './fabric';
import { pajamas, hoodie } from './home';
import { paint } from './prints';
import { props } from './gear';

export type Outfit = 'dream' | 'pajamas' | 'hoodie' | Dress;
export function createChild(outfit: Outfit, close = false, expression: Expression = 'rest', plain = false) {
  const child = childRig(),
    { rig, bones: b, skeleton } = child;
  const dream = outfit === 'dream';
  const group = new T.Group();
  group.add(rig.root);
  const light = createStylizedRimController(0, 0, 1);
  function attach(name: string, geometry: T.BufferGeometry, soft = false) {
    const material = new T.MeshLambertNodeMaterial({ vertexColors: true, side: T.DoubleSide });
    if (soft) {
      // Reserve a fifth of the paint for the moving lights. Keep the rest
      // diffuse and bright even when she turns her back to the key.
      // The ink draws the edge. The paint only dips a little there: its smooth normals turn away
      // inside the face from beyond the profile, and a dark edge would lie across her cheek.
      const edge = normalView.z.abs();
      const emissiveNode = attribute('color', 'vec3').mul(smoothstep(0, 0.3, edge).mul(0.09).add(0.74));
      Object.assign(material, { emissiveNode });
      material.color.setScalar(0.19);
    } else applyBandedRimShader(material, light, { wear: { value: 0 }, ...{ shadowEdge: 0.066 } });
    const mesh = new T.SkinnedMesh(geometry, material);
    mesh.name = name;
    mesh.bind(skeleton, new T.Matrix4());
    mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 0.72, 0), 2.35);
    group.add(mesh);
    return mesh;
  }
  const g = new Pattern(close);
  const head = face(close, expression);
  hair(g, dream);
  if (dream) tunic(g);
  else if (outfit === 'plaid' || outfit === 'santa' || outfit === 'green') dresses(g, outfit);
  const mark = outfit === 'pajamas' ? pajamas(g) : outfit === 'hoodie' ? hoodie(g) : null;
  const dressed = g.geometry();
  const portrait = attach('Portrait', head, true);
  const body = attach(outfit, dressed);
  if (outfit === 'plaid') {
    // Paint the checks in bind space, including the sleeves. Only pattern
    // pieces with the plaid base dye sample this part of the material.
    const { position, color, uv: coords } = body.geometry.attributes;
    const dye = new T.Color(0xc13231);
    for (let i = 0; i < position.count; i++) {
      const check = Math.abs(color.getX(i) - dye.r) < 1e-5 && Math.abs(color.getY(i) - dye.g) < 1e-5;
      coords.setXY(i, check ? (position.getX(i) + 0.3) * 20 : 0, check ? position.getY(i) * 20 : 0);
    }
    const band = step(0.63, uv().x.fract()).add(step(0.68, uv().y.fract()));
    body.material.colorNode = vec3(float(1).sub(band.mul(0.43)));
  }
  if (mark) body.material.map = paint(body.geometry, mark);
  const motion = fabric(group, child, close, outfit, light);
  const acting = gestures(child);
  function stand() {
    for (const joint of Object.values(b)) joint.quaternion.identity();
    acting.detail();
    b.upperArmL.rotation.z = dream ? 0.046 : 0.045;
    b.upperArmR.rotation.z = dream ? -0.124 : -0.045;
    b.upperArmR.rotation.y = dream ? -0.242 : 0;
    b.upperArmR.rotation.x = dream ? 0.076 : 0;
    b.lowerArmR.rotation.x = dream ? -2.164 : -0.022;
    b.lowerArmL.rotation.x = dream ? 0.15 : -0.022;
    b.lowerArmL.rotation.z = dream ? 0.128 : 0;
    if (outfit === 'green' || outfit === 'plaid' || outfit === 'santa') {
      b.upperArmL.rotation.z = 0.166;
      b.upperArmR.rotation.z = -0.166;
    }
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
  const active = [body, portrait, ...motion.cloth, ...(gear ? [gear] : [])];
  const triangles = active.reduce((sum, mesh) => sum + mesh.geometry.index!.count / 3, 0);
  const budget = (close ? 30000 : 15000) - triangles;
  const outline = inkMesh(
    body,
    makeShell([body.geometry, portrait.geometry, ...(gear ? [gear.geometry] : [])], budget),
  );
  group.add(outline);
  const faceCamera = plain ? undefined : correctives(b.head, portrait, body, outline, gear, budget, expression);
  const stats = {
    triangles,
    outlineTriangles: outline.geometry.index!.count / 3,
    draws: active.length + 1,
  };
  return {
    ...child,
    ...acting,
    group,
    body,
    portrait,
    faceCamera,
    stand,
    motion,
    stats,
    shaft: gear?.geometry.userData.shaft as { butt: number; tip: number } | undefined,
    paintHat(texture: T.Texture) {
      if (gear) {
        gear.material.map = texture;
        gear.material.needsUpdate = true;
      }
    },
    dispose() {
      motion.dispose();
      body.material.map?.dispose();
      for (const mesh of [body, portrait, gear, outline])
        if (mesh) {
          mesh.geometry.dispose();
          (mesh.material as T.Material).dispose();
        }
      skeleton.dispose();
      group.removeFromParent();
    },
  };
}
