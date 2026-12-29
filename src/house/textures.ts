/**
 * Dynamic CanvasTextures for `HouseView` (Job 219):
 *   - Colorful magnetic **letters** on the fridge spelling the Vietnamese words Ella has learned
 *     (always starting with `đẹp`, plus any newly learned word ids).
 *   - Soft animated **gecko family** creeping & leaping off a golden mango on the living room TV.
 */
import * as THREE from 'three/webgpu';

const WORD_LABELS: Record<string, string> = {
  dep: 'đẹp',
  lam: 'lắm',
  nuoc: 'nước',
  xanh: 'xanh',
  hong: 'hồng',
  mo: 'mở',
  den: 'đèn',
  trau: 'trâu',
  thuong: 'thương',
  ba_grandma: 'bà',
  con: 'con',
};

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

/** Honey-oak wood plank floor texture (world-scaled repeating boards with seams & faint grain). */
export function createWoodFloorTexture(): THREE.Texture {
  if (typeof document === 'undefined') return makeHeadlessFallback();
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d')!;
  const rows = 8;
  const rh = c.height / rows;
  const tones = ['#c8a274', '#be9668', '#cfa97c', '#b78e60', '#c69f70'];
  for (let r = 0; r < rows; r++) {
    const offset = ((r * 97) % 128);
    const cols = 2;
    const cw = c.width / cols;
    for (let k = -1; k <= cols; k++) {
      const x = k * cw + offset;
      ctx.fillStyle = tones[(r * 3 + k + 5) % tones.length];
      ctx.fillRect(x, r * rh, cw, rh);
      // Faint horizontal grain streaks
      ctx.fillStyle = 'rgba(110,72,38,0.08)';
      for (let g = 0; g < 4; g++) {
        ctx.fillRect(x, r * rh + 4 + g * 7, cw, 1.5);
      }
      // Subtle board bevel seam + butt joint
      ctx.fillStyle = 'rgba(84,56,30,0.28)';
      ctx.fillRect(x, r * rh, cw, 2);
      ctx.fillRect(x, r * rh, 2, rh);
    }
  }
  return finalizeRepeatTex(c, 0.55, 0.55);
}

/** Soft woven oatmeal-cream carpet texture for upstairs bedrooms, hall & stairs. */
export function createCarpetTexture(): THREE.Texture {
  if (typeof document === 'undefined') return makeHeadlessFallback();
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#e5dac8';
  ctx.fillRect(0, 0, 128, 128);
  let seed = 42;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 650; i++) {
    const x = Math.floor(rnd() * 128);
    const y = Math.floor(rnd() * 128);
    ctx.fillStyle = rnd() > 0.5 ? 'rgba(182,164,140,0.22)' : 'rgba(255,250,242,0.25)';
    ctx.fillRect(x, y, 3, 2);
  }
  ctx.fillStyle = 'rgba(170,152,130,0.09)';
  for (let y = 0; y < 128; y += 8) ctx.fillRect(0, y, 128, 1);
  return finalizeRepeatTex(c, 0.8, 0.8);
}

/** Warm cream-gray stone tile grid for kitchen, laundry & bathrooms. */
export function createTileFloorTexture(): THREE.Texture {
  if (typeof document === 'undefined') return makeHeadlessFallback();
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#cbc3b7';
  ctx.fillRect(0, 0, 256, 256);
  const step = 64;
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
    ctx.fillStyle = (x + y) % 2 === 0 ? '#d8d0c4' : '#cfc7bb';
    ctx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
  }
  ctx.fillStyle = 'rgba(110,104,96,0.34)';
  for (let i = 0; i <= 4; i++) {
    ctx.fillRect(0, i * step, 256, 2);
    ctx.fillRect(i * step, 0, 2, 256);
  }
  return finalizeRepeatTex(c, 0.55, 0.55);
}

