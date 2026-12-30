# Family models

## Review Mom

From the game checkout, use the engine pinned in package.json. Run `npm run engine`, `npm ci` and `npm run dev`. Open [/src/people/family.html](../../src/people/family.html) on the dev server. Add `?phone&webgl` to inspect the play mesh with WebGL 2.

- **Turn** shows eight separate renders of the same rig from left profile to right profile.
- **Load drawing** opens the family's illustrated model sheet locally. Use the version below for these crop coordinates. **Contours** draws the same cyan guides on both sides of each pair. Look at the jawline, eyes, clip and smile. The small profile comes from the full-length figure. The last panel repeats the three-quarter drawing because the sheet has no upward pose. The traces help compare the shapes visually.
- **With Ella** plays the selected motion. The two rigs share a floor and a metre scale. Mom stands about 1.66 m tall and Ella about 1.28 m. The seated pose assumes a 35 cm drop at the hips. No furniture is loaded.

```sh
git fetch origin feat/family-studies
git show ecd106d1:docs/art/family.jpg > /tmp/family.jpg
npm test -- tests/moMom.test.ts
ROADMAP_SHOTS=/tmp/mom-close node scripts/mo-family.mjs "$ENGINE"
ROADMAP_SHOTS=/tmp/mom-play node scripts/mo-family.mjs "$ENGINE" --webgl --phone
```

Set `ENGINE` to a Fresnel checkout containing the headless browser helper. The script reads the sheet from the fetched commit, or from `FAMILY_SHEET` if set. It writes local snapshots of the comparisons, eight views, each action and the four-person load check. That check uses two extra, independent play instances of Mom alongside Mom and Ella. It counts drawn triangles and draws against an empty frame and watches for pipeline creation after warm-up. A software browser can check rendering and workload but cannot predict device frame rates.

## Using the rig

```ts
import { createMom } from './src/people/family/model'
const mom = createMom(false) // true for a close view
scene.add(mom.group)
mom.pose('mug', 0)
mom.motion.reset()
// Call on each fixed simulation tick. Time is in seconds.
function tick(frame: number) {
  mom.pose('mug', frame / 60)
  mom.motion.step(1 / 60)
}
// When leaving the scene
mom.dispose()
```

Call `pose` before each cloth step. For an immediate seek, sample the action at the destination and call `motion.reset()`. Motion names and loop lengths are in [movement.ts](../../src/people/family/movement.ts). The hair and pleated skirt follow two unrendered cloth strips. The skirt uses the staff joint, reparented to the hips. Keep the hem fixed in the seated pose. The mug uses two-hand inverse kinematics. Warm up with the mug visible to cover all four draws.

The head, body and ink share five view weights. The close mesh uses 29,388 triangles including ink and mug. The play mesh uses 11,976. The review page is separate from the game. No character spawns or room layouts change.
