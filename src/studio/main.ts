import { editTake } from './take-editor';
import type { StoryBeatDef } from '../shell/story';
import { HOUSE_PEOPLE } from '../house/family';
import { familyEditor } from './family-editor';
import { familyKind, checkFamily, type FamilyDoc } from './family';
import { OPENING_STORY_BEATS } from '../shell/story';
import { storyKind } from './scenes';
import {
  MemoryProjectBackend,
  IndexedProjectBackend,
  ProjectStore,
  projectRef,
  type GameProject,
} from 'fresnel-engine/experimental';
import { choices, collection } from './collections';
import { defaultStage } from '../rules/staging';
import { editRoute } from './route';
import { cuePanel } from './cues';
import { MO_DOC_KINDS, type LevelDoc, type MoProjectBundle } from '../schema';
import { moKinds, archive, saveDoc, importGame, putGame, gameData } from './project';

const $ = <E extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<E>(selector)!;
const store = new ProjectStore(new IndexedProjectBackend('mo-studio-projects'), { kinds: moKinds });
const status = $('[role=status]'),
  picker = $<HTMLSelectElement>('#project'),
  form = $<HTMLFormElement>('form'),
  kind = $<HTMLSelectElement>('#kind'),
  doc = $<HTMLSelectElement>('#doc');
let visit: (() => number) | undefined;
let bundle: MoProjectBundle;
let project: GameProject,
  id = '',
  dirty = false,
  busy = false;
