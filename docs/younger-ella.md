# Younger Ella

![Ella at nine months, two years and eight years beside Mom](art/younger-family.jpg)

These are figures for the director to try. The game has no new memories or story triggers.

## Look and play

After the usual Mơ setup, run `npm run dev` and open [Growing up](../src/people/younger.html) at
`/src/people/younger.html` on the development server. Add `?phone` for lighter geometry,
`?webgl` for WebGL 2, or `?phone&webgl` for both. The study page stays out of the shipped game.

- **Turnaround** shows the front, three-quarter, side and back views over the four expressions.
- **Compare** pairs those views and two head studies with crops of the [approved sheet](art/ella-younger.png).
  The crops are normalized to each drawing's height. Use **Together** for the actual sizes beside Ella in black pants and Mom.
- Select an age and movement. **Poses** samples four times from the front and side. **Play** loops the motion.
  Pause and resume to examine the hand and foot placement.
- At nine months, try Sit, Look, Clap, Crawl, Sleep and Held by each of Mom, Dad and Grandma.
  At two years, try Stand, Steps, Squat, Draw and Reach. Drawing moves the red crayon over the ground. It leaves no marks.

## Use the rigs

```ts
import { createYounger } from './src/people/younger/model';
import { pose } from './src/people/younger/movement';
import { carry } from './src/people/younger/hold';
import { createFamily } from './src/people/family/model';

const baby = createYounger('baby');
const toddler = createYounger('toddler');
const mom = createFamily('mom');
scene.add(baby.group, toddler.group, mom.group);
toddler.group.position.x = -0.7;

function sample(seconds: number) {
  carry(mom, baby, seconds);
  pose(toddler, 'steps', seconds, 'calm');
}
```

Pass `true` as the second constructor argument to all three for close views.
Use sibling groups at their native sizes and call `dispose()` on each actor after the scene.
Carry sets the baby's group transform. Set it back to your desired position and orientation before switching to a solo clip.
Times are absolute seconds. The walk and crawl loop in place, so move the group along the shot's path.
For a neutral model use `pose(baby, 'rest', 0)`. The optional expression is `calm`, `laughing`, `sleepy` or `crying`.
Each expression uses a quadrant of one texture. A browser canvas paints it at creation.
For preloading, include the toddler's visible crayon during warm-up, as in `review.ts`.

| Figure | Standing height | Phone triangles | Close triangles |
| --- | ---: | ---: | ---: |
| Baby | 70 cm | 5,758 | 10,212 |
| Toddler | 86 cm | 5,998 | 11,982 |

Totals include ink and the toddler's drawing prop. Both use the child skeleton hierarchy with separate proportions in
`src/people/younger/rig.ts`. The curls follow a gravity correction driven by the current pose.
The adults solve their arms to the baby's seat using each person's real size.

## Verify

```sh
npx vitest run tests/moYounger.test.ts
ROADMAP_SHOTS=/tmp/ella-close node scripts/mo-younger.mjs ../fresnel-engine
ROADMAP_SHOTS=/tmp/ella-phone node scripts/mo-younger.mjs ../fresnel-engine --phone --webgl
```

Point the first argument at a Fresnel checkout with the Playwright launcher installed.
The test samples palm vertices against the underside of the moving mesh at 12 times per hold.
It checks a gap from 0 to 3 mm. This is a sampled check. Look at the three holds from both sides when changing the clothes or skeleton.
The browser check requires changing poses, a working renderer, no console errors and no new pipelines after warm-up.
These checks do not measure a physical phone's frame time.
