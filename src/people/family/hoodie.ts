import { silver } from './paps';
import * as T from 'three/webgpu';
import { type Pattern, fade, type Point } from '../child/pattern';
import { torso, skin } from './rig';
import type { ChildRig } from '../child/skeleton';

function tousled(g: Pattern) {
  g.part = 'hair';
  g.ink = 'hair';
  const brown = 0x39251f;
  g.loft(
    'head',
    brown,
    [
      [1627, 4, 4, 16, -12],
      [1612, 78, 92, 4, -10],
      [1576, 121, 126, 0, -4],
      [1542, 133, 123, 0, -7],
      [1490, 124, 82, 0, -57],
      [1424, 93, 61, 0, -75],
      [1383, 53, 37, 0, -63],
      [1378, 1, 1, 0, -60],
    ],
    g.close ? 26 : 16,
  );
  // Sweep each pointed lock back into the crown. The lateral tips break up the silhouette.
  const lock = (a: Point, b: Point, tip: Point, r: number, color: number) => {
    const curve = new T.QuadraticBezierCurve3(new T.Vector3(...a), new T.Vector3(...b), new T.Vector3(...tip));
    const frames = curve.computeFrenetFrames(8, false);
    g.surface(
      g.close ? 10 : 6,
      g.close ? 8 : 4,
      'head',
      color,
      (u, v) => {
        const p = curve.getPoint(v),
          i = Math.round(v * 8),
          w = r * (0.56 + 0.62 * Math.sin(Math.PI * v ** 0.7)) * (1 - v ** 2);
        return p
          .addScaledVector(frames.normals[i], w * Math.sin(u * 2 * Math.PI))
          .addScaledVector(frames.binormals[i], w * 0.78 * Math.cos(u * 2 * Math.PI))
          .toArray();
      },
      true,
    );
  };
  for (const s of [-1, 1]) {
    const hair = s < 0 ? brown : 0x422c24;
    for (let i = 0; i < 4; i++) {
      const z = 70 - i * 46;
      lock(
        [20, 1581, z],
        [s * (128 - i * 6), 1606 - i * 8, z + 18],
        [s * (i === 1 ? 164 : 142), 1538 - i * 32, z - 8],
        32,
        hair,
      );
    }
    lock([s * 46, 1585, 0], [s * 128, 1559, 57], [s * 112, 1434, 49], 29, brown);
    lock([s * 28, 1603, -24], [s * 85, 1594, -156], [s * 67, 1404, -117], 44, hair);
  }
  lock([41, 1576, 93], [0, 1613, 126], [-121, 1509, 95], 32, 0x492f25);
  lock([43, 1587, 101], [-10, 1601, 138], [-57, 1521, 114], 24, 0x3a241e);
  lock([41, 1594, 68], [15, 1643, 114], [-152, 1590, 72], 27, 0x412920);
  lock([60, 1596, 41], [35, 1657, 44], [-71, 1654, 30], 22, brown);
  lock([28, 1590, 38], [78, 1642, 37], [44, 1671, 25], 19, 0x412920);
  lock([35, 1585, -86], [-18, 1578, -173], [-13, 1390, -119], 36, brown);
  g.loft(
    'head',
    brown,
    [
      [1562, 119, 115, 0, -4],
      [1502, 128, 91, 0, -37],
      [1451, 109, 66, 0, -65],
      [1414, 92, 47, 0, -78],
      [1383, 35, 18, 0, -95],
    ],
    17,
  );
  g.ink = undefined;
}

export function hoodie(g: Pattern, navy = false) {
  if (navy) silver(g);
  else tousled(g);
  const fleece = navy ? 0x404353 : 0x947e73,
    hem = navy ? 0x30313e : 0x746159;
  g.part = 'neck';
  g.loft(
    'neck',
    skin,
    [
      [1405, 51, 54],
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
    const k = s === 1 ? 'L' : 'R';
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
    g.outline = true;
    g.part = 'sleeve';
    g.loft(
      ([, y]) => [`lowerArm${k}`, `upperArm${k}`, fade(y, 957, 1054)],
      fleece,
      [
        [1263, 23, 32, s * 133],
        [1224, 64, 73, s * 151],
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
      const swing = tails ? Math.min(0, (i === 0 ? b.thighL : b.thighR).rotation.x) * 0.37 : Math.min(0, -down.z);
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
