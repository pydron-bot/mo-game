# Ella at twenty

[Turnaround](art/ella20-fit.jpg) · [Half-strength trace](art/ella20-trace.jpg) · [Eight and twenty](art/ella20-recognition.jpg) · [Wide view](art/ella20-edge.jpg)

This is a face study. The story still uses the child. Fifteen and thirty-two keep their earlier head shapes until twenty has been reviewed.

Run `npm run dev` and open `/src/people/older.html`. Choose **Face at 20**, then **Check outlines**. Teal follows the traced skin and red marks the features. In three quarters the illustration itself lies over the face. The [sheet](art/ella-older.png) has a back view at 180°, so the 135° view has no corresponding trace. Use **Eight and twenty** to check recognition and **Wide view** to inspect the outline at the right edge. Change the expression to see the mouth, eyes and brows move together.

## Repeat the measurements

The front crop runs from row 860 to 1029, centred at column 562. Profile runs from row 835 to 890 about column 298. The rest skeleton removes the lean of the standing animation. Each view uses a 220 mm crown-to-chin ruler. Multiply by 280/220 for the body rig.

`src/people/older/fit.ts` retains source pixels and fits the cheek radii by least squares. In profile a pixel spans 4 mm. The lip and chin points can move up to 1.5 mm toward the chord between their neighbours. A cubic curve with shared tangents connects the samples. A quarter ellipse rounds the underside of the jaw. The age option in `child/face.ts` uses these on the child's sections and reuses the ear surface. The study smooths the normals toward an egg. Its painted features follow the viewing angle in head space, blending a frontal almond into a profile wedge. At each sampled angle, project the leftmost and rightmost point on every ring of the actual mesh. One stroke on the face texture follows that contour across the neck. The face no longer has an ink shell. The clothing and hair keep theirs.

Run these from the game checkout. Set FRESNEL to the root of a Fresnel checkout with its development dependencies installed.

```sh
npx vitest run tests/moAgeFit.test.ts tests/moFitTrace.test.ts tests/moOlder.test.ts
ROADMAP_SHOTS=/tmp/ella-close node scripts/mo-fit.mjs "$FRESNEL" --webgl
ROADMAP_SHOTS=/tmp/ella-phone node scripts/mo-fit.mjs "$FRESNEL" --phone
```

The fit test prints residuals for both detail levels. The largest horizontal errors were 1.18 mm at 13 front half-widths and 1.65 mm at 22 profile points. The largest distance at nine eye corners and pupil centres was 1.30 mm. These are sampled errors on the reference ruler. One profile pixel represents 4 mm. The brows, ears, mouth corners and underside of the jaw are visual checks. The age-eight test compares both the default and explicit age with ten saved geometry and expression hashes.

## Review

The sweep follows the forehead and the red clip sits over the ear. The eyes open wider, the lashes leave more of each dark pupil visible and the freckles fade into the cheek. The fuller jaw now has one continuous line in three quarters. The profile retains the small step at the nose, with a smoother curve from the lips to the chin. I would keep this fitted head for review.

The reference is softer than the model. The hair is still more angular, especially on the phone mesh. The end of the clip is partly hidden from the front, and the far eye is still close to the edge in three quarters. The projected contour assumes a distant camera. Check the close perspective of each shot before using it in a scene. The viewer repaints the face when its angle or expression changes. Both detail levels were checked on software renderers, without a phone performance measurement.

The latest study uses the Mơ 0.14.0 staging unchanged. The high-detail figure costs 30,000 triangles including ink, the phone figure 11,990.
