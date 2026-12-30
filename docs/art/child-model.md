# Building Paper kite

## Camera angles

Run the development server and open [the eight views](../../src/people/portrait.html?turn) at `/src/people/portrait.html?turn`. Each square is another frame of the same rig, from −90° to +90°. Use `?turn&plain` to compare the base mesh, `?turn&night` for the braid and `?turn&phone&webgl` for the gameplay mesh on WebGL 2. Omit `turn` to see the four drawing and model pairs or use `?overlay` for the hand traces. `?play` renders three figures at the landscape phone camera distance.

```sh
ROADMAP_SHOTS=/tmp/ella-turn node scripts/mo-portrait.mjs "$ENGINE" --turn
ROADMAP_SHOTS=/tmp/ella-turn-phone node scripts/mo-portrait.mjs "$ENGINE" --turn --phone --webgl
ROADMAP_SHOTS=/tmp/ella-pairs node scripts/mo-portrait.mjs "$ENGINE"
```

`createChild` builds five relative morph targets once for each actor. The skinned face, hair and outline share five weights. The outline also adjusts its normals. The targets represent front, both profiles and two upward glances. The open smile uses its own upward drawing. In the reverse view the part comes forward while the bow goes behind the temple. The camera direction is transformed into head space before drawing. The weights fade to zero behind and above the head. Setting the fourth argument to `true` omits the morph buffers entirely for a fixed overhead camera.

```ts
import { createChild } from './child/model';

const actor = createChild('hoodie', false);
scene.add(actor.group);
// The renderer updates the weights automatically. For a CPU-side inspection
// update both world matrices, then read the same weights.
actor.group.updateMatrixWorld(true);
camera.updateMatrixWorld(true);
const influence = actor.faceCamera?.(camera);
```

The resting hoodie costs 29,990 triangles close and 14,988 in play. The dream outfit costs 29,980 and 15,000 respectively. These include the ink shell. Morph buffers cost additional memory and setup time. The close face has seven freckles per cheek. For the portrait check the staff is angled away from the eyes. The five views below use the angle corrections and the 0.5.1 black pants, turn-ups and seams.

## Angle corrections at 167411f1

[Eight angles of one rig](fit/turn.jpg)

[Portrait pairs](fit/portrait.jpg) · [The same pairs with contours](fit/overlay.jpg) · [Four dream outfit pairs](fit/night-front.jpg) · [Phone camera scale](fit/play.jpg)

In development open `/src/people/portrait.html`. Each drawing is a fixed crop of the approved sheet. Each adjacent panel shows the rig at 960 × 960. Add `?overlay` to repeat the drawing's hand-traced cyan guides on both panels. The curves stay fixed when the mesh changes. They are visual guides, and do not certify a 4 mm tolerance. Compare the lower jaw and the far eye in particular when she looks up. Add `?night` for the braid over her right shoulder, `?phone` to inspect the simplified mesh, `?small` for 640 px panels and `?webgl` to force WebGL 2. Use `?play` for the 844 × 390 camera check. At this scale the projected height is 96 px from floor to crown.

The game checkout used for these pictures is based on 0.4.0. Set `ENGINE` to a Fresnel checkout with Playwright. For the game dependency I used a local package built from 95ac8802 with the cloth exports from 9dca5e56 and the two-tone shader change from 7bcc9865. The release owner maintains the pin.

```sh
npm run engine -- "$ENGINE"
ROADMAP_SHOTS=/tmp/ella-close node scripts/mo-portrait.mjs "$ENGINE"
ROADMAP_SHOTS=/tmp/ella-night node scripts/mo-portrait.mjs "$ENGINE" --night
ROADMAP_SHOTS=/tmp/ella-play node scripts/mo-portrait.mjs "$ENGINE" --play --webgl
ROADMAP_SHOTS=/tmp/ella-fit node scripts/mo-fit.mjs "$ENGINE"
```

The portrait mesh shares a skeleton with the clothing. Include both `child.portrait` and `child.body` for picking. The face follows a common profile at both resolutions. Seven freckles per cheek appear only in close views. Her eyes and sideways lean carry the upward glance. The smiling jaw opens slightly below the resting chin.

A single extra draw carries ink for the body, head and props. Each patch uses its own winding and a reduced grid sized to the remaining triangle budget. The shell sits 16 mm behind the surface. Its nominal width is 9 pixels at the front portrait's scale (3.69 mm), with a one-pixel minimum and lighter weights at the ears, nose and fingertips. The moving cloth uses edge shading. The totals above include this shell.

The remaining pictures, including the [bowl pose](fit/lift.jpg) and [side glance](fit/look.jpg), document earlier revisions.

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
