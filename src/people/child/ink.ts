import * as T from 'three/webgpu';
import {
  Fn,
  attribute,
  cameraProjectionMatrix,
  modelViewMatrix,
  normalLocal,
  positionLocal,
  screenSize,
  transformNormalToView,
  vec4,
} from 'three/tsl';
import type { InkPatch } from './pattern';

export const inkColor = 0x1d110d;
export const inkWidth = (0.394 * 9) / 960;

// Each connected surface is a separate pattern piece. Orient it before
// combining the shells, without welding the two sides of a hair part together.
export function oriented(g: T.BufferGeometry, patch: InkPatch) {
  const { base, cols, rows, loop } = patch,
    stride = cols + (loop ? 0 : 1);
  const p = g.attributes.position;
  const center = new T.Vector3(),
    q = new T.Vector3();
  const end = base + stride * (rows + 1);
  for (let i = base; i < end; i++) center.add(q.fromBufferAttribute(p, i));
  center.divideScalar(end - base);
  let volume = 0;
  const normals = Array.from({ length: end - base }, () => new T.Vector3());
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3();
  function face(i: number, j: number, k: number) {
    a.fromBufferAttribute(p, i + base);
    b.fromBufferAttribute(p, j + base).sub(a);
    c.fromBufferAttribute(p, k + base).sub(a);
    const n = b.cross(c);
    volume += a.sub(center).dot(n);
    normals[i].add(n);
    normals[j].add(n);
    normals[k].add(n);
  }
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const i = y * stride + x,
        r = y * stride + ((x + 1) % stride);
      face(i, i + stride, r);
      face(r, i + stride, r + stride);
    }
  const sign = volume < 0 ? -1 : 1;
  return normals.map((n) => n.normalize().multiplyScalar(sign));
}

function weight(role: InkPatch['role'], x: number, y: number, z: number, t: number) {
  if (role === 'ear') return t < 0.42 ? 0.24 : 0.95;
  if (role === 'finger') return 0.47;
  if (role === 'skull' && z > 0.09 && Math.abs(x) < 0.043 && y > 1.008 && y < 1.087) return 0.28;
  if (role === 'hair') return t > 0.92 ? 0.18 : 0.86;
  return 1;
}
function grid(p: InkPatch, scale: number) {
  const { cols, rows, role } = p;
  // The face keeps its whole edge. A coarser one shows inside the profile.
  if (p.exact || role === 'skull' || role === 'ear') return { w: cols, h: rows };
  // Retain the long edges of narrow locks and the outline of the forehead.
  const around = role === 'gear' ? 1.5 : role === 'body' ? 1.33 : 1;
  const length = role === 'hair' ? 1.55 : role === 'body' ? 1.24 : 1;
  return {
    // Preserve the four extrema of a sleeve or a shoe.
    w: Math.min(
      cols,
      Math.max(
        4,
        role === 'body' ? 4 * Math.round((cols * around * scale) / 4) : Math.round(cols * around * scale),
      ),
    ),
    h: Math.min(rows, Math.max(2, Math.round(rows * length * scale))),
  };
}
export function makeShell(parts: T.BufferGeometry[], budget: number) {
  const sets = parts.flatMap((g) => (g.userData.patches as InkPatch[]).map((p) => ({ g, p })));
  function cost(scale: number) {
    return sets.reduce((n, { p }) => {
      const { w, h } = grid(p, scale);
      return n + 2 * w * h;
    }, 0);
  }
  if (cost(0) > budget) throw Error('Not enough triangles for the ink edges');
  let lo = 0,
    hi = 1;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    if (cost(mid) <= budget) lo = mid;
    else hi = mid;
  }
  const vertices: number[] = [],
    normals: number[] = [],
    ids: number[] = [],
    skin: number[] = [],
    weights: number[] = [],
    index: number[] = [];
  for (const { g, p } of sets) {
    const { w, h } = grid(p, lo);
    const { base, cols, rows, loop } = p;
    const columns = loop ? w : w + 1;
    const start = vertices.length / 3,
      all = oriented(g, p);
    const { position, skinIndex, skinWeight } = g.attributes;
    for (let j = 0; j <= h; j++)
      for (let i = 0; i < columns; i++) {
        const local = Math.round((j * rows) / h) * (loop ? cols : cols + 1) + Math.round((i * cols) / w);
        const key = local + base,
          x = position.getX(key),
          y = position.getY(key),
          z = position.getZ(key);
        vertices.push(x, y, z);
        normals.push(...all[local].toArray());
        weights.push(weight(p.role, x, y, z, j / h));
        for (let k = 0; k < 4; k++) {
          ids.push(skinIndex.getComponent(key, k));
          skin.push(skinWeight.getComponent(key, k));
        }
        if (j === h || i === w) continue;
        const k = start + j * columns + i,
          r = start + j * columns + ((i + 1) % columns);
        index.push(k, k + columns, r, r, k + columns, r + columns);
      }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(ids, 4));
  g.setAttribute('skinWeight', new T.Float32BufferAttribute(skin, 4));
  g.setAttribute('inkWidth', new T.Float32BufferAttribute(weights, 1));
  g.setIndex(index);
  return g;
}

// Use Fresnel's skinned outline convention, with a recessed two-sided
// silhouette so a lock can cross another without blackening its front.
export function inkMesh(body: T.SkinnedMesh, geometry: T.BufferGeometry) {
  const material = new T.MeshBasicNodeMaterial({ color: inkColor, side: T.DoubleSide });
  material.name = 'Mơ ink';
  material.vertexNode = Fn(() => {
    const view = modelViewMatrix.mul(vec4(positionLocal, 1));
    // Only the depth steps back. Moving the drawn place too would slide the whole line toward
    // the middle of the picture when she stands near its edge.
    const place = cameraProjectionMatrix.mul(view);
    const recess = geometry.hasAttribute('inkRecess') ? attribute('inkRecess', 'float') : 0.016;
    const behind = cameraProjectionMatrix.mul(view.sub(vec4(0, 0, recess, 0)));
    const clip = vec4(place.xy.div(place.w).mul(behind.w), behind.zw).toVar();
    const n = transformNormalToView(normalLocal);
    const yScale = cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y;
    const px = screenSize.y
      .mul(yScale)
      .mul(inkWidth * 0.5)
      .div(clip.w)
      .mul(attribute('inkWidth', 'float'))
      .max(1);
    const push = n.xy.add(1e-6).normalize().mul(px).mul(2).div(screenSize).mul(clip.w);
    return vec4(clip.x.add(push.x), clip.y.add(push.y), clip.z, clip.w);
  })();
  const mesh = new T.SkinnedMesh(geometry, material);
  mesh.name = 'Ink';
  mesh.bind(body.skeleton, body.bindMatrix);
  mesh.boundingSphere = body.boundingSphere!.clone();
  return mesh;
}
