# Ella at twenty

[Turnaround](art/ella20-fit.jpg) · [Half-strength trace](art/ella20-trace.jpg) · [Eight and twenty](art/ella20-recognition.jpg) · [Wide view](art/ella20-edge.jpg)

This is a face study. The story still uses the child. Fifteen and thirty-two keep their earlier head shapes until twenty has been reviewed.

Run `npm run dev` and open `/src/people/older.html`. Choose **Face at 20**, then **Check outlines**. Teal follows the traced skin and red marks the features. In three quarters the illustration itself lies over the face. The [sheet](art/ella-older.png) has a back view at 180°, so the 135° view has no corresponding trace. Use **Eight and twenty** to check recognition and **Wide view** to inspect the outline at the right edge. Change the expression to see the mouth, eyes and brows move together.

## Repeat the measurements

The front crop runs from row 860 to 1029, centred at column 562. Profile runs from row 835 to 890 about column 298. The rest skeleton removes the lean of the standing animation. Each view uses a 220 mm crown-to-chin ruler. Multiply by 280/220 for the body rig.

`src/people/older/fit.ts` retains source pixels and fits piecewise linear cheek radii and facial depth by least squares. The age option in `child/face.ts` uses these on the child's sections and reuses the ear surface. The study smooths the normals toward an egg. Its painted features follow the viewing angle in head space, blending a frontal almond into a profile wedge. A separate depth offset keeps the ink on the nose from cutting across the far eye.

Run these from the game checkout. Set FRESNEL to the root of a Fresnel checkout with its development dependencies installed.

```sh
npx vitest run tests/moAgeFit.test.ts tests/moFitTrace.test.ts tests/moOlder.test.ts
ROADMAP_SHOTS=/tmp/ella-close node scripts/mo-fit.mjs "$FRESNEL" --webgl
ROADMAP_SHOTS=/tmp/ella-phone node scripts/mo-fit.mjs "$FRESNEL" --phone
```

The fit test prints residuals for both detail levels. The largest horizontal errors were 1.18 mm at 13 front half-widths and 1.78 mm at 22 profile points. The largest distance at nine eye corners and pupil centres was 1.30 mm. These are sampled errors on the reference ruler. One profile pixel represents 4 mm. The brows, ears, mouth corners and underside of the jaw are visual checks. The age-eight test compares both the default and explicit age with ten saved geometry and expression hashes.

## Review

The face reads best from the front. At three quarters the far eye still crowds the edge and the jaw turns in sooner than in the drawing. In profile the chin and lips look more angular. I would hand-model the head in Blender against these outlines if the likeness still falls short, keeping the painted features. The current canvas repaints as the viewing angle or expression changes. It has been checked on a single actor in the viewer, without a phone performance measurement.
