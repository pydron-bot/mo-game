# Building Paper kite

[Head and shoulders, four drawing and rig pairs](fit/portrait.jpg) · [Dream front](fit/night-front.jpg) · [Revised bowl pose](fit/lift.jpg) · [Side glance](fit/look.jpg)

Open `/src/people/portrait.html` in development. Add `?night` to check the braid, `?phone` to check the distant mesh and `?webgl` to force WebGL 2. Use `ROADMAP_SHOTS=/tmp/portraits node scripts/mo-portrait.mjs "$ENGINE"` to capture the four pairs and turn the character and key light. The drawing is cropped and magnified from the approved sheet. Each model panel renders at 960 × 960.

The face uses its own skinned draw with continuous lighting and painted shadow under the fringe and chin. The gameplay mesh leaves off freckles. Use `child.portrait` as well as `child.body` for bounds or picking. The hair, clothing and hands remain on the body mesh. The forehead, bridge, nose, lips and chin share the same profile landmarks at both resolutions. The ear has a rolled rim with a recessed center. The four portraits, day front and side, dream front and lifted bowl are from this revision. The remaining archive views predate the profile pass. The dream braid falls forward over the shoulder. The hood is a rounded roll. Matching boundary rings prevent stripes from cutting through bent sleeves. The hand grip is still stylized and the change of shading where the tunic starts moving can be visible. The highest count including outlines is 29,858 triangles close and 14,382 at a distance.

## Earlier full-body study

