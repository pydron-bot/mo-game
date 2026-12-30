import * as T from 'three/webgpu';
import type { Mother } from './model';

// Normalized 200 x 200 crops of the illustrated family sheet 2da6e2eb.
// Left/right are page directions in the frontal drawing. Coordinates are
// hand picked once. A turn changes the projected mesh points, never the targets.
const momTargets = [
  { left: [70, 94], right: [122, 93], nose: [96, 116], mouth: [96, 132], chin: [96, 160], stud: [42, 130] },
  { left: [111, 92], right: [155, 84], nose: [147, 105], mouth: [137, 123], chin: [139, 148], stud: [86, 132] },
  { left: [156, 95], nose: [187, 114], mouth: [172, 134], chin: [164, 155], ear: [123, 116] },
];
const points = {
  left: ['eyeR', -50, 1474, 113],
  right: ['eyeL', 50, 1474, 113],
  nose: ['skull', 0, 1440, 140],
  mouth: ['mouth', 0, 1397, 125],
  chin: ['skull', 0, 1342, 68],
  stud: ['earR', -109, 1405, 49],
  // The middle of the bowl, which stays in the middle of the ear at every angle.
  ear: ['earR', -110, 1436, 23],
} as const;
type Label = keyof typeof points;

export function measureFace(mom: Mother, cam: T.Camera) {
  const targets =
    mom.who === 'nana'
      ? [
          {
            left: [83, 98],
            right: [132, 88],
            nose: [118, 112],
            mouth: [121, 129],
            chin: [128, 160],
            stud: [53, 124],
          },
          {
            left: [89, 107],
            right: [143, 95],
            nose: [131, 126],
            mouth: [128, 142],
            chin: [133, 174],
            stud: [71, 156],
          },
          { left: [151, 95], nose: [179, 114], mouth: [168, 130], chin: [159, 154], ear: [117, 119] },
        ]
      : mom.who === 'paps'
        ? [
            {
              left: [89, 95],
              right: [137, 91],
              nose: [122, 114],
              mouth: [121, 132],
              chin: [125, 166],
              ear: [54, 116],
            },
            {
              left: [90, 96],
              right: [134, 89],
              nose: [127, 119],
              mouth: [119, 136],
              chin: [130, 176],
              ear: [51, 122],
            },
            { left: [152, 95], nose: [182, 114], mouth: [171, 135], chin: [162, 160], ear: [98, 117] },
          ]
        : mom.who === 'dad'
          ? [
              {
                left: [89, 108],
                right: [133, 99],
                nose: [121, 127],
                mouth: [124, 142],
                chin: [130, 177],
                ear: [57, 133],
              },
              {
                left: [83, 110],
                right: [124, 99],
                nose: [106, 134],
                mouth: [116, 148],
                chin: [118, 183],
                ear: [62, 133],
              },
              { left: [155, 110], nose: [183, 124], mouth: [170, 143], chin: [157, 180], ear: [97, 128] },
            ]
          : mom.who === 'grandma'
            ? [
                {
                  left: [76, 104],
                  right: [125, 104],
                  nose: [100, 120],
                  mouth: [100, 135],
                  chin: [100, 161],
                  stud: [50, 138],
                },
                {
                  left: [77, 98],
                  right: [127, 97],
                  nose: [104, 119],
                  mouth: [105, 135],
                  chin: [105, 163],
                  stud: [43, 133],
                },
                { left: [154, 98], nose: [181, 114], mouth: [167, 132], chin: [155, 157], ear: [117, 118] },
              ]
            : momTargets;
  const mesh = mom.portrait;
  const p = mesh.geometry.attributes.position;
  const parts: string[] = mesh.geometry.userData.parts;
  const pos = new T.Vector3();
  // Locate the same landmark on either resolution, before morphing.
  function nearest(label: Label, mirror: boolean) {
    const [name, x, y, z] = points[label];
    const wanted = mirror ? name.replace(/R$/, 'L') : name;
    const goal = new T.Vector3(mirror ? -x : x, y, z).multiplyScalar(0.001);
    let best = Infinity,
      index = -1;
    for (let j = 0; j < p.count; j++) {
      if (parts[j] !== wanted) continue;
      const d = pos.fromBufferAttribute(p, j).distanceToSquared(goal);
      if (d < best) {
        best = d;
        index = j;
      }
    }
    if (index < 0) throw Error('Unknown landmark ' + label);
    return index;
  }
  const lookups = [0, 1, 2, 1, 2].map((source, i) =>
    Object.entries(targets[source]).map(([label, [x, y]]) => ({
      label,
      index: nearest(label as Label, i === 4),
      reference: [i === 4 ? 200 - x : x, y],
    })),
  );
  return (view: number) =>
    lookups[view].map(({ label, index, reference }) => {
      mesh.getVertexPosition(index, pos).applyMatrix4(mesh.matrixWorld).project(cam);
      const x = 100 + pos.x * 100,
        y = 100 - pos.y * 100;
      const error = (Math.hypot(x - reference[0], y - reference[1]) * 512) / 200;
      return { label, reference, x, y, error };
    });
}
