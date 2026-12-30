import { HouseTalk, PERSON_NAME, type TalkLine } from '../house/family';
import { updateStairFloor } from '../house/geometry';
import { MoRenderer } from '../render';
import type { MoProjectBundle } from '../schema';
import { approaches, type FamilyDoc } from './family';

export async function rehearse(
  { rows }: FamilyDoc,
  index: number,
  words: MoProjectBundle['words'],
  webgl: boolean,
) {
  const person = rows[index] ?? rows[0];
  const { x, z, floor } = approaches(person.day, rows).get(person.who)!;
  const { y } = updateStairFloor(x, z, floor);
  const status = document.querySelector('output')!;
  const stage = document.getElementById('stage')!;
  stage.setAttribute('aria-label', 'Conversation rehearsal');
  document.querySelector('header strong')!.textContent = 'Day ' + person.day + ' · ' + PERSON_NAME[person.who];
  const next = document.querySelector<HTMLButtonElement>('#hit')!;
  const reset = document.querySelector<HTMLButtonElement>('#dash')!;
  next.disabled = reset.disabled = true;
  next.textContent = 'Next';
  reset.textContent = 'Restart';
  const note = document.getElementById('note')!;
  note.parentElement!.classList.add('rehearsal');
  const view = await MoRenderer.create(stage, webgl, true, (msg) => (status.value = msg), 'phone');
  view.setTitleMode(false);
  view.setHouseMode(true);
  view.setHouseDay(person.day, rows);
  status.dataset.backend = view.pipeline.info.backendName;
  let talk = new HouseTalk(),
    returning = false;
  function show(line: TalkLine) {
    view.setHouseTalk(person, line);
    note.replaceChildren();
    const name = document.createElement('b');
    name.textContent = PERSON_NAME[line.who] + '  ';
    note.append(name);
    line.text.split('*').forEach((part, i) => {
      if (i % 2) {
        const vi = document.createElement('em');
        vi.lang = 'vi';
        vi.textContent = part;
        note.append(vi);
      } else note.append(part);
    });
    const word = words.learnWords.find((w) => w.id === line.learn);
    if (word) {
      const learn = document.createElement('small');
      learn.textContent = word.vi + ' · ' + word.en;
      note.append(learn);
    }
    next.textContent = returning ? 'Replay' : talk.last ? 'Visit again' : 'Next';
    status.value = returning ? 'Return' : 'Line ' + (person.lines.indexOf(line) + 1) + ' / ' + person.lines.length;
  }
  function start() {
    talk = new HouseTalk();
    returning = false;
    show(talk.start(person));
  }
  reset.onclick = start;
  next.onclick = () => {
    if (returning) return start();
    const line = talk.next();
    if (line) show(line);
    else {
      returning = true;
      show(talk.start(person));
    }
  };
  window.onresize = () => view.resize(innerWidth, innerHeight);
  start();
  let last = 0;
  function frame(time: number) {
    const dt = last ? Math.min(0.1, (time - last) / 1000) : 0;
    last = time;
    view.syncHouse(x, y, z, person.at[0] - x, person.at[1] - z, 0, floor, null, null, dt);
    if (view.pipeline.failed) {
      status.value = 'Renderer unavailable';
      next.disabled = reset.disabled = true;
      return;
    }
    next.disabled = reset.disabled = false;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
