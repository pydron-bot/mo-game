/**
 * Procedural Vietnamese lacquer (sơn mài) canvas textures — zero external files, zero game imports.
 * Ready to graduate directly into `src/` as reusable engine material textures.
 */
import * as T from 'three/webgpu';

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Velvety black-umber lacquer sky with warm amber moon glow, fine beaten gold & eggshell dust,
 * and faint distant tree/hill mist silhouettes along the horizon so there is never a flat sky wall.
 */
export function createSkyTexture(): T.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rnd = makeRng(20551);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0.0, '#070403');
  grad.addColorStop(0.45, '#110a06');
  grad.addColorStop(0.76, '#1e130b');
  grad.addColorStop(0.92, '#2a1c11');
  grad.addColorStop(1.0, '#18140d');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Subtle lacquer tortoiseshell warmth blotches
  for (let i = 0; i < 48; i++) {
    const cx = rnd() * w;
    const cy = rnd() * h * 0.85;
    const r = 60 + rnd() * 170;
    const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, r);
    g.addColorStop(0, rnd() > 0.45 ? 'rgba(72,40,18,0.16)' : 'rgba(5,3,2,0.20)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft warm amber-ivory atmospheric halo behind the moon (right of center, matching stage-a.jpg)
  const moonX = w * 0.61;
  const moonY = h * 0.28;
  const halo = ctx.createRadialGradient(moonX, moonY, 18, moonX, moonY, 240);
  halo.addColorStop(0.0, 'rgba(232,208,154,0.26)');
  halo.addColorStop(0.28, 'rgba(156,126,76,0.13)');
  halo.addColorStop(0.65, 'rgba(78,56,30,0.05)');
  halo.addColorStop(1.0, 'rgba(0,0,0,0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 240, 0, Math.PI * 2);
  ctx.fill();

  // Subtle fine crushed eggshell & beaten gold-leaf lacquer dust (thinned near the moon halo)
  for (let i = 0; i < 1200; i++) {
    const fx = rnd() * w;
    const fy = rnd() * h * 0.78;
    const md = Math.hypot(fx - moonX, fy - moonY);
    if (md < 120 && rnd() < 0.85) continue;
    const isGold = rnd() > 0.42;
    const a = (0.05 + rnd() * 0.14) * Math.min(1, md / 100);
    ctx.fillStyle = isGold ? `rgba(218,176,84,${a.toFixed(3)})` : `rgba(232,222,194,${(a * 0.8).toFixed(3)})`;
    const sz = 0.8 + rnd() * 1.3;
    ctx.beginPath();
    ctx.arc(fx, fy, sz * 0.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Faint layered distant village treeline & misty ridges (removes bare horizon stripe!)
  ctx.fillStyle = 'rgba(26,22,15,0.72)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 16) {
    const ridge = Math.sin(x * 0.008) * 18 + Math.sin(x * 0.023 + 1.4) * 12 + Math.cos(x * 0.061) * 6;
    ctx.lineTo(x, h * 0.73 + ridge);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Closer dark olive-umber bush silhouettes along horizon
  ctx.fillStyle = 'rgba(22,20,13,0.92)';
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += 10) {
    const bush = Math.abs(Math.sin(x * 0.017 + 0.5)) * 22 + Math.sin(x * 0.052) * 8 + (rnd() - 0.5) * 4;
    ctx.lineTo(x, h * 0.84 - bush * 0.65);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();

  // Soft low moonlit mist veil hanging above the distant shoreline
  const mist = ctx.createLinearGradient(0, h * 0.66, 0, h * 0.98);
  mist.addColorStop(0.0, 'rgba(72,78,66,0)');
  mist.addColorStop(0.55, 'rgba(84,88,74,0.14)');
  mist.addColorStop(0.85, 'rgba(62,66,52,0.18)');
  mist.addColorStop(1.0, 'rgba(24,24,18,0)');
  ctx.fillStyle = mist;
  ctx.fillRect(0, h * 0.66, w, h * 0.32);

  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/** Crushed eggshell (cẩn trứng) craquelure for moon & pale weathered church limestone. */
export function createEggshellTexture(): T.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const img = ctx.createImageData(size, size);
  const rnd = makeRng(20511);
  const count = 190;
  const pts: Array<[number, number, number]> = [];
  for (let i = 0; i < count; i++) pts.push([rnd() * size, rnd() * size, 0.91 + rnd() * 0.09]);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let d1 = 1e9;
      let d2 = 1e9;
      let shade = 1;
      for (let i = 0; i < count; i++) {
        let dx = Math.abs(x - pts[i][0]);
        let dy = Math.abs(y - pts[i][1]);
        if (dx > size * 0.5) dx = size - dx;
        if (dy > size * 0.5) dy = size - dy;
        const d = dx * dx + dy * dy;
        if (d < d1) {
          d2 = d1;
          d1 = d;
          shade = pts[i][2];
        } else if (d < d2) {
          d2 = d;
        }
      }
      const edge = Math.sqrt(d2) - Math.sqrt(d1);
      const crack = edge < 0.72 ? 0.54 : edge < 1.35 ? 0.88 : 1.0;
      const o = (y * size + x) * 4;
      img.data[o] = Math.round(240 * shade * crack);
      img.data[o + 1] = Math.round(230 * shade * crack);
      img.data[o + 2] = Math.round(204 * shade * crack);
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const tex = new T.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/** Organic beaten gold leaf (dát vàng) used for the gold-first rubbed-in arrival. */
export function createGoldLeafTexture(): T.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rnd = makeRng(20522);
  ctx.fillStyle = '#c89b3c';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 90; i++) {
    const cx = rnd() * size;
    const cy = rnd() * size;
    const rad = 22 + rnd() * 54;
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, rad);
    g.addColorStop(0, rnd() > 0.45 ? 'rgba(244,212,126,0.24)' : 'rgba(138,94,30,0.22)');
    g.addColorStop(1, 'rgba(200,155,58,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 420; i++) {
    ctx.fillStyle = rnd() > 0.42 ? 'rgba(28,18,9,0.20)' : 'rgba(255,235,172,0.18)';
    ctx.fillRect(rnd() * size, rnd() * size, 2 + rnd() * 14, 1 + rnd() * 1.4);
  }
  const tex = new T.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/** 2,600 fine horizontal warm ivory-gold strokes — dense under moon, delicate across the pond. */
export function createMoonPathTexture(): T.CanvasTexture {
  const w = 512;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);
  const rnd = makeRng(20566);
  for (let i = 0; i < 2600; i++) {
    const v = Math.pow(rnd(), 1.25);
    const spread = 0.06 + (1 - v) * 0.04 + v * 0.16;
    const u = 0.5 + ((rnd() + rnd() + rnd()) / 3 - 0.5) * 2.2 * spread;
    const px = u * w;
    const py = v * h;
    const len = (3.0 + rnd() * 14.0) * (0.55 + (1 - v) * 0.65);
    const thick = 0.6 + rnd() * (v < 0.35 ? 1.25 : 0.72);
    const alpha = (0.14 + rnd() * 0.48) * (1.0 - v * 0.55);
    ctx.fillStyle = rnd() > 0.30
      ? `rgba(242,232,202,${alpha.toFixed(3)})`
      : `rgba(218,198,148,${alpha.toFixed(3)})`;
    ctx.fillRect(px - len * 0.5, py - thick * 0.5, len, thick);
  }
  const tex = new T.CanvasTexture(canvas);
  tex.wrapS = T.ClampToEdgeWrapping;
  tex.wrapT = T.ClampToEdgeWrapping;
  tex.colorSpace = T.SRGBColorSpace;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  return tex;
}

/** Graceful tapered Vietnamese lacquer cloud ribbon filled with delicate eggshell craquelure. */
export function createCloudTexture(): T.CanvasTexture {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rnd = makeRng(20544);
  ctx.clearRect(0, 0, w, h);

  // Sculpted billowing asymmetric lacquer clouds inspired by stage-a.jpg
  const lobes: Array<[number, number, number, number]> = [
    [54, 88, 52, 13],
    [122, 68, 72, 26],
    [206, 52, 82, 34],
    [298, 58, 76, 30],
    [382, 74, 66, 20],
    [448, 88, 46, 12],
    [238, 88, 162, 15],
    [152, 42, 48, 22],
    [264, 36, 56, 24],
    [348, 54, 42, 18],
  ];
  const g = ctx.createLinearGradient(0, 14, 0, 102);
  g.addColorStop(0.0, '#e5d9bc');
  g.addColorStop(0.62, '#c8bba0');
  g.addColorStop(1.0, '#968b72');
  ctx.fillStyle = g;
  for (const [x, y, rx, ry] of lobes) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distinct dark eggshell craquelure cracks across the cloud body (stage-a.jpg!)
  ctx.globalCompositeOperation = 'source-atop';
  ctx.strokeStyle = 'rgba(26,17,11,0.56)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 230; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (rnd() - 0.5) * 32, y + (rnd() - 0.5) * 20);
    ctx.stroke();
  }
  // Subtle warm gold dust flecks near the underside edge
  for (let i = 0; i < 65; i++) {
    ctx.fillStyle = `rgba(214,174,90,${(0.14 + rnd() * 0.2).toFixed(3)})`;
    ctx.fillRect(rnd() * w, 62 + rnd() * 34, 3 + rnd() * 8, 1.5);
  }

  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/**
 * 1024×512 painted Vietnamese lacquer foliage atlas (`stage-a.jpg` style):
 *   - Top-left  (u: 0.0..0.5, v: 0.5..1.0): airy golden-olive & pale eggshell bough foliage with dark veins.
 *   - Top-right (u: 0.5..1.0, v: 0.5..1.0): lush mossy shoreline bush/shrub cluster for bank & islet framing.
 *   - Bot-left  (u: 0.0..0.5, v: 0.0..0.5): broad curving Vietnamese banana fronds flanking the pavilion.
 *   - Bot-right (u: 0.5..1.0, v: 0.0..0.5): slender swaying shoreline reeds & water grass tufts.
 */
export function createFoliageAtlasTexture(): T.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);
  const rnd = makeRng(20599);

  const drawLeaf = (cx: number, cy: number, len: number, wid: number, ang: number, col: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.moveTo(-len * 0.5, 0);
    ctx.quadraticCurveTo(0, -wid, len * 0.58, 0);
    ctx.quadraticCurveTo(0, wid, -len * 0.5, 0);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = '#140e09';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-len * 0.42, 0);
    ctx.lineTo(len * 0.42, 0);
    ctx.strokeStyle = 'rgba(20,14,10,0.48)';
    ctx.lineWidth = 1.0;
    ctx.stroke();
    ctx.restore();
  };

  // ---- Top-left quadrant (canvas y: 0..256, x: 0..512): Airy golden-olive & eggshell canopy spray ----
  const drawLimb = (x0: number, y0: number, cx: number, cy: number, x1: number, y1: number, r0: number, r1: number) => {
    for (let t = 0; t <= 1; t += 0.08) {
      const a = 1 - t;
      const px = a * a * x0 + 2 * a * t * cx + t * t * x1;
      const py = a * a * y0 + 2 * a * t * cy + t * t * y1;
      const r = r0 + (r1 - r0) * t;
      ctx.fillStyle = '#20160f';
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(156,128,84,0.22)';
    ctx.lineWidth = Math.max(1, r1 * 0.7);
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy - 2, x1, y1);
    ctx.stroke();
  };

  drawLimb(256, 248, 246, 194, 256, 146, 9, 6);
  drawLimb(250, 192, 174, 168, 92, 118, 6, 2.5);
  drawLimb(176, 162, 148, 120, 116, 74, 4, 2);
  drawLimb(252, 158, 232, 110, 226, 56, 5, 2);
  drawLimb(258, 182, 342, 152, 424, 108, 6, 2.5);
  drawLimb(338, 148, 360, 106, 384, 62, 4, 2);
  drawLimb(260, 146, 302, 106, 326, 72, 3.8, 2);

  const canopyClusters: Array<[number, number, number, number, number]> = [
    [92, 118, 66, 38, 18],
    [136, 72, 58, 34, 15],
    [224, 54, 68, 36, 18],
    [328, 70, 58, 32, 15],
    [416, 108, 70, 38, 18],
    [184, 118, 48, 28, 12],
    [308, 124, 50, 30, 12],
  ];
  const darkCanopy = ['#303628', '#3c402c', '#46412d', '#343728'];
  const midCanopy = ['#5e6547', '#716e50', '#817752', '#646648'];
  const litCanopy = ['#aca48b', '#c2b698', '#bba571', '#9a9477'];

  for (const [cx, cy, rx, ry, count] of canopyClusters) {
    for (let i = 0; i < count; i++) {
      const a = rnd() * Math.PI * 2;
      const d = 0.2 + rnd() * 0.85;
      const lx = cx + Math.cos(a) * rx * d;
      const ly = Math.min(224, Math.max(18, cy + Math.sin(a) * ry * d));
      drawLeaf(lx, ly, 26 + rnd() * 16, 10 + rnd() * 5, a + (rnd() - 0.5) * 0.65, darkCanopy[Math.floor(rnd() * darkCanopy.length)]);
    }
  }
  for (const [cx, cy, rx, ry, count] of canopyClusters) {
    for (let i = 0; i < count; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.pow(rnd(), 0.72) * 0.92;
      const lx = cx + Math.cos(a) * rx * d;
      const ly = Math.min(214, Math.max(16, cy + Math.sin(a) * ry * d));
      const lit = ly < cy + 2 && rnd() > 0.34;
      const col = lit ? litCanopy[Math.floor(rnd() * litCanopy.length)] : midCanopy[Math.floor(rnd() * midCanopy.length)];
      drawLeaf(lx, ly, 23 + rnd() * 15, 9 + rnd() * 5, a + (rnd() - 0.5) * 0.9, col);
    }
  }

  // ---- Top-right quadrant (canvas y: 0..256, x: 512..1024): Lush mossy shoreline bushes ----
  const bushCenters: Array<[number, number, number, number, number]> = [
    [618, 178, 86, 62, 26],
    [768, 148, 106, 78, 34],
    [912, 182, 82, 58, 24],
    [712, 206, 94, 48, 20],
    [844, 208, 88, 46, 20],
  ];
  const bushDark = ['#1d2117', '#25291c', '#2c2f20', '#202218'];
  const bushMid = ['#3c432d', '#494e33', '#555436', '#3d3f2a'];
  const bushLit = ['#727452', '#8c835a', '#9c9272'];
  for (const [cx, cy, rx, ry, count] of bushCenters) {
    for (let i = 0; i < count; i++) {
      const a = rnd() * Math.PI * 2;
      const d = Math.pow(rnd(), 0.72);
      const lx = Math.max(528, Math.min(1008, cx + Math.cos(a) * rx * d));
      const ly = Math.max(24, Math.min(246, cy + Math.sin(a) * ry * d));
      const col = ly < cy - ry * 0.35 && rnd() > 0.45
        ? bushLit[Math.floor(rnd() * bushLit.length)]
        : ly < cy + 8 && rnd() > 0.4
          ? bushMid[Math.floor(rnd() * bushMid.length)]
          : bushDark[Math.floor(rnd() * bushDark.length)];
      drawLeaf(lx, ly, 24 + rnd() * 14, 10 + rnd() * 5, a + (rnd() - 0.5) * 0.7, col);
    }
  }

  // ---- Bottom-left quadrant (canvas y: 256..512, x: 0..512): Broad arching Vietnamese banana fronds ----
  // Central dark fibrous banana stem
  ctx.fillStyle = '#2d2d1a';
  ctx.fillRect(244, 376, 24, 130);
  ctx.strokeStyle = '#120d08';
  ctx.lineWidth = 2;
  ctx.strokeRect(244, 376, 24, 130);

  const fronds: Array<[number, number, number, number, number, string, string]> = [
    [256, 486, 36, 344, 38, '#4a5232', '#646c43'],
    [256, 480, 96, 286, 42, '#5a613b', '#767a4b'],
    [256, 472, 184, 268, 38, '#656c42', '#898856'],
    [256, 472, 326, 270, 38, '#656c42', '#898856'],
    [256, 480, 418, 294, 42, '#5a613b', '#767a4b'],
    [256, 486, 476, 356, 38, '#4a5232', '#646c43'],
    [256, 464, 256, 266, 30, '#727549', '#999262'],
  ];
  for (const [sx, sy, ex, ey, halfW, cBase, cTip] of fronds) {
    const mx = (sx + ex) * 0.5 + (ex - sx) * 0.08;
    const my = (sy + ey) * 0.5 - 56;
    const ang = Math.atan2(ey - my, ex - mx);
    const nx = -Math.sin(ang);
    const ny = Math.cos(ang);
    const fg = ctx.createLinearGradient(sx, sy, ex, ey);
    fg.addColorStop(0.0, cBase);
    fg.addColorStop(1.0, cTip);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(mx + nx * halfW, my + ny * halfW, ex, ey);
    ctx.quadraticCurveTo(mx - nx * halfW, my - ny * halfW, sx, sy);
    ctx.fillStyle = fg;
    ctx.fill();
    ctx.strokeStyle = '#120d08';
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // Ribbed parallel banana leaf veins + slight natural wind notches
    ctx.strokeStyle = 'rgba(22,20,10,0.42)';
    ctx.lineWidth = 1.0;
    for (let t = 0.2; t <= 0.88; t += 0.085) {
      const a = 1 - t;
      const vx = a * a * sx + 2 * a * t * mx + t * t * ex;
      const vy = a * a * sy + 2 * a * t * my + t * t * ey;
      const vw = halfW * Math.sin(t * Math.PI) * 0.92;
      ctx.beginPath();
      ctx.moveTo(vx - nx * vw, vy - ny * vw);
      ctx.lineTo(vx + nx * vw, vy + ny * vw);
      ctx.stroke();
    }
    // Crisp central midrib
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(mx, my, ex, ey);
    ctx.strokeStyle = '#242514';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  // ---- Bottom-right quadrant (canvas y: 256..512, x: 512..1024): Graceful shoreline reeds & grass blades ----
  for (let i = 0; i < 36; i++) {
    const bx = 544 + rnd() * 448;
    const by = 504;
    const lean = (rnd() - 0.5) * 115;
    const tipY = 278 + rnd() * 145;
    const half = 4.5 + rnd() * 4.5;
    const col = rnd() > 0.72 ? '#8f8860' : rnd() > 0.35 ? '#5c6440' : '#3a4229';
    ctx.beginPath();
    ctx.moveTo(bx - half, by);
    ctx.quadraticCurveTo(bx + lean * 0.35 - half * 0.5, (by + tipY) * 0.5, bx + lean, tipY);
    ctx.quadraticCurveTo(bx + lean * 0.35 + half * 0.5, (by + tipY) * 0.5, bx + half, by);
    ctx.closePath();
    ctx.fillStyle = col;
    ctx.fill();
    ctx.strokeStyle = '#120e09';
    ctx.lineWidth = 1.25;
    ctx.stroke();
  }

  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/** Rich dark stone pond curb with mortar joints, crushed eggshell flecks & warm gold-leaf glints. */
export function createDarkCurbTexture(): T.CanvasTexture {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rnd = makeRng(20588);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0.0, '#4f4030');
  g.addColorStop(0.45, '#3b2f24');
  g.addColorStop(1.0, '#221a14');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 650; i++) {
    const r = rnd();
    ctx.fillStyle = r > 0.58
      ? `rgba(226,214,184,${0.22 + rnd() * 0.34})`
      : r > 0.34
        ? `rgba(212,168,78,${0.20 + rnd() * 0.30})`
        : `rgba(18,12,8,${0.30 + rnd() * 0.32})`;
    ctx.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 11, 1 + rnd() * 4.5);
  }
  ctx.strokeStyle = 'rgba(14,10,7,0.68)';
  ctx.lineWidth = 2.5;
  for (let x = 64; x < w; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (rnd() - 0.5) * 4, h);
    ctx.stroke();
  }
  const tex = new T.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(8, 1);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/** Olive split-bamboo screen slats for the thủy đình water puppet pavilion. */
