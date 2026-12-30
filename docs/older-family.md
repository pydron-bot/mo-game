# Ella and her parents over time

These studies stay outside the story. The ages refer to Ella. Use [Ella](art/ella-older.png) and [her parents](art/parents-older.png) as the two reference sheets.
See the [new face study](age-twenty.md) for the current model at twenty. The original measurements and whole-figure sheets below document the earlier pass.


## Measurements before modeling

I read the front portraits at their original 1,024 × 1,536 resolution. Ella's crown and chin are near rows 525–684, 860–1030 and 1210–1381. At 15 the two eye centres are near columns 540 and 588. At 20 and 32 they are near 539 and 588. The full figures give the scale. The side turnarounds are much smaller, so the depth estimates are less precise. For the parents I used the near eye and the centre of the mouth to estimate the midline in the angled portraits. I kept the accepted models' heights and Dad's existing haircut.

All distances below are approximate millimetres. Vertical positions run down from the crown. The widths are **half** the skin width, excluding ears, measured at brow, cheek, mouth and about 15 mm above the chin. Depth includes the nose and the hair at the back of the skull, excluding loose locks. The stylized proportions in the full figures and the larger heads differ slightly.

| Figure | Height | Crown to chin | Half widths | Depth | Hairline |
| --- | ---: | ---: | --- | ---: | ---: |
| Ella 15 | 1570 | 278 | 81, 86, 76, 45 | 260 | 58 |
| Ella 20 | 1600 | 280 | 80, 84, 73, 43 | 256 | 60 |
| Ella 32 | 1600 | 282 | 79, 82, 71, 42 | 258 | 62 |
| Mom | 1630 | 324 | 92, 99, 85, 54 | 292 | 66 |
| Dad | 1750 | 365 | 101, 103, 84, 51 | 305 | 82 |

| Figure | Eye centre down | Centre spacing | Eye width × height | Brow down | Nose tip down | Mouth down | Smile width | Ear top / bottom / outer reach from centre |
| --- | ---: | ---: | --- | ---: | ---: | ---: | ---: | --- |
| Ella 15 | 163 | 84 | 46 × 32 | 113 | 202 | 227 | 61 | 173 / 229 / 109 |
| Ella 20 | 165 | 81 | 44 × 30 | 116 | 204 | 231 | 60 | 176 / 230 / 104 |
| Ella 32 | 166 | 81 | 41 × 27 | 119 | 206 | 231 | 60 | 177 / 232 / 102 |
| Mom | 183 | 99 | 53 × 35 | 135 | 230 | 259 | 78 | 199 / 272 / 128 |
| Dad | 205 | 91 | 41 × 27 | 158 | 260 | 287 | 82 | 188 / 276 / 123 |

The parents’ faces repeat the same landmarks in successive rows. The changes are at the lids and the corners of the eyes and mouth, with progressively more silver hair. The existing rigs determine the actual proportions for Mom and Dad. The measurements above are estimates from drawings, especially Dad's spiked crown.

## Review the models

[Six ages at the same scale](art/ella-lineup.jpg) · [Ella with her parents](art/older-family.jpg)

With dependencies and the engine installed, run `npm run dev` and open `/src/people/older.html`. Use `?phone` for the lighter geometry, `?webgl` to force WebGL 2, or combine them as `?phone&webgl`. This page is a development study and does not change the campaign or save data.

- **All ages** puts nine months, two, eight, fifteen, twenty and thirty-two on one ground line in front and profile. The infant is held in the standing reference pose for measurement.
- **Family** shows Mom, Ella and Dad over the four later dates. Mom's green knit becomes russet. Dad trades his hood for a striped crew neck, then a half zip. The small garment drawings in **Compare** show those cuts separately.
- **Compare** aligns the portraits by crown and chin. Each pair shows the drawing on the left. **Overlay** adds a 50% copy of the drawing over the model head. The full figures underneath keep the source aspect ratio. The parent sheet has a slightly turned portrait and only two full views, so the other two are model views with clothing notes.
- Choose a person and **Ella’s age**, then pick a movement and expression. **Turnaround** freezes four angles, **Play** loops the movement. Try **carry** and **draw** for the two uses of the sketchbook.

### Using the rig

```ts
import { study } from './src/people/older/model';

const actor = study('ella', 20, false);
scene.add(actor.group);
actor.pose('draw', 0.6, 'calm');
// On removal
actor.dispose();
```

