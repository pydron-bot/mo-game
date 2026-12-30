import type { LightSettings } from './people/lights/motion';
import type { MusicDef } from 'fresnel-engine';
import type { MoProjectBundle, LevelDoc, RoomPieceDoc } from './schema/types';
import type { HousePersonRow } from './house/family';
import type { StoryBeatDef } from './shell/story';
import type { MoTuning } from './rules/tuning';
import type { RoomKind } from './rules/types';
import payload from './campaign.json';

/** Pure data. Studio, its archive reader and its storage never enter the game. */
export interface Campaign {
  format: 1;
  data: MoProjectBundle;
  family?: HousePersonRow[];
  lights?: LightSettings;
  opening?: StoryBeatDef[];
  scores: MusicDef[];
  tuning: Partial<MoTuning>;
  waves: RoomKind[];
  route?: RoomKind[];
}
export const campaign: Campaign | undefined = 'format' in payload ? (payload as unknown as Campaign) : undefined;
export interface LevelLayout {
  level: LevelDoc;
  pieces: readonly RoomPieceDoc[];
}
export function campaignLayout(kind: RoomKind, data = campaign?.data): LevelLayout | undefined {
  const level = data?.levels.find((l) => l.id === kind);
  return data && level ? { level, pieces: data.pieces } : undefined;
}
