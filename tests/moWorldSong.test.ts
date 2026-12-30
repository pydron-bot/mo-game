import { it, expect } from 'vitest';
import { MoSim, MO_DT } from '../src/rules/sim';
import { EMPTY_INPUT } from '../src/rules/types';
import { RoomSong, worldTrack, validTrack } from '../src/rules/song';
import { sampleBeat, beatAlignedDuration } from '../src/rules/beat';
import { DEFAULT_LEVELS, validateLevelDoc } from '../src/schema';

it('keeps telegraphs, light, animation and rhythm on the same slowed playhead', () => {
  const sim = new MoSim(3);
  for (let i = 0; i < 240; i++) {
    sim.step(EMPTY_INPUT, MO_DT);
    const s = sim.state;
    const beat = sampleBeat(s.songTime);
    expect(s.beatPulse).toBe(beat.pulse);
    expect(s.onBeat).toBe(beat.onBeat);
    expect(s.fingersOnly).toBe(beat.fingersOnly);
    expect(sim.song.clock.time).toBe(s.songTime);
    expect(s.lightPulse).toBeCloseTo(
      sim.song.clock.envelope(sim.song.track.light, 3.2) * (s.noticeActive ? 0.15 : 1),
    );
    expect(sim.song.clock.align(0.75, 0.14, 0.8)).toBe(beatAlignedDuration(0.75, s.songTime, true));
    if (s.fingersOnly) expect(s.drumPulse).toBe(0);
  }
  expect(sim.song.clock.index).toBeGreaterThan(0);
});

it('uses the level track at entry and accepts silent cues without changing combat', () => {
  const pond = new MoSim(1, {}, { roomOrder: ['water_puppet_stage'] });
  const street = new MoSim(1, {}, { roomOrder: ['lantern_street'] });
  expect(pond.song.track).toEqual(worldTrack());
  expect(street.song.track).toEqual(worldTrack(true));
  const edit = worldTrack();
  edit.light.fill(0);
  const copy = new MoSim(1, {}, { roomOrder: ['water_puppet_stage'], music: edit });
  for (let i = 0; i < 80; i++) {
    for (const sim of [pond, copy]) sim.step(EMPTY_INPUT, MO_DT);
    expect(copy.state.lightPulse).toBe(0);
    expect(copy.state.onBeat).toBe(pond.state.onBeat);
    expect(copy.state.enemies).toEqual(pond.state.enemies);
  }
  expect(pond.state.lightPulse).toBeGreaterThan(0);
});

it('checks imported lanes and retunes accents to the chosen scale', () => {
  const edit = worldTrack();
  const song = new RoomSong(edit);
  expect(song.pitch(61)).toBeCloseTo(261.63, 1);
  for (const invalid of [{ bpm: 161 }, { tonic: -1 }, { drum: [1] }, { motion: Array(16).fill(3) }]) {
    const musicCues = { ...edit, ...invalid };
    expect(validTrack(musicCues)).toBeFalsy();
    expect(validateLevelDoc({ ...DEFAULT_LEVELS[0], musicCues }).some((d) => d.field === 'musicCues')).toBe(true);
  }
});
