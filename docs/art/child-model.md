# Building Paper kite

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
