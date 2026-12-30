import * as T from 'three/webgpu';
import { uv, mix, color, smoothstep, fwidth } from 'three/tsl';
import { WornClothRig, createFabricMaterial, type WornCapsuleCollider } from 'fresnel-engine/experimental';
import type { ChildRig } from './skeleton';
import { skirt } from './skirts';
import { pink, cream } from './body';
import { applyBandedRimShader, createStylizedRimController } from 'fresnel-engine/stylized';
import { inkColor, inkWidth } from './ink';
import { HairEndSwing } from '../hairSwing';

export function fabric(
  group: T.Group,
  { bones: b, rig }: ChildRig,
  close: boolean,
  outfit: string,
  light: ReturnType<typeof createStylizedRimController>,
) {
  const capsules: WornCapsuleCollider[] = [
    { bone: b.hips, a: [0, -0.043, 0], b: [0, 0.095, 0], radius: 0.094 },
    { bone: b.chest, a: [0, -0.133, 0], b: [0, 0.051, 0], radius: 0.084 },
  ];
  for (const bone of [b.thighL, b.thighR])
    capsules.push({ bone, a: [0, 0, 0], b: [0, -0.257, 0.003], radius: 0.088 });
  const sim = new WornClothRig(rig.root, capsules, { skinClearance: 0.006 });
  const cloth: T.Mesh[] = [];
  const flare =
    outfit === 'green' || outfit === 'plaid' || outfit === 'santa' ? skirt(outfit, sim, b, close) : null;
  if (flare) cloth.push(...flare.panels);
  if (outfit === 'plaid' || outfit === 'santa') {
    for (const s of [-1, 1])
      cloth.push(
        sim.addPanel(
          {
            id: 'collar' + s,
            pinBone: b.chest,
            cols: 6,
            rows: 5,
            widthTop: 0.109,
            widthBottom: 0.072,
            length: 0.05,
            offset: [s * 0.037, 0.131, 0.061],
            outBias: 0.031,
            damping: 0.18,
            stiffness: 0.8,
          },
          createFabricMaterial({ style: 'drawn', color: 0xffedd5, rimStrength: 0.01 }),
        )!,
      );
  }
  if (outfit === 'hoodie') {
    cloth.push(
      sim.addPanel(
        {
          id: 'hood',
          pinBone: b.chest,
          cols: 10,
          rows: 8,
          widthTop: 0.28,
          widthBottom: 0.23,
          length: 0.149,
          offset: [0, 0.121, -0.058],
          outBias: -0.086,
          damping: 0.133,
          stiffness: 0.71,
        },
        createFabricMaterial({ style: 'drawn', color: pink, rimStrength: 0.025 }),
      )!,
    );
  }
  if (outfit === 'dream')
    for (const s of [-1, 1]) {
      // Match the bodice's dye and lighting at the waist. Keep the
      // moving hem in the panel draw rather than duplicating the simulation.
      const material = new T.MeshLambertNodeMaterial({ side: T.DoubleSide });
      applyBandedRimShader(material, light, { wear: { value: 0 }, ...{ shadowEdge: 0.066 } });
      material.colorNode = color(pink);
      if (s > 0) {
        const coord = uv();
        const d = coord.y
          .sub(
            coord.x
              .mul(4 * Math.PI)
              .sin()
              .mul(0.022),
          )
          .sub(0.211);
        const line = d.abs().min(d.add(0.083).abs()).min(d.sub(0.083).abs());
        material.colorNode = mix(color(cream), color(pink), smoothstep(0.018, 0.021, line));
      }
      cloth.push(
        sim.addPanel(
          {
            id: s > 0 ? 'front' : 'back',
            pinBone: b.hips,
            cols: close ? 17 : 10,
            rows: close ? 19 : 12,
            widthTop: 0.36,
            widthBottom: 0.451,
            length: 0.303,
            offset: [0, 0.082, 0.08 * s],
            outBias: 0.058 * s,
            damping: 0.071,
            stiffness: 0.85,
          },
          material,
        )!,
      );
    }
  // Guide the full volume of the sculpted hair with a narrow simulated strip.
  const cols = 3;
  sim.addPanel({
    id: 'hair',
    pinBone: b.head,
    cols,
    rows: 10,
    widthTop: 0.048,
    widthBottom: 0.032,
    length: 0.404,
    offset: [0, 0.078, outfit === 'dream' ? -0.095 : -0.117],
    outBias: outfit === 'dream' ? -0.017 : -0.044,
    damping: 0.06,
    stiffness: 0.8,
  });
  const guide = sim.panels.at(-1)!;
  for (const mesh of cloth) {
    const mat = mesh.material as T.MeshBasicNodeMaterial;
    const { x, y } = uv();
    // Keep the upper seam unpainted as it blends into the bodice.
    const edge = x.min(x.oneMinus()).min(y);
    const width = fwidth(edge).max(inkWidth / 0.45);
    mat.colorNode = mix(
      color(inkColor),
      mat.colorNode as T.Node<'vec3'>,
      smoothstep(width.mul(0.55), width.mul(1.2), edge),
    );
    mesh.matrixAutoUpdate = false;
    group.add(mesh);
  }
  const matrix = new T.Matrix4(),
    a = new T.Vector3(),
    t = new T.Vector3(),
    gravity = new T.Vector3(),
    down = new T.Vector3(0, -1, 0),
    hairSwing = new HairEndSwing(),
    swingEuler = new T.Euler(),
    swingQuat = new T.Quaternion(),
    fwdVec = new T.Vector3();
  let lastSwing = { pitch: 0, roll: 0 };
  const rotate = (joint: T.Object3D, start: number, end: number, reset: boolean) => {
    matrix.copy(joint.parent!.matrixWorld).invert();
    a.fromArray(guide.pos, (start * cols + 1) * 3).applyMatrix4(matrix);
    t.fromArray(guide.pos, (end * cols + 1) * 3)
      .applyMatrix4(matrix)
      .sub(a);
    if (t.lengthSq() < 1e-8) return;
    // A scrub resets the simulated strip in head space. The loose lengths
    // start under the hairline in world space, even in a deep bow.
    t.normalize();
    gravity.copy(down).transformDirection(matrix);
    if (reset) t.lerp(gravity, 0.95);
    else t.lerp(gravity, 0.72 * (1 - T.MathUtils.smoothstep(t.dot(gravity), 0.12, 0.94)));
    joint.quaternion.setFromUnitVectors(down, t.normalize());
    joint.updateMatrixWorld(true);
  };
  function sync(reset = false) {
    // Simulated geometry already includes the character's transform.
    flare?.sync();
    for (const mesh of cloth) {
      mesh.matrix.copy(group.matrixWorld).invert();
      mesh.matrixWorldNeedsUpdate = true;
      if (flare) continue;
      const { pos, cols, rows, spec } = sim.panels[cloth.indexOf(mesh)];
      const vertex = mesh.geometry.getAttribute('position');
      const sign = spec.id === 'front' ? 1 : -1;
      const across = a.set(1, 0, 0).transformDirection(b.hips.matrixWorld);
      const outward = t.set(0, 0, sign).transformDirection(b.hips.matrixWorld);
      // Roll the outside edges over the hips, preserving the simulated drape.
      for (let i = 0; i < rows * cols; i++) {
        const u = ((i % cols) / (cols - 1)) * 2 - 1,
          v = Math.floor(i / cols) / (rows - 1);
        // Tuck the pins inside the bodice and flare gradually over the hips.
        const tuck = spec.id === 'hood' ? 0 : 1 - T.MathUtils.smoothstep(v, 0, 0.29);
        const dx = 0.033 * u * (1 - u * u) * (1 - tuck) - 0.081 * u * tuck;
        const dz =
          spec.id === 'hood' ? 0 : -(0.057 + 0.049 * v) * u ** 6 - 0.025 * tuck + 0.017 * (1 - tuck) * (1 - v);
        vertex.setXYZ(
          i,
          pos[i * 3] + dx * across.x + dz * outward.x,
          pos[i * 3 + 1] + dx * across.y + dz * outward.y,
          pos[i * 3 + 2] + dx * across.z + dz * outward.z,
        );
      }
      vertex.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    }
    rotate(b.mane, 0, 3, reset);
    rotate(b.plait, 3, 6, reset);
    rotate(b.tip, 6, 9, reset);
    // Job 254: subtle secondary damped-spring swing strictly on the hair ends (0.000 at rest!).
    if (!reset && (lastSwing.pitch !== 0 || lastSwing.roll !== 0)) {
      swingEuler.set(lastSwing.pitch * 0.45, 0, lastSwing.roll * 0.45);
      swingQuat.setFromEuler(swingEuler);
      b.plait.quaternion.multiply(swingQuat);
      swingEuler.set(lastSwing.pitch, 0, lastSwing.roll);
      swingQuat.setFromEuler(swingEuler);
      b.tip.quaternion.multiply(swingQuat);
      b.plait.updateMatrixWorld(true);
      b.tip.updateMatrixWorld(true);
    }
  }
  return {
    cloth,
    sim,
    reset() {
      group.updateMatrixWorld(true);
      lastSwing = { pitch: 0, roll: 0 };
      hairSwing.reset();
      sim.reset();
      sync(true);
    },
    step(dt: number, windX = 0, windY = 0, windZ = 0, timeScale = 1) {
      group.updateMatrixWorld(true);
      const pos = group.matrixWorld.elements;
      fwdVec.set(0, 0, 1).transformDirection(group.matrixWorld);
      lastSwing = hairSwing.step(dt * timeScale, pos[12], pos[14], Math.atan2(fwdVec.x, fwdVec.z));
      sim.step(dt, windX, windY, windZ, timeScale);
      sync();
    },
    dispose() {
      sim.dispose();
      for (const mesh of cloth) (mesh.material as T.Material).dispose();
    },
  };
}
