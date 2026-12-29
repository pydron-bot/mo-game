import { SpoonRhythmTracker, type StoryBeatDef } from '../shell/story';
import { resolveMemoryLine } from '../shell/words';
import type { WordsDoc } from '../schema';

/** Rehearse the actual story data and beat tracker independently of combat. */
export function playStory(beats: StoryBeatDef[], start: number, words: WordsDoc) {
  const stage = document.getElementById('stage')!;
  stage.className = 'story';
  document.querySelector('footer')!.remove();
  const chapter = document.querySelector('header strong')!;
  const status = document.querySelector('output')!;
  function play(i: number) {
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
    const rhythm = new SpoonRhythmTracker();
    const tap = element('button', 'Tap back · 0 / 3', 'spoon');
    const pulse = element('progress', '', 'pulse');
    pulse.setAttribute('aria-label', 'Spoon rhythm');
    let last = performance.now();
    const tick = (ms: number) => {
      if (!tap.isConnected) return;
      rhythm.step((ms - last) / 1000);
      last = ms;
      pulse.value = rhythm.demoPulse;
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    tap.onclick = () => {
      const { done } = rhythm.tap();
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
