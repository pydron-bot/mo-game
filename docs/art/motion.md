# Mơ motion review

Open [motion.html](motion.html) from a checkout with the [moves folder](moves) beside it. Use a browser with VP8 WebM playback. Choose a move, then compare **Game** and **Side** together. Pause and step through a catch, or switch between 1× and ¼×. Both speeds use the same 60 fps source frames. There are 62 pairs of silent 576 × 360 clips.

For the live rig, use an engine build with the cloth and two-tone material exports. Follow the engine setup in the [project README](../../README.md), run `npm run dev` and open `/src/people/moves.html`. Add `?webgl` to request WebGL 2. The live book also has a front view. A manual seek resets the cloth. Play from the start to see the hem and hair react to the motion.

- **29 core moves** include the starting steps, stop, pivot, hits from four sides and both eight-beat choruses. In [score.ts](../../src/people/child/score.ts) a cue starts at `first` and ends just before `end`, counted from frame zero. Hat release starts on frame 7 of Throw. Each chorus is four seconds at 120 beats per minute.
- **18 enemy moves** cover warning, strike, miss, hit, end and idle for three opponents. Each uses one mesh during all six moves.
- **Six scooter moves** take distance in metres for wheel rotation. The two front tyres steer together on a 24 cm axle. The deck leans independently. In Brake the right heel rises and presses the hinged rear pad while the left shoe stays on the deck. **Nine quiet actions** include listening, tapping the tune back, looking up, speaking and drawing. In **Look** and **Talk** she looks up at an adult. Her pupils rise, the tilt stays within 0.18 to 0.27 radians and the head tips back by at most 0.2 radians. **Notice** and **Laugh** use the same limits. Talk is a silent gesture without lip sync.

The live book uses the new head throughout. The offline review includes 37 updated character pairs covering upward glances, scooter moves, starts, stops and turns, attacks and catches, reactions and choruses, story beats. Remaining character clips show the earlier model.

## Drive a pose

From a module under `src/people/`, keep one performer per actor. Add the group to the scene once.

```ts
import { createChild } from './child/model';
import { performer } from './child/perform';
import { accentAt, durations } from './child/score';

const actor = createChild('dream');
const body = performer(actor);
function update(elapsedSeconds: number, dt: number) {
  const time = elapsedSeconds % durations.hatChorus;
  body.pose('hatChorus', time, dt, time * 2);
  return accentAt('hatChorus', time);
}
```

The caller owns world position, heading and music time. Use the accent for presentation. The simulation still owns damage and projectile timing. These are standalone performances. The game entry point has not switched actors. Moving between poses blends over 88 ms. Check for contact drift and small intersections at the hair, hips and hands when combining moves.

## Reproduce

Set `ENGINE` to the Fresnel checkout with Playwright installed. For capture put ffmpeg with VP8 on PATH or set `FFMPEG`. Use a fresh output directory.

```sh
npm run typecheck
npm test
node scripts/mo-perform.mjs "$ENGINE"
node scripts/mo-perform.mjs "$ENGINE" --webgl
node scripts/mo-reels.mjs "$ENGINE"
ROADMAP_SHOTS=/tmp/moves node scripts/mo-perform.mjs "$ENGINE" --webgl --film
```

The first two browser passes sample five times in each of three views per action. The last records game and side. Add `--resume` only for unchanged poses and cameras. To replace just the hat takes, set `MOVES=hatChorus,throw,catch` and omit `--resume`.
