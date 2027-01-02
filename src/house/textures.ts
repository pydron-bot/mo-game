/**
 * Dynamic CanvasTextures for `HouseView` (Job 219 / 224):
 *   - Colorful non-readable kids' drawings, papers & dot magnets on the fridge front.
 *   - Soft animated **gecko family** creeping & leaping off a golden mango on the living room TV.
 */
import * as THREE from 'three/webgpu';

const MAGNET_PALETTE = ['#e54e8a', '#3b82d6', '#e6a828', '#48a45e', '#d95338', '#8a58c8'];

function makeHeadlessFallback(): THREE.DataTexture {
  const dt = new THREE.DataTexture(new Uint8Array([220, 212, 200, 255]), 1, 1);
  dt.colorSpace = THREE.SRGBColorSpace;
  dt.needsUpdate = true;
  return dt;
}

function finalizeRepeatTex(canvas: HTMLCanvasElement, repeatX: number, repeatY: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

/** Soft woven short beige carpet texture for carpet rooms & stairs (`docs/house.json`). */
export function createCarpetTexture(): THREE.Texture {
  if (typeof document === 'undefined') return makeHeadlessFallback();
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e2d6c3';
  ctx.fillRect(0, 0, 128, 128);
  let seed = 42;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 650; i++) {
    const x = Math.floor(rnd() * 128);
    const y = Math.floor(rnd() * 128);
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(182,164,140,0.20)' : 'rgba(255,250,242,0.22)';
    ctx.fillRect(x, y, 3, 2);
  }
  ctx.fillStyle = 'rgba(170,152,130,0.08)';
  for (let y = 0; y < 128; y += 8) ctx.fillRect(0, y, 128, 1);
  return finalizeRepeatTex(c, 0.85, 0.85);
}

/**
 * Flat, smooth laminate flooring printed with a gray-brown square stone tile pattern and pale lines
 * (`docs/house.md`: zero grooves, zero bumps, zero raised edges, soft low shine — used for `floor: "tile"`).
 */
export function createTileFloorTexture(): THREE.Texture {
  if (typeof document === 'undefined') return makeHeadlessFallback();
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#c8c2b9';
  ctx.fillRect(0, 0, 256, 256);
  const step = 64;
  const tones = ['#a79f96', '#b0a89f', '#a19990', '#aca49b'];
  let seed = 17;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    ctx.fillStyle = tones[(x + y * 2) % tones.length];
    ctx.fillRect(x * step, y * step, step, step);
    // Faint printed mineral variation (smooth & flat — no bevel or recess!)
    for (let k = 0; k < 28; k++) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(235,230,222,0.11)' : 'rgba(92,86,80,0.09)';
      ctx.fillRect(x * step + rnd() * (step - 8), y * step + rnd() * (step - 8), 6 + rnd() * 8, 4 + rnd() * 6);
    }
  }
  // Thin pale printed lines separating squares
  ctx.fillStyle = 'rgba(226,221,214,0.72)';
  for (let i = 0; i <= 4; i++) {
    ctx.fillRect(0, i * step, 256, 2);
    ctx.fillRect(i * step, 0, 2, 256);
  }
  return finalizeRepeatTex(c, 0.55, 0.55);
}

