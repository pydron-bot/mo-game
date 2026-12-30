import { blend } from './dad';
import { personal, artProps } from './paps';
import { cookProps, kitchen, plaid } from './nana';
import { drawstrings } from './hoodie';
import { relatives, perform, relativeOutfit, type Relative } from './relatives';
import { actions } from './movement';
import * as T from 'three/webgpu';
import { attribute, mix, normalView, smoothstep, texture, uv, vec3 } from 'three/tsl';
import { applyBandedRimShader, createStylizedRimController } from 'fresnel-engine/stylized';
import { gestures } from '../child/gestures';
import { weightsFor } from '../child/correctives';
import { inkMesh, makeShell } from '../child/ink';
import { fade } from '../child/pattern';
import { familyRig, sizeOf } from './rig';
import { portrait, profileAt, halfWidth, hasProfile, type Profile } from './head';
import { outfit, knit, cupGeometry, KNIT } from './clothes';
import { drape } from './cloth';
import { animate } from './movement';

function knitMask(geometry: T.BufferGeometry) {
  const { uv: coords, position } = geometry.attributes;
  const fibers = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    if (geometry.userData.parts[i] === 'hair') {
      const c = geometry.attributes.color;
      const u = coords.getX(i),
        v = coords.getY(i);
      const light =
        0.88 + 0.16 * Math.cos((u * 7 + 0.11 * Math.sin(v * 11)) * Math.PI * 2) + 0.125 * Math.sin(v * 22);
      c.setXYZ(i, c.getX(i) * light, c.getY(i) * light, c.getZ(i) * light);
    }
    if (geometry.userData.parts[i] === 'pleats') {
      const stripe = 0.32 + 0.68 * (0.5 + 0.5 * Math.cos(coords.getX(i) * Math.PI * 24 + 0.6)) ** 2;
      const color = geometry.attributes.color;
      color.setXYZ(i, color.getX(i) * stripe, color.getY(i) * stripe, color.getZ(i) * stripe);
    }
    if (geometry.userData.parts[i] === 'rib') {
      fibers[i] = -1;
      const count = position.getY(i) > 1.2 ? 42 : position.getY(i) > 0.89 ? 46 : 18;
      const u = coords.getX(i);
      coords.setX(i, Math.min(u, 1 - u) * count);
      continue;
    }
    if (geometry.userData.parts[i] === 'check') {
      fibers[i] = 1;
      coords.setXY(i, coords.getX(i) * 6, position.getY(i) * 6.7);
      continue;
    }
    if (geometry.userData.parts[i] !== 'sweater') continue;
    fibers[i] = 1;

    coords.setXY(
      i,
      position.getX(i) * KNIT.around + position.getZ(i) * 0.45,
      (position.getY(i) - KNIT.from) / KNIT.height,
    );
  }
  geometry.setAttribute('knit', new T.BufferAttribute(fibers, 1));
}
// Shape in head-local space, so turning her neck moves the part, ears and eyes
// together. Side views open up the near eye and tuck the far lid into the cheek.
// Of the side view: how far the jaw climbs towards the ear, and how far forward the ear sits.
const JAW = 0.028;
const EAR = 0.024;
function key(geometry: T.BufferGeometry, index: number) {
  const side = index === 1 || index === 3 ? -1 : 1,
    profile = index === 1 || index === 2,
    up = index >= 3,
    who = geometry.userData.profile as Profile | undefined,
    drawn = profile && who !== undefined;
  const p = geometry.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const name: string = geometry.userData.parts[i];
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i);
    const near = x * side > 0;
    if (name === 'frames') {
      if (drawn && z > 0.103) {
        // The near rim turns back toward the temple. Keep its inside edge
        // clear of the cheek so the complete lens surrounds the eye.
        if (near) p.setX(i, side * (0.066 + Math.abs(x) * 0.61));
        p.setZ(i, (who === 'dad' || who === 'paps' ? 0.138 : 0.145) + (z - 0.147) * 0.91 - 0.028 * fade(Math.abs(x), 0.012, 0.101));
      } else if (profile && z > 0.105) p.setZ(i, 0.129 + (z - 0.127) * 0.8);
    } else if (name === 'bridge') {
      p.setZ(i, z + (up ? 0.021 : -0.016));
    } else if (name.startsWith('eye')) {
      const delta = Math.abs(x) - 0.053;
      p.setX(i, x + (profile ? (near ? 0.023 : -0.006) * Math.sign(x) : delta * 0.075 * Math.sign(x)));
      p.setZ(i, z + (profile ? (near ? -0.19 * delta - 0.008 : -0.004) : 0.002));
      p.setY(i, y + (up ? -0.004 : 0));
      // From the side an eye is short. It stays behind the lens, and the brow ends before the hair.
      if (drawn && near && (who === 'dad' || who === 'paps')) {
        const brow = y > 1.5;
        p.setZ(i, brow ? 0.112 + (p.getZ(i) - 0.112) * 0.78 : 0.113 + (p.getZ(i) - 0.108) * 0.5);
      }
    } else if (name.startsWith('ear')) {
      // Rotate the bowl, fold and stud as a unit. Sliding only the rim
      // makes a black slit halfway through the turn.
      if (profile && near) {
        const dx = x * side - (who === 'dad' ? 0.099 : 0.109),
          dz = z - 0.025;
        if (drawn) p.setY(i, y + (who === 'dad' ? -0.012 : 0.006));
        p.setX(i, side * (0.144 + 0.435 * dx + 0.9 * dz));
        p.setZ(
          i,
          (geometry.userData.shortHair
            ? who === 'dad'
              ? 0.001
              : -0.007
            : who === 'grandma' || who === 'nana'
              ? 0.023
              : drawn
                ? EAR
                : 0.033) -
            (drawn ? 1.3 : 0.9) * dx +
            0.435 * dz,
        );
      } else {
        p.setZ(i, z + (up && near ? 0.026 : 0.006));
      }
    } else if (name === 'hair' || name === 'tuft' || name === 'clip') {
      const part = name === 'clip';
      const blend = fade(y, 1.249, 1.427);
      p.setX(i, x + blend * (profile ? side * (part ? 0.089 : 0.005) : Math.sign(x) * 0.004));
      p.setY(i, y + blend * (part && profile ? -0.012 : profile ? 0.004 : 0));
      // Tuck the clip behind the front wave in the reverse profile.
      const shift = part
        ? side > 0 && profile
          ? -0.103
          : profile
            ? -0.101 + (y - 1.541) * 0.48
            : 0.002
        : profile
          ? -0.008
          : 0.001;
      // Sweep the temple hair behind the near ear without detaching the clip.
      const temple = Math.exp(-(((y - (drawn ? 1.452 : 1.467)) / 0.083) ** 2)) * fade(z, -0.134, 0.007);
      // The sweep over her forehead stands as far forward as the forehead.
      const sweep =
        drawn && !part ? 0.026 * fade(y, 1.535, 1.565) * (1 - fade(y, 1.565, 1.64)) * fade(z, 0.03, 0.09) : 0;
      const tuck = { mom: 0.08, dad: 0.006, grandma: 0.028, nana: 0.032, paps: 0.034 };
      const retreat = drawn ? tuck[who] : profile ? 0.059 : up ? 0.016 : 0;
      // Seen from the side her hair hangs behind the shoulder and leaves the neck free.
      const behind =
        drawn && !part && who === 'mom' ? 0.75 * Math.max(0, z + 0.035) * (1 - fade(y, 1.36, 1.45)) : 0;
      p.setZ(i, z + blend * shift - behind + sweep - (part ? 0 : retreat * temple));
    } else if (name === 'skull' || name === 'whiskers' || name === 'mouth' || name === 'nose') {
      const jaw = 1 - fade(y, 1.367, 1.456);
      p.setY(i, y + jaw * (up ? 0.017 : profile ? 0.009 : 0.001));
      p.setX(i, x * (1 + jaw * (profile ? -0.025 : -0.018)));
      if (drawn && (name === 'skull' || name === 'whiskers')) {
        const front = fade(z, 0.02, 0.07);
        // At the base of the square chin the last two rings turn back
        // underneath. Keep the lower beard edge on the same arc.
        const chin =
          who === 'paps'
            ? 0.024 * fade(z, 0.03, 0.063) * (1 - fade(z, 0.074, 0.109)) * (1 - fade(y, 1.342, 1.365))
            : who === 'dad'
              ? 0.012 * (1 - fade(y, 1.3262, 1.329))
              : 0;
        p.setZ(i, z + front * profileAt(x, y, who) + chin);
        // The chin is round, and the jaw climbs from it to the ear in one arc.
        p.setY(
          i,
          y +
            (who === 'grandma' || who === 'nana' ? 0.02 : JAW) *
              (1 - fade(z, -0.04, 0.09)) *
              (1 - fade(y, 1.345, 1.42)) +
            (who === 'dad' ? 0 : who === 'paps' ? 0.014 : 0.006) * (1 - fade(y, 1.342, 1.385)),
        );
        continue;
      }
      if (profile && name === 'skull') {
        // A rounded tip and a single rising arc from chin to ear.
        const nose = fade(z, 0.08, 0.131) * Math.exp(-(((y - 1.435) / 0.021) ** 2));
        p.setZ(
          i,
          z +
            0.018 * jaw +
            (geometry.userData.shortHair
              ? 0.01 * fade(z, 0.08, 0.116) * Math.exp(-(((y - 1.378) / 0.024) ** 2))
              : 0) +
            (geometry.userData.shortHair ? 0.026 : 0.012) * (1 - fade(y, 1.344, 1.377)) * fade(z, 0.015, 0.082) +
            nose * ((geometry.userData.shortHair ? 0.164 : 0.146) - z) * 0.83 +
            0.003 * Math.exp(-(((y - 1.397) / 0.011) ** 2)) * fade(z, 0.071, 0.11),
        );
        if (y < 1.39)
          p.setY(
            i,
            p.getY(i) +
              (geometry.userData.shortHair ? 0.012 * (1 - fade(y, 1.34, 1.372)) : 0) +
              (0.012 * (1 - fade(z, 0.014, 0.098)) - 0.004 * fade(z, 0.093, 0.125)) * (1 - fade(y, 1.348, 1.39)),
          );
        continue;
      }
      if (name === 'mouth' && up) p.setX(i, x + side * 0.009);
      // The marks under the nose belong to the front view.
      if (drawn && (name === 'nose' || (name === 'mouth' && y > 1.415))) {
        p.setZ(i, z - 0.02);
        continue;
      }
      if (name === 'mouth' && drawn) {
        // From the side one sees half a smile. It runs back over the cheek to its corner.
        const back = near ? (who === 'dad' ? 0.02 : 0.03) * Math.min(1, Math.abs(x) / 0.038) ** 1.05 : 0;
        // At the very front the line ends on the lips and does not stick out in front of them.
        const nz = z - back - (who === 'dad' ? 0.005 * (1 - fade(Math.abs(x), 0.004, 0.014)) : 0);
        p.setZ(i, nz + profileAt(x, y, who));
        if (back > 0.001) p.setX(i, side * (halfWidth(y, nz, who) + 0.0035));
        continue;
      }
      if (name === 'mouth' && profile) {
        const lip = geometry.userData.shortHair ? 0.007 : y < 1.393 ? -0.012 : 0;
        p.setZ(i, z + 0.018 * jaw + 0.0026 + lip);
        continue;
      }
      const chin = (1 - fade(y, 1.352, 1.394)) * fade(z, 0, 0.07);
      const bridge = fade(z, 0.09, 0.119) * Math.exp(-(((y - 1.436) / 0.023) ** 2));
      p.setZ(i, z + (profile ? 0.017 * jaw + 0.015 * chin + 0.003 * bridge : up ? 0.008 * jaw : 0));
    }
  }
  return geometry;
}
function shapes(head: T.Object3D, body: T.SkinnedMesh, face: T.SkinnedMesh, shell: T.SkinnedMesh, budget: number) {
  const meshes = [body, face, shell],
    weights = [0, 0, 0, 0, 0];
  function delta(
    a: T.BufferAttribute | T.InterleavedBufferAttribute,
    b: T.BufferAttribute | T.InterleavedBufferAttribute,
  ) {
    const data = new Float32Array(a.count * 3);
    for (let i = 0; i < data.length; i++) data[i] = a.array[i] - b.array[i];
    return new T.BufferAttribute(data, 3);
  }
  for (let i = 0; i < 5; i++) {
    const a = key(body.geometry.clone(), i),
      b = key(face.geometry.clone(), i),
      edge = makeShell([a, b], budget);
    for (const [j, g] of [a, b, edge].entries()) {
      const base = meshes[j].geometry;
      (base.morphAttributes.position ??= []).push(delta(g.attributes.position, base.attributes.position));
      if (j === 2) (base.morphAttributes.normal ??= []).push(delta(g.attributes.normal, base.attributes.normal));
      g.dispose();
    }
  }
  const rot = new T.Quaternion(),
    dir = new T.Vector3(),
    origin = new T.Vector3();
  function faceCamera(cam: T.Camera) {
    if ((cam as T.OrthographicCamera).isOrthographicCamera) cam.getWorldDirection(dir).negate();
    else dir.setFromMatrixPosition(cam.matrixWorld).sub(head.getWorldPosition(origin)).normalize();
    return weightsFor(dir.applyQuaternion(head.getWorldQuaternion(rot).invert()), weights);
  }
  for (const mesh of meshes) {
    mesh.geometry.morphTargetsRelative = true;
    mesh.updateMorphTargets();
    mesh.morphTargetInfluences = weights;
    mesh.onBeforeRender = (_r, _s, cam) => {
      faceCamera(cam);
    };
  }
  return faceCamera;
}
export const createMom = (close = false) => createFamily('mom', close);
export type Person = 'mom' | Relative;
export function createFamily(who: Person, close = false, clothes?: {
  neck?: 'crew' | 'zip';
  fabric?: [number, number];
}) {
  const profile = who === 'mom' ? undefined : relatives[who];
  const scale = profile?.scale ?? sizeOf('mom');
  const actor = familyRig(),
    { bones, skeleton } = actor;
  const group = new T.Group();
  group.name = profile?.label ?? 'Mom';
  group.scale.setScalar(scale);
  group.add(actor.rig.root);
  const strings =
    who === 'paps' || who === 'dad' || who === 'nana' ? drawstrings(actor, group, who === 'nana') : undefined;
  const light = createStylizedRimController(0, 0, 1),
    fabric = who === 'nana' ? plaid() : knit(...(clothes?.fabric ?? []));
  const attach = (name: string, g: T.BufferGeometry, soft: boolean) => {
    // Face and hair are two meshes, and both follow the measured profile.
    if (hasProfile(who)) g.userData.profile = who;
    const m = new T.MeshLambertNodeMaterial({ vertexColors: true, side: T.DoubleSide });
    if (soft) {
      Object.assign(m, {
        emissiveNode: attribute('color', 'vec3').mul(
          smoothstep(0.055, 0.15, normalView.z.abs()).mul(0.765).add(0.065),
        ),
      });
      m.color.setScalar(0.19);
    } else {
      knitMask(g);
      applyBandedRimShader(m, light, { wear: { value: 0 } });
      const knitPart = attribute('knit', 'float');
      const rib = uv()
        .x.mul(2 * Math.PI)
        .cos()
        .mul(0.5)
        .add(0.5)
        .pow(6)
        .mul(-0.38)
        .add(0.96);
      m.colorNode = mix(
        mix(vec3(1), vec3(rib), knitPart.negate().clamp()),
        texture(fabric, uv()).rgb,
        knitPart.clamp(),
      );
    }
    const mesh = new T.SkinnedMesh(g, m);
    mesh.name = name;
    mesh.bind(skeleton, new T.Matrix4());
    mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 0.87, 0), 1.95);
    group.add(mesh);
    return mesh;
  };
  // Her neck leans back with the head, and the throat comes forward under the chin.
  const lean = (g: T.BufferGeometry) => {
    if (who === 'dad') blend(g);
    const p = g.attributes.position,
      reach = { mom: 0.004, grandma: 0.004, nana: 0.004, dad: -0.012, paps: 0.004 }[who];
    for (let i = 0; i < p.count; i++) {
      if (g.userData.parts[i] !== 'neck') continue;
      const z = p.getZ(i),
        up = fade(p.getY(i), 1.262, 1.35);
      p.setZ(i, z + up * (reach * fade(z, 0, 0.04) - 0.02 * fade(-z, 0, 0.04)));
    }
    return g;
  };
  const body = attach(
      who === 'mom' ? 'Winter knit' : who,
      lean(who === 'mom' ? outfit(close) : relativeOutfit(who, close, clothes?.neck)),
      false,
    ),
    head = attach('Portrait', portrait(close, who), true);
  const cup = new T.Mesh(cupGeometry(), new T.MeshLambertNodeMaterial({ vertexColors: true, side: T.DoubleSide }));
  if (!profile) group.add(cup);
  const props = (who === 'nana' ? cookProps() : who === 'paps' ? artProps() : []).map(
    (g) => new T.Mesh(g, new T.MeshLambertNodeMaterial({ vertexColors: true, side: T.DoubleSide })),
  );
  for (const mesh of props) group.add(mesh);
  const triangles = (profile ? [body, head, ...props] : [body, head, cup]).reduce(
    (n, m) => n + m.geometry.index!.count / 3,
    0,
  );
  const budget = (close ? 30000 : 12000) - triangles;
  const outline = inkMesh(body, makeShell([body.geometry, head.geometry], budget));
  group.add(outline);
  const { inkWidth, position } = outline.geometry.attributes;
  for (let i = 0; i < inkWidth.count; i++) {
    const y = position.getY(i);
    // Roll the outline off the crown and the folds at the back so a
    // grazing normal cannot drag ink across the next wave.
    if (who === 'grandma' && (y > 1.555 || Math.abs(position.getX(i)) > 0.13 || position.getZ(i) < -0.096))
      inkWidth.setX(i, 0.56);
    if (who === 'grandma' && y > 1.3 && y < 1.38 && position.getZ(i) < 0.043) inkWidth.setX(i, 0.25);
    if (who === 'paps' && (y > 1.565 || (position.getZ(i) < -0.085 && y > 1.36))) inkWidth.setX(i, 0.58);
    if (
      who === 'nana' &&
      (y > 1.55 || Math.abs(position.getX(i)) > 0.13 || (y > 1.3 && y < 1.36 && position.getZ(i) < 0.061))
    )
      inkWidth.setX(i, 0.44);
    if (who === 'mom' && y > 1.14 && (position.getZ(i) < -0.092 || y > 1.57)) {
      inkWidth.setX(i, 0.33);
    }
    if (y > 1.345 && y < 1.49 && position.getZ(i) > 0.095 && Math.abs(position.getX(i)) < 0.037)
      inkWidth.setX(i, 0.48);
  }
  const faceCamera = shapes(bones.head, body, head, outline, budget);
  const acting = gestures(actor);
  const sample = animate(actor, acting, group, cup);
  const drapeSkirt = profile ? undefined : seatedFolds(body.geometry, head.geometry, outline.geometry, budget);
  const { mug, ...basic } = actions;
  const moves: Record<string, number> = profile ? { ...basic, ...profile.moves } : actions;
  function pose(move: string, time: number, seatTop = 0.45, target?: T.Vector3) {
    if (!Object.hasOwn(moves, move)) throw new RangeError(move);
    drapeSkirt?.(move === 'sit');
    const custom = profile && Object.hasOwn(profile.moves, move);
    sample(move === 'color' ? 'sit' : custom ? 'breathe' : (move as keyof typeof actions), time, seatTop / scale);
    for (const prop of props) prop.visible = move === 'stir' || move === 'color';
    if (custom && who === 'nana') kitchen(actor, group, time, move === 'stir', props, target?.y ?? 0.95);
    else if (custom && who === 'paps') personal(actor, group, time, move === 'sign', props, target?.y ?? 0.75);
    else if (custom) perform(actor, group, move, time, target);
  }
  pose('stand', 0);
  const motion =
    strings ??
    (profile
      ? {
          reset() {
            group.updateMatrixWorld(true);
          },
          step(_dt: number, _x = 0, _z = 0) {},
          dispose() {},
        }
      : drape(group, actor));
  motion.reset();
  return {
    ...actor,
    moves,
    who,
    group,
    body,
    portrait: head,
    cup,
    props,
    pose,
    motion,
    faceCamera,
    detail: acting.detail,
    stats: {
      triangles,
      outlineTriangles: outline.geometry.index!.count / 3,
      draws: profile ? 3 + props.length : 4,
    },
    dispose() {
      for (const m of [body, head, outline, cup, ...props]) {
        m.geometry.dispose();
        m.material.dispose();
      }
      motion.dispose();
      fabric.dispose();
      skeleton.dispose();
      group.removeFromParent();
    },
  };
}
export type Mother = ReturnType<typeof createMom>;

