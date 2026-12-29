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

export function createFridgeMagnetsTexture(): {
  texture: THREE.CanvasTexture;
  draw(learnedIds: readonly string[]): void;
} {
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
  texture: THREE.CanvasTexture;
  draw(elapsed: number): void;
} {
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