/** Pale gray and white veined marble countertop texture for kitchen counters & island. */
export function createStoneCounterTexture(): THREE.Texture {
  if (typeof document === 'undefined') return makeHeadlessFallback();
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f8f7f5';
  ctx.fillRect(0, 0, 256, 256);
  // Soft pale gray sweeping marble veins (layered broad wisps + crisp fine veins)
  const drawVein = (pts: [number, number, number, number, number, number, number, number], col: string, lw: number) => {
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pts[0], pts[1]);
    ctx.bezierCurveTo(pts[2], pts[3], pts[4], pts[5], pts[6], pts[7]);
    ctx.stroke();
  };
  drawVein([0, 42, 68, 74, 148, 12, 256, 98], 'rgba(155,160,168,0.22)', 10);
  drawVein([0, 42, 68, 74, 148, 12, 256, 98], 'rgba(116,122,130,0.34)', 2.4);
  drawVein([0, 178, 86, 134, 162, 214, 256, 164], 'rgba(150,156,164,0.20)', 9);
  drawVein([0, 178, 86, 134, 162, 214, 256, 164], 'rgba(110,116,124,0.30)', 2.0);
  drawVein([32, 0, 118, 92, 198, 64, 256, 232], 'rgba(130,136,144,0.22)', 1.8);
  drawVein([0, 112, 74, 168, 180, 108, 256, 24], 'rgba(168,172,178,0.28)', 1.4);
  drawVein([140, 256, 188, 178, 210, 140, 256, 110], 'rgba(128,132,140,0.24)', 1.6);
  let seed = 99;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 180; i++) {
    ctx.fillStyle = rnd() > 0.45 ? 'rgba(145,150,156,0.10)' : 'rgba(255,255,255,0.40)';
    ctx.fillRect(rnd() * 256, rnd() * 256, 3, 2);
  }
  return finalizeRepeatTex(c, 1.1, 1.1);
}

/** Pale frosted winter lawn texture (never dark summer green!). */
export function createWinterLawnTexture(): THREE.Texture {
  if (typeof document === 'undefined') return makeHeadlessFallback();
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d')!;
  // Fresh snow, with a blade of grass here and there.
  ctx.fillStyle = '#c2cede';
  ctx.fillRect(0, 0, 256, 256);
  let seed = 77;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 1200; i++) {
    const x = rnd() * 256, y = rnd() * 256;
    const pick = rnd();
    const blade = pick > 0.975;
    ctx.fillStyle = pick < 0.5 ? 'rgba(214,224,236,0.5)' : blade ? 'rgba(112,134,112,0.5)' : 'rgba(172,188,208,0.34)';
    ctx.fillRect(x, y, blade ? 1 : 4, blade ? 4 : 3);
  }
  return finalizeRepeatTex(c, 18.0, 15.0);
}

