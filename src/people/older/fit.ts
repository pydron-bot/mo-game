// The original 1024 x 1536 sheet is the ruler. Measure the ink centre, not the
// soft shadow. Keep the source points so another artist can repeat the fit.
type Pair = [number, number];
export const referenceHeight = 220;
export const scale = 280 / referenceHeight; // the accepted full-figure study rig
const front = (x: number, y: number): Pair => [((x - 562) * 220) / 169, ((y - 860) * 220) / 169];
const side = (x: number, y: number): Pair => [((x - 298) * 220) / 55, ((y - 835) * 220) / 55];

// Down from crown, horizontal measurement. Left and right contribute equally.
export const cheeks = [
  [944, 515, 609],
  [956, 512, 612],
  [966, 512, 612],
  [977, 513, 611],
  [983, 514, 610],
  [992, 517, 607],
  [1001, 521, 603],
  [1007, 525, 599],
  [1013, 532, 593],
  [1019, 541, 586],
  [1024, 549, 577],
  [1027, 555, 571],
  [1029, 562, 562],
].map(([y, l, r]): Pair => [front(562, y)[1], ((r - l) * 110) / 169]);
export const outline = [
  [313, 847],
  [315.6, 850],
  [317, 854],
  [317.7, 857],
  [318, 860],
  [317.8, 863],
  [318.4, 865],
  [319.5, 866.5],
  [322.5, 869],
  [323.6, 870.5],
  [323.1, 872],
  [321, 874],
  [321.5, 876],
  [321.4, 877],
  [320.4, 878.5],
  [321, 880],
  [320, 881.6],
  [318.7, 883.5],
  [319, 885.5],
  [318, 887.5],
  [316, 889],
  [312, 890],
].map(([x, y]): Pair => side(x, y).reverse() as Pair);
export const jaw = [side(296, 881), side(301, 886), side(307, 889), side(312, 890)];
export const landmarks = {
  leftOuter: front(518, 958),
  leftInner: front(549, 966),
  leftPupil: front(538, 961),
  rightOuter: front(606, 955),
  rightInner: front(577, 964),
  rightPupil: front(586, 959),
  leftBrow: front(532, 932),
  rightBrow: front(588, 929),
  nose: front(565, 983),
  lipL: front(546, 998),
  lipR: front(583, 995),
  ear: front(616, 981),
  sideOuter: side(306, 866),
  sideInner: side(314, 863.5),
  sidePupil: side(311.5, 865),
  sideLip: side(313, 878),
  sideEar: side(292, 875),
};

