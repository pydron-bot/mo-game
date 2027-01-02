import type { RoomSong } from './rules/song';
/**
 * Fresnel Engine audio stack for Mơ (Job 209):
 *  - `Mixer` (`fresnel-engine`): named `sfx`, `music`, and `ui` channels + `-4 dB` limiter.
 *  - `ProceduralMusicEngine` (`fresnel-engine`): warm pentatonic moonlit pond bed.
 *  - `suspendWhenHidden` & `getNoiseBuffer` (`fresnel-engine`).
 *
 * Job 209 additions:
 *  - Song starts with **Ella's fingers tapping alone** for 4 beats before instruments enter.
 *  - *Để ý* narrowing: low-pass sweeps down so the dream feels quiet & far away while
 *    Ella's finger tapping + one clear soft *đàn bầu*-style note remain crisp.
 *  - Brighter drum/clapper layer on on-beat hits, weapon draw shimmer, playable chorus accents.
 *  - `calm` switch: softer sound, gentler transients, zero harsh peaks.
 */
import {
  Mixer,
  ProceduralMusicEngine,
  SoundSpace,
  getNoiseBuffer,
  suspendWhenHidden,
  type MusicDef,
} from 'fresnel-engine';
import { wallBetween } from './house/geometry';
import type { HouseFloorId } from './house/data';

export const MO_NIGHT_MOOD: MusicDef = {
  id: 'mo-pond-night',
  name: 'Moonlit Pond',
  use: 'night',
  order: 'cycle',
  chords: [
    { notes: 'D3 A3 E4', bass: 'D2', bells: 'D5 E5 G5 A5 C6' },
    { notes: 'C3 G3 D4', bass: 'C2', bells: 'C5 D5 E5 G5 A5' },
    { notes: 'A2 E3 B3', bass: 'A1', bells: 'A4 C5 D5 E5 G5' },
    { notes: 'G2 D3 A3', bass: 'G1', bells: 'G4 A4 C5 D5 E5' },
  ],
  chordMin: 7.5,
  chordMax: 10.5,
  swell: 3.2,
  release: 3.6,
  pad: 0.42,
  padTone: 'soft',
  brightness: 0.36,
  bass: 0.25,
  bells: 0.42,
  bellTone: 'harp',
  bellGapMin: 1.4,
  bellGapMax: 3.4,
  pulse: 0,
  drums: 0,
  arp: 0,
  lead: 0,
  air: 0.14,
  echo: 0.28,
  space: 0.55,
  level: 0.62,
};

export const MO_MARKET_MOOD: MusicDef = {
  ...MO_NIGHT_MOOD,
  id: 'mo-morning-market',
  name: 'Pre-Dawn Market',
  chords: [
    { notes: 'E3 B3 F#4', bass: 'E2', bells: 'E5 F#5 A5 B5 D6' },
    { notes: 'D3 A3 E4', bass: 'D2', bells: 'D5 E5 F#5 A5 B5' },
    { notes: 'B2 F#3 C#4', bass: 'B1', bells: 'B4 D5 E5 F#5 A5' },
    { notes: 'A2 E3 B3', bass: 'A1', bells: 'A4 B4 D5 E5 F#5' },
  ],
  chordMin: 5.5,
  chordMax: 7.5,
  brightness: 0.52,
  bells: 0.52,
  bellGapMin: 0.9,
  bellGapMax: 2.2,
  air: 0.2,
  space: 0.42,
};

export const MO_KITCHEN_MOOD: MusicDef = {
  ...MO_NIGHT_MOOD,
  id: 'mo-giant-kitchen',
  name: 'Warm Giant Kitchen',
  chords: [
    { notes: 'G3 D4 A4', bass: 'G2', bells: 'G5 A5 C6 D6 E6' },
    { notes: 'F3 C4 G4', bass: 'F2', bells: 'F5 G5 A5 C6 D6' },
    { notes: 'D3 A3 E4', bass: 'D2', bells: 'D5 E5 G5 A5 C6' },
    { notes: 'C3 G3 D4', bass: 'C2', bells: 'C5 D5 E5 G5 A5' },
  ],
  chordMin: 8.5,
  chordMax: 12.0,
  brightness: 0.30,
  bells: 0.38,
  bellGapMin: 1.6,
  bellGapMax: 3.8,
  air: 0.22,
  space: 0.62,
};

