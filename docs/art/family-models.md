# Family models

## Review Mom

From the game checkout, use the engine pinned in package.json. Run `npm run engine`, `npm ci` and `npm run dev`. Open [/src/people/family.html](../../src/people/family.html) on the dev server. Add `?phone&webgl` to inspect the play mesh with WebGL 2.

- **Turn** shows eight separate renders of the same rig from left profile to right profile.
- **Portraits** automatically opens the approved sheet in `docs/art/family.jpg` (2da6e2eb). Open `/src/people/family.html?pairs` to go straight to this view. **Contours** draws the same cyan guides on both sides of each pair. Look at the jawline, eyes, clip and smile. The small profile comes from the full-length figure. The six pairs show front, three quarters, profile, looking up, reverse profile and back. The sheet has three independent face drawings. The fourth pair repeats the three-quarter drawing and the fifth mirrors the profile for proportions. The barrette stays on its own side of the model.
- **With Ella** plays the selected motion. The two rigs share a floor and a metre scale. `STATURE` in `rig.ts` holds the real heights: Paps 6'2", Dad 5'9", Mom 5'4", Nana 5'2", and Grandma 5'0" until the owner knows better. Ella stands about 1.28 m. The seated pose uses the dining bench top from `docs/house.json`. The isolated study leaves the furniture out so the feet and hem stay visible. When calling `mom.pose('sit', seconds, seatTop)`, pass the seat surface height in metres above the floor. The highest point of a chair can be its backrest.

```sh
npm test -- tests/moMom.test.ts
ROADMAP_SHOTS=/tmp/mom-close node scripts/mo-family.mjs "$ENGINE"
ROADMAP_SHOTS=/tmp/mom-play node scripts/mo-family.mjs "$ENGINE" --webgl --phone
```

Set `ENGINE` to a Fresnel checkout containing the headless browser helper. It writes local snapshots of the comparisons, eight views, each action and the four-person load check. That check uses two extra, independent play instances of Mom alongside Mom and Ella. It counts drawn triangles and draws against an empty frame and watches for pipeline creation after warm-up. A software browser can check rendering and workload but cannot predict device frame rates.

## Reading the contour check

Select **Contours** after loading the drawing. The blue dots are fixed marks in the illustrated crops. On the model, gold dots show the corresponding vertices after morphing, skinning and projection. A red segment shows each difference. The rear view is for checking hair only. Each front-facing crop has its own centering offset. The eight-frame turn keeps the camera fixed throughout.

The script saves `fit.json` beside each set of images. Each row lists the marks for one view. Coordinates use a 200-unit square, and `error` gives the screen distance normalized to 512 pixels. The first three views have a 32-pixel guard against gross misalignment. The upward and reverse comparisons use borrowed drawings and are reported separately. Check the eyes, stud, smile and hairline by sight too. A vertex can project to the desired point and still be hidden by another surface.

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

Call `pose` before each cloth step. For an immediate seek, sample the action at the destination and call `motion.reset()`. Motion names and loop lengths are in [movement.ts](../../src/people/family/movement.ts). The hair and pleated skirt follow two unrendered cloth strips. The skirt uses the staff joint, reparented to the hips. Sitting switches the skirt and ink to a fitted lap shape. Standing restores the original coordinates and resumes cloth motion. The mug uses two-hand inverse kinematics. Warm up with the mug visible to cover all four draws.

The head, body and ink share five view weights. The close mesh uses 28,636 triangles including ink and mug. The play mesh uses 11,976. The review page is separate from the game. No character spawns or room layouts change.

## Grandma

Choose **Grandma** on the same page or open `/src/people/family.html?person=grandma&pairs`. Her short silver waves, rounded frames, soft eye and smile folds, burgundy jacket, trousers and watch share the actor rig and five head targets. The rims and temples are solid geometry. There is no glass covering the eyes.

```sh
ROADMAP_SHOTS=/tmp/grandma node scripts/mo-family.mjs "$ENGINE" --person=grandma
ROADMAP_SHOTS=/tmp/grandma-play node scripts/mo-family.mjs "$ENGINE" --person=grandma --phone --webgl
```

Inspect `fold.jpg` and `cheek.jpg`. Call `createFamily('grandma', false)` for the play mesh. The `moves` property lists each loop in seconds. Both personal gestures start and end with folded hands. The fourth argument of `pose('cheek', seconds, seatTop, target)` accepts a world-space wrist target just outside the cheek. The reach peaks at 1.75 seconds. Adjust the approach to keep the cheek within arm's reach. The test checks the wrist on a target in reach. The two borrowed views and the rear view follow the same comparison convention as Mom.

## Dad

Use `createFamily('dad', close)` or open `/src/people/family.html?person=dad&pairs`. The spiky tufts, square open frames, taupe pullover, denim and laced shoes follow the second row of the approved sheet. The small drawing is tilted and turned slightly. The large portrait supplies the second and raised views. Use **Turn** for the unposed silhouette. The profile is reflected for the reverse view.

Use `pose('neck', seconds)` for the neck rub. The wrist moves up the right side, rubs twice and releases over the 3.5 s loop. Call `motion.step(1 / 60)` after posing for the two spring-driven drawstrings. Their pivots reuse the spare long-hair joints. After a seek call `motion.reset()`.

```sh
ROADMAP_SHOTS=/tmp/dad node scripts/mo-family.mjs "$ENGINE" --person=dad
ROADMAP_SHOTS=/tmp/dad-play node scripts/mo-family.mjs "$ENGINE" --person=dad --phone --webgl
```

