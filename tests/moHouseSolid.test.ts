import { describe, expect, it } from 'vitest';
import * as T from 'three/webgpu';
import { HouseView } from '../src/house/renderer';
import { moveInHouse, nearestFreeSpot } from '../src/house/geometry';
import { HOUSE_DATA, type HouseFloorId } from '../src/house/data';

/** Cells of 5 cm in which something is drawn between her shins and her chin. */
function drawnCells(group: T.Object3D, floor: HouseFloorId): Set<string> {
  // She may brush the tips of the branches of a Christmas tree (`buildFloorDiscs`), and climbs the stairs.
  const { landing, upper, lower } = HOUSE_DATA.first.stairs;
  const skip = [...HOUSE_DATA[floor].trees.map((t) => t.at), ...[landing, upper, lower].map((s) => [(s.min[0] + s.max[0]) / 2, (s.min[1] + s.max[1]) / 2])];
  const cells = new Set<string>();
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), p = new T.Vector3();
  group.updateMatrixWorld(true);
  group.visible = true;
  group.traverseVisible((o) => {
    const m = o as T.Mesh;
    // Stairs are for walking on, and the family has its own test.
    if (!m.isMesh || m.name.includes('carpet')) return;
    const at = m.geometry.getAttribute('position'), index = m.geometry.index, piece = m.geometry.getAttribute('piece');
    const n = index ? index.count : at.count;
    const id = (i: number) => (index ? index.getX(i) : i);
    for (let i = 0; i + 2 < n; i += 3) {
      if (piece && skip.some(([x, z]) => Math.hypot(piece.getX(id(i)) - x, piece.getY(id(i)) - z) < 0.01)) continue;
      a.fromBufferAttribute(at, id(i)).applyMatrix4(m.matrixWorld);
      b.fromBufferAttribute(at, id(i + 1)).applyMatrix4(m.matrixWorld);
      c.fromBufferAttribute(at, id(i + 2)).applyMatrix4(m.matrixWorld);
      if (Math.max(a.y, b.y, c.y) < 0.2 || Math.min(a.y, b.y, c.y) > 1) continue;
      const parts = Math.min(80, Math.max(1, Math.ceil(Math.max(a.distanceTo(b), b.distanceTo(c), c.distanceTo(a)) / 0.05)));
      for (let u = 0; u <= parts; u++) for (let v = 0; v <= parts - u; v++) {
        p.copy(a).multiplyScalar(1 - (u + v) / parts).addScaledVector(b, u / parts).addScaledVector(c, v / parts);
        if (p.y >= 0.2 && p.y <= 1) cells.add(`${Math.floor(p.x / 0.05)},${Math.floor(p.z / 0.05)}`);
      }
    }
  });
  return cells;
}

describe('what she sees is what stops her', () => {
  const view = new HouseView();
  view.family.setDay(0);
  const start = { first: nearestFreeSpot(7.8, 8.6, 'first'), upper: nearestFreeSpot(8.6, 4.6, 'upper') };
  it.each(['first', 'upper'] as const)('draws nothing she could walk through on the %s floor', (floor) => {
    const drawn = drawnCells((view as unknown as Record<string, T.Object3D>)[floor === 'first' ? 'firstGroup' : 'upperGroup'], floor);
    expect(drawn.size).toBeGreaterThan(500);
    const step = 0.1, seen = new Set<string>(), open = [[start[floor].x, start[floor].z]], through = new Map<string, number>();
    while (open.length) {
      const [x, z] = open.pop()!;
      const key = `${Math.round(x / step)},${Math.round(z / step)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      let hit = 0;
      for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
        if (dx * dx + dz * dz <= 4 && drawn.has(`${Math.floor(x / 0.05) + dx},${Math.floor(z / 0.05) + dz}`)) hit++;
      }
      if (hit > 1) through.set(`${x.toFixed(1)},${z.toFixed(1)}`, hit);
      for (const [dx, dz] of [[step, 0], [-step, 0], [0, step], [0, -step]]) {
        const at = moveInHouse(x, z, dx, dz, floor);
        if (Math.hypot(at.x - x - dx, at.z - z - dz) < 0.02) open.push([at.x, at.z]);
      }
    }
    expect(seen.size).toBeGreaterThan(floor === 'first' ? 2000 : 1500);
    expect([...through.keys()]).toEqual([]);
  });
});
