/**
 * Pre-blurred close-up Christmas memory & story scene canvas (`src/shell/memoryView.ts`, Job 210).
 *
 * Per `origin/wip/tether-notes` (`a57d4ea9`):
 *   - No room to build, no walking.
 *   - Tight shot of Grandma & Ella, Mom & Dad near and softly out of focus.
 *   - Background home is rendered and **blurred once in advance** to an offscreen canvas
 *     (warm amber light + round Christmas lamp spots) so phones hold a rock-steady 60 fps.
 */
import type { StoryBeatKind } from './story';

function drawWarmBlurredHome(w: number, h: number): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = w;
  off.height = h;
  const ctx = off.getContext('2d')!;

  // Rich amber-to-umber interior wash
  const bg = ctx.createRadialGradient(w * 0.52, h * 0.42, w * 0.04, w * 0.5, h * 0.5, w * 0.72);
  bg.addColorStop(0, '#5a351c');
  bg.addColorStop(0.55, '#2c1910');
  bg.addColorStop(1, '#120a07');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Soft blurred wall cabinetry / window warmth / pine garland shapes (zero per-frame blur!)
  const softShapes: Array<[number, number, number, number, string]> = [
    [0.14, 0.25, 0.22, 0.42, 'rgba(84, 52, 28, 0.45)'],
    [0.86, 0.28, 0.20, 0.36, 'rgba(56, 72, 46, 0.38)'], // pine tree / garland glow
    [0.50, 0.16, 0.55, 0.18, 'rgba(218, 146, 62, 0.18)'],
    [0.50, 0.88, 0.90, 0.24, 'rgba(30, 16, 10, 0.65)'], // kitchen table depth
  ];
  for (const [cx, cy, rw, rh, col] of softShapes) {
    const g = ctx.createRadialGradient(cx * w, cy * h, 4, cx * w, cy * h, Math.max(rw * w, rh * h));
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx * w, cy * h, rw * w, rh * h, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Soft blurred string-light arc across upper home background
  ctx.strokeStyle = 'rgba(244, 196, 78, 0.14)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, h * 0.12);
  ctx.quadraticCurveTo(w * 0.5, h * 0.30, w, h * 0.11);
  ctx.stroke();

  // Round warm Christmas lamp bokeh spots (baked once!)
  const lamps: Array<[number, number, number, string]> = [
    [0.12, 0.22, 0.055, '255, 206, 118'],
    [0.24, 0.18, 0.042, '255, 164, 128'],
    [0.37, 0.24, 0.036, '255, 224, 152'],
    [0.64, 0.20, 0.048, '255, 198, 108'],
    [0.76, 0.26, 0.058, '248, 134, 148'],
    [0.87, 0.19, 0.042, '255, 222, 140'],
    [0.81, 0.42, 0.038, '142, 202, 245'],
    [0.20, 0.46, 0.046, '255, 190, 102'],
    [0.48, 0.12, 0.068, '255, 214, 138'],
  ];
  for (const [x, y, r, rgb] of lamps) {
    const rad = r * w;
    const g = ctx.createRadialGradient(x * w, y * h, rad * 0.12, x * w, y * h, rad);
    g.addColorStop(0, `rgba(${rgb}, 0.56)`);
    g.addColorStop(0.65, `rgba(${rgb}, 0.22)`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x * w, y * h, rad, 0, Math.PI * 2);
    ctx.fill();
  }
  return off;
}