/** Speckled cream quartz stone countertop texture for the kitchen island & counters. */
export function createStoneCounterTexture(): THREE.Texture {
  if (typeof document === 'undefined') return makeHeadlessFallback();
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#f2eee7';
  ctx.fillRect(0, 0, 128, 128);
  // Soft grey marble veins
  ctx.strokeStyle = 'rgba(155,150,145,0.22)';
  ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(0, 24); ctx.bezierCurveTo(42, 40, 82, 12, 128, 56); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 88); ctx.bezierCurveTo(50, 72, 92, 110, 128, 96); ctx.stroke();
  let seed = 99;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 240; i++) {
    ctx.fillStyle = rnd() > 0.4 ? 'rgba(130,126,122,0.18)' : 'rgba(255,255,255,0.45)';
    ctx.fillRect(rnd() * 128, rnd() * 128, 2, 2);
  }
  return finalizeRepeatTex(c, 1.4, 1.4);
}

/** Winter sage grass lawn with subtle frost blades visible through the bay window & patio door. */
export function createWinterLawnTexture(): THREE.Texture {
  if (typeof document === 'undefined') return makeHeadlessFallback();
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#5c7258';
  ctx.fillRect(0, 0, 256, 256);
  let seed = 77;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = 0; i < 1200; i++) {
    const x = rnd() * 256, y = rnd() * 256;
    const pick = rnd();
    ctx.fillStyle = pick < 0.14 ? 'rgba(220,232,238,0.45)' : pick < 0.55 ? 'rgba(72,96,66,0.55)' : 'rgba(108,132,92,0.48)';
    ctx.fillRect(x, y, 2, 6);
  }
  return finalizeRepeatTex(c, 18.0, 15.0);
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

  const draw = (learnedIds: readonly string[]) => {
    ctx.clearRect(0, 0, c.width, c.height);
    // Clean brushed stainless French-door background (zero seams behind letters)
    ctx.fillStyle = '#dde2e8';
    ctx.fillRect(0, 0, c.width, c.height);
    // Center French-door split line
    ctx.fillStyle = '#707882';
    ctx.fillRect(126, 0, 4, 260);
    // Lower freezer seam
    ctx.fillStyle = '#6c747e';
    ctx.fillRect(0, 260, 256, 5);
    // Sleek stainless handles tucked right near the center seam
    ctx.fillStyle = '#f6f8fa';
    ctx.fillRect(111, 88, 9, 118);
    ctx.fillRect(136, 88, 9, 118);
    ctx.fillRect(72, 274, 112, 9);

    // Build letter rows strictly from learned words (always includes `đẹp`, plus sample starter line)
    const words = learnedIds.length > 0
      ? learnedIds.slice(0, 6).map((id) => WORD_LABELS[id] || id)
      : ['đẹp'];
    if (!words.includes('đẹp')) words.unshift('đẹp');

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = 'bold 34px "Be Vietnam Pro", "Noto Sans", sans-serif';
    let colorIdx = 0;

    // Upper left door: learned words spelled letter-by-letter in tilted fridge magnets!
    const drawWord = (word: string, startX: number, y: number) => {
      const chars = [...word];
      const step = Math.min(26, 94 / Math.max(1, chars.length));
      chars.forEach((ch, idx) => {
        const mx = startX + idx * step;
        const my = y + ((colorIdx % 3) - 1) * 3;
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate((((colorIdx * 37) % 13) - 6) * 0.028);
        // White magnet backing halo for crisp legibility
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.fillRect(-13, -18, 26, 36);
        ctx.fillStyle = MAGNET_PALETTE[colorIdx % MAGNET_PALETTE.length];
        ctx.fillText(ch, 0, 2);
        ctx.restore();
        colorIdx++;
      });
    };

    words.forEach((w, i) => {
      const doorX = i % 2 === 0 ? 18 : 158;
      const rowY = 50 + Math.floor(i / 2) * 62;
      if (rowY < 240) drawWord(w, doorX, rowY);
    });
    // Bottom row: spare colorful vowel/tone magnets on freezer drawer
    ['đ', 'ă', 'â', 'ê', 'ô', 'ơ', 'ư'].forEach((ch, i) => {
      drawWord(ch, 24 + i * 32, 304);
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
