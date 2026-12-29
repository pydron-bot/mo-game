import * as T from 'three/webgpu';
import { action, blend, type Pose } from '../moves';
import { accents, durations, type Action } from './score';

const { sin, cos, PI } = Math;
const ease = T.MathUtils.smoothstep;
const clamp = (t: number) => T.MathUtils.clamp(t, 0, 1);
const ready = () => action('ready', 0);
export function sample(move: Action, time: number): Pose {
  const t = clamp(time / durations[move]),
    wave = sin(PI * t);
  switch (move) {
    case 'notice': {
      const p = ready();
      p.tilt = -2;
      p.lean = 0;
      p.look = 23 * ease(t, 0, 0.13);
      p.nod = -6;
      p.pitch = -14;
      p.yaw = 13;
      return p;
    }
    case 'start':
    case 'stop': {
      const start = move === 'start',
        f = start ? t : 1 - t;
      const p = blend(ready(), action('run', t), ease(f, 0, 1));
      p.lean += (start ? 14 : -23) * wave;
      p.nod -= wave * 8;
      p.y -= 0.055 * wave;
      return p;
    }
    case 'pivot': {
      const p = ready();
      p.turn = 180 * ease(t, 0.08, 0.94);
      p.look = 47 * sin(2 * PI * t);
      p.twist += 32 * sin(2 * PI * t);
      p.y -= 0.058 * wave;
      p.brim += 18 * wave;
      return p;
    }
    case 'hitLeft':
    case 'hitRight':
    case 'hitBack': {
      const p = action('hit', t);
      const side = move === 'hitBack' ? 0 : move === 'hitLeft' ? 1 : -1;
      const recoil = ease(t, 0, 0.13) * (1 - ease(t, 0.13, 0.99));
      p.lean = (side ? 7 : 34) * recoil;
      p.tilt = -side * 35 * recoil;
      p.nod = side ? 0 : 20 * recoil;
      p.roll = -side * 11 * recoil;
      p.x = side * 0.072 * recoil;
      p.twist = side * 21 * recoil;
      p.look = -side * 24 * recoil;
      return p;
    }
    case 'hatChorus':
    case 'staffChorus': {
      // A phrase spans two beats. The eighth beat resolves the turn.
      const beat = t * 8,
        i = Math.min(7, Math.floor(beat)),
        f = beat - i;
      const hat = move === 'hatChorus';
      const kind = hat
        ? i % 2
          ? 'catch'
          : 'throw'
        : (['left', 'right', 'sweep', 'fore', 'left', 'right', 'spin', 'fore'] as const)[i];
      const p = action(kind, 0.5 * ease(f, 0, 0.9) + 0.5 * ease(f, 0.9, 1));
      const d = sin(PI * beat),
        u = cos(PI * beat);
      const turn = 360 * (ease(beat, 1, 3) + ease(beat, 5, 7));
      const hips = sin(PI * (beat + 0.14));
      const lift = sin(PI * f);
      const grace = blend(ready(), p, lift * 0.6 + 0.4 * ease(f, 0, 0.25) * (1 - ease(f, 0.96, 1)));
      grace.turn = turn + 22 * hips;
      grace.y = 0.09 * lift * lift - 0.062;
      grace.twist = 35 * d;
      grace.look = -23 * d;
      grace.lean = 11 - 12 * d;
      grace.x = 0.083 * hips;
      grace.tilt = -12 * d;
      grace.pitch = hat ? -14 - 17 * d : 76 + 35 * u;
      grace.yaw = hat ? -18 : 92 * u;
      grace.brim = hat ? 55 + 44 * d : 18 + 22 * d;
      grace.open = hat ? 0.5 - 0.5 * u : 0;
      grace.a = [-23 - 34 * Math.max(0, d), 39 + 42 * Math.max(0, d), 9, 18 * Math.max(0, d)];
      grace.b = [-23 - 34 * Math.max(0, -d), 39 + 42 * Math.max(0, -d), 9, 18 * Math.max(0, -d)];
      return grace;
    }
    default: {
      const cue = accents[move]?.[0];
      if (!cue || cue.kind === 'receive' || cue.kind === 'land') return action(move, t);
      const frame = t * durations[move] * 60;
      const hit = move === 'throw' ? 0.33 : move === 'catch' ? 0.25 : move === 'fore' ? 0.38 : 0.5;
      // Use the old contact keys. Give the lead-in some tension and fit
      // the fastest portion into the three frames that carry the accent.
      const phase =
        frame <= cue.first
          ? (hit - 0.14) * ease(frame, 0, cue.first)
          : frame < cue.end
            ? hit - 0.14 + (0.28 * (frame - cue.first)) / (cue.end - cue.first)
            : hit + 0.14 + (1 - hit - 0.14) * ease(frame, cue.end, 60 * durations[move]);
      const p = action(move, phase);
      const pull = sin(PI * clamp(frame / cue.first));
      p.y -= 0.037 * pull;
      p.lean -= 6 * pull;
      p.roll += (move === 'right' ? -1 : 1) * 6 * pull;
      if (move === 'left' || move === 'right' || move === 'throw' || move === 'fore') {
        const toss = move === 'throw';
        const sign = move === 'right' || toss ? -1 : 1;
        // Wind against the swing and drive from the hips. The shoulder
        // starts later and the wrist catches up during the contact frames.
        const hips = ease(frame, cue.first - 3, cue.end - 1);
        const shoulder = ease(frame, cue.first - 2, cue.end);
        const hand = ease(frame, cue.first - 1, cue.end);
        const brake = ease(frame, cue.end + 0.3, 60 * durations[move]);
        const gather = ease(frame, 0, cue.first - 2);
        const reach = hand - 0.76 * brake;
        p.turn = sign * (-21 * gather + 49 * hips - 24 * brake);
        p.twist = sign * (-26 * gather + 51 * shoulder - 22 * brake);
        p.look = -(p.turn + p.twist) * 0.82;
        p.z = -0.066 * gather + 0.205 * hips - 0.076 * brake;
        p.x = 0.04 * sign * reach;
        p.y = -0.053 * gather - 0.045 * hips + 0.054 * brake;
        p.tilt = -sign * (11 * reach - 9 * pull);
        p.lean = 8 - 17 * gather + 39 * shoulder - 20 * brake;
        if (toss) {
          p.l = [
            32 + 24 * gather - 125 * hand + 85 * brake,
            -23 + 16 * hand - 14 * brake,
            29 + 22 * gather - 19 * hand,
            8 + 18 * hand,
          ];
          p.r = [-24 + 68 * reach, -32, 25, 3];
          p.brim = 72 - 21 * brake;
          p.open = hand;
          p.pitch = -99;
          p.yaw = -p.turn + 12;
        } else {
          p.r = [
            -41 + 28 * gather - 80 * hand + 47 * brake,
            -56 + 47 * hand - 22 * brake,
            20 + 13 * pull,
            sign * (29 * hand - 13 * brake),
          ];
          p.l = [-36 + 71 * reach, -36, 22 + 14 * reach, 7];
          p.yaw = sign * (-61 * gather + 105 * hand - 32 * brake);
          p.pitch = move === 'fore' ? 89 - 64 * brake : 90 + sign * (14 * gather - 23 * hand);
        }
      }
      return p;
    }
  }
}
