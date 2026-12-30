# Job 222 · Home Second Look (`feat/j222-home-2`)

Branch: `feat/j222-home-2` (based on `mo-game` `0.5.0` @ `a0c0ac7`, merged `0.5.1` @ `8c1f440` keeping `HOME_VIEW` `up: 2.35, back: 4.8, aim: 0.8`, black pants, shorter blinks, and `lookUp`). Strictly preserves every room outline, wall, door, and furniture placement/`faces` from `docs/house.json`; locked storage room stays plain and unremarkable.

## What Changed

- **Merged `0.5.1` (`8c1f440`) & answered all `401b1d14` additions:**
  - Kept `HOME_VIEW` (`up: 2.35, back: 4.8, aim: 0.8` — not raised).
  - Replaced hollow `maskNode` slicing with **whole-piece wall + door-casing fade** (door casings, frames, red front entry door & window mullions moved into `wallBatch` so zero slim door posts ever stand alone!).
  - Tall sightline occluders (`fridge`, `television`, `television cabinet`) now render as independent fadeable meshes inside `HouseView.setView(...)` — fading smoothly to `0.12` when strictly between the camera and Ella so she is always seen with zero hollow cut boxes or speckles.
  - Closed sky gaps under & beside the stairs with a solid subfloor slab, plaster under-stair bulkhead, and upper stairwell backing.
  - Removed `"(E)"` suffix from the house action prompt when on touch (`btnHouseAct`).

- **Repeating procedural `CanvasTexture` surfaces (`src/house/textures.ts`, headless-safe 1×1 `DataTexture` fallback):**
  - Honey-oak wood plank floor (`living`, `dining`, `hall`, `backhall`, `table`).
  - Soft woven cream-oatmeal carpet (upstairs bedrooms/hall & stairs).
  - Warm cream-gray stone tile (`kitchen`, `laundry`, bathrooms).
  - Speckled cream quartz countertop (kitchen island & counters).
  - Frosty winter sage lawn (`68 × 56 m`, no visible sheet cutoff through windows) + Morning/Evening sky backdrop.
- **Architectural & furniture detail (`src/house/renderer.ts`):**
  - Doors with trim casings; paneled **red front entry door** with brass handle; plain flat locked storage door.
  - Shaker seams, recessed panels, brass pulls on kitchen counters, island (both faces), wall cabinets (w/ wreaths & bows), and tall dining glass cabinet (mullions + lower paneled doors); rear compressor grille & service seams on the fridge back.
  - Accent wall wainscoting (`r.accent.color`-derived panel shades so dining is red `#b3202c` and Ella's bedroom is gold `#c79a3d` with white baseboard, chair rail, and crown).
  - **Softly fading near horizontal walls:** fade smoothly to `0.0` (eliminating sharp fixed-height wedges & translucent ghost strips) while keeping crisp `0.12 m` opaque baseboards.
  - **Winter yard:** wooden privacy fence (posts, rails, vertical slats) and distant frosted winter pines behind the fence.
  - **Branched Christmas trees:** 6 staggered radial whorls of drooping evergreen branch sprays (no plain cones), warm fairy-light bulbs, ornaments, gold star topper, and wrapped gift boxes underneath.
- **Morning AND Evening (`src/render.ts`, `src/main.ts`, `index.html`):**
  - Added `Evening` / `Morning` toggle button (`btnHouseTime`) and `window.mo.houseSetTime('morning' | 'evening')`, reusing the existing 3 scene lights (zero extra dynamic lights).
  - Warm fairy-light strings across bay windows, glowing fireplace embers & lamp shades.

## P1000 Proof Captures (4 JPEGs, all ≤ 200 KB)

| Image | Backend | Viewport | Draws | Tris | Mats | `compiledAfterStart` | Frame | Size | Errors |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| `j222-living-morning-webgpu.jpg` | WebGPU | 1280×720 | 56 | 64,091 | 43 | 0 | 16.71 ms | 73 KB | 0 |
| `j222-living-evening-webgpu.jpg` | WebGPU | 1280×720 | 56 | 64,091 | 43 | 0 | 16.67 ms | 68 KB | 0 |
| `j222-kitchen-surfaces-webgpu.jpg` | WebGPU | 1280×720 | 62 | 63,957 | 43 | 0 | 16.67 ms | 89 KB | 0 |
| `j222-upper-carpet-phone-webgl.jpg` | WebGL 2 | 844×390 | 54 | 28,390 | 43 | 0 | 16.81 ms | 30 KB | 0 |

`typecheck`: 0 · `build`: 6.91 s · `vitest` (`moHouse`, `moHouseFaces`): 2/2 files, 7/7 PASS.

## Visual Notes (Honest)

- Fixed all `401b1d14` additions cleanly: zero hollow cut boxes, zero floating door posts, zero sky peeking under/beside the stairs, `HOME_VIEW` (`y = 2.35`) preserved, and `"Go to bed (Start dream)"` omits `"(E)"` on touch.
- Note: in `j222-living-morning-webgpu.jpg` / `j222-living-evening-webgpu.jpg`, the capture script placed Ella at `(3.6, 2.2)` inside the soft no-collider `rainbow dumpling` spot (walkable decor per `docs/house.json`); stepping left/right puts her beside it clearly.
- Note: the two tall backyard pines peek faintly above the far north living-room wall at `HOME_VIEW` elevation.
