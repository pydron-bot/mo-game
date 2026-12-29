import { ProceduralMusicEngine, type MusicDef } from 'fresnel-engine';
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
export function listen(parent: HTMLElement, track: MusicDef) {
  let audio: AudioContext | undefined, player: ProceduralMusicEngine | undefined;
  const button = document.createElement('button');
  button.textContent = 'Music';
  button.title = track.name;
  button.setAttribute('aria-pressed', 'false');
  parent.prepend(button);
  function stop() {
    player?.dispose();
    player = undefined;
    if (audio) void audio.close().catch(() => {});
    audio = undefined;
    button.setAttribute('aria-pressed', 'false');
    button.textContent = 'Music';
  }
  button.onclick = async () => {
    if (audio) {
      stop();
      return;
    }
    try {
      const ctx = (audio = new AudioContext());
      await ctx.resume();
      if (ctx !== audio) return;
      player = new ProceduralMusicEngine(ctx, ctx.destination, () => track, 0.5, 0.3, true, {
        lite: true,
        maxVoices: 8,
      });
      button.setAttribute('aria-pressed', 'true');
      button.textContent = 'Mute';
    } catch {
      stop();
      button.textContent = 'Retry music';
    }
  };
  window.addEventListener('pagehide', stop);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
  });
}
