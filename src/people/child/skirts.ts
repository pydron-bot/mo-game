import * as T from 'three/webgpu';
import { color, uv, mix, step } from 'three/tsl';
import { createFabricMaterial, type WornClothRig } from 'fresnel-engine/experimental';
import type { ChildRig } from './skeleton';
import { fabricColor, type Dress } from './dresses';

export function skirt(dress: Dress, sim: WornClothRig, b: ChildRig['bones'], close: boolean) {
  const cols = close ? 21 : 13,
    rows = close ? 18 : 12;
  const panels: T.Mesh[] = [];
  for (const s of [1, -1]) {
    const material = createFabricMaterial({
      style: 'drawn',
      color: fabricColor[dress],
      inkBorder: 0.011,
      rimStrength: 0.018,
    });
    const { x, y } = uv();
    const base = material.colorNode as T.Node<'vec3'>;
    if (dress === 'plaid') {
      const checks = step(0.63, x.mul(8).fract())
        .add(step(0.68, y.mul(8).fract()))
        .mul(0.375);
      material.colorNode = mix(base, color(0x240e21), checks);
    } else if (dress === 'santa') material.colorNode = mix(color(0xffebd7), base, step(0.138, y));
    else material.colorNode = mix(base, color(0x383428), step(0.949, x.mul(8).fract()).mul(0.43));
    panels.push(
      sim.addPanel(
        {
          id: s > 0 ? 'skirtFront' : 'skirtBack',
          pinBone: b.hips,
          cols,
          rows,
          widthTop: 0.331,
          widthBottom: 0.57,
          length: 0.39,
          offset: [0, 0.116, 0.073 * s],
          outBias: 0.073 * s,
          damping: 0.125,
          stiffness: 0.79,
        },
        material,
      )!,
    );
  }
  const matrix = new T.Matrix4(),
    p = new T.Vector3(),
    a = new T.Vector3(),
    z = new T.Vector3();
  // The two cloth panels share their side seams. Anchor the pleats to
  // both knees so that the lower edge can follow a high step.
  function sync() {
    matrix.copy(b.hips.matrixWorld).invert();
    a.setFromMatrixPosition(b.shinR.matrixWorld).applyMatrix4(matrix);
    z.setFromMatrixPosition(b.shinL.matrixWorld).applyMatrix4(matrix);
    for (let j = 0; j < rows; j++) {
      const v = j / (rows - 1),
        sway = v * v;
      for (let i = 0; i < cols; i++) {
        const u = i / (cols - 1),
          k = j * cols + i;
        const sin = Math.sin(Math.PI * u);
        const fold =
          Math.cos(16 * Math.PI * u) * (0.002 + 0.006 * v + (dress === 'plaid' && v > 0.85 ? 0.011 : 0));
        const hem = dress === 'santa' && v > 0.84 ? 0.014 : 0;
        const across = (0.113 + 0.084 * v + fold + hem) * -Math.cos(Math.PI * u);
        const over = (0.088 + 0.061 * v + fold + hem) * sin;
        const leg = u < 0.5 ? a : z;
        const kneeY = Math.min(-0.23, leg.y);
        const avgZ = (a.z + z.z) / 2;
        const midX = (a.x + z.x) / 2;
        for (let side = 0; side < 2; side++) {
          const sign = side ? -1 : 1;
          const pos = sim.panels[side].pos;
          p.fromArray(pos, k * 3).applyMatrix4(matrix);
          const weight = sin * v * 0.52;
          // Keep the designed flare at rest and let the fabric carry inertia.
          const target = avgZ * v + sign * over;
          const spread = Math.max(0.083 + v * 0.05, Math.abs(a.z - z.z) * 0.5 * v + 0.07);
          p.x = across + midX * v + T.MathUtils.clamp(p.x - across - midX * v, -0.037, 0.037) * weight;
          p.y = 0.116 + (kneeY - 0.133) * v + Math.min(0.008, Math.max(-0.017, p.y - (0.116 - 0.39 * v))) * weight;
          p.z =
            target +
            T.MathUtils.clamp(p.z - target, -0.06, 0.06) * weight +
            sign * sin * sway * Math.max(0, spread - 0.126);
          if (dress === 'santa' && v < 0.21) p.z *= 0.86 + (0.14 * v) / 0.21;
          p.y += v * v * (0.014 * (1 - sin) + fold * 0.36);
          p.applyMatrix4(b.hips.matrixWorld);
          panels[side].geometry.attributes.position.setXYZ(k, p.x, p.y, p.z);
        }
      }
    }
    for (const mesh of panels) {
      mesh.geometry.attributes.position.needsUpdate = true;
      mesh.geometry.computeVertexNormals();
    }
  }
  return { panels, sync };
}