export class MemoryBackdrop {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private cachedHome: HTMLCanvasElement;
  private w = 640;
  private h = 360;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.canvas.width = this.w;
    this.canvas.height = this.h;
    this.ctx = canvas.getContext('2d')!;
    this.cachedHome = drawWarmBlurredHome(this.w, this.h);
  }

  render(kind: StoryBeatKind, t: number, demoPulse: number, tapFlash: number, calm: boolean): void {
    const { ctx, w, h } = this;
    ctx.clearRect(0, 0, w, h);

    if (kind === 'memory') {
      ctx.drawImage(this.cachedHome, 0, 0);
      // Soft out-of-focus Mom & Dad framing the edges
      this.drawSoftParent(w * 0.13, h * 0.62, 54, '#5a3f3a', calm ? 0.34 : 0.44);
      this.drawSoftParent(w * 0.88, h * 0.60, 56, '#2d4660', calm ? 0.32 : 0.42);

      // Kitchen table edge + warm steaming pot at center
      ctx.fillStyle = '#24140d';
      ctx.fillRect(0, h * 0.72, w, h * 0.28);
      ctx.fillStyle = 'rgba(244, 196, 78, 0.14)';
      ctx.fillRect(0, h * 0.72, w, 2);

      // Rising soft steam curls
      const steamAlpha = calm ? 0.08 : 0.14;
      for (let i = 0; i < 4; i++) {
        const phase = (t * 0.32 + i * 0.25) % 1;
        const sx = w * 0.5 + Math.sin(t * 0.9 + i * 1.9) * 18;
        const sy = h * 0.64 - phase * 95;
        ctx.fillStyle = `rgba(255, 238, 210, ${steamAlpha * (1 - phase)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, 16 + phase * 24, 0, Math.PI * 2);
        ctx.fill();
      }

      // Grandma (left-center, silver bob NO bun, burgundy mandarin jacket per docs/reference/grandma.jpg)
      const gNod = Math.sin(t * 1.1) * 3;
      this.drawFigure(w * 0.36, h * 0.52 + gNod, 1.0, '#8f2d2c', '#f0d4bc', '#d9dde2', true);
      // Ella (right-center, one year smaller, pink/blue lacquer, dark braid)
      const eBob = Math.sin(t * 1.4 + 0.8) * 2.5;
      this.drawFigure(w * 0.64, h * 0.58 + eBob, 0.78, '#d4588a', '#f0cfb2', '#36231f', false);

      // Enamel pot + pulsing spoon-on-pot gold rings!
      ctx.fillStyle = '#40342f';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.72, 48, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2e4ce';
      ctx.beginPath();
      ctx.ellipse(w * 0.5, h * 0.68, 44, 12, 0, 0, Math.PI * 2);
      ctx.fill();

      // Wooden spoon tapping pot rim
      const spoonLift = (demoPulse * 0.7 + tapFlash * 0.9) * 16;
      ctx.save();
      ctx.translate(w * 0.5 + 18, h * 0.66 - spoonLift);
      ctx.rotate(-0.42 + (demoPulse + tapFlash) * 0.14);
      ctx.fillStyle = '#b9854c';
      ctx.fillRect(-4, -56, 8, 56);
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Concentric gold beat ripples above pot
      const ring = Math.max(demoPulse, tapFlash);
      if (ring > 0.04 && !calm) {
        ctx.strokeStyle = `rgba(244, 196, 78, ${ring * 0.75})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.ellipse(w * 0.5, h * 0.68, 46 + (1 - ring) * 65, 13 + (1 - ring) * 20, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      return;
    }

    if (kind === 'table') {
      ctx.drawImage(this.cachedHome, 0, 0);
      ctx.fillStyle = 'rgba(14, 10, 8, 0.52)';
      ctx.fillRect(0, 0, w, h);
      // Warm glowing laptop screen + white spelling test sheet (`98`)
      const glow = ctx.createRadialGradient(w * 0.34, h * 0.54, 10, w * 0.34, h * 0.54, 160);
      glow.addColorStop(0, 'rgba(130, 186, 240, 0.38)');
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#2b3a4a';
      ctx.fillRect(w * 0.22, h * 0.42, 130, 86);
      ctx.fillStyle = '#c8e4ff';
      ctx.fillRect(w * 0.232, h * 0.436, 114, 70);
      // Paper test with vermilion "98"
      ctx.save();
      ctx.translate(w * 0.62, h * 0.58);
      ctx.rotate(0.08);
      ctx.fillStyle = '#f4ebd8';
      ctx.fillRect(-58, -72, 116, 144);
      ctx.fillStyle = '#c93322';
      ctx.font = 'bold 42px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('98', 0, -14);
      ctx.fillStyle = '#6c5a4a';
      ctx.fillRect(-38, 12, 76, 5);
      ctx.fillRect(-38, 28, 62, 5);
      ctx.fillRect(-38, 44, 70, 5);
      ctx.restore();
      return;
    }

    if (kind === 'phone') {
      ctx.drawImage(this.cachedHome, 0, 0);
      ctx.fillStyle = 'rgba(12, 8, 6, 0.48)';
      ctx.fillRect(0, 0, w, h);
      // Telephone frame glowing softly in Ella's hand
      ctx.fillStyle = '#1d1614';
      ctx.strokeStyle = 'rgba(244, 196, 78, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(w * 0.39, h * 0.16, w * 0.22, h * 0.68, 22);
      ctx.fill();
      ctx.stroke();
      const sGrad = ctx.createRadialGradient(w * 0.5, h * 0.45, 8, w * 0.5, h * 0.45, 110);
      sGrad.addColorStop(0, '#724626');
      sGrad.addColorStop(1, '#26170e');
      ctx.fillStyle = sGrad;
      ctx.beginPath();
      ctx.roundRect(w * 0.405, h * 0.20, w * 0.19, h * 0.58, 14);
      ctx.fill();
      this.drawFigure(w * 0.5, h * 0.52, 0.62, '#8f2d2c', '#f0d4bc', '#d9dde2', true);
      // Gentle signal shimmer
      const bar = 0.3 + 0.25 * Math.sin(t * 2.2);
      ctx.fillStyle = `rgba(255, 222, 160, ${bar})`;
      ctx.fillRect(w * 0.415, h * 0.22, 34, 4);
      return;
    }

    // Bedtime: rain window + conical leaf hat on bedpost + first gold line over blanket!
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#0e1320');
    sky.addColorStop(1, '#18100d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
    // Rain window glow
    ctx.fillStyle = '#1b2840';
    ctx.fillRect(w * 0.18, h * 0.12, w * 0.28, h * 0.42);
    ctx.strokeStyle = 'rgba(180, 215, 255, 0.28)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 14; i++) {
      const rx = w * 0.19 + ((i * 29) % (w * 0.26));
      const ry = h * 0.14 + (((t * 140) + i * 37) % (h * 0.36));
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4, ry + 14);
      ctx.stroke();
    }
    // Conical leaf hat on bedpost
    ctx.fillStyle = '#cca05e';
    ctx.beginPath();
    ctx.moveTo(w * 0.72, h * 0.28);
    ctx.lineTo(w * 0.62, h * 0.44);
    ctx.lineTo(w * 0.82, h * 0.44);
    ctx.closePath();
    ctx.fill();
    // Blue blanket & creeping thin gold line!
    ctx.fillStyle = '#254266';
    ctx.fillRect(0, h * 0.66, w, h * 0.34);
    const prog = Math.min(1, 0.2 + ((t * 0.24) % 0.9));
    ctx.strokeStyle = '#f4c44e';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.72);
    for (let x = 0; x <= w * prog; x += 18) {
      ctx.lineTo(x, h * 0.72 + Math.sin(x * 0.02 + t) * 8);
    }
    ctx.stroke();
  }

  private drawSoftParent(cx: number, cy: number, r: number, col: string, alpha: number) {
    const { ctx } = this;
    const g = ctx.createRadialGradient(cx, cy, r * 0.2, cx, cy, r * 1.45);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 40, r * 1.25, r * 1.85, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawFigure(
    cx: number,
    cy: number,
    scale: number,
    shirt: string,
    skin: string,
    hair: string,
    isGrandma: boolean,
  ) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);
    // Soft radial golden aura (no hard oval border)
    const aura = ctx.createRadialGradient(0, 4, 10, 0, 4, 72);
    aura.addColorStop(0, 'rgba(255, 212, 146, 0.24)');
    aura.addColorStop(1, 'rgba(255, 212, 146, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 4, 72, 0, Math.PI * 2);
    ctx.fill();
    // Shoulders
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.ellipse(0, 56, 48, 42, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    // Collar / mandarin jacket trim (Grandma: black trim down burgundy front per grandma.jpg)
    if (isGrandma) {
      ctx.fillStyle = '#1f1a1c';
      ctx.fillRect(-5, 22, 10, 38);
      ctx.beginPath();
      ctx.ellipse(0, 24, 21, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8f2d2c';
      ctx.lineWidth = 2;
      ctx.stroke();
    } else {
      ctx.fillStyle = '#4a92d8';
      ctx.beginPath();
      ctx.ellipse(0, 26, 20, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Hair back: Grandma has soft wavy chin-length silver bob (NO bun!); Ella has her braid
    ctx.fillStyle = hair;
    ctx.beginPath();
    ctx.arc(0, -14, 34, 0, Math.PI * 2);
    ctx.fill();
    if (isGrandma) {
      ctx.beginPath();
      ctx.ellipse(-28, -4, 15, 22, 0.12, 0, Math.PI * 2);
      ctx.ellipse(28, -4, 15, 22, -0.12, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(28, 18, 8, 22, 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f282a8';
      ctx.beginPath();
      ctx.arc(32, 34, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Face
    ctx.fillStyle = skin;
    ctx.beginPath();
    ctx.arc(0, -8, 28, 0, Math.PI * 2);
    ctx.fill();
    // Grandma's swept silver side bangs, pearl earrings, and thin brown-tortoise glasses
    if (isGrandma) {
      ctx.fillStyle = hair;
      ctx.beginPath();
      ctx.ellipse(-10, -32, 22, 10, -0.18, 0, Math.PI * 2);
      ctx.ellipse(14, -30, 18, 9, 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8f5ee';
      ctx.beginPath();
      ctx.arc(-26, -2, 3.2, 0, Math.PI * 2);
      ctx.arc(26, -2, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5c3c2a';
      ctx.lineWidth = 2.0;
      ctx.strokeRect(-20, -17, 16, 12);
      ctx.strokeRect(4, -17, 16, 12);
      ctx.beginPath();
      ctx.moveTo(-4, -12);
      ctx.lineTo(4, -12);
      ctx.stroke();
    }
    // Eyes + warm smile
    ctx.fillStyle = '#241814';
    ctx.beginPath();
    ctx.arc(-10, -10, 3.2, 0, Math.PI * 2);
    ctx.arc(10, -10, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6a3028';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, -2, 9, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
    ctx.restore();
  }
}
