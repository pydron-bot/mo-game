import * as T from 'three/webgpu';
import type { Expression } from './face';
import { keysFor, shapeForAngle } from './angles';
import { makeShell } from './ink';
import { fade } from './pattern';

// Positive yaw exposes the bow. Fade the correction out above the eyes
// and beyond profile. The normal overhead game camera sees the bind mesh.
export function weightsFor(direction: T.Vector3, out = [0, 0, 0, 0, 0]) {
  const yaw = Math.atan2(-direction.x, direction.z);
  const a = Math.abs(yaw),
    side = yaw < 0 ? fade(a, 0.22, 1.21) : fade(a, 0.23, Math.PI / 2);
  const visible =
    (1 - fade(a, Math.PI / 2, 2.04)) * (1 - fade(direction.y, 0.02, 0.26)) * (1 - fade(-direction.y, 0.32, 0.65));
  const glance = fade(-direction.y, 0.01, 0.079) * fade(a, 0.06, 0.32);
  out[0] = visible * (1 - side) * (1 - glance);
  out[1] = out[2] = out[3] = out[4] = 0;
  out[yaw >= 0 ? 1 : 2] = visible * side;
  out[yaw >= 0 ? 3 : 4] = visible * (1 - side) * glance;
  return out;
}

function delta(
  a: T.BufferAttribute | T.InterleavedBufferAttribute,
  b: T.BufferAttribute | T.InterleavedBufferAttribute,
) {
  const offsets = new Float32Array(a.count * 3);
  for (let i = 0; i < offsets.length; i++) offsets[i] = a.array[i] - b.array[i];
  return new T.BufferAttribute(offsets, 3);
}

export function correctives(
  head: T.Object3D,
  portrait: T.SkinnedMesh,
  body: T.SkinnedMesh,
  ink: T.SkinnedMesh,
  gear: T.SkinnedMesh | null,
  budget: number,
  expression: Expression,
) {
  const pivot = head.getWorldPosition(new T.Vector3());
  const base = [portrait.geometry, body.geometry, ink.geometry];
  const targets = base.map(() => [] as T.BufferAttribute[]);
  const edgeNormals: T.BufferAttribute[] = [];
  const parts = {
    marks: portrait.geometry.userData.marks,
    bow: { at: [-130, 1170, 22] as [number, number, number], turn: -1.08 },
  };
  // Work in bind space. Generate matching shell positions and normals
  // with the same patch indices. Only the weights change during play.
  for (const key of keysFor(expression)) {
    const face = base[0].clone(),
      hair = base[1].clone();
    shapeForAngle([face, hair], parts, key, pivot);
    const edge = makeShell([hair, face, ...(gear ? [gear.geometry] : [])], budget);
    for (const [i, g] of [face, hair, edge].entries()) {
      targets[i].push(delta(g.attributes.position, base[i].attributes.position));
    }
    edgeNormals.push(delta(edge.attributes.normal, base[2].attributes.normal));
    face.dispose();
    hair.dispose();
    edge.dispose();
  }
  const direction = new T.Vector3(),
    rotation = new T.Quaternion();
  function faceCamera(camera: T.Camera) {
    if ((camera as T.OrthographicCamera).isOrthographicCamera) camera.getWorldDirection(direction).negate();
    else
      direction
        .setFromMatrixPosition(camera.matrixWorld)
        .sub(directionOrigin.setFromMatrixPosition(head.matrixWorld))
        .normalize();
    direction.applyQuaternion(head.getWorldQuaternion(rotation).invert());
    return weightsFor(direction, weights);
  }
  const directionOrigin = new T.Vector3();
  const weights = [0, 0, 0, 0, 0];
  for (const [i, mesh] of [portrait, body, ink].entries()) {
    mesh.geometry.morphTargetsRelative = true;
    mesh.geometry.morphAttributes.position = targets[i];
    if (mesh === ink) mesh.geometry.morphAttributes.normal = edgeNormals;
    mesh.updateMorphTargets();
    mesh.morphTargetInfluences = weights;
    mesh.onBeforeRender = (_r, _s, camera) => {
      faceCamera(camera);
    };
  }
  return faceCamera;
}