[Approved design direction, source prompts and credits](https://github.com/pydron-bot/mo-game/blob/0938c48f/docs/art/child.md) · [Fitting sheet](child-b2.jpg) · [Wardrobe](child-wardrobe.jpg)

Use a local Fresnel package with the two-tone shader option from 7bcc9865 and the experimental cloth exports from 9dca5e56. The release owner updates the game pin separately. The model uses the standard Fresnel character hierarchy with child-specific offsets and the existing hand sockets. Garments attach to the same skeleton. In metres the hip line is 0.594, knees 0.314, ankles 0.054 and crown 1.28. Extra bones sit at the brows, eyelids, mouth, cheek curl, hair, right fingers and props. The loose hair and single braid use the same guide joints.

## Hoodie print revision

Both current sheets use a unicorn on the hoodie. The buffalo stays a separate toy. The chest print in the model is drawn in code on the garment's surface. The [earlier reference sheets](https://github.com/pydron-bot/mo-game/tree/0938c48f/docs/art) supplied the input images for these edits. OpenAI ImageGen, 2026-12-29 UTC. See [terms review](https://github.com/pydron-bot/fresnel-engine/blob/705fddb5/ASSETS_CREDITS.md).

**[Fitting sheet](child-b2.jpg)**

> Precise tiny illustration edit on this original character-design sheet. Keep exact original 1536 by 1024 landscape layout, linework, paper, every pose, pose placement, face, hair, clothes, framing, feet, props, scale and colors identical. Leave all characters fully clothed. Only replace the small buffalo head chest print on the pink hoodie in the upper left front view, and its narrow glimpse on the adjacent side view with the same size little original hand-drawn unicorn in profile looking to our LEFT. White unicorn head with a big friendly dark eye with white glint, pink muzzle, one golden horn angled up to our left, a short pink and sky-blue mane, outlined in a child's wobbly dark brown pen line. No brands, no text, no other edits. Keep the blue sleeve bands, pink pocket and hem identical.

**[Wardrobe](child-wardrobe.jpg)**

> Precise tiny illustration edit on this original character-design sheet. Keep exact original 1536 by 1024 landscape layout, linework, paper, every pose, pose placement, face, hair, clothes, framing, feet, props, scale and colors identical. Leave all characters fully clothed. Only replace the small buffalo head chest print on the pink hoodie in both leftmost figures (top left standing AND bottom left kicking the football) with the same size little original hand-drawn unicorn in profile looking to our LEFT. White unicorn head with a big friendly dark eye with white glint, pink muzzle, one golden horn angled up to our left, a short pink and sky-blue mane, outlined in a child's wobbly dark brown pen line. No brands, no text, no other edits. Keep the blue sleeve bands, pink pocket and hem identical.

## Fitting room

Run `npm run dev` and open [the fitting room](../../src/people/fit.html) at `/src/people/fit.html`. Select a view to compare the drawing on the left with the render on the right. **Difference** shows shared pixels in brown, drawing only in red and render only in blue. Add `?webgl&phone` for the smaller model and WebGL 2.

The model is separate from the live character. Create one outfit per character. The rest pose has a light smile. Choose `smile`, `notice`, `stubborn` or `laugh` for the four close-ups.

```ts
import { createChild } from './src/people/child/model';

const actor = createChild('dream', false);
scene.add(actor.group);
actor.group.position.copy(spawn);
actor.motion.reset();
// After updating the bones each frame, in seconds and world-space wind
actor.motion.step(dt, wind.x, wind.y, wind.z, paused ? 0 : 1);
// On removal
actor.dispose();
```

The print follows the bind-space UVs. The tunic uses two independently simulated panels. The home skirts join front and back at both side edges and use knee positions to guide the hem. Hair is a skinned volume driven by a narrow strip. Only the guide particles participate in capsule collision. The visible hair, folds and rolled fabric edges need inspection in the moving poses.

### Standing comparisons

Software WebGPU at close detail and WebGL 2 at phone detail. One orthographic camera scale per row of the sheet, aligned on the feet. Both silhouette scores use the entire comparison rectangle. Dice is twice the intersection divided by the sum of the two areas. IoU is intersection over union. A shadow or a pale printed area can affect the color threshold. The images include the hat and bamboo. The artwork puts the staff farther out in the back view. The model keeps the same grip and pose through the turn.

| Pair | Close Dice | Close IoU | Phone Dice | Phone IoU |
| --- | ---: | ---: | ---: | ---: |
| [Day front](fit/day-front.jpg) | 91.6% | 84.5% | 91.5% | 84.4% |
| [Day side](fit/day-side.jpg) | 91.4% | 84.2% | 91.1% | 83.6% |
| [Day back](fit/day-back.jpg) | 94.0% | 88.6% | 93.9% | 88.5% |
| [Night front](fit/night-front.jpg) | 90.6% | 82.8% | 90.6% | 82.8% |
| [Night side](fit/night-side.jpg) | 90.1% | 81.9% | 90.4% | 82.5% |
| [Night back](fit/night-back.jpg) | 86.0% | 75.5% | 86.1% | 75.5% |

The six views do not yet meet the 93% overlap goal. The rear dream view has the largest remaining differences at the staff, arm and hat. Day jeans are deliberately slimmer than the standing illustration, following the later fitting direction.

[Smile](fit/smile.jpg) · [Stubborn](fit/stubborn.jpg) · [Notice](fit/notice.jpg) · [Laugh](fit/laugh.jpg)

### Per-outfit costs

The triangle totals include the ink hull. Draws count the model and its visible cloth and props, excluding the rest of the scene.

| Outfit | Close | Phone | Draws |
| --- | ---: | ---: | ---: |
| Hoodie | 22204 | 12674 | 3 |
| Dream | 22148 | 12060 | 5 |
| [plaid](fit/plaid.jpg) | 21406 | 12004 | 6 |
| [green](fit/green.jpg) | 20038 | 10972 | 4 |
| [santa](fit/santa.jpg) | 20958 | 11612 | 6 |
| [pajamas](fit/pajamas.jpg) | 18462 | 10300 | 2 |

```sh
npm run engine -- "$ENGINE"
npm run typecheck
npm test -- tests/moChild.test.ts
ROADMAP_SHOTS=/tmp/fit-close node scripts/mo-fit.mjs "$ENGINE"
ROADMAP_SHOTS=/tmp/fit-phone node scripts/mo-fit.mjs "$ENGINE" --webgl --phone
```

Use an engine checkout with both changes listed above and its browser dependencies installed. The fitting script records all fourteen pairs and difference images. No physical device timings have been taken.

## Tap it back

[Both hands](fit/bowl.jpg) · [Glance](fit/look.jpg) · [Blink](fit/blink.jpg) · [Lift](fit/lift.jpg) · [Contact](fit/tap.jpg)

Start the dev server with `npm run dev` and open `/src/people/gesture.html`. **Hands** switches the camera. Drag **Beat** to stop on a frame or **Play** to loop four beats at 96 bpm. The page starts paused with reduced motion. The warm background is only a color swatch.

```ts
import { createChild } from './child/model';
import { Group } from 'three/webgpu';

const actor = createChild('hoodie', true);
const bowl = new Group();
bowl.position.set(0, 0.8, 0.275); // metres from the actor's origin, +Z forward
actor.detail({ horizontal: -0.6, vertical: -0.4, liftBrow: 0.3, grip: 0.9, beat: 1 });
actor.holdBowl(bowl);
actor.motion.step(1 / 60);
```

Set the head and body pose first. Give the two arms one target, with the origin at the centre of the grip and a radius of 101 mm. Keep both parents at unit scale. Sample the song clock in beats. The right index lifts at 0.78 and touches the stripe on the next whole beat. The arm solver clamps unreachable positions. The other digits have a fixed curl for this prop. Different bowls need a new grip check. Call `actor.dispose()` when the scene closes.

```sh
ROADMAP_SHOTS=/tmp/bowl node scripts/mo-gesture.mjs "$ENGINE"
ROADMAP_SHOTS=/tmp/bowl-phone node scripts/mo-gesture.mjs "$ENGINE" --webgl --phone
```

The proof uses the close model on both paths. The test samples the skinned finger pad for 151 frames against the bowl profile. At the first downbeat the nearest sampled vertex is 0.24 mm from the side, rising to 21.23 mm at frame 29. A separate test turns and translates the stage and checks both palm targets. The scene stands alone while the live actor awaits integration.
