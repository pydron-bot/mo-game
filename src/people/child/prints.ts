import * as T from 'three/webgpu';
import type { Pattern } from './pattern';

// Small original drawings on the chest. Paint once in rest space so that
// the print bends with the sweater and needs no second mesh or decal pass.
export function print(g: Pattern, start: number, design: 'cat' | 'buffalo') {
  const end = g.vertexCount;
  for (let i = start; i < end; i++) {
    const x = g.points[3 * i],
      y = g.points[3 * i + 1],
      z = g.points[3 * i + 2];
    g.uv[2 * i] = z >= 0 ? 0.5 + x / 0.262 : Math.sign(x) * 0.44 + 0.5;
    g.uv[2 * i + 1] = z >= 0 ? 0.5 + (y - 0.801) / 0.26 : 0.1;
  }
  return { start, end, design };
}

export function paint(g: T.BufferGeometry, mark: ReturnType<typeof print>) {
  const size = 256;
  const data = new Uint8Array(size * size * 4).fill(255);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) if (i < mark.start || i >= mark.end) uv.setXY(i, 0, 0);
  const dark = 0x331a17,
    gold = 0xffc067;
  function dab(x: number, y: number, w: number, h: number, col: number) {
    for (let j = Math.max(1, Math.floor(128 + y - h)); j <= Math.min(254, 128 + y + h); j++) {
      for (let i = Math.max(1, Math.floor(128 + x - w)); i <= Math.min(254, 128 + x + w); i++) {
        if (((i - x - 128) / w) ** 2 + ((j - y - 128) / h) ** 2 > 1) continue;
        const k = 4 * (j * size + i);
        data[k] = col >> 16;
        data[k + 1] = (col >> 8) & 255;
        data[k + 2] = col & 255;
      }
    }
  }
  const trace = (curve: (t: number) => number[], r: number, c: number) => {
    for (let i = 0; i <= 90; i++) {
      const [x, y] = curve(i / 90);
      dab(x, y, r, r, c);
    }
  };
  if (mark.design === 'cat') {
    [0xe45649, 0xffad47, 0xffe597, 0x82d19b, 0x588abc].forEach((c, i) => {
      const r = 95 - i * 11;
      trace((t) => [r * Math.cos(t * Math.PI), r * Math.sin(t * Math.PI) - 9], 6, c);
    });
    dab(21, -36, 64, 43, dark);
    dab(21, -36, 60, 39, gold);
    trace((t) => [62 - 64 * t, -46 - 13 * Math.sin(t * Math.PI)], 13, dark);
    trace((t) => [62 - 64 * t, -46 - 13 * Math.sin(t * Math.PI)], 10, 0xe98c43);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 36; i++) {
        dab(-43 + s * (31 - i * 0.24), 5 - i, 2 + i * 0.42, 2, dark);
        dab(-43 + s * (31 - i * 0.24), 1 - i, 1 + i * 0.36, 2, gold);
      }
    }
    dab(-43, -41, 43, 34, dark);
    dab(-43, -41, 39, 30, gold);
    for (const s of [-1, 1]) trace((t) => [-43 + s * (8 + 15 * t), -37 - 4 * Math.sin(t * Math.PI)], 2, dark);
    dab(-43, -47, 4, 2, dark);
    for (let i = -1; i <= 1; i++) trace((t) => [-43 + 13 * i, -15 - 10 * t], 2, 0xbb632b);
  } else {
    const taupe = 0x96796b;
    for (const s of [-1, 1]) {
      const horn = (t: number) => [s * (41 + 48 * t - 16 * t * t), 27 + 50 * t * t];
      trace(horn, 14, dark);
      trace(horn, 10, 0xffe1a2);
      dab(60 * s, -1, 21, 12, dark);
      dab(60 * s, -1, 17, 8, taupe);
    }
    dab(0, -5, 59, 57, dark);
    dab(0, -5, 55, 53, taupe);
    dab(0, -32, 50, 28, dark);
    dab(0, -32, 47, 25, 0xc19784);
    for (const s of [-1, 1]) {
      dab(s * 24, 5, 6, 7, dark);
      dab(s * 13, -27, 3, 3, dark);
    }
    trace((t) => [32 * t - 16, -38 - 5 * Math.sin(t * Math.PI)], 2, dark);
  }
  // White texels retain the base cloth color. The print carries its own dye.
  const colors = g.attributes.color;
  const cloth = new T.Color().fromBufferAttribute(colors, mark.start);
  for (let i = mark.start; i < mark.end; i++) colors.setXYZ(i, 1, 1, 1);
  const dye = cloth.convertLinearToSRGB();
  for (let i = 0; i < data.length; i += 4)
    if (data[i] === 255 && data[i + 1] === 255 && data[i + 2] === 255) {
      data[i] = Math.round(dye.r * 255);
      data[i + 1] = Math.round(dye.g * 255);
      data[i + 2] = Math.round(dye.b * 255);
    }
  // The rest of the mesh reads a white gutter.
  for (let j = 0; j < 8; j++) data.fill(255, j * size * 4, j * size * 4 + 32);
  const texture = new T.DataTexture(data, size, size);
  texture.colorSpace = T.SRGBColorSpace;
  texture.magFilter = T.LinearFilter;
  texture.minFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
