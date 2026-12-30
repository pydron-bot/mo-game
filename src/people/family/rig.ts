import * as T from 'three/webgpu';
import { childRig, type Joint } from '../child/skeleton';
import { fade, type Binding, type Point, Pattern } from '../child/pattern';

export const skin = 0xfaaf7e,
  dark = 0x33201d,
  cream = 0xffebcc,
  berry = 0x912f36;
// Their real heights in feet and inches, from the owner. Grandma's is our guess.
export const STATURE = { paps: [6, 2], dad: [5, 9], mom: [5, 4], nana: [5, 2], grandma: [5, 0] } as const;
// From the floor to the top of the hair as each figure is drawn, in metres. Dad's fine points stand above it.
const DRAWN = { paps: 1.636, dad: 1.642, mom: 1.655, nana: 1.641, grandma: 1.646 };
/** The size of a figure against its drawing, so that it stands at its real height. */
export const sizeOf = (who: keyof typeof STATURE) => ((STATURE[who][0] * 12 + STATURE[who][1]) * 0.0254) / DRAWN[who];
/** How far the head stands behind the place it is drawn in, in metres. */
export const HEAD_BACK = 0.028;
export function familyRig() {
  const actor = childRig();
  // Reuse the unused staff socket as the pleat pivot. It stays on the shared skeleton.
  actor.bones.hips.add(actor.bones.staff);
  const at = (name: Joint, x: number, y: number, z = 0) => {
    const bone = actor.bones[name];
    bone.position.copy(bone.parent!.worldToLocal(new T.Vector3(x / 1000, y / 1000, z / 1000)));
  };
  at('hips', 0, 810);
  at('staff', 0, 797);
  at('spine', 0, 984);
  at('chest', 0, 1155);
  at('neck', 0, 1295);
  at('head', 0, 1367);
  at('eyes', 0, 1469, 116);
  at('brows', 0, 1491, 116);
  at('mouth', 0, 1397, 118);
  at('lock', 103, 1495, 60);
  at('mane', 0, 1414, -85);
  at('plait', 0, 1260, -108);
  at('tip', 0, 1140, -120);
  for (const s of [-1, 1]) {
    const side = s > 0 ? 'L' : 'R';
    at(`upperArm${side}`, s * 151, 1240);
    at(`lowerArm${side}`, s * 183, 999, 2);
    at(`hand${side}`, s * 190, 783, 5);
    at(`thigh${side}`, s * 82, 800);
    at(`shin${side}`, s * 87, 446, 8);
    at(`foot${side}`, s * 93, 81);
    at(`gaze${side}`, 0, 1469, 45);
    for (const [i, digit] of (['pinky', 'ring', 'middle', 'index'] as const).entries())
      at(`${digit}${side}`, s * 193, 731, -21 + 17 * i);
    at(`thumb${side}`, s * 180, 765, 28);
  }
  actor.rig.root.updateMatrixWorld(true);
  actor.skeleton.calculateInverses();
  // All heads are drawn upright on the axis of the body. Carry them over the shoulders,
  // with the face no farther forward than the chest.
  actor.bones.head.position.z -= HEAD_BACK;
  return actor;
}
export function oval(g: Pattern, b: Binding, c: number, center: Point, r: Point, cols = 9, rows = 5) {
  const [x, y, z] = center;
  g.surface(
    cols,
    rows,
    b,
    c,
    (u, v) => {
      const theta = u * Math.PI * 2,
        phi = v * Math.PI;
      return [
        x + r[0] * Math.sin(theta) * Math.sin(phi),
        y + r[1] * Math.cos(phi),
        z + r[2] * Math.cos(theta) * Math.sin(phi),
      ];
    },
    true,
  );
}
export const torso: Binding = ([, y]) =>
  y < 985 ? ['hips', 'spine', fade(y, 857, 984)] : ['spine', 'chest', fade(y, 985, 1154)];
