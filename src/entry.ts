/**
 * Boot dispatcher (Job 266):
 *  - `?dream=pond` (and optional `&step=0..4`) launches the story Dream Player & Moon Pond directly
 *    without loading enemy rigs, health HUD, or battle shaders.
 *  - `?fight=1` (and the default home/title shell until Job 267 is approved) runs `src/main.ts`.
 */
const params = new URLSearchParams(location.search);
if (params.get('dream') === 'pond') {
  document.body.classList.add('shell-open');
  for (const id of ['titleScreen', 'storyScreen', 'optsDrawer', 'pauseModal', 'houseHud', 'touchControls']) {
    const el = document.getElementById(id);
    if (el) el.style.display = 'none';
  }
  const stageEl = document.getElementById('stage')!;
  const forceWebGL = params.has('webgl');
  const startStep = params.has('step') ? Number(params.get('step')) : 0;
  const { MoonPondView } = await import('./dreams/pondView');
  const view = new MoonPondView({
    container: stageEl,
    forceWebGL,
    startStep,
    onExitToHouse: () => {
      location.search = '';
    },
  });
  await view.init();
} else {
  await import('./main');
}

export {};
