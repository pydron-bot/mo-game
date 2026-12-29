/**
 * Procedural *đàn bầu* gliding tone synthesizer (`src/words/danBau.ts`, Job 215).
 * Plays the exact melodic contour of each of the 6 Vietnamese tones until real
 * voice recordings arrive — built cleanly with Web Audio oscillators & harmonics.
 */
import { TONE_BY_ID } from './engine';
import type { ViTone } from '../schema/types';

let sharedCtx: AudioContext | null = null;
function getCtx(): AudioContext | null {
  if (typeof AudioContext === 'undefined') return null;
  if (!sharedCtx) sharedCtx = new AudioContext();
  if (sharedCtx.state === 'suspended') void sharedCtx.resume().catch(() => {});
  return sharedCtx;
}

/** Play a single gliding *đàn bầu* note matching `tone`. */
export function playDanBauTone(tone: ViTone, calm = false, baseHz = 261.63): void {
  const ctx = getCtx();
  if (!ctx) return;
  const info = TONE_BY_ID[tone];
  const pts = info.pitchRatio;
  const dur = tone === 'nang' ? 0.34 : 0.72;
  const t0 = ctx.currentTime;

  const osc = ctx.createOscillator();
  const harm = ctx.createOscillator();
  const vib = ctx.createOscillator();
  const vibGain = ctx.createGain();
  const gain = ctx.createGain();
  const filter = ctx.createBiquadFilter();

  osc.type = 'sine';
  harm.type = 'triangle';
  filter.type = 'lowpass';
  filter.frequency.value = calm ? 1100 : 2100;

  vib.frequency.value = 5.4;
  vibGain.gain.value = tone === 'ngang' ? 2.5 : 4.2;
  vib.connect(vibGain);
  vibGain.connect(osc.frequency);
  vibGain.connect(harm.frequency);

  osc.frequency.setValueAtTime(baseHz * pts[0], t0);
  harm.frequency.setValueAtTime(baseHz * 2 * pts[0], t0);
  for (let i = 1; i < pts.length; i++) {
    const ti = t0 + (dur * i) / (pts.length - 1);
    osc.frequency.exponentialRampToValueAtTime(Math.max(80, baseHz * pts[i]), ti);
    harm.frequency.exponentialRampToValueAtTime(Math.max(160, baseHz * 2 * pts[i]), ti);
  }

  const peak = calm ? 0.08 : 0.14;
  const harmGain = ctx.createGain();
  harmGain.gain.value = 0.22;

  gain.gain.setValueAtTime(0.0001, t0);
  gain.gain.linearRampToValueAtTime(peak, t0 + 0.03);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.18);

  osc.connect(filter);
  harm.connect(harmGain);
  harmGain.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  osc.start(t0);
  harm.start(t0);
  vib.start(t0);
  osc.stop(t0 + dur + 0.22);
  harm.stop(t0 + dur + 0.22);
  vib.stop(t0 + dur + 0.22);
}
