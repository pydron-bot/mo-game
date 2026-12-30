import { MoAudio } from '../audio';
import type { MoSim } from '../rules/sim';
import { type MusicDef } from 'fresnel-engine';
import { validateMusic, type GameProject } from 'fresnel-engine/experimental';

export async function scoreFor(project: GameProject, name: string) {
  for (const [id, entry] of Object.entries(project.manifest.documents)) {
    if (entry.kind !== 'music') continue;
    const track = await project.read<MusicDef>(id);
    if (track.id === name) return { id, track };
  }
}
export async function projectTrack(project: GameProject, name: string) {
  return (await scoreFor(project, name))?.track;
}
export async function saveTrack(project: GameProject, track: MusicDef) {
  validateMusic(track);
  if (!track.id) throw Error('The score needs a music ID.');
  const current = await scoreFor(project, track.id);
  await project.commit('Score · ' + track.name, async (draft) => {
    if (current) await draft.write(current.id, track);
    else await draft.add('music', track.name, track);
  });
}
/** Start in a tap handler, even if Play here was opened from a gesture. */
export function listen(parent: HTMLElement, track: MusicDef, sim: MoSim) {
  let player: MoAudio | undefined;
  const button = document.createElement('button');
  button.textContent = 'Music';
  button.title = track.name;
  button.setAttribute('aria-pressed', 'false');
  parent.prepend(button);
  function stop() {
    player?.dispose();
    player = undefined;
    button.setAttribute('aria-pressed', 'false');
    button.textContent = 'Music';
  }
  button.onclick = () => {
    if (player) return stop();
    player = new MoAudio(true, track);
    player.unlock();
    button.setAttribute('aria-pressed', 'true');
    button.textContent = 'Mute';
  };
  window.addEventListener('pagehide', stop);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
  let lastTick = -1;
  return () => {
    if (!player) return;
    const s = sim.state;
    if (s.phase !== 'playing' || s.roomCleared) return player.rest();
    player.follow(sim.song, s.noticeActive);
    if (s.tick === lastTick) return;
    lastTick = s.tick;
    for (const event of s.events) if (event.kind === 'enemy_hit') player.hit(event.heavy);
  };
}
