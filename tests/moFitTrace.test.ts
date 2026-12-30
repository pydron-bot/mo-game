import { it, expect } from 'vitest';
import { face } from '../src/people/child/face';
import { cheeks, outline, student, aperture, scale, landmarks as l } from '../src/people/older/fit';
it.each([false, true])('measures the actual fitted vertices at the paper landmarks, close=%s', (close) => {
  const mesh = face(close, 'rest', student);
  const p = mesh.attributes.position,
    cols = mesh.userData.patches[0].cols;
  const rows = student.down.map((y, j) => {
    const points = Array.from({ length: cols }, (_, i) => j * cols + i);
    return [
      y,
      ...['getX', 'getZ'].map((axis) =>
        Math.max(...points.map((k) => (p[axis as 'getX' | 'getZ'](k) * 1000) / scale)),
      ),
    ];
  });
  function distances(points: number[][], axis: number) {
    return points.map(([x, y]) => {
      let i = rows.findIndex((row) => row[0] >= x);
      if (i < 1) i = rows.length - 1;
      const a = rows[i - 1],
        b = rows[i];
      return Math.abs(y - a[axis] - ((b[axis] - a[axis]) * (x - a[0])) / (b[0] - a[0]));
    });
  }
  const front = distances(cheeks, 1),
    side = distances(outline, 2);
  const feature: number[] = [];
  for (const [sign, angle, k, pupil, inner, outer] of [
    [-1, 0, 0, l.leftPupil, l.leftInner, l.leftOuter],
    [1, 0, 0, l.rightPupil, l.rightInner, l.rightOuter],
    [-1, Math.PI / 2, 1, l.sidePupil, l.sideInner, l.sideOuter],
  ] as const) {
    const a = aperture(sign, angle, k);
    feature.push(
      Math.hypot(a.x - pupil[0], a.y - pupil[1]),
      Math.hypot(a.x - sign * a.inner - inner[0], a.y + a.start - inner[1]),
      Math.hypot(a.x + sign * a.outer - outer[0], a.y + a.end - outer[1]),
    );
  }
  const mm = (a: number[]) => a.map((n) => n.toFixed(2)).join(', ');
  console.log('front', mm(front), 'profile', mm(side), 'pupils and corners', mm(feature));
  console.log('width', Math.max(...rows.map((row) => row[1])) * scale);
  expect(Math.max(...front, ...side)).toBeLessThanOrEqual(2);
  expect(Math.max(...feature)).toBeLessThanOrEqual(1.5);
  mesh.dispose();
});

import { profileCurve } from '../src/people/older/fit';
it('keeps a continuous slope through the lip and chin landmarks on the four-mm ruler', () => {
  const sample = profileCurve(outline);
  const h = 0.001;
  for (const [d, z] of outline.slice(11, -1)) {
    expect(Math.abs(sample(d) - z)).toBeLessThanOrEqual(1.51);
    const left = (sample(d) - sample(d - h)) / h;
    const right = (sample(d + h) - sample(d)) / h;
    expect(Math.abs(left - right)).toBeLessThan(0.004);
  }
});