let value: Record<string, unknown>;
const last = 'mo-studio-project-id';
function note(text: string, error = false) {
  status.textContent = text;
  status.classList.toggle('error', error);
}
async function run(action: () => Promise<void>) {
  if (busy) return;
  busy = true;
  document.querySelector('main')!.inert = true;
  document.querySelector('header')!.inert = true;
  try {
    await action();
  } catch (e) {
    note(e instanceof Error ? e.message : String(e), true);
  } finally {
    busy = false;
    document.querySelector('main')!.inert = false;
    document.querySelector('header')!.inert = false;
  }
}
function label(key: string) {
  return key
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replaceAll('_', ' ')
    .replace(/^./, (c) => c.toUpperCase());
}
function changed() {
  dirty = true;
  note('Unsaved edits');
}
function action(title: string, handler: () => void, disabled = false) {
  const b = document.createElement('button');
  b.type = 'button';
  b.disabled = disabled;
  b.textContent = title;
  b.onclick = handler;
  return b;
}
function draw(parent: HTMLElement, source: Record<string, unknown>, path = '') {
  const items = Object.entries(source);
  if (!path && kind.value === MO_DOC_KINDS.level) {
    const level = source as unknown as LevelDoc;
    const stage = defaultStage(level.id);
    if (stage && !level.stage) {
      level.stage = stage;
      items.unshift(['stage', stage]);
    }
    if (level.weatherStrength === undefined) items.push(['weatherStrength', 0.65]);
    if (level.wind === undefined) items.push(['wind', 0.32]);
    // The archive sorts keys. Keep room controls together after reopening.
    const priority = ['stage', 'weather', 'weatherStrength', 'wind'];
    const rank = (key: string) => priority.includes(key) ? priority.indexOf(key) : priority.length;
    items.sort(([a], [b]) => rank(a) - rank(b));
    if (stage) {
      for (const key of ['pieceIds', 'pieceCountMax', 'pieceCountMin', 'waves']) {
        const i = items.findIndex(([field]) => field === key);
        if (i >= 0) items.splice(i, 1);
      }
    }
    const hint = document.createElement('p');
    hint.textContent = 'Weather strength runs from 0 to 1. Wind runs from −3 to 3 m/s.' +
      (stage ? level.id === 'mirror_stage' ? ' Stage sets Mirror Girl’s start in metres.' : ' Stage moves and resizes the centrepiece in metres.' : '');
    parent.append(hint, cuePanel(level, changed));
  }
  const list = Array.isArray(source) ? source : undefined;
  const group = list && collection(path, bundle);
  const redraw = (index: number) => {
    changed();
    const summary = parent.previousElementSibling;
    if (summary) summary.textContent = summary.textContent!.split(' · ')[0] + ' · ' + list!.length;
    parent.replaceChildren();
    draw(parent, source, path);
    const item = parent.querySelector<HTMLElement>(':scope > [data-index="' + index + '"]');
    if (item instanceof HTMLDetailsElement) item.open = true;
    item?.scrollIntoView({ block: 'nearest' });
  };
  if (group && list)
    parent.append(
      action(
        'Add ' + group.label,
        () => {
          list.push(group.create());
          redraw(list.length - 1);
        },
        list.length >= (group.max ?? Infinity),
      ),
    );
  function row(item: HTMLElement, key: string) {
    parent.append(item);
    if (!group || !list) return;
    const index = Number(key);
    item.dataset.index = key;
    const buttons = document.createElement('nav');
    buttons.className = 'row-actions';
    buttons.append(
      action(
        'Move up',
        () => {
          [list[index - 1], list[index]] = [list[index], list[index - 1]];
          redraw(index - 1);
        },
        !index,
      ),
      action(
        'Remove ' + group.label,
        () => {
          list.splice(index, 1);
          redraw(Math.max(0, index - 1));
        },
        list.length <= (group.min ?? 0),
      ),
    );
    parent.append(buttons);
  }
  if (!path && kind.value === storyKind) {
    editTake(parent, source as unknown as StoryBeatDef, changed);
    const takeKey = items.findIndex(([k]) => k === 'take');
    if (takeKey >= 0) items.splice(takeKey, 1);
    for (const key of ['lineId', 'rhythm', 'ellaReply'])
      if (!Object.hasOwn(source, key)) items.push([key, key === 'rhythm' ? false : '']);
  }
  if (path.match(/\/parts\/\d+$/)) {
    if (!Object.hasOwn(source, 'learnWord')) items.push(['learnWord', '']);
    const keys = ['vi', 'en', 'learnWord'];
    items.sort(([a], [b]) => keys.indexOf(a) - keys.indexOf(b));
  }
  for (const [key, v] of items) {
    if (!path && key === 'musicCues') continue;
    const title = Array.isArray(source) ? String(Number(key) + 1) : label(key);
    if (v && typeof v === 'object') {
      const child = v as Record<string, unknown>;
      const details = document.createElement('details'),
        summary = document.createElement('summary'),
        grid = document.createElement('div');
      const hint = child.vi ?? child.label ?? child.name ?? child.kind ?? child.id;
      summary.textContent =
        title + (Array.isArray(v) ? ' · ' + v.length : hint ? ' · ' + String(hint).slice(0, 66) : '');
      grid.className = 'grid';
      details.append(summary, grid);
      row(details, key);
      const render = () => {
        if (!grid.childElementCount) draw(grid, child, path + '/' + key);
      };
      details.ontoggle = () => {
        if (details.open) render();
      };
      if (key === 'stage' || key === 'parts' || key === 'mood' || path.endsWith('/parts')) {
        details.open = true;
        render();
      }
      continue;
    }
    if (v === null) continue;
    const field = document.createElement('label');
    field.textContent =
      key === 'learnWord' ? 'Word needed' : key === 'vi' ? 'Vietnamese' : key === 'en' ? 'English' : title;
    const pick =
      kind.value === storyKind && key === 'lineId'
        ? [{ id: '', label: 'No dialogue' }, ...bundle.words.lines.map((l) => ({ id: l.id, label: l.vi }))]
        : kind.value === storyKind && key === 'kind'
          ? ['table', 'phone', 'memory', 'bed'].map((id) => ({ id, label: label(id) }))
          : choices(path, key, bundle);
    if (pick) {
      const select = document.createElement('select');
      select.setAttribute('aria-label', field.textContent!);
      for (const choice of pick) select.add(new Option(choice.label, choice.id));
      select.value = String(v);
      select.onchange = () => {
        source[key] = select.value;
        changed();
      };
      field.append(select);
      row(field, key);
      continue;
    }
    if (key === 'learnWord') {
      const select = document.createElement('select');
      select.add(new Option('Always visible', ''));
      for (const w of value.learnWords as { id: string; vi: string; en: string }[])
        select.add(new Option(w.vi + ' · ' + w.en, w.id));
      select.value = String(v);
      select.onchange = () => {
        if (select.value) source[key] = select.value;
        else delete source[key];
        dirty = true;
        note('Unsaved edits');
      };
      field.append(select);
      parent.append(field);
      continue;
    }
    const input = document.createElement('input');
    input.type =
      typeof v === 'number'
        ? 'number'
        : typeof v === 'boolean'
          ? 'checkbox'
          : /^#[0-9a-f]{6}$/i.test(String(v))
            ? 'color'
            : 'text';
    if (input.type === 'checkbox') input.checked = Boolean(v);
    else input.value = String(v);
    if (input.type === 'number') {
      input.step = 'any';
      input.required = true;
    }
    input.readOnly = key === 'id' || key === 'version';
    input.oninput = () => {
      source[key] =
        input.type === 'number' ? input.valueAsNumber : input.type === 'checkbox' ? input.checked : input.value;
      dirty = true;
      note('Unsaved edits');
    };
    field.append(input);
    row(field, key);
  }
}
function known(kind: string) {
  return kind === familyKind || kind === storyKind || Object.values<string>(MO_DOC_KINDS).includes(kind);
}
function choose(next: string) {
  if (dirty && !confirm('Discard unsaved edits?')) {
    fillLists();
    return;
  }
  void run(() => display(next));
}
function entries() {
  const keys = [...Object.values<string>(MO_DOC_KINDS), storyKind, familyKind];
  return Object.entries(project.manifest.documents)
    .filter(([, d]) => known(d.kind))
    .sort(([, a], [, b]) => keys.indexOf(a.kind) - keys.indexOf(b.kind) || a.name.localeCompare(b.name));
}
function fillLists() {
  const current = project.manifest.documents[id];
  kind.replaceChildren();
  doc.replaceChildren();
  $('#library').replaceChildren();
  for (const k of new Set(entries().map(([, e]) => e.kind))) kind.add(new Option(moKinds.label(k), k));
  $('#add-family').hidden = entries().some(([, d]) => d.kind === familyKind);
  $('#opening').hidden = entries().some(([, d]) => d.kind === storyKind);
  kind.value = current.kind;
  for (const [key, d] of entries()) {
    if (d.kind !== current.kind) continue;
    doc.add(new Option(d.name, key));
    const b = document.createElement('button');
    b.textContent = d.name;
    b.onclick = () => choose(key);
    if (key === id) b.setAttribute('aria-current', 'true');
    $('#library').append(b);
  }
  doc.value = id;
}
async function display(next: string) {
  const data = await project.read<Record<string, unknown>>(next);
  id = next;
  sessionStorage.setItem(last + '/' + project.manifest.id, id);
  value = structuredClone(data);
  dirty = false;
  fillLists();
  $('h1').textContent = project.manifest.documents[id].name;
  form.replaceChildren();
  visit = undefined;
  if (kind.value === familyKind)
    visit = familyEditor(
      form,
      value as unknown as FamilyDoc,
      bundle.words,
      changed,
      last + '/' + project.manifest.id + '/visit',
    );
  else draw(form, value);
  note('Saved on this device');
}
async function save() {
  if (!dirty) return;
  if (!form.reportValidity()) throw Error('Complete all required values.');
  await saveDoc(project, id, value);
  bundle = await gameData(project);
  dirty = false;
  note('Saved on this device');
}
async function open(p: GameProject) {
  bundle = await gameData(p);
  const list = await store.list();
  project = p;
  picker.replaceChildren();
  for (const { name, id, deleted, problem } of list) {
    if (deleted === undefined && !problem) picker.add(new Option(name + ' · ' + id.slice(-6), id));
  }
  picker.value = p.manifest.id;
  localStorage.setItem(last, p.manifest.id);
  const prev = sessionStorage.getItem(last + '/' + p.manifest.id);
  const documents = entries();
  const entry = documents.find(([key, d]) => projectRef(d.kind, key) === p.manifest.entry);
  await display(documents.find(([key]) => key === prev)?.[0] ?? entry?.[0] ?? documents[0][0]);
  $<HTMLButtonElement>('#play').disabled = false;
}
$('#route').onclick = () => run(async () => {
  await save();
  if (await editRoute(project, bundle.levels)) note('Night route saved. Export the project to install it.');
});
$('#add-family').onclick = () =>
  run(async () => {
    await save();
    const family: FamilyDoc = { version: 1, rows: structuredClone([...HOUSE_PEOPLE]) };
    for (const row of family.rows)
      for (const line of [...row.lines, row.again]) {
        if (
          line.learn &&
          !bundle.words.learnWords.some(
            (w) => w.id === line.learn && line.text.toLowerCase().includes(w.vi.toLowerCase()),
          )
        )
          delete line.learn;
      }
    checkFamily(family, bundle.words);
    await project.commit('Add family', async (d) => {
      await d.add(familyKind, 'Family at home', family);
    });
    await display(entries().find(([, m]) => m.kind === familyKind)![0]);
  });