/** Invented serene evening lake painting (no people!) for the large black frame on the smooth red dining wall. */
export function createEveningLakePaintingTexture(): THREE.Texture {
  if (typeof document === 'undefined') return makeHeadlessFallback();
  const c = document.createElement('canvas');
  c.width = 384; c.height = 224;
  const ctx = c.getContext('2d')!;
  // Twilight sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, 128);
  sky.addColorStop(0, '#182442');
  sky.addColorStop(0.55, '#465878');
  sky.addColorStop(0.85, '#c48c84');
  sky.addColorStop(1, '#f0c49a');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 384, 128);
  // Soft pale moon & glow
  const mg = ctx.createRadialGradient(272, 46, 4, 272, 46, 42);
  mg.addColorStop(0, 'rgba(255,248,224,0.95)');
  mg.addColorStop(1, 'rgba(255,248,224,0)');
  ctx.fillStyle = mg; ctx.fillRect(210, 0, 124, 100);
  ctx.fillStyle = '#fff8e0';
  ctx.beginPath(); ctx.arc(272, 46, 13, 0, Math.PI * 2); ctx.fill();
  // Distant misty ridge
  ctx.fillStyle = '#33425c';
  ctx.beginPath(); ctx.moveTo(0, 126);
  ctx.quadraticCurveTo(80, 92, 170, 114);
  ctx.quadraticCurveTo(255, 86, 384, 118);
  ctx.lineTo(384, 128); ctx.lineTo(0, 128); ctx.closePath(); ctx.fill();
  // Dark silhouetted pines along shoreline
  ctx.fillStyle = '#1b2632';
  for (let i = 0; i < 18; i++) {
    const px = i * 22 + ((i % 3) * 4);
    const ph = 18 + ((i * 19) % 24);
    ctx.beginPath(); ctx.moveTo(px - 8, 128); ctx.lineTo(px, 128 - ph); ctx.lineTo(px + 8, 128); ctx.closePath(); ctx.fill();
  }
  // Calm glassy evening lake with reflected moon & sunset streaks
  const lake = ctx.createLinearGradient(0, 128, 0, 224);
  lake.addColorStop(0, '#c89b8e');
  lake.addColorStop(0.28, '#4e607c');
  lake.addColorStop(1, '#1a2840');
  ctx.fillStyle = lake;
  ctx.fillRect(0, 128, 384, 96);
  ctx.fillStyle = 'rgba(255,240,204,0.45)';
  for (let r = 0; r < 10; r++) {
    const ry = 136 + r * 8;
    const rw = 26 + r * 4;
    ctx.fillRect(272 - rw * 0.5 + Math.sin(r * 1.7) * 5, ry, rw, 2.5);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Soft round contact shadow texture drawn directly beneath Ella (zero extra lights!). */
export function createSoftShadowTexture(): THREE.Texture {
  if (typeof document === 'undefined') return makeHeadlessFallback();
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  g.addColorStop(0, 'rgba(28,22,20,0.46)');
  g.addColorStop(0.55, 'rgba(34,26,24,0.22)');
  g.addColorStop(1, 'rgba(34,26,24,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Soft radial warm glow pool painted under lamps & fireplace (warms surrounding floor/walls with zero extra lights!). */
export function createWarmGlowPoolTexture(): THREE.Texture {
  if (typeof document === 'undefined') return makeHeadlessFallback();
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,208,128,0.68)');
  g.addColorStop(0.45, 'rgba(255,180,96,0.28)');
  g.addColorStop(1, 'rgba(255,168,72,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Winter sky backdrop texture switching cleanly between pale morning & cozy starry evening. */
export function createSkyBackdropTexture(): {
  texture: THREE.Texture;
  draw(timeOfDay: 'morning' | 'evening'): void;
} {
  if (typeof document === 'undefined') {
    const dt = makeHeadlessFallback();
    return { texture: dt, draw: () => {} };
  }
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d')!;
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  const draw = (mode: 'morning' | 'evening') => {
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    if (mode === 'morning') {
      g.addColorStop(0, '#9bc0e0');
      g.addColorStop(0.55, '#cfe0ee');
      g.addColorStop(1, '#f4e6d2');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 256);
      // Soft hazy winter morning sun glow
      const sg = ctx.createRadialGradient(360, 140, 6, 360, 140, 90);
      sg.addColorStop(0, 'rgba(255,250,230,0.85)');
      sg.addColorStop(1, 'rgba(255,250,230,0)');
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, 512, 256);
      // Soft wispy clouds
      ctx.fillStyle = 'rgba(255,252,248,0.6)';
      for (const [cx, cy, r] of [[110, 80, 26], [142, 74, 32], [176, 82, 24], [300, 62, 22], [328, 58, 28]] as const) {
        ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
      }
    } else {
      g.addColorStop(0, '#101830');
      g.addColorStop(0.58, '#1e2c4e');
      g.addColorStop(1, '#3b4b6b');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 256);
      // Tiny winter stars
      let s = 31;
      const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
      ctx.fillStyle = 'rgba(240,245,255,0.85)';
      for (let i = 0; i < 65; i++) {
        const sx = rnd() * 512, sy = rnd() * 145;
        const sr = rnd() > 0.8 ? 2 : 1.1;
        ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
      }
      // Pale winter moon
      ctx.fillStyle = '#eef4ff';
      ctx.beginPath(); ctx.arc(140, 72, 20, 0, Math.PI * 2); ctx.fill();
    }
    texture.needsUpdate = true;
  };
  draw('morning');
  return { texture, draw };
}

export function createFridgeMagnetsTexture(): {
  texture: THREE.Texture;
  draw(learnedIds: readonly string[]): void;
} {
  if (typeof document === 'undefined') return { texture: makeHeadlessFallback(), draw: () => {} };
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const ctx = c.getContext('2d')!;
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;

  const draw = (_learnedIds: readonly string[]) => {
    ctx.clearRect(0, 0, c.width, c.height);
    // Clean brushed stainless French-door background
    ctx.fillStyle = '#d6dce2';
    ctx.fillRect(0, 0, c.width, c.height);
    // Subtle vertical brush sheen
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(14, 0, 28, 260);
    ctx.fillRect(144, 0, 24, 260);
    // Center French-door split line & lower freezer seam
    ctx.fillStyle = '#6c747e';
    ctx.fillRect(126, 0, 4, 260);
    ctx.fillRect(0, 260, 256, 5);
    // Sleek stainless handles near center seam
    ctx.fillStyle = '#f2f5f8';
    ctx.fillRect(111, 88, 9, 118);
    ctx.fillRect(136, 88, 9, 118);
    ctx.fillRect(72, 274, 112, 9);

    // Many small colorful papers (drawings/notes with abstract marks only — zero readable words!)
    const paperColors = ['#fffdf4', '#fce4ec', '#e3f2fd', '#fff8d4', '#e8f5e9', '#f3e5f5', '#ffe8d6'];
    const papers: Array<[number, number, number, number, number, number]> = [
      [22, 26, 36, 44, -0.08, 0],
      [66, 22, 34, 42, 0.06, 1],
      [18, 86, 42, 34, 0.09, 2],
      [64, 84, 38, 46, -0.05, 3],
      [24, 146, 34, 40, -0.04, 4],
      [68, 152, 36, 44, 0.07, 5],
      [152, 28, 38, 46, 0.05, 6],
      [202, 24, 36, 40, -0.07, 0],
      [154, 92, 42, 38, -0.06, 1],
      [206, 88, 34, 44, 0.08, 3],
      [156, 152, 36, 42, 0.04, 2],
      [202, 154, 38, 40, -0.09, 4],
      [34, 294, 44, 34, -0.06, 3],
      [96, 300, 38, 36, 0.05, 1],
      [154, 292, 42, 38, -0.04, 2],
      [208, 302, 32, 34, 0.08, 6],
    ];
    papers.forEach(([x, y, w, h, rot, pi], idx) => {
      ctx.save();
      ctx.translate(x + w * 0.5, y + h * 0.5);
      ctx.rotate(rot);
      ctx.fillStyle = 'rgba(40,46,54,0.16)';
      ctx.fillRect(-w * 0.5 + 2, -h * 0.5 + 2, w, h);
      ctx.fillStyle = paperColors[pi];
      ctx.fillRect(-w * 0.5, -h * 0.5, w, h);
      // Simple abstract color marks (sun, heart, squiggle, hill — strictly unreadable!)
      const mCol = MAGNET_PALETTE[idx % MAGNET_PALETTE.length];
      ctx.fillStyle = mCol;
      if (idx % 4 === 0) {
        ctx.beginPath(); ctx.arc(0, -2, 6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#58a862'; ctx.fillRect(-w * 0.35, h * 0.18, w * 0.7, 5);
      } else if (idx % 4 === 1) {
        ctx.fillRect(-w * 0.32, -h * 0.22, w * 0.64, 3);
        ctx.fillRect(-w * 0.32, -h * 0.04, w * 0.50, 3);
        ctx.fillRect(-w * 0.32, h * 0.14, w * 0.58, 3);
      } else if (idx % 4 === 2) {
        ctx.beginPath(); ctx.arc(-4, -3, 4.5, 0, Math.PI * 2); ctx.arc(4, -3, 4.5, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.moveTo(-8, -1); ctx.lineTo(0, 8); ctx.lineTo(8, -1); ctx.fill();
      } else {
        ctx.strokeStyle = mCol; ctx.lineWidth = 2.6;
        ctx.beginPath(); ctx.arc(0, 4, 9, Math.PI, 0); ctx.stroke();
      }
      // Small bright round magnet holding each paper corner
      ctx.fillStyle = MAGNET_PALETTE[(idx + 2) % MAGNET_PALETTE.length];
      ctx.beginPath(); ctx.arc(0, -h * 0.42, 4.2, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    // Scattered tiny colorful dot & bar magnets
    const dots: Array<[number, number]> = [
      [18, 212], [38, 224], [62, 218], [88, 228], [164, 214], [186, 228], [218, 220], [234, 210],
      [20, 352], [46, 356], [78, 352], [116, 358], [146, 350], [184, 356], [220, 350],
      [104, 52], [148, 62], [102, 134], [148, 138],
    ];
    dots.forEach(([dx, dy], i) => {
      ctx.fillStyle = MAGNET_PALETTE[i % MAGNET_PALETTE.length];
      ctx.beginPath();
      ctx.arc(dx, dy, i % 3 === 0 ? 5.2 : 4.2, 0, Math.PI * 2);
      ctx.fill();
    });
    texture.needsUpdate = true;
  };

  draw(['dep']);
  return { texture, draw };
}

export function createGeckoTvTexture(): {
  texture: THREE.Texture;
  draw(elapsed: number): void;
} {
  if (typeof document === 'undefined') return { texture: makeHeadlessFallback(), draw: () => {} };
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 144;
  const ctx = c.getContext('2d')!;
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;

  const drawGecko = (x: number, y: number, dir: number, wag: number, col: string) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(dir, 1);
    // Wiggling tail
    ctx.strokeStyle = col;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-14, 2);
    ctx.quadraticCurveTo(-24, Math.sin(wag) * 7, -34, Math.cos(wag) * 5);
    ctx.stroke();
    // Little paws
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(-6, 4); ctx.lineTo(-10, 12);
    ctx.moveTo(6, 4); ctx.lineTo(10, 12);
    ctx.moveTo(-4, -3); ctx.lineTo(-9, -11);
    ctx.moveTo(6, -3); ctx.lineTo(11, -10);
    ctx.stroke();
    // Plump soft gecko body + head
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(0, 1, 15, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(15, -1, 8.5, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Big goofy bright eyes
    ctx.fillStyle = '#fffce8';
    ctx.beginPath();
    ctx.arc(17, -4, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1d241c';
    ctx.beginPath();
    ctx.arc(18.2, -4, 1.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const draw = (t: number) => {
    // Cozy warm cartoon sky gradient
    const bg = ctx.createLinearGradient(0, 0, 0, c.height);
    bg.addColorStop(0, '#5ea4d8');
    bg.addColorStop(0.65, '#8ec8dc');
    bg.addColorStop(1, '#78b068');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, c.width, c.height);

    // Soft puffy cartoon cloud
    ctx.fillStyle = 'rgba(255,252,240,0.82)';
    const cx = ((t * 14) % 300) - 24;
    ctx.beginPath();
    ctx.arc(cx, 32, 16, 0, Math.PI * 2);
    ctx.arc(cx + 16, 26, 20, 0, Math.PI * 2);
    ctx.arc(cx + 34, 33, 14, 0, Math.PI * 2);
    ctx.fill();

    // Big golden mango in center!
    ctx.fillStyle = '#f4b83c';
    ctx.beginPath();
    ctx.ellipse(128, 98, 42, 24, -0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe082';
    ctx.beginPath();
    ctx.ellipse(116, 90, 18, 7, -0.25, 0, Math.PI * 2);
    ctx.fill();
    // Leaf sprig
    ctx.fillStyle = '#4e8c44';
    ctx.beginPath();
    ctx.ellipse(158, 76, 14, 6, -0.5, 0, Math.PI * 2);
    ctx.fill();

    // Two soft playful green geckos slipping & leaping around the mango!
    const hop1 = Math.abs(Math.sin(t * 2.1)) * 22;
    drawGecko(86 + Math.sin(t * 1.4) * 14, 82 - hop1, 1, t * 6.5, '#58b85c');
    const hop2 = Math.abs(Math.sin(t * 2.4 + 1.4)) * 28;
    drawGecko(174 + Math.cos(t * 1.2) * 12, 86 - hop2, -1, t * 7.2 + 1.2, '#78c84e');
    // Baby gecko peeking along the grass!
    drawGecko(128 + Math.sin(t * 1.7) * 26, 126, Math.cos(t * 1.7) >= 0 ? 1 : -1, t * 8, '#8ad878');

    texture.needsUpdate = true;
  };

  draw(0);
  return { texture, draw };
}
