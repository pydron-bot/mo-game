import { MO_DOC_KINDS } from '../schema';
import * as T from 'three/webgpu';
import { finishShelf } from '@desk/shell/finish';
import { designFire } from '@desk/effects/editor';
import { applyCoats, releaseCoats } from '@editor/coats';
import { gameData } from './project';
import { attach, attached } from './piece-art';

export async function showPieces(project, sourceId, root, run, note) {
  const { pieces } = await gameData(project);
  if (!pieces.length) throw Error('Add a room piece to the project first.');
  root.innerHTML = `<h1>Piece art</h1>
   <div class="transport"><label>Piece<select aria-label="Piece"></select></label>
   <button id="material">Material shelf</button><button id="effect">Effect</button><button id="try">Play piece</button></div>
   <canvas style="width:100%;height:clamp(170px,35dvh,360px);display:block;border-radius:16px"></canvas>
   <p>Preview the finish on a sample. In Play piece it covers the props. Effects start at the first prop or obstacle.</p>`;
  const picker = root.querySelector('select');
  for (const piece of pieces) picker.add(new Option(piece.label, piece.id));
  if (pieces.some((p) => p.id === sourceId)) picker.value = sourceId;
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(37, 1, 0.1, 20);
  camera.position.set(0, 0.55, 3.7);
  camera.lookAt(0, 0, 0);
  const canvas = root.querySelector('canvas');
  const renderer = new T.WebGPURenderer({ canvas, forceWebGL: new URLSearchParams(location.search).has('webgl') });
  try {
    await renderer.init();
  } catch (error) {
    renderer.dispose();
    throw error;
  }
  const light = new T.DirectionalLight(0xffedce, 3);
  light.position.set(1, 2, 3);
  scene.background = new T.Color(0x172932);
  const base = new T.MeshStandardNodeMaterial({ color: 0xb1c3bf });
  const object = new T.Mesh(new T.SphereGeometry(1, 48, 32), base);
  scene.add(object, light, new T.HemisphereLight(0xe1edff, 0x4a4559, 1.7));
  const invalidate = () => {
    if (!canvas.clientWidth || !canvas.clientHeight) return;
    camera.aspect = canvas.clientWidth / canvas.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
    renderer.render(scene, camera);
  };
  const resize = new ResizeObserver(invalidate);
  resize.observe(canvas);
  let finish, fx;
  const destroy = () => {
    resize.disconnect();
    releaseCoats(object);
    object.geometry.dispose();
    base.dispose();
    renderer.dispose();
  };
  async function refresh() {
    finish = await attached(project, 'material', picker.value);
    fx = await attached(project, 'mo-effect', picker.value);
    applyCoats(object, finish?.surface.coats);
    invalidate();
    note((finish ? 'Project finish' : 'Original finish') + ' · ' + (fx?.name ?? 'No effect'));
  }
  picker.onchange = () => run(refresh);
  root.querySelector('#effect').onclick = () =>
    run(async () => {
      const result = await designFire(fx, picker.selectedOptions[0].text);
      if (result === undefined) return;
      await attach(project, 'mo-effect', picker.value, result);
      await refresh();
    });
  root.querySelector('#material').onclick = () =>
    run(async () => {
      const node = { id: picker.value, surface: finish?.surface ?? {} };
      const view = { surface: { canvas, camera, items: () => [{ node, object }] }, focus: invalidate, invalidate };
      const choice = await finishShelf(project, view, picker.value);
      if (!choice) return;
      // The sample has a single slot. Apply its finish to all prop meshes.
      const selected =
        choice.coats?.find((c) => c.part === '0:0') ??
        choice.coats?.find((c) => !c.part && !c.original?.includes('0:0'));
      let preset = null;
      if (selected) {
        const coat = { ...selected, part: '' };
        delete coat.original;
        preset = {
          format: 'fresnel-material-v1',
          id: picker.value,
          surface: { color: '#ffffff', roughness: 0.5, metalness: 0, coats: [coat] },
        };
      }
      await attach(project, 'material', picker.value, preset, choice.preset);
      await refresh();
    });
  root.querySelector('#try').onclick = () =>
    run(async () => {
      for (const [id, doc] of Object.entries(project.manifest.documents)) {
        if (doc.kind !== MO_DOC_KINDS.piece || (await project.read(id)).id !== picker.value) continue;
        const query = new URLSearchParams(location.search);
        query.set('doc', id);
        location.assign('./play.html?' + query);
        return;
      }
      throw Error('Open the piece again.');
    });
  try {
    await refresh();
    return destroy;
  } catch (error) {
    destroy();
    throw error;
  }
}
