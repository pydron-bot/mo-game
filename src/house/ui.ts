/**
 * Interactive house panels & mini-games (`src/house/ui.ts`, Jobs 214 & 215):
 *  - Steamed hall-bathroom mirror: draw all 6 Vietnamese tones with finger/mouse + *đàn bầu* glide
 *  - Fridge letter magnets: spell Vietnamese words using separate accent magnets
 *  - Picture Dictionary notebook (full list, tone contour SVG, *đàn bầu* sound, draft badge)
 *  - 10-item Winter List
 *  - Backyard coffee-cup putt mini-game
 *  - Karaoke song tapped on Level 1's 108 BPM beat
 *  - Paint her conical leaf hat (*nón lá*) saved as a data URL
 *  - Choose 1 of 3 plush toys to bring tonight
 *  - Word door unlock check
 */
import { WINTER_LIST_ITEMS, type HouseInteractive } from './data';
import { playDanBauTone } from '../words/danBau';
import {
  FRIDGE_MAGNET_WORDS,
  TONE_BY_ID,
  VI_TONES,
  canOpenWordDoor,
  checkMagnetSpell,
  pictureDictionaryEntries,
  recognizeTone,
} from '../words/engine';
import {
  FRIDGE_DRAWINGS_KEY,
  MOON_POND_DREAM,
  dreamSaveKey,
  parseDreamSave,
  parseFridgeDrawings,
} from '../dreams/index';
import type { ViTone } from '../schema/types';

export interface HousePanelContext {
  day: 1 | 2 | 3;
  calm: boolean;
  learnedWords: string[];
  winterChecked: string[];
  chosenToy: string;
  hatPaintDataUrl: string;
  bestLapSec: number | null;
  onLearnWord: (id: string) => void;
  onToggleWinter: (id: string) => void;
  onChooseToy: (toy: string) => void;
  onSaveHatPaint: (dataUrl: string) => void;
  onBeatTap: () => void;
  onMirrorStroke?: (u0: number, v0: number, u1: number, v1: number) => void;
  onClose: () => void;
}

function toneSvg(contour: Array<[number, number]>, w = 68, h = 28): string {
  const pts = contour.map(([x, y]) => `${(x * (w - 8) + 4).toFixed(1)},${((1 - y) * (h - 8) + 4).toFixed(1)}`).join(' ');
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline fill="none" stroke="#f4c44e" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" points="${pts}"/></svg>`;
}

