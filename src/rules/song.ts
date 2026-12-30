import { MusicClock, inKey } from 'fresnel-engine/experimental';
export const lanes = ['drum', 'light', 'motion', 'chime'] as const;
export type Lane = (typeof lanes)[number];
export type TrackTheme = 'pond' | 'street' | 'market' | 'kitchen';
export type WorldTrack = { bpm: number; tonic: number } & Record<Lane, number[]>;
const pattern = (line: string) => Array.from(line.replaceAll(' ', ''), (d) => Number(d) / 2);
export function worldTrack(theme: boolean | TrackTheme = false): WorldTrack {
  const kind: TrackTheme = typeof theme === 'boolean' ? (theme ? 'street' : 'pond') : theme;
  if (kind === 'market') {
    // 4 AM Market: brisk pre-dawn E pentatonic, bamboo clapper offbeats & bright vendor bell.
    return {
      bpm: 116,
      tonic: 4,
      drum: pattern('2010 0010 2010 1000'),
      light: pattern('2000 1010 2000 1010'),
      motion: pattern('2010 1010 2010 1010'),
      chime: pattern('0010 0020 0010 1000'),
    };
  }
  if (kind === 'kitchen') {
    // Giant Kitchen: unhurried warm G pentatonic, simmering pot pulse & gentle wooden spoon tap.
    return {
      bpm: 94,
      tonic: 7,
      drum: pattern('2000 0000 1000 2000'),
      light: pattern('2000 0010 0000 1000'),
      motion: pattern('2000 0000 2000 0000'),
      chime: pattern('0000 1000 0000 2010'),
    };
  }
  const street = kind === 'street';
  return {
    bpm: 108,
    tonic: street ? 9 : 2,
    drum: pattern(street ? '2000 0010 2000 1000' : '2000 0000 2000 0010'),
    light: pattern(street ? '2000 1010 2000 1000' : '2000 0000 1000 0000'),
    motion: pattern('2000 1000 2000 1000'),
    chime: pattern(street ? '0000 1000 0010 0020' : '0000 0010 0000 1000'),
  };
}

export function validTrack(track: WorldTrack) {
  return (
    track &&
    Number.isInteger(track.bpm) &&
    track.bpm >= 60 &&
    track.bpm <= 160 &&
    Number.isInteger(track.tonic) &&
    track.tonic >= 0 &&
    track.tonic < 12 &&
    lanes.every(
      (k) =>
        Array.isArray(track[k]) &&
        track[k].length === 16 &&
        Array.from(track[k]).every((v) => v === 0 || v === 0.5 || v === 1),
    )
  );
}

const scale = [0, 2, 5, 7, 10];
export class RoomSong {
  readonly clock: MusicClock;
  rate = 1;
  constructor(
    readonly track: WorldTrack,
    readonly score?: import('fresnel-engine').MusicDef,
  ) {
    if (!validTrack(track)) throw Error('Invalid music cues');
    this.clock = new MusicClock(track.bpm);
  }
  pitch(midi: number) {
    return 440 * 2 ** ((inKey(midi, this.track.tonic, scale) - 69) / 12);
  }
  tick(seconds: number, rate: number) {
    this.rate = rate;
    return this.clock.seek(seconds);
  }
}