export function createPavilionBambooTexture(): T.CanvasTexture {
  const s = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  const rnd = makeRng(20591);
  ctx.fillStyle = '#535832';
  ctx.fillRect(0, 0, s, s);
  const slats = 26;
  const sh = s / slats;
  for (let i = 0; i < slats; i++) {
    const t = 0.88 + rnd() * 0.24;
    const g = ctx.createLinearGradient(0, i * sh, 0, (i + 1) * sh);
    g.addColorStop(0.0, `rgb(${Math.round(142 * t)},${Math.round(144 * t)},${Math.round(88 * t)})`);
    g.addColorStop(0.75, `rgb(${Math.round(98 * t)},${Math.round(102 * t)},${Math.round(60 * t)})`);
    g.addColorStop(1.0, '#1e2012');
    ctx.fillStyle = g;
    ctx.fillRect(0, i * sh, s, sh - 0.9);
  }
  // Vertical woven cord bindings
  ctx.fillStyle = 'rgba(24,18,10,0.62)';
  for (const cx of [36, 98, 158, 220]) ctx.fillRect(cx - 1.5, 0, 3, s);
  // Crisp soft shadow cast by the overhanging eaves
  const topShadow = ctx.createLinearGradient(0, 0, 0, s * 0.34);
  topShadow.addColorStop(0, 'rgba(8,6,4,0.62)');
  topShadow.addColorStop(1, 'rgba(8,6,4,0)');
  ctx.fillStyle = topShadow;
  ctx.fillRect(0, 0, s, s * 0.34);
  // Gentle soft oil-lamp glow leaking from within the puppet house (restrained, matching stage-a.jpg!)
  const inner = ctx.createRadialGradient(s * 0.5, s * 0.62, s * 0.05, s * 0.5, s * 0.58, s * 0.52);
  inner.addColorStop(0.0, 'rgba(248,196,102,0.34)');
  inner.addColorStop(0.55, 'rgba(218,142,58,0.16)');
  inner.addColorStop(1.0, 'rgba(180,98,28,0)');
  ctx.fillStyle = inner;
  ctx.fillRect(0, 0, s, s);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/** Traditional Vietnamese terracotta clay tile courses (ngói mũi hài) for pavilion & church roofs. */
export function createRoofTileTexture(): T.CanvasTexture {
  const s = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  const rnd = makeRng(20533);
  ctx.fillStyle = '#2d120b';
  ctx.fillRect(0, 0, s, s);
  const rows = 9;
  const cols = 12;
  const rh = s / rows;
  const cw = s / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * cw * 0.5;
    for (let c = -1; c <= cols; c++) {
      const t = 0.80 + rnd() * 0.32;
      const x = c * cw + off;
      const y = r * rh;
      const tg = ctx.createLinearGradient(x, y, x, y + rh);
      tg.addColorStop(0.0, `rgb(${Math.round(138 * t)},${Math.round(52 * t)},${Math.round(32 * t)})`);
      tg.addColorStop(0.65, `rgb(${Math.round(176 * t)},${Math.round(74 * t)},${Math.round(44 * t)})`);
      tg.addColorStop(1.0, `rgb(${Math.round(112 * t)},${Math.round(42 * t)},${Math.round(26 * t)})`);
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.roundRect(x + 1, y + 1, cw - 2, rh - 1.5, [2, 2, 7, 7]);
      ctx.fill();
      ctx.strokeStyle = 'rgba(20,8,5,0.68)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.fillStyle = 'rgba(238,196,126,0.16)';
      ctx.fillRect(x + 3, y + rh - 3.5, cw - 6, 1.5);
    }
  }
  const tex = new T.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.repeat.set(3, 1.5);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/** Vertically flipped lacquer reflection atlas (left = pavilion, right = church). */
export function createReflectionTexture(): T.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  // Left half: thủy đình reflection (bamboo bays + 4 red pillars + terracotta tiled roof overhang)
  const gPav = ctx.createLinearGradient(0, 0, 0, h * 0.65);
  gPav.addColorStop(0.0, 'rgba(136,134,80,0.68)');
  gPav.addColorStop(0.70, 'rgba(116,112,68,0.44)');
  gPav.addColorStop(1.0, 'rgba(154,68,42,0.38)');
  ctx.fillStyle = gPav;
  ctx.fillRect(26, 0, 204, 118);
  // Dark slat reflection strokes
  ctx.fillStyle = 'rgba(24,22,12,0.28)';
  for (let sy = 8; sy < 118; sy += 9) ctx.fillRect(26, sy, 204, 2);
  // 4 crisp vermilion pillars
  ctx.fillStyle = 'rgba(176,62,38,0.72)';
  for (const px of [24, 92, 160, 224]) ctx.fillRect(px, 0, 10, 126);
  // Red tiled roof band
  ctx.fillStyle = 'rgba(162,60,36,0.56)';
  ctx.fillRect(10, 118, 236, 54);
  ctx.fillStyle = 'rgba(222,172,94,0.18)';
  ctx.fillRect(10, 118, 236, 4);

  // Right half: Phát Diệm church & bell tower reflection
  ctx.fillStyle = 'rgba(218,210,188,0.52)';
  ctx.beginPath();
  ctx.moveTo(282, 0); ctx.lineTo(392, 0); ctx.lineTo(392, 74); ctx.lineTo(337, 124); ctx.lineTo(282, 74);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(20,14,10,0.52)';
  ctx.fillRect(326, 0, 22, 46);
  ctx.beginPath(); ctx.arc(337, 74, 8, 0, Math.PI * 2); ctx.fill();
  // Tall bell tower + belfry + cross
  ctx.fillStyle = 'rgba(220,212,192,0.56)';
  ctx.fillRect(408, 0, 42, 186);
  ctx.fillStyle = 'rgba(20,14,10,0.54)';
  ctx.fillRect(419, 116, 20, 34);
  ctx.fillStyle = 'rgba(224,216,194,0.48)';
  ctx.fillRect(426, 186, 6, 38);
  ctx.fillRect(415, 202, 28, 6);

  ctx.globalCompositeOperation = 'destination-in';
  const fade = ctx.createLinearGradient(0, 0, 0, h);
  fade.addColorStop(0.0, 'rgba(255,255,255,0.92)');
  fade.addColorStop(0.55, 'rgba(255,255,255,0.50)');
  fade.addColorStop(1.0, 'rgba(255,255,255,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, w, h);

  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/** Soft mossy dark riverbank / islet ground fading smoothly into wet olive shore moss (no harsh stripe!). */
export function createShoreBankTexture(): T.CanvasTexture {
  const w = 512;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const rnd = makeRng(20911);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0.0, '#12100b');
  g.addColorStop(0.30, '#222116');
  g.addColorStop(0.58, '#383223'); // soft trodden earthy path
  g.addColorStop(0.84, '#242a1b'); // mossy grass edge blending into pond
  g.addColorStop(1.0, '#141911');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 820; i++) {
    const x = rnd() * w;
    const y = rnd() * h;
    const isGrass = y > h * 0.62 || y < h * 0.36;
    ctx.fillStyle = isGrass
      ? (rnd() > 0.45 ? 'rgba(92,102,60,0.34)' : 'rgba(54,60,36,0.40)')
      : (rnd() > 0.5 ? 'rgba(138,120,86,0.22)' : 'rgba(26,20,14,0.30)');
    ctx.fillRect(x, y, 2 + rnd() * 14, 1 + rnd() * 2.5);
  }
  for (let i = 0; i < 120; i++) {
    const x = rnd() * w;
    const y = h * (0.40 + rnd() * 0.34);
    ctx.fillStyle = `rgba(186,174,148,${0.14 + rnd() * 0.24})`;
    ctx.fillRect(x, y, 2 + rnd() * 4.5, 1 + rnd() * 2);
  }
  const tex = new T.CanvasTexture(canvas);
  tex.wrapS = T.RepeatWrapping;
  tex.wrapT = T.ClampToEdgeWrapping;
  tex.repeat.set(6, 1);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

/** Plain black-warm-brown lacquer floor with thin inlaid gold lines for non-pond rooms. */
export function createOtherRoomFloorTexture(): T.CanvasTexture {
  const s = 512;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = s;
  const ctx = canvas.getContext('2d')!;
  const rnd = makeRng(20611);
  ctx.fillStyle = '#15100c';
  ctx.fillRect(0, 0, s, s);
  for (let i = 0; i < 40; i++) {
    const cx = rnd() * s;
    const cy = rnd() * s;
    const r = 40 + rnd() * 110;
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    g.addColorStop(0, 'rgba(46,30,18,0.20)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(218,176,86,0.52)';
  ctx.lineWidth = 2.0;
  ctx.strokeRect(18, 18, s - 36, s - 36);
  ctx.strokeStyle = 'rgba(218,176,86,0.26)';
  ctx.lineWidth = 1.2;
  for (let p = 128; p < s; p += 128) {
    ctx.beginPath();
    ctx.moveTo(p, 18); ctx.lineTo(p, s - 18);
    ctx.moveTo(18, p); ctx.lineTo(s - 18, p);
    ctx.stroke();
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
