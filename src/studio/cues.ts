import { MoAudio } from '../audio';
import { RoomSong, lanes, worldTrack, type WorldTrack } from '../rules/song';
import type { LevelDoc } from '../schema';

const titles = { drum: 'Drum', light: 'Light', motion: 'Gesture', chime: 'Chime' };
const steps = ['1', 'e', '&', 'a', '2', 'e', '&', 'a', '3', 'e', '&', 'a', '4', 'e', '&', 'a'];
const strength = ['Off', 'Soft', 'Strong'];

/** One bar of sixteenths. Touch targets stay full size on the narrowest phone. */
export function cuePanel(level: LevelDoc, change: () => void) {
  const sheet = document.createElement('details');
  sheet.className = 'cues';
  const track: WorldTrack = level.musicCues ?? worldTrack(level.id === 'lantern_street');
  const summary = document.createElement('summary');
  sheet.append(summary);
  const save = () => {
    level.musicCues = track;
    caption();
    change();
  };
  const notes = 'C C♯ D E♭ E F F♯ G A♭ A B♭ B'.split(' ');
  const caption = () => (summary.textContent = 'Music cues · ' + track.bpm + ' BPM · ' + notes[track.tonic]);
  caption();
  const tools = document.createElement('nav');
  function label(text: string, control: HTMLElement) {
    const el = document.createElement('label');
    control.setAttribute("aria-label",text);
    el.append(text, control);
    tools.append(el);
  }
  const tempo = document.createElement('input');
  tempo.type = 'number';
  tempo.min = '60';
  tempo.max = '160';
  tempo.required = true;
  tempo.value = String(track.bpm);
  const key = document.createElement('select');
  notes.forEach((n, i) => key.add(new Option(n, String(i))));
  key.value = String(track.tonic);
  label('Tempo', tempo);
  label('Root', key);
  const start = document.createElement('button');
  const notice = document.createElement('button');
  start.type = notice.type = 'button';
  start.textContent = 'Listen';
  notice.textContent = 'Để ý';
  notice.setAttribute('aria-pressed', 'false');
  tools.append(start, notice);
  const grid = document.createElement('div');
  grid.className = 'cue-grid';
  const hint = document.createElement('p');
  hint.textContent = 'One bar · Tap to cycle off, soft and strong. Swipe to see later beats.';
  sheet.append(tools, hint, grid);
  const columns: HTMLElement[][] = steps.map(() => []);
  for (const lane of ['time', ...lanes] as const) {
    const name = document.createElement('strong');
    name.textContent = lane === 'time' ? 'Beat' : titles[lane];
    grid.append(name);
    steps.forEach((step, i) => {
      if (lane === 'time') {
        const tick = document.createElement('span');
        tick.textContent = step;
        grid.append(tick);
        columns[i].push(tick);
        return;
      }
      const button = document.createElement('button');
      button.type = 'button';
      const paint = () => {
        const n = track[lane][i] * 2;
        button.dataset.weight = String(n);
        button.setAttribute('aria-label', titles[lane] + ' step ' + (i + 1) + ' · ' + strength[n]);
        button.textContent = ['·', '●', '◆'][n];
      };
      button.onclick = () => {
        track[lane][i] = (track[lane][i] + 0.5) % 1.5;
        paint();
        save();
      };
      paint();
      columns[i].push(button);
      grid.append(button);
    });
  }
  let player: MoAudio | undefined,
    frame = 0,
    current = -1;
  function cursor(index: number) {
    if (current === index) return;
    columns[current]?.forEach((el) => el.classList.remove('now'));
    columns[index]?.forEach((el) => el.classList.add('now'));
    current = index;
  }
  function stop() {
    cancelAnimationFrame(frame);
    player?.dispose();
    player = undefined;
    cursor(-1);
    start.textContent = 'Listen';
    document.removeEventListener('visibilitychange', stop);
    window.removeEventListener('pagehide', stop);
  }
  tempo.oninput = () => {
    stop();
    if (!tempo.validity.valid) return;
    track.bpm = tempo.valueAsNumber;
    save();
  };
  key.onchange = () => {
    stop();
    track.tonic = Number(key.value);
    save();
  };
  notice.onclick = () =>
    notice.setAttribute('aria-pressed', String(notice.getAttribute('aria-pressed') !== 'true'));
  start.onclick = () => {
    if (player) return stop();
    if (!tempo.reportValidity()) return;
    player = new MoAudio(true);
    player.unlock();
    const song = new RoomSong(track);
    let last = performance.now(),
      seconds = song.clock.secondsPerBeat * 4;
    start.textContent = 'Stop';
    document.addEventListener('visibilitychange', stop);
    window.addEventListener('pagehide', stop);
    const tick = (now: number) => {
      if (!sheet.isConnected || !sheet.open || !player) return stop();
      const quiet = notice.getAttribute('aria-pressed') === 'true';
      const rate = quiet ? 0.5 : 1;
      seconds += Math.max(0, now - last) * 0.001 * rate;
      last = now;
      song.tick(seconds, rate);
      player.follow(song, quiet);
      cursor(song.clock.step % 16);
      frame = requestAnimationFrame(tick);
    };
    tick(last);
  };
  return sheet;
}
