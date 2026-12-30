import { checkTake } from '../acting/take';
import type { ProjectDocumentKind } from 'fresnel-engine/experimental';
import { OPENING_STORY_BEATS, type StoryBeatDef } from '../shell/story';
import type { WordsDoc } from '../schema';

export const storyKind = 'mo-scene';
export const sceneDocument: ProjectDocumentKind = {
  kind: storyKind,
  label: 'Scene',
  extension: 'mo-scene.json',
  folder: 'game',
  check(data) {
    const beat = data as StoryBeatDef;
    if (!beat || !OPENING_STORY_BEATS.some((s) => s.kind === beat.kind)) throw Error('Unknown story scene');
    if(beat.take!==undefined)checkTake(beat.take);
    for (const field of ['id', 'caption', 'subline'] as const) {
      if (typeof beat[field] !== 'string' || !beat[field].trim()) throw Error('Complete the scene ' + field);
    }
    for (const field of ['lineId', 'memoryId', 'ellaReply'] as const)
      if (beat[field] !== undefined && typeof beat[field] !== 'string') throw Error('Invalid scene ' + field);
    if (beat.rhythm !== undefined && typeof beat.rhythm !== 'boolean') throw Error('Invalid rhythm flag');
  },
};
export function checkScenes(scenes: StoryBeatDef[], words: WordsDoc) {
  const ids = new Set<string>();
  for (const scene of scenes) {
    sceneDocument.check(scene);
    if (ids.has(scene.id)) throw Error('Duplicate scene ' + scene.id);
    ids.add(scene.id);
    if (scene.lineId && !words.lines.some((line) => line.id === scene.lineId))
      throw Error(scene.caption + ' needs dialogue ' + scene.lineId);
  }
}
