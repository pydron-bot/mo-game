import type { GameProject, ProjectDocumentKind } from 'fresnel-engine/experimental';
import type { RoomKind } from '../rules/types';
import { DEMO_ROOM_ORDER } from '../rules/rooms';
import type { LevelDoc } from '../schema';

const rests: RoomKind[] = ['chapel', 'laughing_pavilion'];
const opening: RoomKind[] = ['water_puppet_stage', 'lantern_street', 'classroom'];
const fights: RoomKind[] = [...opening, 'motorbike_river', 'giant_kitchen', 'morning_market'];
type Route = { version: 1; rooms: RoomKind[] };
export function checkRoute(rooms: readonly RoomKind[]) {
  if (!Array.isArray(rooms) || rooms.length !== 6 || new Set(rooms).size !== 6)
    throw Error('Choose six different rooms.');
  if (!opening.includes(rooms[0])) throw Error('Start with the pond, street or classroom.');
  if (rooms[5] !== 'mirror_stage') throw Error('Finish on the Mirror stage.');
  if (
    rooms.filter((r) => rests.includes(r)).length !== 1 ||
    rooms.slice(0, 5).some((r) => !rests.includes(r) && !fights.includes(r))
  )
    throw Error('Choose four fights and one quiet room before the Mirror.');
}
export const routeKind: ProjectDocumentKind = {
  kind: 'mo-night',
  label: 'Night route',
  folder: 'game',
  extension: 'mo-night.json',
  check(value) {
    const route = value as Route;
    if (route?.version !== 1) throw Error('Unsupported night route.');
    checkRoute(route.rooms);
  },
};
const ids = (project: GameProject) =>
  Object.keys(project.manifest.documents).filter(
    (id) => project.manifest.documents[id].kind === routeKind.kind,
  );
export async function readRoute(project: GameProject) {
  const entries = ids(project);
  if (entries.length > 1) throw Error('Keep only one night route.');
  if (!entries.length) return [...DEMO_ROOM_ORDER];
  const route = await project.read<Route>(entries[0]);
  checkRoute(route.rooms);
  return [...route.rooms];
}
export async function saveRoute(project: GameProject, rooms: readonly RoomKind[]) {
  checkRoute(rooms);
  const [id] = ids(project);
  const route: Route = { version: 1, rooms: [...rooms] };
  await project.commit('Arrange the night', async (d) => {
    if (id) d.write(id, route);
    else await d.add(routeKind.kind, 'Night route', route);
  });
}
export async function editRoute(project: GameProject, levels: LevelDoc[]) {
  const rooms = await readRoute(project);
  const dialog = document.createElement('dialog');
  dialog.className = 'route';
  const heading = document.createElement('h2');
  heading.id = 'night-title';
  dialog.setAttribute('aria-labelledby', heading.id);
  heading.textContent = 'Night route';
  const hint = document.createElement('p');
  hint.textContent =
    'Choose four fights and a quiet stop. Picking a room already in the list swaps the two stops. The Mirror closes the night.';
  const rows = document.createElement('div'),
    message = document.createElement('p');
  message.setAttribute('role', 'status');
  function draw() {
    rows.replaceChildren();
    rooms.forEach((room, i) => {
      const label = document.createElement('label');
      label.textContent = 'Stop ' + (i + 1);
      const select = document.createElement('select');
      for (const level of levels) {
        if (
          i === 5
            ? level.id !== 'mirror_stage'
            : i === 0
              ? !opening.includes(level.id)
              : level.id === 'mirror_stage'
        )
          continue;
        select.add(new Option(level.label, level.id));
      }
      select.setAttribute('aria-label', 'Stop ' + (i + 1));
      select.value = room;
      select.disabled = i === 5;
      select.onchange = () => {
        const next = select.value as RoomKind;
        const found = rooms.indexOf(next);
        const copy = rooms.slice();
        if (found >= 0) copy[found] = room;
        copy[i] = next;
        try {
          checkRoute(copy);
          rooms.splice(0, rooms.length, ...copy);
          message.textContent = '';
          draw();
          rows.querySelectorAll('select')[i].focus();
        } catch (e) {
          select.value = room;
          message.textContent = (e as Error).message;
        }
      };
      label.append(select);
      rows.append(label);
    });
  }
  draw();
  const actions = document.createElement('nav');
  for (const title of ['Cancel', 'Default', 'Save route']) {
    const b = document.createElement('button');
    b.textContent = title;
    b.onclick = () => {
      if (title === 'Default') {
        rooms.splice(0, rooms.length, ...DEMO_ROOM_ORDER);
        message.textContent = '';
        draw();
      } else dialog.close(title);
    };
    actions.append(b);
  }
  dialog.append(heading, hint, rows, message, actions);
  document.body.append(dialog);
  await new Promise<void>((done) => {
    dialog.onclose = () => done();
    dialog.showModal();
  });
  dialog.remove();
  if (dialog.returnValue === 'Save route') {
    await saveRoute(project, rooms);
    return true;
  }
  return false;
}
