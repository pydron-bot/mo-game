import { routeKind, readRoute } from './route';
import { HOUSE_PEOPLE } from '../house/family';
import { campaign } from '../campaign';
import { familyDocument, familyKind, checkFamily, type FamilyDoc } from './family';
import { effectKind } from './piece-art';
import { additionalKinds } from './studio-kinds';
import { OPENING_STORY_BEATS, type StoryBeatDef } from '../shell/story';
import { sceneDocument, storyKind, checkScenes } from './scenes';
import {
  ProjectKinds,
  ProjectStore,
  MemoryProjectBackend,
  projectRef,
  type GameProject,
  type ProjectDocumentKind,
  readProjectArchive,
  writeProjectArchive,
} from 'fresnel-engine/experimental';
import {
  MO_DOC_KINDS,
  MO_SCHEMA_VERSION,
  createDefaultMoBundle,
  validateMoBundle,
  validateEnemyDoc,
  validateGiftDoc,
  validateLevelDoc,
  validateRoomPieceDoc,
  validateWeaponDoc,
  validateWordsDoc,
  type DocIssue,
  type MoDocKind,
  type MoProjectBundle,
} from '../schema';

function check(issues: DocIssue[]) {
  if (issues.length) throw Error(issues.map((i) => [i.doc, i.field, i.message].join(' · ')).join('\n'));
}
function kind<T extends { version: number }>(
  kind: MoDocKind,
  label: string,
  validator: (doc: T) => DocIssue[],
): ProjectDocumentKind {
  return {
    kind,
    label,
    folder: 'game',
    extension: kind + '.json',
    check(data) {
      if (!data || typeof data !== 'object' || !('version' in data) || data.version !== MO_SCHEMA_VERSION)
        throw Error('Unsupported ' + label + ' version');
      if (kind !== MO_DOC_KINDS.words && (!('id' in data) || typeof data.id !== 'string' || !data.id.trim()))
        throw Error('Missing ' + label + ' ID');
      check(validator(data as T));
    },
  };
}
export const moKinds = new ProjectKinds().with(
  routeKind,
  ...additionalKinds,
  effectKind,
  kind(MO_DOC_KINDS.level, 'Level', validateLevelDoc),
  kind(MO_DOC_KINDS.piece, 'Room piece', validateRoomPieceDoc),
  kind(MO_DOC_KINDS.enemy, 'Enemy', validateEnemyDoc),
  kind(MO_DOC_KINDS.weapon, 'Weapon', validateWeaponDoc),
  kind(MO_DOC_KINDS.gift, 'Gift', validateGiftDoc),
  kind(MO_DOC_KINDS.words, 'Words', validateWordsDoc),
  sceneDocument,
  familyDocument,
);
const lists = {
  [MO_DOC_KINDS.level]: 'levels',
  [MO_DOC_KINDS.piece]: 'pieces',
  [MO_DOC_KINDS.enemy]: 'enemies',
  [MO_DOC_KINDS.weapon]: 'weapons',
  [MO_DOC_KINDS.gift]: 'gifts',
} as const;

export async function putGame(project: GameProject, bundle = createDefaultMoBundle()) {
  check(validateMoBundle(bundle));
  await project.commit('Add Mơ documents', async (d) => {
    let first = '';
    for (const [k, table] of Object.entries(lists)) {
      const ids = new Set<string>();
      for (const data of bundle[table]) {
        if (ids.has(data.id)) throw Error('Duplicate ' + k + ' ' + data.id);
        ids.add(data.id);
        const id = await d.add(k, 'label' in data ? data.label : data.name, data);
        if (k === MO_DOC_KINDS.level && !first) first = id;
      }
    }
    if(campaign?.route)await d.add(routeKind.kind,'Night route',{version:1,rooms:campaign.route});
    for (const score of campaign?.scores ?? []) await d.add('music', score.name, score);
    await d.add(familyKind, 'Family at home', { version: 1, rows: HOUSE_PEOPLE, ...(campaign?.lights && { lights: campaign.lights }) });
    await d.add(MO_DOC_KINDS.words, 'Words', bundle.words);
    for (const [index, beat] of OPENING_STORY_BEATS.entries()) {
      await d.add(storyKind, String(index + 1) + ' · ' + beat.kind, beat);
    }
    if (first) d.set({ entry: projectRef(MO_DOC_KINDS.level, first) });
  });
}

