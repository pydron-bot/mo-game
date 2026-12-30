import { looks, gestures, openingTake, type PerformanceKey } from '../acting/take';
import type { StoryBeatDef } from '../shell/story';
import type { DirectorCameraKey } from 'fresnel-engine/experimental';

function element<K extends keyof HTMLElementTagNameMap>(tag: K, text = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}
function field(text: string, control: HTMLElement) {
  const label = element('label', text);
  control.setAttribute('aria-label', text);
  label.append(control);
  return label;
}
function button(text: string, click: () => void) {
  const b = element('button', text);
  b.type = 'button';
  b.onclick = click;
  return b;
}

/** Select a key on one of three parallel tracks. Every edit is stored on the scene. */
export function editTake(form: HTMLElement, beat: StoryBeatDef, changed: () => void) {
  const root = element('section');
  root.className = 'take-editor wide';
  form.append(root);
  let track = 0,
    index = 0;
  function draw() {
    root.replaceChildren(element('strong', 'Performance · seconds'));
    if (!beat.take) {
      root.append(
        button('Add performance', () => {
          beat.take = openingTake(beat.kind);
          changed();
          draw();
        }),
      );
      return;
    }
    const take = beat.take;
    const tracks: Array<Array<PerformanceKey | DirectorCameraKey>> = [
      ...take.actors.map((a) => a.keys),
      take.camera,
    ];
    const keys = tracks[track];
    const key = keys[index];
    const names = [...take.actors.map((a) => a.name), 'camera'];
    const length = element('input');
    length.type = 'number';
    length.min = '0.1';
    length.max = '180';
    length.step = 'any';
    length.required = true;
    length.value = String(take.duration);
    length.onchange = () => {
      if (length.checkValidity()) {
        take.duration = length.valueAsNumber;
        changed();
        draw();
      }
    };
    const tools = element('nav');
    tools.append(
      field('Duration', length),
      button('Restore staging', () => {
        beat.take = openingTake(beat.kind);
        index = track = 0;
        changed();
        draw();
      }),
    );
    root.append(tools);
    tracks.forEach((row, i) => {
      const rail = element('div');
      rail.className = 'cue-rail';
      rail.append(element('span', names[i]));
      for (const [j, k] of row.entries()) {
        const b = button(k.time.toFixed(2) + ' · ' + ('gesture' in k ? k.gesture : k.ease), () => {
          track = i;
          index = j;
          draw();
        });
        if (i === track && index === j) b.setAttribute('aria-current', 'true');
        rail.append(b);
      }
      root.append(rail);
    });
    const panel = element('div');
    panel.className = 'grid';
    const numeric = (name: string, initial: number, apply: (n: number) => void) => {
      const input = element('input');
      input.type = 'number';
      input.step = 'any';
      input.value = String(initial);
      input.required = true;
      if (name === 'Time' && index === 0) input.readOnly = true;
      input.oninput = () => {
        apply(input.valueAsNumber);
        changed();
      };
      input.onchange = () => {
        if (name === 'Time' && input.checkValidity()) draw();
      };
      panel.append(field(name, input));
    };
    const pick = <K extends string>(name: string, current: K, options: readonly K[], set: (n: K) => void) => {
      const select = element('select');
      for (const k of options) select.add(new Option(k, k));
      select.value = current;
      select.onchange = () => {
        set(select.value as K);
        changed();
        draw();
      };
      panel.append(field(name, select));
    };
    numeric('Time', key.time, (n) => (key.time = n));
    pick('Transition', key.ease, ['smooth', 'linear', 'cut'], (v) => (key.ease = v));
    numeric('X', key.x, (n) => (key.x = n));
    numeric('Z', key.z, (n) => (key.z = n));
    if ('gesture' in key) {
      numeric('Yaw · degrees', key.yaw, (n) => (key.yaw = n));
      pick('Gesture', key.gesture, gestures, (v) => (key.gesture = v));
      pick('Look at', key.look, looks, (v) => (key.look = v));
      const line = element('input');
      line.value = key.words;
      line.maxLength = 150;
      line.oninput = () => {
        key.words = line.value;
        changed();
      };
      panel.append(field('Silent line', line));
    } else {
      for (const [k, title] of [
        ['y', 'Height'],
        ['targetX', 'Aim X'],
        ['targetY', 'Aim height'],
        ['targetZ', 'Aim Z'],
        ['fov', 'Field of view'],
      ] as const)
        numeric(title, key[k], (n) => (key[k] = n));
    }
    const nav = element('nav');
    const next = keys[index + 1]?.time ?? take.duration;
    if (next - key.time > 0.02)
      nav.append(
        button('Insert after', () => {
          const t = key.time + (next - key.time) * 0.5;
          keys.splice(++index, 0, { ...key, time: t });
          changed();
          draw();
        }),
      );
    if (index)
      nav.append(
        button('Remove key', () => {
          keys.splice(index--, 1);
          changed();
          draw();
        }),
      );
    root.append(panel, nav);
  }
  draw();
}
