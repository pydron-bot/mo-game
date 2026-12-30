import { silver } from './paps';
import { cropped } from './dad';
import * as T from 'three/webgpu';
import { type Section, type Pattern, fade, type Point } from '../child/pattern';
import { torso, skin } from './rig';
import type { ChildRig } from '../child/skeleton';

export function hoodie(g: Pattern, navy = false, neck?: 'crew' | 'zip') {
  if (navy) silver(g);
  else cropped(g);
  const fleece = navy ? 0x404353 : 0x947e73,
    hem = navy ? 0x30313e : 0x746159;
  g.part = 'neck';
  g.loft(
    'neck',
    navy ? skin : 0xffc29c,
    [
      [1405, 51, 54],
      [1330, 54, 56],
      [1310, 57, 58],
      [1220, 89, 73],
    ],
    15,
  );
  g.part = 'hoodie';
  g.outline = true;
  g.loft(
    torso,
    fleece,
    [
      [1284, 76, 71],
      [1248, 162, 94],
      [1190, 187, 108],
      [1067, 172, 118],
      [918, 168, 119],
      [832, 181, 124],
      [793, 167, 119],
    ],
    22,
  );
  g.part = 'rib';
  g.loft(
    'hips',
    hem,
    [
      [804, 183, 130],
      [754, 183, 125],
      [749, 181, 123],
    ],
    20,
  );
  if (neck) {
    g.part = 'collar';
    const zip = neck === 'zip';
    g.loft(
      'chest',
      zip ? 0x354535 : 0x22304a,
      [
        [zip ? 1324 : 1294, 66, 63],
        [1284, 82, 75],
        [1266, 125, 88],
      ],
      16,
    );
    g.outline = false;
    if (zip) {
      g.stroke(
        torso,
        0xdfcdaf,
        [
          [0, 1323, 64],
          [0, 1265, 91],
          [0, 1190, 111],
          [0, 1067, 120],
          [0, 1020, 120],
        ],
        3,
      );
      g.stroke(
        'chest',
        0xb58943,
        [
          [0, 1271, 92],
          [1, 1244, 109],
        ],
        7,
      );
    } else {
      for (const y of [1120, 1090]) {
        g.surface(12, 1, torso, 0xd5cabe, (u, v) => {
          const a = (u - 0.5) * Math.PI;
          return [185 * Math.sin(a), y + v * 13, 120 * Math.cos(a)];
        });
      }
    }
  } else hood(g, fleece, hem, navy);
  for (const s of [-1, 1]) {
    const k = s === 1 ? 'L' : 'R';
    g.outline = true;
    g.part = 'sleeve';
    g.loft(
      ([, y]) => [`lowerArm${k}`, `upperArm${k}`, fade(y, 957, 1054)],
      fleece,
      [
        ...(neck
          ? ([
              [1253, 0, 0, s * 118],
              [1243, 31, 39, s * 132],
              [1227, 43, 50, s * 145],
              [1204, 52, 62, s * 153],
              [1178, 58, 67, s * 162],
            ] as Section[])
          : ([
              [1263, 23, 32, s * 133],
              [1224, 64, 73, s * 151],
            ] as Section[])),
        [1115, 58, 68, s * 175],
        [1021, 57, 59, s * 180],
        [975, 65, 71, s * 186],
        [945, 62, 62, s * 184],
        [841, 57, 62, s * 193],
        [811, 47, 51, s * 190],
      ],
      13,
    );
    g.part = 'rib';
    g.loft(
      `lowerArm${k}`,
      hem,
      [
        [821, 50, 54, s * 190],
        [777, 44, 45, s * 190],
      ],
      12,
    );
    g.outline = false;
  }
}

function hood(g: Pattern, fleece: number, hem: number, navy: boolean) {
  g.part = 'hood';

  g.loft(
    'chest',
    hem,
    [
      [1329, 90, 52, 0, -68],
      [1305, 135, 82, 0, -91],
      [1249, 165, 91, 0, -94],
      [1184, 146, 68, 0, -116],
      [1128, 89, 36, 0, -131],
      [1120, 4, 3, 0, -126],
    ],
    20,
  );
  for (const side of [-1, 1]) {
    g.stroke(
      'chest',
      fleece,
      [
        [side * 53, 1311, -103],
        [side * 122, 1284, -58],
        [side * 121, 1270, 9],
        [side * 74, 1256, 75],
        [0, 1214, 103],
      ],
      44,
      14,
      12,
    );
  }
  g.outline = false;
  g.part = 'pouch';
  g.surface(10, 5, torso, navy ? 0x41414e : 0x8e756b, (u, v) => {
    const x = (2 * u - 1) * (77 + v * 54);
    return [x, 957 - 135 * v, 129 - 0.0022 * x * x];
  });
  for (const s of [-1, 1]) {
    g.stroke(
      torso,
      hem,
      [
        [s * 77, 957, 117],
        [s * 103, 890, 108],
        [s * 131, 822, 93],
      ],
      3,
      2,
      4,
    );
    g.part = 'string';
    g.stroke(
      s === 1 ? 'mane' : 'plait',
      0x332525,
      [
        [s * 49, 1241, 119],
        [s * 50, 1150, 121],
        [s * 47, 1071, 128],
      ],
      5,
      6,
      6,
    );
    g.stroke(
      s === 1 ? 'mane' : 'plait',
      0x59443a,
      [
        [s * 47, 1076, 128],
        [s * 47, 1057, 128],
      ],
      6,
      5,
      6,
    );
  }
}

// Two spare hair pivots carry the drawstrings independently. Damped gravity
// in chest space keeps the free tips off the sweater during a turn.
export function drawstrings(actor: ChildRig, group: T.Group, tails = false) {
  const b = actor.bones;
  const pivots = [b.mane, b.plait];
  group.updateMatrixWorld(true);
  for (const [i, p] of pivots.entries()) {
    if (tails) {
      b.hips.add(p);
      p.position.set(i === 0 ? 0.086 : -0.086, 0.105, 0);
      continue;
    }
    b.chest.add(p);
    p.position.set(i === 0 ? 0.049 : -0.049, 0.086, 0.119);
  }
  group.updateMatrixWorld(true);
  for (const p of pivots)
    actor.skeleton.boneInverses[actor.skeleton.bones.indexOf(p)]
      .copy(p.matrixWorld)
      .premultiply(group.matrixWorld.clone().invert())
      .invert();
  const angle = [0, 0],
    speed = [0, 0],
    q = new T.Quaternion(),
    down = new T.Vector3();
  function step(dt: number) {
    down.set(0, -1, 0).applyQuaternion(b.chest.getWorldQuaternion(q).invert());
    for (const [i, p] of pivots.entries()) {
      const drift = down.x + 0.23 * b.chest.rotation.y;
      speed[i] += ((drift - angle[i]) * (i ? 112 : 101) - speed[i] * 9) * dt;
      angle[i] = T.MathUtils.clamp(angle[i] + speed[i] * dt, -0.24, 0.24);
      const swing = tails
        ? Math.min(0, (i === 0 ? b.thighL : b.thighR).rotation.x) * 0.37
        : Math.min(0, -down.z);
      p.rotation.set(swing, 0, angle[i]);
    }
    group.updateMatrixWorld(true);
  }
  return {
    step,
    reset() {
      angle.fill(0);
      speed.fill(0);
      step(0);
    },
    dispose() {},
  };
}
