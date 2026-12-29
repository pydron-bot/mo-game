import { editMotion } from '@desk/motion/editor';
import { checkMotion } from '@desk/motion/document';
import { seconds } from '../people/moves';
import { sampleMove } from './moves';

export async function timeline(project, root, run, note) {
  root.innerHTML = `<h1>Motion timeline</h1>
    <p>Sample a move from the game onto the standard Studio rig. Changes stay in the project. Hair and props follow the character in the game.</p>
    <div class="transport"><label>Move<select aria-label="Move"></select></label><button class="primary">Open timeline</button></div>`;
  const select = root.querySelector('select');
  for (const [key, duration] of Object.entries(seconds)) {
    select.add(new Option(key + ' · ' + duration.toFixed(2) + ' s', key));
  }
  const saved = () =>
    Object.keys(project.manifest.documents).find((id) => {
      const entry = project.manifest.documents[id];
      return entry.kind === 'motion' && entry.name === 'Mơ · ' + select.value;
    });
  select.onchange = () => note(saved() ? 'Project graph' : 'Game pose · saved as a new graph on first open');
  select.onchange();
  root.querySelector('button').onclick = () =>
    run(async () => {
      const action = select.value;
      let id = saved();
      if (!id) {
        const clip = sampleMove(action);
        const graph = {
          format: 'fresnel-motion-v1',
          params: {},
          clips: [clip],
          layers: [{ name: 'Body', start: action, states: { [action]: { motion: clip.name } }, transitions: [] }],
        };
        checkMotion(graph);
        await project.commit('Sample ' + action, async (d) => {
          id = await d.add('motion', clip.name, graph);
        });
      }
      await editMotion(project, id);
      note('Project graph · ' + action);
    });
}