function roomMoodFor(room?: string): MusicDef | undefined {
  if (room === 'morning_market') return MO_MARKET_MOOD;
  if (room === 'giant_kitchen') return MO_KITCHEN_MOOD;
  return undefined;
}

export class MoAudio {
  private ctx: AudioContext | null = null;
  private mixer: Mixer | null = null;
  private houseSpace: SoundSpace | null = null;
  private houseFloor: HouseFloorId = 'first';
  private musicFilter: BiquadFilterNode | null = null;
  private music: ProceduralMusicEngine | null = null;
  private currentMood?: MusicDef;
  private unbindVis: (() => void) | null = null;
  private _muted = false;
  private _calm = false;
  private _musicVol = 0.72;
  private _sfxVol = 0.92;
  private noticeNarrowed = false;
  private instrumentsActive = false;
  private readonly lite: boolean;

  private playing?: RoomSong;
  private scheduled = -1;
  private heard = -1;
  private rate = 0;
  private readonly ahead: AudioScheduledSourceNode[] = [];
  private due = 0;

  constructor(lite = false, private readonly mood = MO_NIGHT_MOOD) {
    this.lite = lite;
  }

  private applyGains() {
    if (!this.mixer) return;
    const calmSfx = this._calm ? 0.56 : 1.0;
    this.mixer.channel('sfx').gain.value = this._sfxVol * calmSfx;
    this.mixer.channel('ui').gain.value = this._sfxVol * 0.85 * calmSfx;
    this.mix(0.03);
  }

  setVolumes(musicVolume: number, sfxVolume: number) {
    this._musicVol = Math.max(0, Math.min(1, musicVolume));
    this._sfxVol = Math.max(0, Math.min(1, sfxVolume));
    this.applyGains();
  }

  get muted(): boolean {
    return this._muted;
  }

  set muted(v: boolean) {
    if (v) this.rest();
    this._muted = v;
    if (this.mixer) {
      this.mixer.mute('sfx', v, 0.04);
      this.mixer.mute('music', v, 0.08);
      this.mixer.mute('ui', v, 0.04);
    }
    if (this.ctx) {
      if (v && this.ctx.state === 'running') void this.ctx.suspend().catch(() => {});
      else if (!v && this.ctx.state === 'suspended') void this.ctx.resume().catch(() => {});
    }
  }

  get calm(): boolean {
    return this._calm;
  }

  set calm(v: boolean) {
    this._calm = v;
    this.applyGains();
  }

