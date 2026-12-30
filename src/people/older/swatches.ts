import type { Year } from './portrait';
import type { Who } from './model';

// Small flat sewing drawings keep the new colors and cuts visible beside the turntable.
export function outfitSketch(
  ctx: CanvasRenderingContext2D,
  who: Who,
  year: Year,
  x: number,
  y: number,
  w: number,
) {
  const mom = who === 'mom',
    first = year === 15,
    second = year === 20;
  const top = mom
    ? first
      ? '#96342f'
      : second
        ? '#396862'
        : '#873b29'
    : first
      ? '#947e73'
      : second
        ? '#385779'
        : '#5d7056';
  const bottom = mom
    ? first
      ? '#454257'
      : second
        ? '#223049'
        : '#603934'
    : first
      ? '#394766'
      : second
        ? '#493d3c'
        : '#293247';
  const thread = second ? '#e7cd98' : '#ffcf98';
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w / 128, w / 128);
  ctx.strokeStyle = '#482624';
  ctx.lineWidth = 1.4;
  function cut(path: string, color?: string) {
    const p = new Path2D(path);
    if (color) {
      ctx.fillStyle = color;
      ctx.fill(p);
    }
    ctx.stroke(p);
  }
  ctx.fillStyle = '#754338';
  ctx.font = 'italic 17px Georgia';
  ctx.textAlign = 'center';
  ctx.fillText(mom ? 'Knit' : first ? 'Hood' : second ? 'Crew neck' : 'Half zip', 64, 51);
  cut(
    'M40 99 L53 92 Q64 106 75 92 L88 99 Q104 102 107 123 L115 190 L100 192 L88 135 L92 191 L36 191 L39 135 L28 192 L13 190 L22 123 Q23 104 40 99Z',
    top,
  );
  if (mom) {
    cut('M45 97 Q64 120 83 97 L76 92 Q64 105 52 92Z', thread);
    for (const v of [126, 167]) {
      ctx.fillStyle = thread;
      ctx.fillRect(35, v - 7, 58, 14);
      for (const u of [42, 53, 64, 75, 86]) cut('M' + u + ' ' + (v - 6) + 'l4 6 -4 6 -4 -6Z', top);
    }
    cut('M39 210 L89 210 Q91 247 106 294 Q65 311 22 294 Q35 246 39 210Z', bottom);
    for (let i = -2; i <= 2; i++) cut('M' + (64 + 8 * i) + ' 212 L' + (64 + 14 * i) + ' 298');
  } else {
    if (first) {
      cut('M34 102 Q33 70 64 77 Q95 70 94 102 L64 118Z', '#746159');
      cut('M44 154 L84 154 L92 180 L36 180Z');
    } else if (second) {
      ctx.fillStyle = thread;
      ctx.fillRect(35, 122, 58, 3);
      ctx.fillRect(35, 130, 58, 3);
    } else {
      cut('M45 101 L48 82 H80 L83 101Z', '#354535');
      ctx.strokeStyle = thread;
      cut('M64 83 V142');
      ctx.strokeStyle = '#482624';
    }
    cut('M38 210 H90 L89 335 H69 L64 239 L59 335 H39Z', bottom);
  }
  ctx.restore();
}
