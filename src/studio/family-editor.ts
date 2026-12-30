import { LIGHTS } from '../people/lights/motion';
import { lightGroups } from './light-controls';
import {
  HOUSE_PEOPLE,
  PERSON_NAME,
  type HousePersonRow,
  type TalkLine,
  type HouseMove,
  type HouseDay,
} from '../house/family';
import { HOUSE_DATA, type HouseFloorId } from '../house/data';
import { buildFloorBoxes, buildFloorDiscs, FIRST_COLLIDERS, UPPER_COLLIDERS } from '../house/geometry';
import { roomAt } from '../house/paint';
import type { MoProjectBundle } from '../schema';
import { approaches, seated, movesFor, type FamilyDoc } from './family';

function el<K extends keyof HTMLElementTagNameMap>(tag: K, text = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}
function field(title: string, node: HTMLElement) {
  const label = el('label', title);
  node.setAttribute('aria-label', title);
  label.append(node);
  return label;
}
function select(title: string, options: string[][], value: string, change: (key: string) => void) {
  const list = el('select');
  for (const [key, name] of options) list.add(new Option(name, key));
  list.value = value;
  list.onchange = () => change(list.value);
  return field(title, list);
}
function button(text: string, click: () => void) {
  const b = el('button', text);
  b.type = 'button';
  b.onclick = click;
  return b;
}
const names = (keys: string[]) => keys.map((k) => [k, k[0].toUpperCase() + k.slice(1)]);
const seats = HOUSE_PEOPLE.filter(
  (p, i, all) => p.seat !== undefined && all.findIndex((q) => q.seat === p.seat && q.floor === p.floor && q.at[0] === p.at[0] && q.at[1] === p.at[1]) === i,
);
const side = 12.4;
function plan(
  rows: HousePersonRow[],
  p: HousePersonRow,
  floor: HouseFloorId,
  place: (at: [number, number]) => void,
) {
  const canvas = el('canvas');
  canvas.width = canvas.height = 800;
  canvas.setAttribute('aria-label', 'Tap to place ' + PERSON_NAME[p.who]);
  const g = canvas.getContext('2d')!;
  g.scale(800 / side, 800 / side);
  for (const room of HOUSE_DATA[floor].rooms) {
    g.beginPath();
    for (const [x, z] of room.outline) g.lineTo(x, z);
    g.closePath();
    g.fillStyle = p.floor === floor && room.id === p.room ? '#365f5b' : '#253f46';
    g.fill();
  }
  const circle = (x: number, z: number, r: number, color: string) => {
    g.beginPath();
    g.arc(x, z, r, 0, Math.PI * 2);
    g.fillStyle = color;
    g.fill();
  };
  g.fillStyle = '#526670';
  for (const b of buildFloorBoxes(floor)) g.fillRect(b.x0, b.z0, b.x1 - b.x0, b.z1 - b.z0);
  for (const d of buildFloorDiscs(floor)) circle(d.x, d.z, d.r, '#526670');
  for (const s of floor === 'first' ? FIRST_COLLIDERS : UPPER_COLLIDERS) {
    g.lineWidth = s.halfThick * 2;
    g.strokeStyle = '#91a6aa';
    g.beginPath();
    g.moveTo(s.ax, s.az);
    g.lineTo(s.bx, s.bz);
    g.stroke();
  }
  const approach = approaches(p.day, rows).get(p.who);
  if (approach?.floor === floor) circle(approach.x, approach.z, 0.16, '#ffcd92');
  for (const q of rows.filter((q) => q.day === p.day && q.floor === floor)) {
    const [x, z] = q.at;
    if (q === p) circle(x + 0.36 * Math.sin(q.yaw), z + 0.36 * Math.cos(q.yaw), 0.12, '#7ee3c9');
    circle(x, z, 0.35, q === p ? '#7ee3c9' : '#c8d5d8');
    g.fillStyle = '#101a20';
    g.textAlign = 'center';
    g.font = 'bold 0.42px system-ui';
    g.fillText(PERSON_NAME[q.who][0], x, z + 0.15);
  }
  canvas.onclick = (e) => {
    const box = canvas.getBoundingClientRect();
    place([
      Math.round((((e.clientX - box.x) * side) / box.width) * 100) / 100,
      Math.round((((e.clientY - box.y) * side) / box.height) * 100) / 100,
    ]);
  };
  return canvas;
}