See `neck.jpg` and `sit.jpg` for scale beside Ella. Both versions use three draws each, with 24,970 triangles close up and 11,614 in play including ink.

## Nana

Open `/src/people/family.html?person=nana&pairs` to see her glasses, blonde bob and plaid shirt. Try **hips** and **stir** beside Ella. The plaid uses a single repeating swatch with mipmaps. Two spare joints follow the free sides of the shirt as Nana walks.

```sh
ROADMAP_SHOTS=/tmp/nana node scripts/mo-family.mjs "$ENGINE" --person=nana
ROADMAP_SHOTS=/tmp/nana-play node scripts/mo-family.mjs "$ENGINE" --person=nana --phone --webgl
```

Use `createFamily('nana', close)`. For `pose('stir', seconds, seatTop, surface)` only the height in `surface.y` is used. Pass the stove top in metres above the character's floor. The page reads the stove height from the house data. The pot and spoon in `props` appear for stirring. If the room supplies its own cookware, hide the study meshes after posing. Warm up with **stir** to include both meshes in the pipeline check. The five draws and triangle counts include these props. The test measures the right palm against the spoon over one complete revolution.

## Paps

Choose **Paps** in the family viewer or open `/src/people/family.html?person=paps&pairs`. This uses the approved fourth row with the slim dark hoodie, silver sweep, glasses and goatee. Compare the unposed **Turn** to the individually framed drawings. As with the others, the raised head uses the existing three-quarter drawing and the reverse view mirrors the profile.

```sh
ROADMAP_SHOTS=/tmp/paps node scripts/mo-family.mjs "$ENGINE" --person=paps
ROADMAP_SHOTS=/tmp/paps-play node scripts/mo-family.mjs "$ENGINE" --person=paps --phone --webgl
```

Use `createFamily('paps', close)` and inspect `sign.jpg` and `color.jpg`. The hand sign leaves the thumb, index and little finger out. `pose('color', seconds, seatTop, surface)` takes the seat height in metres and the height of the tabletop from `surface.y`, both relative to the floor. The page reads both from the house data. Warm up with **color**. The table with its drawing and the pencil are the two meshes in `props`. The pencil moves over the study drawing. It does not save marks or change the room.

## Checking the side profiles

Each adult has an independent profile in [head.ts](../../src/people/family/head.ts). Mom's points are in millimetres. For the other four, `trace` reads pairs of row and column from the original sheet. Divide the side camera width in millimetres by the crop width in pixels. Multiply distances from the crop centre by this scale, measuring up for height and right for depth at each pixel centre. Add the camera centre height and subtract the horizontal framing offset from depth. Follow the skin behind the rims. The two side keys use this curve, and the front stays independent.

Run `npm test -- tests/moMomProfile.test.ts tests/moFamilyProfiles.test.ts` to check the side geometry. In `pairs.jpg`, compare the third pair for the brow, nose, glasses and chin. Check the last two pairs for broken ink in Mom's waves. Use `turn.jpg` to inspect the intermediate angles. The upward pose has no independent drawing.

| Actor | Close triangles | Play triangles | Draws |
| --- | ---: | ---: | ---: |
| Mom | 28,636 | 11,976 | 4 |
| Grandma | 25,276 | 11,444 | 3 |
| Dad | 24,970 | 11,614 | 3 |
| Nana | 23,596 | 11,266 | 5 |
| Paps | 22,722 | 11,214 | 5 |

The counts include ink and the props shown during warm-up. Subtract the empty frame from the solo frame to reproduce them.

## Head over the shoulders, and Dad's crop

All five are drawn upright on the axis of the body. `HEAD_BACK` in `rig.ts` then carries the head 28 mm back, so that the face
stands over the chest and not in front of it. `lean` in `model.ts` lets the neck follow and brings the throat close under the
chin. `tests/moFamilyPosture.test.ts` holds both. Do not undo this in a profile key: look at the whole figure from the side.

Dad's hair (`dad.ts`) follows the owner's own picture, not the family sheet: cropped at the sides, a soft flat top with fine
points, a straight hairline with rounded temples, sideburns to the middle of the ear.

## Real heights

`STATURE` in [rig.ts](../../src/people/family/rig.ts) holds the heights in feet and inches, and `sizeOf` turns them into the size of the figure, measured from the floor to the top of the hair. Dad's fine points stand a little above that. Grandma's height is a guess.

The engine's `solveTwoBone` measures an arm in the units of the drawing and does not know the size of the figure. Use `reachTo` in [reach.ts](../../src/people/family/reach.ts) for a hand that has to meet a point in the world. Furniture in a scene keeps its own size beside a person of any height.

## Ears, noses and the side view

- `ear` in [head.ts](../../src/people/family/head.ts) draws one ear for all five: wide and round at the top, narrow at the lobe, a rolled rim around a shallow bowl. Outwards in the front view becomes backwards in the side view, so its width shows from both.
- The face material darkens what it sees edge on, by the normals of the front view. Ears and the middle of the face therefore carry fixed normals. Without them a dark smear runs down the ear in profile.
- Dad's and Paps's profiles are traced between the pixels of the sheet, and `rowsOf` gives their nose, lips and chin rows of their own. A tip of the nose level with the eyes means that a trace sits at the wrong height: it belongs below the lens.
- From the side an eye is short and stays behind the lens. The brow ends before the hair.
- Check the hand picked points in [fit.ts](../../src/people/family/fit.ts) on the drawing before shaping a face after them. Dad's chin point lay on his cheek, and his chin had been lifted to meet it.
