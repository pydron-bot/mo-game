import * as T from 'three/webgpu';
import { aperture, landmarks as l, scale, student } from './fit';
import type { Expression } from './portrait';

// One projected drawing, rather than two translucent sets of pupils. Interpolate
// the control points of the strokes, then paint once at the new angle.
export function illustration(close: boolean, skull: T.BufferGeometry) {
  if (typeof document === 'undefined') return null;
  const page = document.createElement('canvas');
  const unit = close ? 3 : 2;
  page.width = 256 * unit;
  page.height = 220 * unit;
  const c = page.getContext('2d')!;
  const map = new T.CanvasTexture(page);
  map.colorSpace = T.SRGBColorSpace;
  const mix = T.MathUtils.lerp;
  const ink = '#321510';
  function disc(x: number, y: number, w: number, h: number, color: string) {
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, 2 * Math.PI);
    c.fillStyle = color;
    c.fill();
  }
  function wash(x: number, y: number, w: number, h: number, color: string) {
    c.save();
    c.translate(x, y);
    c.scale(w, h);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, color);
    g.addColorStop(1, color.slice(0, 7) + '00');
    c.fillStyle = g;
    c.fillRect(-1, -1, 2, 2);
    c.restore();
  }
  function fill(path: string, color: string) {
    c.fillStyle = color;
    c.fill(new Path2D(path));
  }
  function line(path: string, color: string, width: number) {
    c.strokeStyle = color;
    c.lineWidth = width;
    c.stroke(new Path2D(path));
  }
  // Project the actual ring vertices onto the same page as the paint.
  // A single stroke around their envelope stays continuous over the neck,
  // where the depth offset of a second shell would clip the line.
  const pos = skull.attributes.position;
  const cols = pos.count / student.down.length;
  function contour(angle: number) {
    const cs = (Math.cos(angle) * 1000) / scale,
      sn = (Math.sin(angle) * 1000) / scale;
    const edge = student.down.map((y, row) => {
      let left = Infinity,
        right = -Infinity;
      for (let k = row * cols; k < (row + 1) * cols; k++) {
        const x = pos.getX(k) * cs + pos.getZ(k) * sn;
        left = Math.min(left, x);
        right = Math.max(right, x);
      }
      return { y, left, right };
    });
    c.beginPath();
    for (const { y, left } of edge) c.lineTo(left, y);
    for (const { y, right } of edge.reverse()) c.lineTo(right, y);
    c.closePath();
    c.lineJoin = 'round';
    c.lineWidth = 4;
    c.strokeStyle = '#371c14';
    c.stroke();
  }
  let previous = '';
  function draw(angle: number, mood: Expression) {
    const key = Math.round(angle * 90) + mood;
    if (previous === key) return;
    previous = key;
    c.setTransform(unit, 0, 0, unit, 128 * unit, 0);
    c.lineCap = 'round';
    c.fillStyle = '#ffbd8e';
    c.fillRect(-128, 0, 256, 220);
    wash(0, 219, 85, 21, '#c563434d');
    const yaw = Math.abs(angle),
      sn = Math.sin(yaw),
      cs = Math.cos(yaw);
    const side = T.MathUtils.smoothstep(yaw, 0.48, Math.PI / 2);
    const laugh = mood === 'laughing',
      tired = mood === 'tired';
    c.save();
    if (angle < 0) c.scale(-1, 1);
    c.globalAlpha = 1 - T.MathUtils.smoothstep(yaw, 1.59, 1.99);
    for (const sign of [-1, 1]) {
      const far = sign > 0;
      const w = far ? 1 - T.MathUtils.smoothstep(yaw, 0.47, 1.07) : 1;
      if (w < 0.012) continue;
      const { x, y, outer, inner, start, end } = aperture(sign, yaw, side);
      wash(x + sign * 5, y + 22, 30, 23, '#fd785460');
      c.save();
      c.translate(x, y);
      c.scale(sign * w, 1);
      for (const [xx, yy, r] of [
        [-10, 19, 1.25],
        [1, 22, 1.15],
        [10, 16, 1.1],
        [16, 21, 0.8],
        [-4, 25, 0.8],
      ])
        disc(xx, yy, 0.68 * r, 0.68 * r, '#c76c468c');
      c.translate(0, tired ? 1 : 0);
      // Tapered brows, inside edge first.
      c.save();
      c.translate(0, laugh ? -3 : tired ? 3 : 0);
      c.rotate(tired ? 0.31 : 0);
      c.translate(5, 0);
      c.scale(1 - 0.29 * side, 1);
      fill('M-15 -33 Q-16 -42 -2 -42 Q18 -43 25 -30 Q12 -36 -7 -32 Q-15 -31 -15 -33', '#432119');
      c.restore();
      const high = mix(-17, -11, side);
      if (laugh) fill('M-14 3 Q1 -17 25 -2 Q7 -5 -14 7', ink);
      else {
        c.scale(1, tired ? 0.56 : 1);

        const lash =
          'M' +
          -inner +
          ' ' +
          start +
          ' Q-13 ' +
          high +
          ' 5 ' +
          (high + 3) +
          ' Q15 ' +
          (high + 4) +
          ' ' +
          outer +
          ' ' +
          end;
        const aperture = new Path2D(
          lash + ' C' + mix(17, 8, side) + ' 12 -7 15 ' + -inner + ' ' + (start + 1) + 'Z',
        );
        c.fillStyle = '#fff3df';
        c.fill(aperture);
        c.save();
        c.clip(aperture);
        const iris = 1 - 0.29 * side;
        disc(0, 0, 10.9 * iris, 12.4, '#34160e');
        disc(0.5, 3, 8.8 * iris, 9, '#774029');
        disc(0.3, -0.7, 8.4 * iris, 10.2, '#180d0a');
        disc(sign * 4, -4, 2.35, 2.6, '#fffffa');
        disc(-sign * 4, 5, 1, 1.1, '#ffca95');
        c.restore();
        fill(lash + ' l4 -2 l-5 5 Q3 ' + (high - 1) + ' ' + -inner + ' ' + (start + 1) + 'Z', ink);
        line(lash, ink, 2.3);
        if (side > 0.05) {
          c.save();
          c.globalAlpha *= side;
          fill('M-10 6 Q-12 -6 -8 -8 L-7 5Z', ink);
          c.restore();
        }
        line('M-14 -7 Q-6 -23 13 -16', '#ac5d3d', 1.15);
      }
      c.restore();
    }
    c.save();
    c.translate(mix(l.nose[0] + 72 * sn, 100, side), mix(l.nose[1], 144, side));
    c.globalAlpha *= 1 - side;
    c.scale(1 - 0.49 * side, 1);
    wash(0, 0, 14, 8, '#d9754eb0');
    fill('M-10 -1 Q-6 7 10 -2 Q7 8 -5 5 Q-9 4 -10 -1', '#ca6b44');
    wash(-2, -3, 8, 4, '#ffe5c1ed');
    c.restore();
    const center = (l.lipL[0] + l.lipR[0]) / 2;
    const half = (l.lipR[0] - l.lipL[0]) / 2;
    c.translate(
      mix(center + 64 * sn, l.sideLip[0] + 18, side) - 4 * Math.sin(2 * yaw),
      mix((l.lipL[1] + l.lipR[1]) / 2, l.sideLip[1], side),
    );
    c.scale((mix(half, 18, side) - 3 * Math.sin(2 * yaw)) / 24, 1);
    c.rotate(-0.08);
    wash(2, 8, 15, 5, '#d365477a');
    if (laugh) {
      fill('M-27 0 Q0 8 27 -3 Q22 41 -27 0', '#582327');
      fill('M-22 1 Q0 7 24 -2 L20 5 Q4 10 -15 6', '#ffebd6');
      fill('M-3 15 Q8 8 17 13 Q9 19 -3 15', '#f48178');
    } else {
      line(tired ? 'M-24 4 Q0 7 24 0' : 'M-24 0 Q-6 10 21 1 L24 0', '#702e20', 1.65);
      disc(24, 0, 1.15, 1.35, ink);
    }
    c.restore();
    contour(angle);
    map.needsUpdate = true;
  }
  draw(0, 'calm');
  return { draw, map };
}