function lightPanel(doc: FamilyDoc, changed: () => void) {
  const panel = el('details');
  panel.className = 'two-lights';
  panel.append(
    el('summary', 'Two lights'),
    el('p', 'Choose Play here, then Evening to see the lights around Ella.'),
  );
  const refresh: (() => void)[] = [];
  for (const [name, controls] of lightGroups) {
    const group = el('details');
    group.append(el('summary', name));
    for (const c of controls) {
      const slider = el('input');
      slider.type = 'range';
      slider.min = String(c.min);
      slider.max = String(c.max);
      slider.step = String(c.step);
      const label = field(c.title, slider);
      const value = el('span');
      label.append(value);
      slider.oninput = () => {
        c.set((doc.lights ??= structuredClone(LIGHTS)), slider.valueAsNumber);
        value.textContent = slider.value;
        changed();
      };
      refresh.push(() => {
        slider.value = String(c.get(doc.lights ?? LIGHTS));
        value.textContent = slider.value;
      });
      group.append(label);
    }
    panel.append(group);
  }
  const sync = () => refresh.forEach((f) => f());
  panel.append(
    button('Reset lights', () => {
      delete doc.lights;
      sync();
      changed();
    }),
  );
  sync();
  return panel;
}

export function familyEditor(
  form: HTMLFormElement,
  doc: FamilyDoc,
  words: MoProjectBundle['words'],
  changed: () => void,
  key: string,
) {
  const { rows } = doc;
  const lights = lightPanel(doc, changed);
  let index = Math.min(rows.length - 1, Math.max(0, Math.trunc(Number(sessionStorage.getItem(key))) || 0));
  let floor = rows[index].floor;
  const draw = () => {
    sessionStorage.setItem(key, String(index));
    const p = rows[index];
    const root = el('section');
    root.className = 'family wide';
    form.replaceChildren(root);
    const left = el('div'),
      right = el('div');
    root.append(left, right);
    const feedback = el('p', 'Mint marks the selected person. Gold marks Ella.');
    feedback.setAttribute('aria-live', 'polite');
    function reject(text: string) {
      feedback.className = 'error';
      feedback.textContent = text;
    }
    function commit(next: HousePersonRow[], target = index) {
      try {
        for (const day of new Set([p.day, next[target].day])) approaches(day, next);
      } catch (e) {
        reject((e as Error).message);
        return false;
      }
      rows.splice(0, rows.length, ...next);
      index = target;
      floor = rows[index].floor;
      changed();
      draw();
      return true;
    }
    const edit = (q: HousePersonRow) => commit(rows.map((r) => (r === p ? q : r)));
    function place(at: [number, number], seat?: HousePersonRow) {
      const room = roomAt(HOUSE_DATA[floor].rooms, ...at)?.id;
      if (!room) {
        reject('Choose a room inside the house.');
        return;
      }
      const q = structuredClone(p);
      q.at = at;
      q.floor = floor;
      q.room = room;
      delete q.brings;
      if (seat) {
        q.seat = seat.seat;
        q.yaw = seat.yaw;
        q.move = movesFor(q).includes(seat.move) ? seat.move : 'sit';
        if (seat.brings && q.move === 'color') q.brings = { ...seat.brings };
      } else {
        delete q.seat;
        if (seated.includes(q.move)) q.move = 'breathe';
      }
      if (seat) delete q.busy;
      for (const l of [...q.lines, q.again]) {
        if (l.move && !movesFor(q).includes(l.move)) delete l.move;
      }
      edit(q);
    }
    const controls = el('div');
    controls.className = 'pair';
    left.append(
      lights,
      select(
        'Visit',
        rows.map((q, i) => [String(i), 'Day ' + q.day + ' · ' + PERSON_NAME[q.who] + ' · ' + q.room]),
        String(index),
        (k) => {
          index = Number(k);
          floor = rows[index].floor;
          draw();
        },
      ),
      controls,
    );
    controls.append(
      select(
        'Day · swaps visits',
        ['1', '2', '3'].map((k) => [k, k]),
        String(p.day),
        (k) => {
          const day = Number(k) as HouseDay;
          const next = rows.map((q) =>
            q === p ? { ...p, day } : q.who === p.who && q.day === day ? { ...q, day: p.day } : q,
          );
          if (!commit(next)) controls.querySelector('select')!.value = String(p.day);
        },
      ),
      select(
        'View floor',
        [
          ['first', 'Downstairs'],
          ['upper', 'Upstairs'],
        ],
        floor,
        (k) => {
          floor = k as HouseFloorId;
          draw();
        },
      ),
    );
    left.append(
      el('strong', 'Tap open floor to move ' + PERSON_NAME[p.who]),
      plan(rows, p, floor, (at) => place(at)),
      feedback,
    );
    const places = el('nav');
    for (const s of seats.filter((s) => s.floor === floor)) {
      places.append(button('Sit · ' + s.room + (s.room === 'table' ? (s.yaw < 0 ? ' right' : ' left') : ''), () => place([...s.at], s)));
    }
    left.append(places);
    const position = el('div');
    position.className = 'pair';
    const coords = p.at.map((v, i) => {
      const n = el('input');
      n.type = 'number';
      n.step = '0.01';
      n.value = String(v);
      position.append(field(i ? 'Z · m' : 'X · m', n));
      return n;
    });
    left.append(
      position,
      button('Place at X, Z', () => place([coords[0].valueAsNumber, coords[1].valueAsNumber])),
    );
    const guests = el('nav');
    for (const who of ['nana', 'paps'] as const) {
      if (rows.some((r) => r.day === p.day && r.who === who)) continue;
      guests.append(
        button('Invite ' + PERSON_NAME[who], () => {
          const source = rows.find((r) => r.who === who) ?? HOUSE_PEOPLE.find((r) => r.who === who)!;
          const guest = structuredClone({ ...source, day: p.day });
          for (const l of [...guest.lines, guest.again])
            if (l.learn && !words.learnWords.some((w) => w.id === l.learn)) delete l.learn;
          commit([...rows, guest], rows.length);
        }),
      );
    }
    if (p.who === 'nana' || p.who === 'paps') {
      guests.append(
        button('Remove visit', () =>
          commit(
            rows.filter((r) => r !== p),
            0,
          ),
        ),
      );
    }
    left.append(guests);
    const moves = movesFor(p);
    const pose = el('div');
    pose.className = 'pair';
    pose.append(
      select('Everyday move', names(moves), p.move, (k) => {
        const q = { ...p, move: k as HouseMove, busy: k === 'stir' };
        if (k !== 'color') delete q.brings;
        if (k === 'color')
          q.brings = { x: p.at[0] + 0.42 * Math.sin(p.yaw), z: p.at[1] + 0.42 * Math.cos(p.yaw), r: 0.27 };
        if (!edit(q)) pose.querySelector('select')!.value = p.move;
      }),
    );
    const yaw = el('input');
    yaw.type = 'number';
    yaw.step = '1';
    yaw.value = String(Math.round((p.yaw * 180) / Math.PI));
    yaw.disabled = p.seat !== undefined;
    yaw.onchange = () => {
      if (Number.isFinite(yaw.valueAsNumber)) edit({ ...p, yaw: (yaw.valueAsNumber * Math.PI) / 180 });
    };
    pose.append(field('Heading · °', yaw));
    right.append(pose);
    const line = (l: TalkLine, i: number) => {
      const group = el('section');
      group.className = 'speech';
      const who = el('div');
      who.className = 'pair';
      who.append(
        select(
          i < 0 ? 'On return' : 'Line ' + (i + 1),
          [
            [p.who, PERSON_NAME[p.who]],
            ['ella', 'Ella'],
          ],
          l.who,
          (k) => {
            l.who = k as TalkLine['who'];
            if (k === 'ella') delete l.move;
            changed();
            draw();
          },
        ),
      );
      if (l.who !== 'ella')
        who.append(
          select('Gesture', [['', 'Everyday'], ...names(moves)], l.move ?? '', (k) => {
            if (k) l.move = k as HouseMove;
            else delete l.move;
            changed();
          }),
        );
      const input = el('textarea');
      input.maxLength = 92;
      input.required = true;
      input.rows = 3;
      input.value = l.text;
      input.setAttribute('aria-label', i < 0 ? 'Return text' : 'Line ' + (i + 1) + ' text');
      input.oninput = () => {
        l.text = input.value;
        changed();
      };
      group.append(
        who,
        input,
        select(
          'Teach a word',
          [['', 'None'], ...words.learnWords.map((w) => [w.id, w.vi + ' · ' + w.en])],
          l.learn ?? '',
          (k) => {
            if (k) l.learn = k;
            else delete l.learn;
            changed();
          },
        ),
      );
      if (i >= 0) {
        const nav = el('nav');
        if (i)
          nav.append(
            button('↑ Earlier', () => {
              p.lines.splice(i - 1, 0, ...p.lines.splice(i, 1));
              changed();
              draw();
            }),
          );
        if (p.lines.length > 1)
          nav.append(
            button('Remove', () => {
              p.lines.splice(i, 1);
              changed();
              draw();
            }),
          );
        group.append(nav);
      }
      right.append(group);
    };
    right.append(
      el('strong', 'First conversation'),
      el('small', 'Pair *stars* around Vietnamese. Include the word you select.'),
    );
    p.lines.forEach(line);
    right.append(
      button('Add line', () => {
        p.lines.push({ who: 'ella', text: '' });
        changed();
        draw();
        form.querySelectorAll('textarea')[p.lines.length - 1].focus();
      }),
    );
    line(p.again, -1);
  };
  draw();
  return () => index;
}
