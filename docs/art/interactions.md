# Ella and nearby objects

Run `npm run dev` and open [Everyday moves](/src/people/interactions.html?move=hug). Choose a move, drag the canvas to orbit, adjust **Target**, or scrub **Time**. **Stop** interrupts any action. Append `&webgl` to check the fallback. The props on this development page are stand-ins. In-game object state, movement and collision belong to the house controller.

## Hook up an object

```ts
import { Vector3 } from 'three/webgpu';
import { createChild } from './child/model';
import { createRide } from './child/ride';
import { createInteractions, handContact, contactTime } from './child/interactions';

const ella = createChild('hoodie');
const ride = createRide(ella);
const moves = createInteractions(ella, ride);
const point = ella.group.localToWorld(new Vector3(-0.093, 0.73, 0.245));
moves.begin('pickup', point);

const held = new Vector3();
function update(dt: number) {
  moves.step(dt);
  if (moves.active === 'pickup' && moves.elapsed >= contactTime) {
    handContact(ella, 'pickup', 'R', held);
    // Put the prop's grasp point at held, in world space.
  }
}
```

Use one pose driver per actor. Add Ella's group to the scene and position her facing the object before calling `begin`. Supply seconds to `step`, or use `sample` for an absolute time and reset secondary motion on jumps. Both accept an optional updated world target and then a distance travelled in metres for the scooter wheels. Do not feed the animated prop's position back as a fresh target every frame. A new `begin` replaces the current action immediately. On interruption release the object, call `cancel()`, then resume locomotion. Dispose the ride before the actor.

- **Reach** uses one right-hand point. **Press** and **Draw** use the extended index pad. Contact is at 0.42 s. Pull, push and press displace the handle after contact.
- **Lift**, **Carry** and **Hug** take the midpoint between two grips. Offset each hand by `gripSpan(move)` along Ella's lateral axis. For a held prop take the midpoint of the two returned hand contacts. **Toss** uses a release at 0.84 s in the preview. Supply flight and collisions in the game.
- **Bed** and **Chair** take a support point at seat height. **Scooter** expects a real handlebar centre at local (0, 0.79, 0.273) metres. The target slider tests hand reach independently of the fixed scooter geometry.
- The test samples heights 24, 73 and 115 cm, 24.5 cm forward. Walk closer or turn first for targets outside the arm span. Contact tolerances measure the rig sockets at contact, before follow-through. Custom heights can be inappropriate as final seat or handlebar positions.

## Verify

```sh
npm test -- tests/moInteractions.test.ts
node scripts/mo-interactions.mjs /path/to/fresnel-engine
node scripts/mo-interactions.mjs /path/to/fresnel-engine --phone --webgl
```

Set `ROADMAP_SHOTS` to a local directory for previews. The browser check uses the engine checkout's headless browser launcher.
