/**
 * Cozy living-room engine details (`src/house/livingDetails.ts`, Job 259 Step 3):
 *   1. Optical emerald-edged front panes on both stacked fish tanks (`glass.makeOpticalGlassMaterial('clear_soda')`).
 *   2. School of 12 colorful tropical fish swimming strictly inside the two tanks (1 `InstancedMesh`, boid-inspired).
 *   3. Falling winter snow outside the back windows (1 `InstancedMesh`, 72 gentle drifting flakes).
 *   4. Subtle warm flickering hearth flame tongues inside the living-room fireplace (zero dynamic lights!).
 */
import * as THREE from 'three/webgpu';
import { glass } from 'fresnel-engine/experimental';
import { HOUSE_DATA } from './data';

interface FishSlot {
  cx: number;
  cy: number;
  cz: number;
  hw: number;
  hh: number;
  hd: number;
  phase: number;
  speed: number;
  color: number;
}

interface SnowSlot {
  x: number;
  y: number;
  z: number;
  speed: number;
  drift: number;
  phase: number;
  scale: number;
}

export interface HouseLivingDetails {
  group: THREE.Group;
  sync(elapsed: number, timeOfDay: 'morning' | 'evening', tankAway?: boolean): void;
  dispose(): void;
}

const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _s = new THREE.Vector3();
const _c = new THREE.Color();