$('#opening').onclick = () =>
  run(async () => {
    await save();
    const scenes = OPENING_STORY_BEATS.map((beat) => ({ ...beat }));
    for (const beat of scenes) {
      if (beat.lineId && !bundle.words.lines.some((l) => l.id === beat.lineId)) delete beat.lineId;
    }
    await project.commit('Add opening scenes', async (d) => {
      for (const [i, beat] of scenes.entries()) await d.add(storyKind, String(i + 1) + ' · ' + beat.kind, beat);
    });
    await display(entries().find(([, m]) => m.kind === storyKind)![0]);
  });
picker.onchange = () => {
  const next = picker.value;
  picker.value = project.manifest.id;
  void run(async () => {
    await save();
    await open((await store.open(next)).project);
  });
};
form.onsubmit = (e) => {
  e.preventDefault();
  void run(save);
};
if (import.meta.env.MO_DESIGNERS) {
  $('#designers').hidden = false;
  $('#designers').onclick = () =>
    run(async () => {
      await save();
      const query = new URLSearchParams({ project: project.manifest.id, doc: id });
      if (location.search.includes('webgl')) query.set('webgl', '1');
      if (query.has('webgl')) query.set('backend', 'webgl');
      location.assign('./designers.html?' + query);
    });
}
$('#play').onclick = () =>
  run(async () => {
    await save();
    const query = new URLSearchParams({ project: project.manifest.id, doc: id });
    if (location.search.includes('webgl')) query.set('webgl', '1');
    if (visit) query.set('visit', String(visit()));
    location.assign('./play.html?' + query);
  });