// Cache the second cut of the skirt as a few rows of positions and normals.
// Sitting changes only these ranges. The five facial weights stay independent.
function seatedFolds(body: T.BufferGeometry, head: T.BufferGeometry, outline: T.BufferGeometry, budget: number) {
  const seat = body.clone();
  const { position: p, uv } = seat.attributes;
  for (let i = 0; i < p.count; i++) {
    if (seat.userData.parts[i] !== 'pleats') continue;
    const v = 1 - uv.getY(i);
    const a = uv.getX(i) * Math.PI * 2,
      c = Math.cos(a),
      s = Math.sin(a);
    const fold = 0.006 * Math.sin(a * 12);
    const front = fade(c, -0.58, 0.51);
    const length = fade(v, 0, 0.87);
    const width = 0.128 + 0.063 * fade(v, 0, 0.64) + v * fold;
    // The front half travels along the thighs and falls over the kneecaps.
    // The back edge stays under the seat. No rotation through the legs.
    const z = 0.091 * c + length * (0.16 + 0.172 * c) + 0.013 * v + v * fold * c;
    const back = 0.94 - 0.25 * fade(v, 0, 0.96);
    const lap = 0.94 - 0.044 * v - 0.155 * fade(v, 0.76, 1) + fold * v;
    p.setXYZ(i, s * width, back + (lap - back) * front, z);
  }
  seat.computeVertexNormals();
  const edge = makeShell([seat, head], budget);
  const changes: Array<(on: boolean) => void> = [];
  function store(a: T.BufferGeometry, b: T.BufferGeometry) {
    for (const key of ['position', 'normal']) {
      const attr = a.getAttribute(key) as T.BufferAttribute,
        src = attr.array;
      const other = b.getAttribute(key).array;
      let first = 0,
        end = src.length;
      while (first < end && src[first] === other[first]) first++;
      while (end > first && src[end - 1] === other[end - 1]) end--;
      if (first === end) continue;
      const rest = src.slice(first, end),
        fold = other.slice(first, end);
      changes.push((on) => {
        src.set(on ? fold : rest, first);
        attr.needsUpdate = true;
      });
    }
  }
  store(body, seat);
  store(outline, edge);
  seat.dispose();
  edge.dispose();
  let active = false;
  return (on: boolean) => {
    if (on === active) return;
    for (const apply of changes) apply(on);
    active = on;
  };
}
