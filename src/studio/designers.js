import { IndexedProjectBackend, ProjectStore } from 'fresnel-engine/experimental';
import { moKinds, gameData } from './project';
import { previewLevel } from './preview';
import { projectTrack, saveTrack } from './music';
import { MO_NIGHT_MOOD } from '../audio';
import { MusicPanel } from '@editor/music/music-panel';
import '@editor/music/score.css';

const query = new URLSearchParams(location.search);
const workspace = document.querySelector('#workspace');
const message = document.querySelector('#message');
const nav = document.querySelector('#shelf nav');
if (query.has('webgl')) document.querySelector('header a').href = './index.html?webgl';
let dirty = false,
  cleanup,
  project,
  level;
function note(s, bad = false) {
  message.textContent = s;
  message.classList.toggle('error', bad);
}
function change() {
  dirty = true;
  note('Unsaved edits');
}
window.addEventListener('beforeunload', (event) => {
  if (dirty) event.preventDefault();
});
async function run(task) {
  const shelf = document.querySelector('#shelf');
  if (shelf.inert) return;
  shelf.inert = true;
  try {
    await task();
  } catch (error) {
    note(error.message, true);
  } finally {
    shelf.inert = false;
  }
}
function connect(id, task) {
  const button = document.getElementById(id);
  button.onclick = () =>
    run(async () => {
      if (dirty && !confirm('Discard unsaved edits?')) return;
      dirty = false;
      cleanup?.();
      cleanup = undefined;
      workspace.replaceChildren();
      for (const b of nav.children) b.setAttribute('aria-pressed', String(b === button));
      note('');
      await task();
    });
}
async function music() {
  const existing = await projectTrack(project, level.musicId);
  const draft = structuredClone(existing ?? MO_NIGHT_MOOD);
  draft.id = level.musicId;
  workspace.innerHTML = `<h1></h1><div class="transport">
  <label>Tempo (BPM)<input min="20" max="300" type="number" required></label>
  <button class="primary">Save score</button></div>`;
  workspace.querySelector('h1').textContent = draft.name;
  const tempo = workspace.querySelector('input');
  tempo.value = draft.pulseRate ?? 90;
  const panel = new MusicPanel(
    () => draft,
    () => ({ master: 0.8, music: 0.75 }),
    {
      changed: change,
      rerender() {
        change();
        panel.sync();
      },
    },
  );
  workspace.append(panel.el);
  cleanup = () => panel.dispose();
  tempo.oninput = () => {
    change();
    if (tempo.validity.valid) {
      draft.pulseRate = tempo.valueAsNumber;
      panel.soundChanged('pulseRate');
    }
  };
  workspace.querySelector('.primary').onclick = () =>
    run(async () => {
      if (!tempo.reportValidity()) return;
      await saveTrack(project, draft);
      dirty = false;
      note('Score saved · ' + level.musicId);
    });
  note(level.label + ' · ' + (existing ? 'Project score' : 'Starter mood') + ' · ' + level.musicId);
}
async function start() {
  const store = new ProjectStore(new IndexedProjectBackend('mo-studio-projects'), { kinds: moKinds });
  project = (await store.open(query.get('project'))).project;
  const id = query.get('doc');
  const source = await project.read(id);
  level = previewLevel(await gameData(project), project.manifest.documents[id].kind, source.id);
  connect('pieces', async () => {
    cleanup = await (await import('./piece-panel')).showPieces(project, source.id, workspace, run, note);
  });
  connect('score', music);
  connect('moves', async () => (await import('./timeline')).timeline(project, workspace, run, note));
  document.querySelector('#score').setAttribute('aria-pressed', 'true');
  await music();
}
void run(start);