window.onbeforeunload = (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = true;
  }
};
kind.onchange = () => choose(entries().find(([, d]) => d.kind === kind.value)![0]);
doc.onchange = () => choose(doc.value);
$('#save').onclick = () => run(save);
for (const which of ['undo', 'redo'] as const)
  $('#' + which).onclick = () =>
    run(async () => {
      if (dirty) {
        if (which === 'undo') {
          await display(id);
          note('Discarded unsaved edits');
        } else note('Save or undo your edit first');
        return;
      }
      await project[which]();
      bundle = await gameData(project);
      await display(project.manifest.documents[id] ? id : entries()[0][0]);
    });
$('#export').onclick = () =>
  run(async () => {
    await save();
    const { blob, fileName } = await archive(project);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  });
const file = $<HTMLInputElement>('#file');
$('#open').onclick = () => file.click();
file.onchange = () =>
  run(async () => {
    const input = file.files?.[0];
    file.value = '';
    if (!input) return;
    await save();
    await open(await importGame(store, input));
  });

// Prepare the complete bundle in memory so a validation failure cannot leave
// a half-created project in IndexedDB. Existing copies keep their own edits.
async function newGame() {
  const p = await new ProjectStore(new MemoryProjectBackend(), { kinds: moKinds }).create('Mơ ' + __MO_VERSION__);
  await putGame(p);
  await open(await store.add(p.contents()));
}
$('#new-game').onclick = () =>
  run(async () => {
    await save();
    await newGame();
  });

void run(async () => {
  const saved = localStorage.getItem(last);
  const projects = (await store.list()).filter((p) => p.deleted === undefined && !p.problem);
  const key = projects.find((p) => p.id === saved)?.id ?? projects[0]?.id;
  if (key) {
    await open((await store.open(key)).project);
    return;
  }
  await newGame();
});