  unlock(): void {
    if (this._muted) return;
    if (!this.ctx && typeof AudioContext !== 'undefined') {
      try {
        this.ctx = new AudioContext();
        this.mixer = new Mixer(this.ctx, this.ctx.destination, {
          channels: { sfx: this._calm ? 0.52 : 0.92, music: 0.001, ui: this._calm ? 0.48 : 0.8 },
          limit: -4,
        });
        this.musicFilter = this.ctx.createBiquadFilter();
        this.musicFilter.type = 'lowpass';
        this.musicFilter.frequency.value = 12000;
        this.musicFilter.Q.value = 0.7;
        this.musicFilter.connect(this.mixer.channel('music'));
        this.houseSpace = new SoundSpace(this.ctx, this.mixer.channel('sfx'), {
          voices: 12,
          loops: 4,
          rays: 2,
          fresh: 4,
          echo: 'none',
          walls: {
            ends: 0.4,
            beside: 0.6,
            blocked: (ax, _ay, az, bx, _by, bz) => wallBetween(ax, az, bx, bz, this.houseFloor),
          },
        });

        this.applyGains();
        this.unbindVis = suspendWhenHidden(this.ctx, () => !this._muted);
        this.startMood(this.mood);
      } catch {
        return;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
  }

  private startMood(mood: MusicDef) {
    if (!this.ctx || !this.musicFilter || this.currentMood === mood) return;
    this.music?.dispose();
    this.music = new ProceduralMusicEngine(this.ctx, this.musicFilter, () => mood, 1, 3.5, true,
      { lite: this.lite, maxVoices: this.lite ? 8 : 14 });
    this.currentMood = mood;
  }

  /** Fade pond instruments in once Ella's 4-beat finger-tap intro finishes. */
  setInstrumentsActive(active: boolean) {
    if (this.instrumentsActive === active) return;
    this.instrumentsActive = active;
    if (!this.ctx || !this.mixer) return;
    this.mix(active ? 0.45 : 0.08);
  }

  private mix(fade: number) {
    if (!this.ctx || !this.mixer) return;
    const target = this.instrumentsActive
      ? this._musicVol * 0.28 * (this._calm ? 0.58 : 1) * (this.noticeNarrowed ? 0.12 : 1)
      : 0;
    const g = this.mixer.channel('music').gain;
    const now = this.ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setValueAtTime(g.value, now);
    g.linearRampToValueAtTime(target, now + fade);
  }

  /** Narrow the soundscape during *Để ý*: dream recedes far away, finger tap + one clear note shine. */
  setNotice(active: boolean) {
    if (this.noticeNarrowed === active) return;
    this.noticeNarrowed = active;
    this.mix(active ? 0.12 : 0.36);
    if (!this.ctx || !this.musicFilter) return;
    const now = this.ctx.currentTime;
    this.musicFilter.frequency.cancelScheduledValues(now);
    this.musicFilter.frequency.setValueAtTime(this.musicFilter.frequency.value, now);
    this.musicFilter.frequency.exponentialRampToValueAtTime(active ? 580 : 12000, now + 0.18);
    if (active) {
      // One clear warm đàn bầu-like bending note marking stillness.
      this.tone('ui', this.playing?.pitch(62) ?? 293.66, this.playing?.pitch(64) ?? 329.63, 0.72, this._calm ? 0.045 : 0.08, 'sine');
    }
  }

  private cancelAhead() {
    if (this.ctx && this.ctx.currentTime < this.due) {
      for (const voice of this.ahead) voice.stop();
      this.scheduled = this.heard;
    }
    this.ahead.length = 0;
  }

  rest() {
    this.cancelAhead();
    this.scheduled = this.heard = -1;
    this.playing = undefined;
    this.setInstrumentsActive(false);
    this.setNotice(false);
  }

  /** Sample once after a batch of simulation ticks. Skip past cues on a dropped frame. */
  follow(song: RoomSong, notice: boolean, room?: string) {
    if (!this.ctx || this._muted || this.ctx.state !== 'running') return;
    const {clock, rate} = song;
    if (this.playing !== song || clock.step < this.heard) {
      this.rest();
      this.playing = song;
      this.startMood(song.score ?? roomMoodFor(room) ?? this.mood);
    }
    if (this.rate !== rate || notice !== this.noticeNarrowed) this.cancelAhead();
    this.rate = rate;
    this.setInstrumentsActive(clock.index >= 4);
    this.setNotice(notice);
    const now = this.ctx.currentTime;
    if (clock.step > this.scheduled) {
      this.cue(song, clock.step, now);
      this.scheduled = clock.step;
    }
    this.heard = clock.step;
    const at = clock.next(now, rate);
    if (at !== undefined && this.scheduled < clock.step + 1) {
      this.ahead.length = 0;
      this.due = at;
      this.cue(song, ++this.scheduled, at);
    }
  }

  private cue(song: RoomSong, step: number, at: number) {
    const i = step % 16;
    if (step % 4 === 0) this.tapBeat(step < 16, i / 4, at);
    if (step < 16 || this.noticeNarrowed) return;
    const drum = song.track.drum[i], chime = song.track.chime[i];
    if (drum) this.tone('music', song.pitch(45), song.pitch(33), 0.16, drum * 0.38, 'sine', at);
    if (chime) {
      const f = song.pitch(70 + i % 9);
      this.tone('music', f, f, 0.28, 0.21 * chime, 'sine', at);
      if (!this.lite) this.tone('music', f * 2, f * 2, 0.13, 0.04 * chime, 'sine', at);
    }
  }

  /** Soft finger tap (`phách` / wooden table tap) driving the beat from bar 1 beat 1. */
  tapBeat(fingersOnly: boolean, inBar: number, at?: number) {
    const gScale = this._calm ? 0.55 : 1.0;
    const accent = inBar === 0 ? 1.25 : 0.85;
    this.clack(0.032, (fingersOnly ? 0.12 : 0.065) * accent * gScale, inBar === 0 ? 1050 : 1280, at);
    if (fingersOnly && inBar === 0) {
      this.tone('ui', 196, 175, 0.065, 0.04 * gScale, 'sine', at);
    }
  }

  /** Update listener ear inside the house so interactive sounds pan and muffle behind walls (`SoundSpace`). */
  updateHouseEar(x: number, z: number, facingX: number, facingZ: number, floor: HouseFloorId, dt: number) {
    this.houseFloor = floor;
    if (!this.houseSpace || this._muted) return;
    const e = this.houseSpace.ear;
    e.x = x; e.y = 1.1; e.z = z;
    e.dirX = facingX; e.dirZ = facingZ;
    this.houseSpace.frame(dt);
  }

  private placeHouse(at?: readonly [number, number]): AudioNode | undefined {
    if (!this.houseSpace || !at) return undefined;
    const p = this.houseSpace.place({ x: at[0], y: 1.0, z: at[1], near: 2.2, far: 16.0, muffle: 0.9, gain: 1.0 });
    return p?.input;
  }

  private tone(channel: 'sfx' | 'ui' | 'music', freq: number, endFreq: number, dur: number, gain: number, type: OscillatorType = 'triangle', at?: number, dest?: AudioNode) {
    if (this._muted || !this.ctx || !this.mixer || this.ctx.state !== 'running') return;
    const t0 = at ?? this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = this._calm && type === 'sawtooth' ? 'triangle' : type;
    osc.frequency.setValueAtTime(freq, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), t0 + dur);
    const vol = gain * (this._calm ? 0.58 : 1.0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(dest ?? (channel === 'music' ? this.musicFilter! : this.mixer.channel(channel)));
    if (at === this.due && t0 > this.ctx.currentTime) this.ahead.push(osc);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  private clack(dur: number, gain: number, pitch: number, at?: number, dest?: AudioNode) {
    if (this._muted || !this.ctx || !this.mixer || this.ctx.state !== 'running') return;
    const t0 = at ?? this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = getNoiseBuffer(this.ctx);
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.setValueAtTime(pitch, t0);
    filt.Q.value = 3.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.0002, gain * (this._calm ? 0.6 : 1.0)), t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(filt);
    filt.connect(g);
    g.connect(dest ?? this.mixer.channel('sfx'));
    if (at === this.due && t0 > this.ctx.currentTime) this.ahead.push(src);
    src.start(t0, Math.random() * 0.4, dur + 0.02);
  }

  telegraph(heavy: boolean) {
    if (heavy) {
      this.tone('sfx', 240, 185, 0.28, 0.11, 'sine');
      this.tone('sfx', 480, 465, 0.14, 0.04, 'triangle');
    } else {
      this.tone('sfx', 660, 520, 0.09, 0.055, 'triangle');
    }
  }

  hit(heavy: boolean, song = this.playing) {
    if (song && this.ctx) {
      const f = song.pitch(heavy ? 57 : 64 + song.clock.index % 5);
      this.tone('sfx', f, f, 0.115, 0.052, 'sine', this.ctx.currentTime + song.clock.accentDelay(song.rate));
    }
    if (heavy) {
      this.tone('sfx', 146, 56, 0.18, 0.18, 'sine');
      this.tone('ui', 523.25, 659.25, 0.11, 0.055, 'triangle');
      this.clack(0.08, 0.14, 920);
      this.mixer?.duck('music', 0.28, 0.16, 0.35);
    } else {
      this.clack(0.045, 0.10, 1380);
      this.tone('ui', 587.33, 659.25, 0.06, 0.032, 'sine');
    }
  }

  beatHit(step: number) {
    // Follow room song key when playing (0.12.0); fallback to pentatonic steps (C5-D5-E5-G5-A5).
    const notes = [523.25, 587.33, 659.25, 783.99, 880.0];
    const midiSteps = [72, 74, 76, 79, 81];
    const f = this.playing?.pitch(midiSteps[step % midiSteps.length]) ?? notes[step % notes.length];
    this.tone('ui', f, f * 1.02, 0.11, 0.062, 'triangle');
  }

  chorusBeat(finale: boolean) {
    if (finale) {
      // Grand joyful major-pentatonic shimmer chord!
      this.tone('sfx', 196, 98, 0.38, 0.2, 'sine');
      this.tone('ui', 523.25, 523.25, 0.36, 0.085, 'triangle');
      this.tone('ui', 659.25, 659.25, 0.36, 0.075, 'triangle');
      this.tone('ui', 783.99, 1046.5, 0.38, 0.095, 'sine');
    } else {
      this.tone('sfx', 293.66, 146.83, 0.14, 0.12, 'sine');
      this.tone('ui', 587.33, 880.0, 0.12, 0.045, 'triangle');
      this.clack(0.05, 0.09, 1520);
    }
  }

  weaponDraw(isHat: boolean) {
    this.tone('ui', isHat ? 523 : 392, isHat ? 784 : 587, 0.14, 0.06, 'sine');
  }

  kill() {
    // Gentle paper-fold chime arpeggio matching the trouble turning into a paper boat!
    this.tone('sfx', 220, 146.83, 0.16, 0.11, 'sine');
    this.tone('ui', 523.25, 659.25, 0.14, 0.065, 'triangle');
    this.tone('ui', 783.99, 1046.5, 0.18, 0.055, 'sine');
    this.mixer?.duck('music', 0.34, 0.2, 0.45);
  }

  dash() {
    this.clack(0.085, 0.07, 680);
    this.tone('ui', 392, 587.33, 0.10, 0.036, 'sine');
  }

  throwHat(empowered: boolean) {
    this.tone('sfx', empowered ? 540 : 380, empowered ? 860 : 610, 0.14, 0.075, 'sine');
  }

  catchHat() {
    this.tone('ui', 659, 659, 0.11, 0.08, 'sine');
    this.tone('ui', 987, 987, 0.16, 0.07, 'sine');
  }

  playerHit() {
    this.tone('sfx', 110, 48, 0.22, 0.16, this._calm ? 'triangle' : 'sawtooth');
    this.mixer?.duck('music', 0.42, 0.24, 0.55);
  }

  gift() {
    this.tone('ui', 523, 523, 0.12, 0.085, 'sine');
    this.tone('ui', 659, 784, 0.22, 0.085, 'sine');
  }

  /** Clean wooden golf-driver "tock" for Paps · Fore! */
  foreTock() {
    this.clack(0.055, 0.17, 1650);
    this.tone('sfx', 1120, 420, 0.075, 0.13, 'triangle');
  }

  /** Wooden spoon tapping Grandma's enamel pot (echoed as Level 1's beat!). */
  spoonTap(accent: boolean) {
    this.clack(0.036, accent ? 0.14 : 0.09, accent ? 920 : 1180);
    this.tone('ui', accent ? 587 : 494, accent ? 520 : 440, 0.09, accent ? 0.055 : 0.035, 'sine');
  }

  /** Warm bamboo pole thump + canvas drop rustle when an awning falls in 4 AM Market. */
  awningDrop() {
    this.clack(0.14, 0.16, 420);
    this.tone('sfx', 180, 68, 0.24, 0.18, 'triangle');
    this.tone('ui', 440, 330, 0.16, 0.06, 'sine');
    this.mixer?.duck('music', 0.3, 0.14, 0.35);
  }

  /** Soft old-fashioned telephone ring for Christmas morning ending. */
  phoneRing() {
    this.tone('ui', 440, 440, 0.16, 0.05, 'triangle');
    this.tone('ui', 554.37, 554.37, 0.16, 0.05, 'triangle');
  }

  /** Gentle synthesized SFX for Job 226 interactive house objects (zero external files/voices!). */
  /** One soft wooden note for each line of a talk, a little different for everyone. Never a voice. */
  talkNote(who: 'ella' | 'mom' | 'dad' | 'nana' | 'paps' | 'grandma') {
    const f = { ella: 659.3, mom: 493.9, nana: 440, dad: 329.6, paps: 246.9, grandma: 554.4 }[who];
    this.tone('ui', f, f * 1.01, 0.16, 0.045, 'triangle');
  }

  /** Her little sister laughs: three tiny bells, one after the other. Grandpa makes no sound. */
  tinyBells() {
    [1568, 2093, 1760].forEach((f, i) => setTimeout(() => {
      this.tone('ui', f, f, 0.42, 0.02, 'sine');
      this.tone('ui', f * 2.76, f * 2.76, 0.16, 0.005, 'sine');
    }, i * 95));
  }

  houseSound(
    id:
      | 'tv_click' | 'lamp_click' | 'water_tap' | 'washer_hum' | 'fridge_open' | 'truck_bell' | 'fish_splash' | 'bed_sit'
      | 'door_swing' | 'curtain_swish' | 'drawer_slide' | 'plush_squeak' | 'book_flip' | 'stocking_bell'
      | 'tree_chime' | 'pot_clink' | 'chair_spin' | 'toilet_lid' | 'shoe_tap' | 'scooter_roll'
      | 'garage_door' | 'phone_pick' | 'snow_pat' | 'doorbell' | 'spoon_knock' | 'cane' | 'fanfare' | 'hop',
    pitchMul = 1,
    at?: readonly [number, number],
  ) {
    const dest = this.placeHouse(at);
    if (id === 'tv_click') {
      this.clack(0.032, 0.10, 1750, undefined, dest);
      this.tone('ui', 420, 620, 0.08, 0.05, 'triangle', undefined, dest);
    } else if (id === 'lamp_click') {
      this.clack(0.025, 0.11, 2200, undefined, dest);
    } else if (id === 'water_tap') {
      this.clack(0.18, 0.09, 2600, undefined, dest);
      this.tone('sfx', 540, 660, 0.10, 0.04, 'sine', undefined, dest);
    } else if (id === 'washer_hum') {
      this.tone('sfx', 110, 148, 0.34, 0.085, 'sine', undefined, dest);
      this.clack(0.12, 0.06, 680, undefined, dest);
    } else if (id === 'fridge_open') {
      this.clack(0.045, 0.09, 520, undefined, dest);
      this.tone('ui', 320, 480, 0.11, 0.045, 'triangle', undefined, dest);
    } else if (id === 'truck_bell') {
      this.tone('ui', 1046.5, 1046.5, 0.28, 0.09, 'sine', undefined, dest);
      this.tone('ui', 2093, 2093, 0.22, 0.045, 'sine', undefined, dest);
    } else if (id === 'fish_splash') {
      this.tone('ui', 360, 740, 0.09, 0.065, 'sine', undefined, dest);
      this.clack(0.05, 0.06, 1850, undefined, dest);
    } else if (id === 'bed_sit') {
      this.tone('sfx', 140, 92, 0.14, 0.08, 'sine', undefined, dest);
      this.clack(0.05, 0.04, 460, undefined, dest);
    } else if (id === 'door_swing') {
      this.clack(0.08, 0.05, 420, undefined, dest);
      this.tone('sfx', 190, 240, 0.16, 0.025, 'sine', undefined, dest);
    } else if (id === 'curtain_swish') {
      this.clack(0.19, 0.075, 1950, undefined, dest);
    } else if (id === 'drawer_slide') {
      this.clack(0.11, 0.085, 620, undefined, dest);
      this.tone('sfx', 240, 190, 0.08, 0.035, 'triangle', undefined, dest);
    } else if (id === 'plush_squeak') {
      this.tone('ui', 580 * pitchMul, 860 * pitchMul, 0.10, 0.055, 'sine', undefined, dest);
    } else if (id === 'book_flip') {
      this.clack(0.06, 0.075, 2400, undefined, dest);
      this.tone('ui', 420, 520, 0.06, 0.025, 'triangle', undefined, dest);
    } else if (id === 'stocking_bell') {
      this.tone('ui', 1318.5 * pitchMul, 1318.5 * pitchMul, 0.24, 0.065, 'sine', undefined, dest);
      this.tone('ui', 2637 * pitchMul, 2637 * pitchMul, 0.16, 0.03, 'sine', undefined, dest);
    } else if (id === 'tree_chime') {
      this.tone('ui', 880 * pitchMul, 880 * pitchMul, 0.36, 0.07, 'sine', undefined, dest);
      this.tone('ui', 1760 * pitchMul, 1760 * pitchMul, 0.20, 0.032, 'sine', undefined, dest);
    } else if (id === 'pot_clink') {
      this.tone('ui', 1480, 1440, 0.22, 0.065, 'triangle', undefined, dest);
      this.clack(0.12, 0.055, 2100, undefined, dest);
    } else if (id === 'chair_spin') {
      this.tone('sfx', 180, 290, 0.18, 0.035, 'sine', undefined, dest);
      this.clack(0.08, 0.04, 880, undefined, dest);
    } else if (id === 'toilet_lid') {
      this.clack(0.045, 0.09, 760, undefined, dest);
      this.tone('sfx', 260, 170, 0.08, 0.04, 'triangle', undefined, dest);
    } else if (id === 'shoe_tap') {
      this.clack(0.04, 0.08, 980, undefined, dest);
    } else if (id === 'scooter_roll') {
      this.clack(0.09, 0.055, 720, undefined, dest);
      this.tone('ui', 440, 660, 0.12, 0.04, 'triangle', undefined, dest);
    } else if (id === 'garage_door') {
      for (let i = 0; i < 7; i++) setTimeout(() => this.clack(0.06, 0.045, 380 + i * 26, undefined, dest), i * 130);
      this.tone('sfx', 82, 98, 0.95, 0.03, 'sine', undefined, dest);
    } else if (id === 'phone_pick') {
      this.clack(0.04, 0.07, 1200, undefined, dest);
      [0, 260].forEach((ms) => setTimeout(() => this.tone('ui', 440, 440, 0.18, 0.035, 'sine', undefined, dest), 120 + ms));
    } else if (id === 'snow_pat') {
      this.clack(0.09, 0.09, 900 * pitchMul, undefined, dest);
      setTimeout(() => this.clack(0.07, 0.06, 760 * pitchMul, undefined, dest), 110);
    } else if (id === 'doorbell') {
      this.tone('ui', 987.8, 987.8, 0.55, 0.075, 'sine', undefined, dest);
      setTimeout(() => this.tone('ui', 784, 784, 0.8, 0.075, 'sine', undefined, dest), 380);
    } else if (id === 'spoon_knock') {
      // Grandma's rhythm: one, two, and then the quick one.
      [0, 420, 840, 980].forEach((ms) => setTimeout(() => this.clack(0.06, 0.13, ms > 900 ? 980 : 780, undefined, dest), ms));
    } else if (id === 'cane') {
      this.tone('ui', 659.3 * pitchMul, 659.3 * pitchMul, 0.5, 0.06, 'sine', undefined, dest);
      this.tone('ui', 1318.5 * pitchMul, 1318.5 * pitchMul, 0.3, 0.025, 'sine', undefined, dest);
    } else if (id === 'fanfare') {
      [1, 5 / 4, 3 / 2, 2].forEach((r, i) => setTimeout(() => {
        this.tone('ui', 523.3 * r, 523.3 * r, i === 3 ? 0.7 : 0.26, 0.06, 'triangle', undefined, dest);
        this.tone('ui', 1046.5 * r, 1046.5 * r, 0.2, 0.02, 'sine', undefined, dest);
      }, i * 125));
    } else if (id === 'hop') {
      this.tone('ui', 240 * pitchMul, 430 * pitchMul, 0.15, 0.055, 'sine', undefined, dest);
    }
  }

  wake(won: boolean) {
    if (won) {
      this.tone('ui', 392, 523, 0.35, 0.085, 'sine');
      this.tone('ui', 659, 784, 0.48, 0.065, 'triangle');
    } else {
      this.tone('ui', 330, 261, 0.42, 0.075, 'sine');
    }
  }

  dispose(): void {
    this.rest();
    this.music?.dispose();
    this.music = null;
    this.currentMood = undefined;
    this.unbindVis?.();
    this.unbindVis = null;
    this.houseSpace?.dispose();
    this.houseSpace = null;
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.mixer = null;
    this.musicFilter = null;
  }
}