/** Use the identical runtime bundle for Play and cross-document checks.
 * Keep the game's logical IDs inside documents and Studio IDs in the manifest. */
export async function gameData(
  project: GameProject,
  change?: { id: string; value: unknown },
): Promise<MoProjectBundle> {
  const data: Omit<MoProjectBundle, 'words'> = { levels: [], pieces: [], weapons: [], gifts: [], enemies: [] };
  let words: MoProjectBundle['words'] | undefined;
  let family: FamilyDoc | undefined;
  const seen = new Set<string>();
  const scenes: StoryBeatDef[] = [];
  for (const [id, entry] of Object.entries(project.manifest.documents)) {
    if (entry.kind === familyKind) {
      if (family) throw Error('Choose one family schedule');
      family = change?.id === id ? (change.value as FamilyDoc) : await project.read<FamilyDoc>(id);
      if (!family) throw Error('Missing family schedule');
      continue;
    }
    if (entry.kind === storyKind) {
      scenes.push(change?.id === id ? (change.value as StoryBeatDef) : await project.read<StoryBeatDef>(id));
      continue;
    }
    if (!Object.hasOwn(lists, entry.kind) && entry.kind !== MO_DOC_KINDS.words) continue;
    const doc = change?.id === id ? change.value : await project.read(id);
    moKinds.documents.get(entry.kind)!.check(doc);
    if (entry.kind === MO_DOC_KINDS.words) {
      if (words) throw Error('Choose one words document');
      words = doc as MoProjectBundle['words'];
    } else {
      const logical = entry.kind + '/' + (doc as { id: string }).id;
      if (seen.has(logical)) throw Error('Duplicate ' + logical);
      seen.add(logical);
      const table = lists[entry.kind as keyof typeof lists];
      (data[table] as unknown[]).push(doc);
    }
  }
  if (!words || data.levels.length === 0) throw Error('A game needs words and a level');
  await readRoute(project);
  checkScenes(scenes, words);
  if (family) checkFamily(family, words);
  const bundle = { ...data, words };
  check(validateMoBundle(bundle));
  const enemies = new Set(bundle.enemies.map((e) => e.id));
  for (const level of bundle.levels) {
    for (const wave of level.waves)
      for (const name of wave) {
        if (!enemies.has(name)) throw Error(level.label + ' references unknown enemy ' + name);
      }
    if (Math.abs(level.startX) > level.halfW || Math.abs(level.startZ) > level.halfH)
      throw Error(level.label + ' starts outside the room');
  }
  const lines = new Set<string>();
  for (const line of words.lines) {
    if (!line.id || lines.has(line.id)) throw Error('Missing or duplicate dialogue ID');
    lines.add(line.id);
    if (!line.vi.trim() || line.parts.some((p) => !p.vi.trim() || !p.en.trim()))
      throw Error('Complete the Vietnamese and English for each part');
  }
  for (const word of words.learnWords) {
    if (!word.vi.trim() || !word.en.trim()) throw Error('Complete the new word and its translation');
    if (word.contour.some((pair) => pair.length !== 2 || pair.some((t) => !Number.isFinite(t) || t < 0 || t > 1)))
      throw Error('Tone points need two coordinates between 0 and 1');
  }
  return bundle;
}
export async function saveDoc(project: GameProject, id: string, value: unknown) {
  const entry = project.manifest.documents[id];
  if (
    !entry ||
    !(
      entry.kind === familyKind ||
      entry.kind === storyKind ||
      Object.values<string>(MO_DOC_KINDS).includes(entry.kind)
    )
  )
    throw Error('Select a game document');
  await gameData(project, { id, value });
  return project.commit('Edit ' + entry.name, (d) => d.write(id, value));
}
export async function archive(project: GameProject) {
  await gameData(project);
  return writeProjectArchive({ ...project.contents(), earlier: await project.earlier() });
}
export async function importGame(store: ProjectStore, file: Blob) {
  const contents = await readProjectArchive(file, { kinds: moKinds });
  const preview = await new ProjectStore(new MemoryProjectBackend(), { kinds: moKinds }).add(contents);
  await gameData(preview);
  // Import is non-destructive even if this is an older export of the
  // open project. Validate the incoming data before making it visible.
  return (await store.has(contents.manifest.id)) ? store.copy(contents) : store.add(contents);
}