// Linear regression of section radii on hat functions. Neighbouring observations
// share a knot. The tridiagonal normal matrix lets us refit in one short pass.
function fit(data: Pair[], keys: number[]) {
  const n = keys.length,
    b = keys.map(() => 0),
    d = keys.map(() => 0),
    e = keys.map(() => 0);
  function segment(y: number) {
    const right = keys.findIndex((h) => h >= y),
      j = right < 0 ? n - 2 : Math.max(0, right - 1);
    return { j, t: Math.max(0, Math.min(1, (y - keys[j]) / (keys[j + 1] - keys[j]))) };
  }
  for (const [y, r] of data) {
    const { j, t } = segment(y);
    b[j] += (1 - t) * r;
    b[j + 1] += t * r;
    d[j] += (1 - t) ** 2;
    d[j + 1] += t * t;
    e[j] += t * (1 - t);
  }
  for (let i = 1; i < n; i++) {
    const f = e[i - 1] / d[i - 1];
    d[i] -= f * e[i - 1];
    b[i] -= f * b[i - 1];
  }
  for (let i = n - 1; i >= 0; i--) b[i] = (b[i] - (b[i + 1] ?? 0) * e[i]) / d[i];
  return (y: number) => {
    const { j, t } = segment(y);
    return b[j] * (1 - t) + b[j + 1] * t;
  };
}
const radii = fit(
  cheeks,
  [0, 2, 4, 6, 7, 9, 10, 11, 12].map((i) => cheeks[i][0]),
);
// A pixel in the profile spans 4 mm. Relax the steps at the lip line
// within half a pixel, then interpolate with continuous tangents. Keep the
// nose tip and the rounded turn at the base of the chin pinned.
export function profileCurve(trace: Pair[]) {
  const knots = trace.map(([h, z], i): Pair => {
    if (h < 156 || h > 210) return [h, z];
    const [a, x] = trace[i - 1],
      [b, y] = trace[i + 1];
    const chord = x + ((y - x) * (h - a)) / (b - a);
    return [h, z + Math.max(-1.5, Math.min(1.5, 0.55 * (chord - z)))];
  });
  const slope = knots.map((_, i) => {
    const [a, x] = knots[Math.max(0, i - 1)],
      [b, y] = knots[Math.min(knots.length - 1, i + 1)];
    return (y - x) / (b - a);
  });
  return (h: number) => {
    const i = knots.findIndex(([d]) => d >= h);
    if (i <= 0) return knots[i === 0 ? 0 : knots.length - 1][1];
    const [a, x] = knots[i - 1],
      [b, y] = knots[i];
    const t = (h - a) / (b - a),
      u = 1 - t;
    return (
      x * u * u * (1 + 2 * t) + y * t * t * (1 + 2 * u) + (b - a) * u * t * (u * slope[i - 1] - t * slope[i])
    );
  };
}
const nose = profileCurve(outline);
const mean = (a: number, b: number) => (Math.abs(a) + Math.abs(b)) / 2;
const l = landmarks;
export const eyes = {
  center: mean(l.leftPupil[0], l.rightPupil[0]),
  width: mean(l.rightOuter[0] - l.rightInner[0], l.leftInner[0] - l.leftOuter[0]),
  inner: mean(l.leftInner[0], l.rightInner[0]),
  y: mean(l.leftPupil[1], l.rightPupil[1]),
  slope: (l.rightPupil[1] - l.leftPupil[1]) / (l.rightPupil[0] - l.leftPupil[0]),
};
// Morph the child's sections in their own coordinates. In particular, don't
// squeeze all of the features toward the chin when the cheeks narrow.
export const student = {
  age: 20 as const,
  // Reuse the child's crown and temples above the visible trace.
  shape(
    y: number,
    x: number,
    z: number,
    childWidth: number,
    childFront: number,
    childCenter: number,
    offset: number,
    tip: number,
  ): [number, number, number] {
    const down = (220 * (1247 - y)) / 262;
    const mix = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t));
    const radius =
      mix(childWidth * 0.66, radii(down), (down - 70) / 40) *
      (down > 218 ? Math.sqrt(2 / Math.max(0.01, 220 - down)) : 1);
    const frontZ = mix(childFront * 0.54, nose(down), (down - 10) / 38);
    const rear = mix(-4, jaw[0][0], (down - 145) / 39);
    // Round the underside toward the chin along a quarter ellipse. At
    // three quarters the near cheek stays broad below the mouth.
    const arc = mix(0, 1, (down - 184) / 36);
    const sideZ = down < 184 ? rear : jaw[3][0] - (jaw[3][0] - jaw[0][0]) * Math.sqrt(1 - arc * arc);
    // Move the child's nose and lips to the fitted heights while keeping
    // the cheeks smooth. Scaling the full section would also emboss the
    // nose and lips across the cheeks when viewed from three quarters.
    const t = (z - childCenter - offset) / Math.max(0.001, childFront - childCenter - tip);
    const plane = mix(80, 77, (down - 112) / 72);
    const strength = mix(0, 1, (down - 100) / 14) * mix(1, 0, (down - 181) / 19);
    const prominence = strength * (frontZ - plane);
    const ridge = Math.exp(-((x / (down < 161 ? 21 : 28)) ** 2));
    const fullness = mix(0, 1, (down - 85) / 28) * mix(1, 0, (down - 210) / 10);
    const base = mix(
      sideZ,
      frontZ - prominence,
      t + fullness * (0.43 + 0.52 * mix(0, 1, (down - 145) / 42)) * t * (1 - t),
    );

    const back = mix(0.77, 0, (down - 180) / 40);
    const depth = t > 0 ? base + prominence * ridge : sideZ + (z - childCenter) * back;
    return [((x * radius) / Math.max(0.001, childWidth)) * scale, 1600 - down * scale, depth * scale];
  },
  down: [
    0, 22, 48, 60, 76, 98, 109, 120, 124, 131, 136, 140, 142, 144, 149, 156, 160, 164, 168, 172, 176, 180,
    184, 188, 191, 194, 198, 202, 206, 210, 213, 216, 218, 219.5, 220,
  ],
};

// Fit a shared aperture to the two eyes after removing the slight tilt in
// the front portrait. The profile has its own lash corners and pupil.
const outer = mean(l.leftOuter[0], l.rightOuter[0]);
const innerY = mean(l.leftInner[1], l.rightInner[1]) - eyes.y;
const outerY = mean(l.leftOuter[1], l.rightOuter[1]) - eyes.y;
export function aperture(sign: number, angle: number, side: number) {
  const mix = (a: number, b: number) => a + (b - a) * side;
  // Register the near eye against the small three-quarter portrait too.
  // Its pupils sit near x=198 and 211, with the ear at x=180.
  const oblique = (sign > 0 ? 210 : 198) - 196.5;
  const projection = (a: number, k: number) =>
    sign * eyes.center * Math.cos(a) * (1 - k) + 62 * Math.sin(a) * (1 - k) + l.sidePupil[0] * k;
  const u = (0.71 - 0.48) / (Math.PI / 2 - 0.48);
  const delta = (oblique * 220) / 56 - projection(0.71, u * u * (3 - 2 * u));
  const x = projection(angle, side) + (delta * Math.sin(2 * angle)) / Math.sin(1.42);
  const y = mix(eyes.y + sign * eyes.center * eyes.slope, l.sidePupil[1]);
  return {
    x,
    y,
    inner: mix(eyes.center - eyes.inner, l.sideInner[0] - l.sidePupil[0]),
    outer: mix(outer - eyes.center, l.sidePupil[0] - l.sideOuter[0]),
    start: mix(innerY, l.sideInner[1] - l.sidePupil[1]),
    end: mix(outerY, l.sideOuter[1] - l.sidePupil[1]),
  };
}
