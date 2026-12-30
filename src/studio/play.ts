import { familyKind, type FamilyDoc } from './family';
import { rehearse } from './family-play';
import { startArt } from './studio-kinds';
import { storyKind } from './scenes';
import { playStory } from './story-play';
import type { StoryBeatDef } from '../shell/story';
import { IndexedProjectBackend, ProjectStore } from 'fresnel-engine/experimental';
import { MoRenderer } from '../render';
import { MO_DT } from '../rules/sim';
import { EMPTY_INPUT } from '../rules/types';
import { MO_DOC_KINDS } from '../schema';
import { moKinds, gameData } from './project';
import { MO_NIGHT_MOOD } from '../audio';
import { listen, projectTrack } from './music';
import { previewGame, previewLevel } from './preview';

const status = document.querySelector('output')!;
async function start() {
  const query = new URLSearchParams(location.search);
  if (query.has('webgl')) document.querySelector('header a')!.setAttribute('href', './index.html?webgl');
  const store = new ProjectStore(new IndexedProjectBackend('mo-studio-projects'), { kinds: moKinds });
  const { project } = await store.open(query.get('project')!);
  const id = query.get('doc')!;
  const entry = project.manifest.documents[id];
  const data = await gameData(project);
  const doc = await project.read<{ id: string }>(id);

  const title = document.querySelector('strong')!;
  title.textContent = entry.name;
  if (entry.kind === familyKind) {
    await rehearse(await project.read<FamilyDoc>(id), Number(query.get('visit')), data.words, query.has('webgl'));
    return;
  }
  if (entry.kind === storyKind) {
    const beats = Object.entries(project.manifest.documents)
      .filter(([, m]) => m.kind === storyKind)
      .sort(([, a], [, b]) => a.name.localeCompare(b.name));
    const story = await Promise.all(beats.map(([key]) => project.read<StoryBeatDef>(key)));
    await playStory(
      story,
      beats.findIndex(([key]) => key === id),
      data.words,
    );
    return;
  }
  const sim = previewGame(data, entry.kind, doc.id);
  const words = data.words.lines[0];
  document.querySelector('#note')!.textContent =
    entry.kind === MO_DOC_KINDS.words && words
      ? words.vi + ' · ' + words.parts.map((p) => p.en).join(' ')
      : 'Drag to move';
  const stage = document.getElementById('stage')!;
  const view = await MoRenderer.create(
    stage,
    query.has('webgl'),
    true,
    (msg) => (status.textContent = msg),
    'phone',
  );
  view.setTitleMode(false);
  status.dataset.backend = view.pipeline.info.backendName;
  const score = await projectTrack(project, previewLevel(data, entry.kind, doc.id).musicId);
  const musicTick = listen(document.querySelector('footer')!, score ?? MO_NIGHT_MOOD, sim);
  const piece = entry.kind === MO_DOC_KINDS.piece ? data.pieces.find((p) => p.id === doc.id) : undefined;
  const art = piece
    ? await startArt(project, piece, view, (text) => {
        document.querySelector('#note')!.textContent = text;
      })
    : undefined;
  if (art)
    window.addEventListener('pagehide', (e) => {
      if (!e.persisted) art.dispose();
    });
  const input = { ...EMPTY_INPUT };
  let pointer = -1,
    x = 0,
    y = 0;
  stage.onpointerdown = (e) => {
    if (pointer !== -1) return;
    pointer = e.pointerId;
    stage.setPointerCapture(pointer);
    x = e.clientX;
    y = e.clientY;
  };
  stage.onpointermove = (e) => {
    if (e.pointerId !== pointer) return;
    const dx = e.clientX - x,
      dy = e.clientY - y;
    const length = Math.max(40, Math.hypot(dx, dy));
    input.moveX = dx / length;
    input.moveZ = dy / length;
  };
  stage.onlostpointercapture = (e) => {
    if (pointer === e.pointerId) {
      pointer = -1;
      input.moveX = input.moveZ = 0;
    }
  };
  document.getElementById('dash')!.onclick = () => (input.dashPressed = true);
  document.getElementById('hit')!.onclick = () => {
    if (sim.state.weapon === 'hat') input.throwPressed = true;
    else input.attackPressed = true;
  };
  window.onresize = () => view.resize(innerWidth, innerHeight);
  let last = performance.now(),
    remain = 0;
  function tick(ms: number) {
    const dt = Math.min(0.1, (ms - last) / 1000);
    last = ms;
    remain += dt;
    while (remain >= MO_DT) {
      sim.step(input, MO_DT);
      input.attackPressed = input.dashPressed = input.throwPressed = false;
      remain -= MO_DT;
    }
    musicTick();
    const box = view.sync(sim.state, sim.tuning, dt);
    sim.setViewBounds(box.minX, box.maxX, box.minZ, box.maxZ);
    const effects = art?.step(dt, { x: sim.state.px, z: sim.state.pz });
    status.value = sim.state.weapon + ' · ' + sim.state.phase + (effects ? ' · FX' : '');
    if (!view.pipeline.failed) requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
start().catch((e) => {
  status.value = String(e);
  console.error(e);
});
