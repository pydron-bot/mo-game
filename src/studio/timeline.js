import { castMember, sampleRig } from './cast-motion';
import { editMotion } from '@desk/motion/editor';
import { checkMotion } from '@desk/motion/document';
import { seconds } from '../people/moves';
import { sampleMove } from './moves';

export async function timeline(project, root, run, note) {
  root.innerHTML = `<h1>Motion timeline</h1>
    <p>Choose the standard character or a game rig. Scrub, blend and save its graph in this project.</p>
    <div class="transport"><label>Character<select aria-label="Character"></select></label><label>Move<select aria-label="Move"></select></label><button class="primary">Open timeline</button></div>`;
  const [cast, select] = root.querySelectorAll('select');
  for (const who of ['standard', 'ella', 'mom', 'dad', 'grandma', 'nana', 'paps'])
    cast.add(new Option(who[0].toUpperCase() + who.slice(1), who));
  function choose() {
    select.replaceChildren();
    const member = cast.value === 'standard' ? null : castMember(cast.value);
    for (const [key, duration] of Object.entries(member?.moves ?? seconds)) {
      select.add(new Option(key + ' · ' + duration.toFixed(2) + ' s', key));
    }
    member?.model.dispose();
    select.onchange();
  }
  cast.onchange = choose;
  const title = () => 'Mơ · ' + (cast.value === 'standard' ? '' : cast.value + ' · ') + select.value;
  const saved = () =>
    Object.keys(project.manifest.documents).find((id) => {
      const entry = project.manifest.documents[id];
      return entry.kind === 'motion' && entry.name === title();
    });
  select.onchange = () => note(saved() ? 'Project graph' : 'Game pose · saved as a new graph on first open');
  choose();
  root.querySelector('button').onclick = () =>
    run(async () => {
      const action = select.value;
      let id = saved();
      if (!id) {
        const clip = cast.value === 'standard' ? sampleMove(action) : sampleRig(cast.value, action);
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