Ages are discrete shape and clothing presets. The rig and joint names are the same at 15, 20 and 32. Rebuild the actor when the age changes, then sample the same movement at the same time. The review preloads all three variants so it can show them together. The baby, toddler and eight-year-old still use their own proportions and movement libraries. The mother's and father's measurements stay tied to the accepted models, including Dad's short hair and glasses. Do not interpolate between garments or reuse the adult hand targets for a smaller child.

For a reproducible review, replace the final path with a Fresnel checkout containing the browser launcher.

```sh
npx vitest run tests/moOlder.test.ts tests/moYounger.test.ts tests/moFamily.test.ts
ROADMAP_SHOTS=/tmp/older-close node scripts/mo-older.mjs ../fresnel-engine --webgl
ROADMAP_SHOTS=/tmp/older-phone node scripts/mo-older.mjs ../fresnel-engine --phone
```

The browser probe checks visible pixels, backend selection, touch playback and pipeline creation after warmup. It cannot judge resemblance or prove physical device performance.

### Comparing head proportions

Each pair below is drawing / close mesh. Front uses skin width at the cheeks divided by crown-to-chin height. Side uses nose-to-hair depth at head level divided by that height. The test samples the unposed mesh above 1.39 m in rig coordinates, excluding locks hanging below the jaw. The side figures are only about 55 to 75 pixels high at the head. Differences of a few hundredths are within the uncertainty of the reference. Mom's hair and Dad's pointed tips change the silhouette. I preserved the accepted parent heads even where they depart from the sheets.

| Person | Front | Side | Phone triangles | Near triangles |
| --- | ---: | ---: | ---: | ---: |
| Ella 15 | 0.62 / 0.62 | 0.94 / 1.01 | 11,988 | 29,902 |
| Ella 20 | 0.60 / 0.60 | 0.91 / 1.01 | 11,996 | 29,950 |
| Ella 32 | 0.58 / 0.58 | 0.91 / 1.00 | 11,934 | 29,260 |
| Mom at all three dates | 0.61 / 0.72 | 0.90 / 1.05 | 11,852 | 29,060 |
| Dad at all three dates | 0.56 / 0.59 | 0.84 / 0.87 | 10,474–10,982 | 25,106–26,062 |

Ink and props are included. The step from eight to fifteen is most apparent in the length of the legs and reduced head size relative to height. The first estimates above used the small profile portraits. The second fitting follows the full figures and the lead's corrected 275–285 mm profile target. Mom and Dad keep the same heads. Dad's crew neck and half zip now slope over the shoulder.

### Whole-figure fitting

[15, red sweater](art/ella-fit-15.jpg) · [20, denim shirt](art/ella-fit-20.jpg) · [32, knit cardigan](art/ella-fit-32.jpg)

Drawing on the left of each pair. The comparison aligns the full figures between the crown and the shoe sole. The portrait row uses the chin and crown separately. The table reports phone / near dimensions in mm, including the scale for age 15. The shoulder and sleeve samples are the garment rings at 1,199 and 1,100 mm in rig coordinates. The hair sample spans the jaw from 1,296 to 1,395 mm.

| Ella | Shoulders | Upper sleeve | Head depth | Hair across jaw |
| --- | ---: | ---: | ---: | ---: |
| 15 | 332 / 335 | 86 / 90 | 276 / 276 | 314 / 314 |
| 20 | 338 / 342 | 87 / 91 | 283 / 283 | 320 / 320 |
| 32 | 338 / 342 | 87 / 91 | 281 / 281 | 348 / 348 |

### Hair and profile

The side part follows the forehead into a sweep above each ear. At 15 and 20 the hair stays close to the cheek, then widens into loose waves near the shoulder. The ends fall at different heights. At 32 the bob turns in under the jaw. Each strand and its ink line share a curve so that the line follows the bends. Extra rings soften the nose tip. Compare the front, three-quarter, side and back views in the three sheets above.

The measurements now check that the longer cuts widen by at least 45 mm below the jaw and that the bob stays above the shoulder. The earlier minimum width at the jaw rewarded the triangular outline. Shoulder, sleeve, profile and triangle limits are unchanged.

The book arm now uses the two-bone solver. The free hand hangs alongside the hip instead of disappearing into a pocket. The locks, elbows and shoes still have more angular contours than the paintings. The bags follow the hips without cloth simulation. These are studies only. There is no campaign placement or saved age field in the main Studio project format.