export function renderHousePanel(
  titleEl: HTMLElement,
  bodyEl: HTMLElement,
  extraEl: HTMLElement,
  item: HouseInteractive | 'notebook',
  ctx: HousePanelContext,
): void {
  extraEl.innerHTML = '';

  if (item === 'notebook' || item.kind === 'notebook') {
    titleEl.textContent = 'Picture Dictionary (Draft VI)';
    bodyEl.textContent = 'Every Vietnamese word Ella finds fills Grandma’s memories everywhere.';
    const dreamRow = document.createElement('div');
    dreamRow.style.cssText = 'display:flex;align-items:center;gap:10px;margin-bottom:10px;flex-wrap:wrap';
    let pondDone = false;
    try {
      const saved = parseDreamSave(localStorage.getItem(dreamSaveKey('pond')), MOON_POND_DREAM);
      pondDone = !!saved && saved.completedStepIds.includes('ending');
    } catch { /* ignore storage errors */ }
    const pondBtn = document.createElement('button');
    pondBtn.className = 'pill';
    pondBtn.textContent = pondDone ? 'The Moon Pond ✓' : 'The Moon Pond';
    pondBtn.onclick = () => { location.search = '?dream=pond&step=0'; };
    dreamRow.appendChild(pondBtn);
    if (pondDone) {
      const gapNote = document.createElement('span');
      gapNote.style.cssText = 'color:#f4c44e;font-size:0.86em';
      gapNote.textContent = '1 of 5 words remembered';
      dreamRow.appendChild(gapNote);
    }
    extraEl.appendChild(dreamRow);
    const learnedSet = new Set(ctx.learnedWords);
    const grid = document.createElement('div');
    grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px;width:100%';
    for (const w of pictureDictionaryEntries(learnedSet)) {
      const c = document.createElement('div');
      c.className = 'card';
      c.style.opacity = w.learned ? '1' : '0.62';
      c.innerHTML = `
        <div class="from">${w.learned ? 'Learned' : w.foundAt} · ${TONE_BY_ID[w.tone].label}</div>
        <div class="title" style="font-size:1.2em;color:${w.learned ? '#f4c44e' : '#f4ebd8'}">${w.vi}</div>
        <div class="desc">${w.learned ? w.en : '—'} · ${w.pictureHint}</div>
        <div style="display:flex;align-items:center;justify-content:space-between;margin-top:6px">
          ${toneSvg(w.contour)}
          <button class="pill" style="padding:3px 8px;font-size:0.75em">Hear</button>
        </div>
      `;
      c.querySelector('button')!.onclick = () => playDanBauTone(w.tone, ctx.calm);
      grid.appendChild(c);
    }
    extraEl.appendChild(grid);
    return;
  }

  if (item.kind === 'mirror_tones') {
    titleEl.textContent = 'Steamed Hall-Bathroom Mirror';
    bodyEl.textContent = 'Draw the six Vietnamese tone strokes with your finger or mouse — nothing to lose. Every tone plays the đàn bầu glide.';
    let toneIdx = 0;
    const status = document.createElement('div');
    status.style.cssText = 'margin:6px 0;color:#f4c44e;font-weight:700';
    const canvas = document.createElement('canvas');
    canvas.width = 360;
    canvas.height = 170;
    canvas.style.cssText = 'width:100%;max-width:420px;background:linear-gradient(180deg,#526573,#374753);border:2px solid rgba(244,196,78,0.45);border-radius:12px;touch-action:none;cursor:crosshair;display:block';
    const c2d = canvas.getContext('2d')!;
    let pts: Array<[number, number]> = [];
    let drawing = false;

    const paintMirror = () => {
      const t = VI_TONES[toneIdx];
      c2d.fillStyle = '#4c6070';
      c2d.fillRect(0, 0, 360, 170);
      c2d.fillStyle = 'rgba(255,255,255,0.16)';
      c2d.fillRect(0, 0, 360, 170);
      // Faint steam guide stroke
      c2d.strokeStyle = 'rgba(244,196,78,0.38)';
      c2d.lineWidth = 6;
      c2d.lineCap = 'round';
      c2d.setLineDash([8, 8]);
      c2d.beginPath();
      t.guide.forEach(([x, y], i) => {
        const px = x * 360, py = (1 - y) * 170;
        if (i === 0) c2d.moveTo(px, py); else c2d.lineTo(px, py);
      });
      c2d.stroke();
      c2d.setLineDash([]);
      // Drawn user stroke wiping steam clear
      if (pts.length > 1) {
        c2d.strokeStyle = '#ffeed6';
        c2d.lineWidth = 9;
        c2d.beginPath();
        pts.forEach(([x, y], i) => {
          if (i === 0) c2d.moveTo(x * 360, y * 170); else c2d.lineTo(x * 360, y * 170);
        });
        c2d.stroke();
      }
      status.textContent = `${t.label} — ${t.hint}`;
    };

    const pickRow = document.createElement('div');
    pickRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px';
    VI_TONES.forEach((t, idx) => {
      const b = document.createElement('button');
      b.className = `pill${idx === 0 ? ' primary' : ''}`;
      b.textContent = `${t.mark} ${t.id}`;
      b.onclick = () => {
        toneIdx = idx;
        pts = [];
        pickRow.querySelectorAll('button').forEach((x, xi) => x.classList.toggle('primary', xi === idx));
        playDanBauTone(t.id, ctx.calm);
        paintMirror();
      };
      pickRow.appendChild(b);
    });

    const getPt = (e: PointerEvent): [number, number] => {
      const r = canvas.getBoundingClientRect();
      return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    };
    canvas.onpointerdown = (e) => { drawing = true; pts = [getPt(e)]; canvas.setPointerCapture(e.pointerId); paintMirror(); };
    canvas.onpointermove = (e) => {
      if (!drawing) return;
      const p = getPt(e);
      const prev = pts[pts.length - 1];
      if (prev) ctx.onMirrorStroke?.(prev[0], prev[1], p[0], p[1]);
      pts.push(p);
      paintMirror();
    };
    canvas.onpointerup = () => {
      if (!drawing) return;
      drawing = false;
      const t = VI_TONES[toneIdx];
      const res = recognizeTone(pts, t.id);
      playDanBauTone(t.id, ctx.calm);
      status.textContent = res.matched ? `Lovely! ${t.label} glows on the mirror.` : `Try curving like the guide (${t.hint}).`;
      if (res.matched && toneIdx === 3) ctx.onLearnWord('mo');
    };
    paintMirror();
    extraEl.append(pickRow, status, canvas);
    return;
  }

  if (item.kind === 'fridge') {
    titleEl.textContent = 'Fridge Letter & Accent Magnets';
    bodyEl.textContent = 'Pick a base word, then snap its Vietnamese tone magnet on top!';
    let targetIdx = 0;
    let chosenAccent: ViTone = 'ngang';
    const wrap = document.createElement('div');
    wrap.style.cssText = 'display:flex;flex-direction:column;gap:8px;width:100%';
    const goal = document.createElement('div');
    goal.style.cssText = 'color:#f4c44e;font-size:1.1em;font-weight:700';
    const feedback = document.createElement('div');
    feedback.style.cssText = 'color:#c2b6a0;font-size:0.9em';
    const accentsRow = document.createElement('div');
    accentsRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px';
    const wordsRow = document.createElement('div');
    wordsRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px';

    const updateGoal = () => {
      const sp = FRIDGE_MAGNET_WORDS[targetIdx];
      goal.textContent = `Spell: “${sp.en}” (${sp.base} + tone?)`;
    };
    VI_TONES.forEach((t) => {
      const b = document.createElement('button');
      b.className = 'pill';
      b.textContent = `${t.mark} ${t.id}`;
      b.onclick = () => {
        chosenAccent = t.id;
        playDanBauTone(t.id, ctx.calm);
        const sp = FRIDGE_MAGNET_WORDS[targetIdx];
        if (checkMagnetSpell(sp.base, chosenAccent, sp)) {
          feedback.textContent = `Yes! ${sp.word} — ${sp.en}! Added to your notebook.`;
          ctx.onLearnWord(sp.id);
        } else {
          feedback.textContent = `Close! Listen to ${sp.accentLabel} and try again.`;
        }
      };
      accentsRow.appendChild(b);
    });
    FRIDGE_MAGNET_WORDS.forEach((sp, i) => {
      const b = document.createElement('button');
      b.className = `pill${i === 0 ? ' primary' : ''}`;
      b.textContent = ctx.learnedWords.includes(sp.id) ? `${sp.word} ✓` : sp.en;
      b.onclick = () => {
        targetIdx = i;
        wordsRow.querySelectorAll('button').forEach((x, xi) => x.classList.toggle('primary', xi === i));
        updateGoal();
      };
      wordsRow.appendChild(b);
    });
    updateGoal();
    wrap.append(wordsRow, goal, accentsRow, feedback);
    try {
      const pinned = parseFridgeDrawings(localStorage.getItem(FRIDGE_DRAWINGS_KEY));
      if (pinned.length > 0) {
        const pinLabel = document.createElement('div');
        pinLabel.style.cssText = 'color:#f4ebd8;font-size:0.85em;margin-top:8px';
        pinLabel.textContent = 'Pinned on the fridge:';
        const pinRow = document.createElement('div');
        pinRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin-top:4px';
        for (const drw of pinned.slice(-3)) {
          const thumb = document.createElement('canvas');
          thumb.width = 96;
          thumb.height = 60;
          thumb.style.cssText = 'background:#fbf5e6;border:1.5px solid #c9b998;border-radius:6px;box-shadow:0 2px 6px rgba(0,0,0,0.28)';
          const tctx = thumb.getContext('2d');
          if (tctx) {
            tctx.fillStyle = '#fbf5e6';
            tctx.fillRect(0, 0, thumb.width, thumb.height);
            tctx.strokeStyle = '#2d241e';
            tctx.fillStyle = '#2d241e';
            tctx.lineWidth = 2.6;
            tctx.lineCap = 'round';
            tctx.lineJoin = 'round';
            for (const stroke of drw.strokes) {
              if (stroke.length === 1) {
                tctx.beginPath();
                tctx.arc((stroke[0].x * 0.45 + 0.5) * thumb.width, (-stroke[0].y * 0.45 + 0.5) * thumb.height, 2.5, 0, Math.PI * 2);
                tctx.fill();
              } else if (stroke.length > 1) {
                tctx.beginPath();
                stroke.forEach((p, idx) => {
                  const sx = (p.x * 0.45 + 0.5) * thumb.width;
                  const sy = (-p.y * 0.45 + 0.5) * thumb.height;
                  if (idx === 0) tctx.moveTo(sx, sy);
                  else tctx.lineTo(sx, sy);
                });
                tctx.stroke();
              }
            }
          }
          pinRow.appendChild(thumb);
        }
        wrap.append(pinLabel, pinRow);
      }
    } catch { /* ignore storage errors */ }
    extraEl.appendChild(wrap);
    return;
  }

  if (item.kind === 'winter_list') {
    titleEl.textContent = `Winter List (${ctx.winterChecked.length}/10)`;
    bodyEl.textContent = 'Ten small things to do before Christmas. Checked items brighten the dream.';
    const list = document.createElement('div');
    list.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:6px;width:100%';
    for (const w of WINTER_LIST_ITEMS) {
      const row = document.createElement('label');
      row.className = 'row';
      row.style.cssText = 'background:rgba(255,255,255,0.04);padding:7px 10px;border-radius:10px;cursor:pointer;margin:0';
      const checked = ctx.winterChecked.includes(w.id);
      row.innerHTML = `<span>${w.label}<br><small style="color:#b8ac96">${w.reward}</small></span><input type="checkbox" ${checked ? 'checked' : ''}/>`;
      row.querySelector('input')!.onchange = () => {
        ctx.onToggleWinter(w.id);
        titleEl.textContent = `Winter List (${document.querySelectorAll('#modalFooter input:checked').length}/10)`;
      };
      list.appendChild(row);
    }
    extraEl.appendChild(list);
    return;
  }

  if (item.kind === 'hat_paint') {
    titleEl.textContent = 'Paint the Leaf Hat (Nón lá)';
    bodyEl.textContent = 'Thick brush, cozy colors — saved onto your hat for the dream!';
    const colors = ['#e56c9c', '#4a92d8', '#f4c44e', '#f4ebd8', '#c93322'];
    let curColor = colors[0];
    const palette = document.createElement('div');
    palette.style.cssText = 'display:flex;gap:8px;margin-bottom:8px';
    colors.forEach((col) => {
      const sw = document.createElement('button');
      sw.style.cssText = `width:32px;height:32px;border-radius:99px;background:${col};border:2px solid #fff;cursor:pointer`;
      sw.onclick = () => { curColor = col; };
      palette.appendChild(sw);
    });
    const canvas = document.createElement('canvas');
    canvas.width = 280;
    canvas.height = 160;
    canvas.style.cssText = 'background:#cca05e;border-radius:12px;border:2px solid rgba(244,196,78,0.45);touch-action:none;cursor:crosshair;display:block';
    const c2d = canvas.getContext('2d')!;
    c2d.fillStyle = '#cca05e';
    c2d.fillRect(0, 0, 280, 160);
    if (ctx.hatPaintDataUrl) {
      const img = new Image();
      img.onload = () => c2d.drawImage(img, 0, 0);
      img.src = ctx.hatPaintDataUrl;
    }
    let paint = false;
    const stroke = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      c2d.fillStyle = curColor;
      c2d.beginPath();
      c2d.arc(((e.clientX - r.left) / r.width) * 280, ((e.clientY - r.top) / r.height) * 160, 10, 0, Math.PI * 2);
      c2d.fill();
    };
    canvas.onpointerdown = (e) => { paint = true; stroke(e); };
    canvas.onpointermove = (e) => { if (paint) stroke(e); };
    canvas.onpointerup = () => { paint = false; ctx.onSaveHatPaint(canvas.toDataURL('image/png')); };
    extraEl.append(palette, canvas);
    return;
  }

  if (item.kind === 'toy_pick') {
    titleEl.textContent = 'Choose a toy for tonight';
    bodyEl.textContent = 'One plush comes along into the dream.';
    const toys = [
      ['buffalo', 'Plush water buffalo (trâu)', 'Steady & brave beside the pond'],
      ['bear', 'Red-scarf bear', 'Warm when rooms feel cold'],
      ['star', 'Folded paper star', 'Soft gold glow in Level 2'],
    ];
    for (const [id, name, desc] of toys) {
      const c = document.createElement('button');
      c.className = 'card';
      c.style.borderColor = ctx.chosenToy === id ? '#f4c44e' : '';
      c.innerHTML = `<div class="from">${ctx.chosenToy === id ? 'Coming tonight' : 'Toy'}</div><div class="title">${name}</div><div class="desc">${desc}</div>`;
      c.onclick = () => { ctx.onChooseToy(id); ctx.onClose(); };
      extraEl.appendChild(c);
    }
    return;
  }

  if (item.kind === 'putt') {
    titleEl.textContent = 'Backyard Putt into Coffee Cup';
    bodyEl.textContent = 'Slide power & tap Putt — knock it softly into Paps’ mug!';
    const slider = document.createElement('input');
    slider.type = 'range'; slider.min = '10'; slider.max = '100'; slider.value = '58';
    slider.style.width = '200px';
    const out = document.createElement('div');
    out.style.cssText = 'color:#f4c44e;margin:8px 0';
    out.textContent = 'Aim gently around 55–72%.';
    const btn = document.createElement('button');
    btn.className = 'pill primary';
    btn.textContent = 'Putt!';
    btn.onclick = () => {
      const v = Number(slider.value);
      out.textContent = v >= 52 && v <= 74 ? 'Tock! Clean sink right into the coffee cup!' : v < 52 ? 'Just short on the frosty grass — try a touch firmer!' : 'Overshot the cup past the herbs — ease back!';
      ctx.onBeatTap();
    };
    extraEl.append(slider, out, btn);
    return;
  }

  if (item.kind === 'karaoke') {
    titleEl.textContent = 'Snack Truck Karaoke (108 BPM)';
    bodyEl.textContent = 'Tap on the song beat — same rhythm as Level 1!';
    let hits = 0;
    const out = document.createElement('div');
    out.style.cssText = 'color:#f4c44e;font-weight:700;margin:8px 0';
    out.textContent = '0 / 4 beats sung!';
    const btn = document.createElement('button');
    btn.className = 'pill primary';
    btn.textContent = 'Sing beat!';
    btn.onclick = () => {
      hits++;
      ctx.onBeatTap();
      out.textContent = hits >= 4 ? 'Encore! Pink lights shimmer!' : `${hits} / 4 beats sung!`;
    };
    extraEl.append(out, btn);
    return;
  }

  if (item.kind === 'word_door') {
    const ok = canOpenWordDoor(item.wordDoorId || 'mo', new Set(ctx.learnedWords));
    titleEl.textContent = item.label;
    bodyEl.textContent = ok
      ? 'The ribbon seal parts — “mở” (open) unlocks this door!'
      : 'Spell “mở” on the fridge or draw hỏi (̉) on the hall-bathroom mirror to unlock!';
    return;
  }

  titleEl.textContent = item.label;
  bodyEl.textContent = item.dayLines[ctx.day - 1] ?? item.dayLines[0];
  if (item.learnWord && !ctx.learnedWords.includes(item.learnWord)) {
    ctx.onLearnWord(item.learnWord);
    const badge = document.createElement('div');
    badge.style.cssText = 'color:#f4c44e;font-weight:700;margin-top:6px';
    badge.textContent = `New word remembered in Picture Dictionary!`;
    extraEl.appendChild(badge);
  }
}
