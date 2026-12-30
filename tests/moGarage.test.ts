import { it, expect } from 'vitest';
import { HOUSE_DATA } from '../src/house/data';
import { asPiece, newBatch } from '../src/house/furniture';
import { pushOwnPiece } from '../src/house/pieces';

const cars = HOUSE_DATA.first.things.filter((t) => t.room === 'garage' && t.name.endsWith('car'));
it('keeps the two garage footprints and the wider collision space beside the sedan', () => {
  expect(cars.map((t) => [t.min, t.max, t.top, t.solid])).toEqual([
    [[3.44, 6.88], [5.46, 11.84], 1.77, undefined],
    [[0.96, 7.16], [2.72, 11.7], 1.47, { min: [0.8, 7.16], max: [2.9, 11.7] }],
  ]);
});
it.each(cars)('$name folds with its original piece in the ordinary house batch', (t) => {
  const b = newBatch(),
    glow = newBatch();
  asPiece(t.min, t.max, t.top, () => expect(pushOwnPiece(b, glow, t)).toBe(true));
  const tri = b.idx.length / 3;
  const xyz = [0, 1, 2].map((i) => b.pos.filter((_, j) => j % 3 === i));
  const dims = xyz.map((a) => Math.max(...a) - Math.min(...a));
  console.log(t.name, tri, ...dims.map((x) => x.toFixed(3)));
  expect(glow.idx).toHaveLength(0);
  expect(tri).toBeLessThanOrEqual(5000);
  expect(tri).toBeGreaterThan(0);
  expect([...b.pos, ...b.norm, ...b.col].every(Number.isFinite)).toBe(true);
  expect(b.idx.every((i) => i >= 0 && i < b.pos.length / 3)).toBe(true);
  expect(b.pieceTop.every((y) => y === t.top)).toBe(true);
  expect(Math.min(...xyz[1])).toBeCloseTo(0, 2);
  expect(dims[1]).toBeCloseTo(t.top, 2);
  expect(dims[2]).toBeCloseTo(t === cars[0] ? 4.94 : 4.54, 2);
  const bodyWidth = dims[0] - 0.31; // projecting mirrors on both sides
  expect(bodyWidth).toBeCloseTo(t === cars[0] ? 1.98 : 1.76, 2);
});
