import { createStage, palm } from '../acting/stage';
import { openingTake } from '../acting/take';
import { viewport } from './viewport';
import { SpoonRhythmTracker, type StoryBeatDef } from '../shell/story';
import { resolveMemoryLine } from '../shell/words';
import type { WordsDoc } from '../schema';

/** Rehearse the actual story data and beat tracker independently of combat. */
export async function playStory(beats: StoryBeatDef[], start: number, words: WordsDoc) {
  const stage = document.getElementById('stage')!;
  stage.className = 'story';
  document.querySelector('footer')!.remove();
  const chapter = document.querySelector('header strong')!;
  const status = document.querySelector('output')!;
  const canvas = document.createElement('canvas');
  const cast = createStage();
  canvas.className = 'take';
  stage.append(canvas);
  const view = await viewport(canvas, cast.group);
  status.dataset.backend = canvas.dataset.backend;
  let frame = 0;
  let resized = false;
  const observer = new ResizeObserver(() => {
    resized = true;
  });
  observer.observe(canvas);
  window.addEventListener('pagehide', (event) => {
    if (!event.persisted) {
      cancelAnimationFrame(frame);
      observer.disconnect();
      cast.dispose();
      view.dispose();
    }
  });
  function play(i: number) {
    cancelAnimationFrame(frame);
    const beat = beats[i];
    chapter.textContent = beat.kind;
    status.value = i + 1 + ' / ' + beats.length;
    const sheet = document.createElement('article');
    function element<K extends keyof HTMLElementTagNameMap>(tag: K, text: string, id = '') {
      const node = document.createElement(tag);
      node.textContent = text;
      if (id) node.id = id;
      sheet.append(node);
      return node;
    }
    stage.replaceChildren(sheet);
    sheet.append(canvas);
    const take = beat.take ?? openingTake(beat.kind);
    const controls = element('nav', '');
    const pause = element('button', 'Pause', 'hold');
    const time = element('input', '', 'seek-take');
    time.type = 'range';
    time.min = '0';
    time.max = String(take.duration);
    time.step = '0.01';
    time.value = '0';
    time.setAttribute('aria-label', 'Scene time');
    const elapsed = element('output', '');
    controls.append(pause, time, elapsed);
    let running = true,
      clock = 0,
      last = performance.now(),
      seek = true;
    const rhythm = new SpoonRhythmTracker();
    const render = (dt: number) => {
      time.value = String(clock);
      elapsed.value = clock.toFixed(2) + ' s';
      const pulse =
        beat.rhythm && !rhythm.completed ? rhythm.demoPulse : Math.max(0, 1 - Math.abs(clock - 3.45) * 6);
      const { child, adult, touching } = cast.sample(
        beat.kind,
        take,
        clock,
        dt,
        view.camera,
        pulse,
        rhythm.lastTapFlash,
      );
      if (!dt) canvas.dataset.palmGap = touching ? String(palm(child, 'L').distanceTo(palm(adult, 'R'))) : '';
      view.render();
    };
    time.oninput = () => {
      running = false;
      pause.textContent = 'Play';
      clock = time.valueAsNumber;
      seek = true;
    };
    pause.onclick = () => {
      if (clock >= take.duration) {
        clock = 0;
        seek = true;
      }
      running = !running;
      pause.textContent = running ? 'Pause' : 'Play';
    };
    function animate(ms: number) {
      const dt = Math.max(0, Math.min(0.1, (ms - last) / 1000));
      last = ms;
      if (running) {
        clock = Math.min(take.duration, clock + dt);
        if (rhythm.completed) rhythm.lastTapFlash = Math.max(0, rhythm.lastTapFlash - dt * 3);
        render(seek ? 0 : dt);
        seek = false;
        if (clock >= take.duration) {
          running = false;
          pause.textContent = 'Replay';
        }
      }
      if (!running && (seek || resized)) {
        render(0);
        seek = false;
      }
      resized = false;
      frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
    element('h1', beat.caption);
    element('p', beat.subline);
    const reveal = () => {
      const line = words.lines.find((l) => l.id === beat.lineId);
      if (line) {
        element('h2', line.vi).lang = 'vi';
        const english = element('p', '', 'translation');
        const help = element('button', '', 'help');
        let hints = false;
        const render = () => {
          english.textContent = resolveMemoryLine(line, new Set(), hints ? 'more' : 'normal')
            .parts.map((p) => p.display)
            .join(' ');
          help.textContent = hints ? 'Hide hints' : 'Show hints';
        };
        render();
        help.onclick = () => {
          hints = !hints;
          render();
        };
      }
      if (beat.ellaReply) element('p', beat.ellaReply);
      const last = i === beats.length - 1;
      element('button', last ? 'Replay' : 'Continue', 'next').onclick = () => play(last ? start : i + 1);
    };
    if (!beat.rhythm) {
      reveal();
      return;
    }

    const tap = element('button', 'Tap back · 0 / 3', 'spoon');
    const pulse = element('progress', '', 'pulse');
    pulse.setAttribute('aria-label', 'Spoon rhythm');
    let previous = performance.now();
    const tick = (ms: number) => {
      if (!tap.isConnected) return;
      rhythm.step((ms - previous) / 1000);
      previous = ms;
      pulse.value = rhythm.demoPulse;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    tap.onclick = () => {
      const { done } = rhythm.tap();
      clock = Math.min(take.duration, done ? 3 : 2.25);
      running = true;
      pause.textContent = 'Pause';
      tap.textContent = 'Tap back · ' + rhythm.taps + ' / ' + rhythm.targetTaps;
      if (done) {
        tap.remove();
        pulse.remove();
        reveal();
      }
    };
  }
  play(start);
}