export function createHouseLivingDetails(): HouseLivingDetails {
  const group = new THREE.Group();
  group.name = 'house-living-details';

  const glassU = glass.createOpticalGlassUniforms();
  const glassMat = glass.makeOpticalGlassMaterial('clear_soda', glassU, {
    thickness: 0.9,
    dispersionGain: 0.14,
    extraOpacity: 0.08,
    isDoubleSide: false,
  });

  const fishSlots: FishSlot[] = [];
  const tankThing = HOUSE_DATA.first.things.find((t) => t.name === 'two fish tanks, one above the other');
  const glassMeshes: THREE.Mesh[] = [];
  if (tankThing) {
    const tcx = (tankThing.min[0] + tankThing.max[0]) * 0.5;
    const tcz = (tankThing.min[1] + tankThing.max[1]) * 0.5;
    // Matches `pushTankStand` in `src/house/pieces.ts`: upper (0.77..1.11) + lower (0.102..0.352).
    const specs = [
      { ox: 0, y: 0.94, w: 0.74, h: 0.34, d: 0.30, n: 7 },
      { ox: -0.08, y: 0.227, w: 0.46, h: 0.25, d: 0.24, n: 5 },
    ];
    const palette = [0xff8c42, 0x5cc8ff, 0xffd256, 0xff7da8, 0x8ef0c0, 0xfff0c2];
    const paneGeo = new THREE.PlaneGeometry(1, 1);
    for (let si = 0; si < specs.length; si++) {
      const sp = specs[si];
      const pane = new THREE.Mesh(paneGeo, glassMat);
      pane.scale.set(sp.w, sp.h, 1);
      pane.position.set(tcx + sp.ox, sp.y, tcz + sp.d * 0.5 + 0.008);
      pane.name = `tank-optical-glass-${si}`;
      glassMeshes.push(pane);
      group.add(pane);

      for (let i = 0; i < sp.n; i++) {
        fishSlots.push({
          cx: tcx + sp.ox,
          cy: sp.y,
          cz: tcz + sp.d * 0.5 + 0.004,
          hw: sp.w * 0.38,
          hh: sp.h * 0.28,
          hd: 0.004,
          phase: (si * 2.1 + i * 1.37) % (Math.PI * 2),
          speed: 0.75 + (i % 3) * 0.22,
          color: palette[(si * 3 + i) % palette.length],
        });
      }
    }
  }

  // Tiny tropical fish shoal (1 InstancedMesh draw, bright colors visible cleanly through the tank pane!).
  const fishGeo = new THREE.ConeGeometry(0.015, 0.044, 4);
  fishGeo.rotateZ(-Math.PI / 2);
  const fishMat = new THREE.MeshBasicNodeMaterial({ color: 0xffffff });
  const fishIM = new THREE.InstancedMesh(fishGeo, fishMat, Math.max(1, fishSlots.length));
  fishIM.name = 'house-tank-fish';
  fishIM.frustumCulled = false;
  for (let i = 0; i < fishSlots.length; i++) {
    fishIM.setColorAt(i, _c.setHex(fishSlots[i].color));
  }
  if (fishIM.instanceColor) fishIM.instanceColor.needsUpdate = true;
  fishIM.count = fishSlots.length;
  group.add(fishIM);

  // Gentle falling winter snow outside the back windows (1 InstancedMesh draw, 72 flakes).
  const snowCount = 72;
  const snowSlots: SnowSlot[] = [];
  for (let i = 0; i < snowCount; i++) {
    const h = (n: number) => Math.abs(Math.sin(i * 12.9898 + n * 78.233) * 43758.5453) % 1;
    snowSlots.push({
      x: -1.5 + h(1) * 16.0,
      y: h(2) * 5.6,
      z: -1.2 - h(3) * 9.8,
      speed: 0.36 + h(4) * 0.38,
      drift: 0.22 + h(5) * 0.32,
      phase: h(6) * Math.PI * 2,
      scale: 0.65 + h(7) * 0.85,
    });
  }
  const snowGeo = new THREE.OctahedronGeometry(0.032, 0);
  const snowMat = new THREE.MeshBasicNodeMaterial({ color: 0xf4f8ff, transparent: true, opacity: 0.82, depthWrite: false });
  const snowIM = new THREE.InstancedMesh(snowGeo, snowMat, snowCount);
  snowIM.name = 'house-window-snow';
  snowIM.frustumCulled = false;
  group.add(snowIM);

  // Subtle warm flickering fireplace tongues (own simple unlit material — avoids missing `piece` attribute!).
  const flames: THREE.Mesh[] = [];
  const flameMat = new THREE.MeshBasicNodeMaterial({ color: 0xffba5c });
  const fpThing = HOUSE_DATA.first.things.find((t) => t.name.includes('fireplace'));
  if (fpThing) {
    const fpx = fpThing.max[0] + 0.04;
    const fpz = (fpThing.min[1] + fpThing.max[1]) * 0.5;
    const flameGeo = new THREE.ConeGeometry(0.06, 0.22, 5);
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(flameGeo, flameMat);
      m.position.set(fpx, 0.26, fpz + (i - 1) * 0.14);
      m.name = `house-fire-tongue-${i}`;
      flames.push(m);
      group.add(m);
    }
  }

  function sync(elapsed: number, timeOfDay: 'morning' | 'evening', tankAway = false) {
    // Where the tanks fold away, their fish and panes go with them.
    fishIM.visible = !tankAway;
    for (const pane of glassMeshes) pane.visible = !tankAway;
    glassU.uTime.value = elapsed;
    for (let i = 0; i < fishSlots.length; i++) {
      const f = fishSlots[i];
      const t = elapsed * f.speed + f.phase;
      const fx = f.cx + Math.sin(t) * f.hw;
      const dx = Math.cos(t) * f.hw;
      const fy = f.cy + Math.sin(t * 1.7 + i) * f.hh * 0.72;
      _e.set(0, dx >= 0 ? 0 : Math.PI, Math.sin(t * 6.0) * 0.12);
      _q.setFromEuler(_e);
      _s.set(1, 0.78, 0.65);
      _m.compose(_p.set(fx, fy, f.cz), _q, _s);
      fishIM.setMatrixAt(i, _m);
    }
    fishIM.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < snowSlots.length; i++) {
      const s = snowSlots[i];
      const y = ((s.y - elapsed * s.speed) % 5.6 + 5.6) % 5.6;
      const x = s.x + Math.sin(elapsed * 0.65 + s.phase) * s.drift;
      _m.compose(_p.set(x, y, s.z), _q.identity(), _s.setScalar(s.scale));
      snowIM.setMatrixAt(i, _m);
    }
    snowIM.instanceMatrix.needsUpdate = true;

    const heat = timeOfDay === 'evening' ? 1.0 : 0.62;
    for (let i = 0; i < flames.length; i++) {
      const fl = flames[i];
      const k = 0.78 + Math.sin(elapsed * (6.2 + i * 1.7) + i) * 0.22;
      fl.scale.set(0.85 + k * 0.25, k * heat, 0.85 + k * 0.25);
    }
  }

  function dispose() {
    group.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).geometry.dispose();
    });
    glassMat.dispose();
    fishMat.dispose();
    snowMat.dispose();
    flameMat.dispose();
  }

  return { group, sync, dispose };
}
