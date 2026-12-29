# Job 217 — House Furniture Faces, Rainbow Dumpling & Window-Side Camera Swing

Branched from `feat/j216-mirror` (`9c496b6`), merged `mo-game` `origin/main` (`d811281`: `docs: which way every piece of furniture faces; the rainbow dumpling`), answering `origin/wip/tether-notes` (`93181374`).

## What shipped
1. **Pure facing & camera-swing helper (`src/house/faces.ts` — zero DOM/Three.js imports):**
   - `normalizeFaces` & `faceDir` map `docs/house.json`'s `faces` (`front`, `back`, `left`, `right`, or 2-sided pairs) strictly to exact world normals — **never turning any piece to face the camera**.
   - `HOUSE_BACK_FOCUS` defines window-side (`-z`) camera swings for back-facing interactives: `kitchen_fridge`, `living_tv`, and `plant_table`.
2. **Real front-vs-back furniture details (`src/house/renderer.ts` — `+0` GPU materials, `+0` shaders):**
   - **`fridge` (`faces: "back"`):** French doors, vertical seam, lower freezer drawer, stainless handles, and 9 colorful letter magnets on the north/window side (`-z`); plain brushed back + compressor grille facing the default south camera (`+z`).
   - **`television` (`living`/`parents`: `faces: "back"`, `guest`: `faces: "right"`):** matte-black bezel, glowing dark-blue screen glass + power indicator on `faces`; vented back facing the opposite side.
   - **`plant table` (`faces: "back"`):** front trim & brass knobs on `faces`, 4 potted plants along the top.
   - **Sofas, beds, fireplaces, mirrors, cabinets/drawers/counters/islands:** front panels, pillows, firebox openings, and brass pulls placed strictly on `t.faces`.
3. **Soft `rainbow dumpling` (`living`, `faces: "front"`):**
   - Built directly at `docs/house.json` coordinates (`[3.273, 1.655]..[3.928, 2.295]`, `base: 0.45..1.15`): stacked pastel rainbow dome, **two stubby arms**, **two stubby legs** (not an octopus), calm tiny eyes & rosy cheeks facing `front`. **Zero collider.**
4. **Window-side camera swing (`src/render.ts`, `src/main.ts`, `HouseView.sync`):**
   - Opening a back-facing item (e.g., `Fridge magnets` or `The Geckos on TV`) smoothly glides the camera to the window side (`-z`) to face the item's front, and glides smoothly back when closed.
   - `HouseView.sync` now folds horizontal walls between `min(ellaZ, camZ)` and `max(ellaZ, camZ)` so walls fold cleanly from both south and window camera angles.

## Measurements (P1000, WebGPU `1280×720`)

| Shot | Draws | Tris | Mats | Compiled After Start | Frame ms | Cam Pos | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | --- | ---: |
| `j217-fridge-back-default.png` | 51 / 120 | 11,850 / 180k | 39 / 40 | **0** | 16.74 | `[10, 5.6, 10]` | 0 |
| `j217-fridge-front-swing.png` | 44 / 120 | 11,852 / 180k | 39 / 40 | **0** | 16.67 | `[10.03, 1.78, 2.38]` | 0 |
| `j217-living-dumpling-default.png` | 52 / 120 | 12,062 / 180k | 39 / 40 | **0** | 16.66 | `[2.6, 5.6, 8.6]` | 0 |
| `j217-living-tv-reverse.png` | 40 / 120 | 11,682 / 180k | 39 / 40 | **0** | 16.67 | `[2.56, 1.98, 1.75]` | 0 |

## Verified checks
- `npm run typecheck`: 0 errors
- `npx vitest run --maxWorkers=3 tests/moHouseFaces.test.ts tests/moHouse.test.ts tests/moMirror.test.ts tests/moLevels.test.ts tests/moScooter.test.ts`: 5/5 files, 10/10 tests PASS
- `npm run build`: clean (`5.71 s`)
- All 4 screenshots visually inspected via `read_file`: fridge back vs front doors/magnets, living TV vented back vs screen glass, and the soft 2-arm/2-leg rainbow dumpling on the sofa long seat all read accurately.

## Minor follow-ups noted
- In `j217-fridge-front-swing.png`, one magnet near center overlaps the door handle edge slightly; spread magnets to the outer halves of the French doors during the next house furniture pass.
- Close-range camera swings show mild `wallMat` `polygonOffset` stippling at grazing wall corners.
