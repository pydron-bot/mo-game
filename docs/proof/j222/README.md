# Job 222 · Home Second Look (`feat/j222-home-2`)

Branch: `feat/j222-home-2` (based on `mo-game` `0.5.0` @ `a0c0ac7`). Strictly preserves every room outline, wall, door, and furniture placement/`faces` from `docs/house.json`; locked storage room stays plain and unremarkable.

## What Changed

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
| `j222-living-morning-webgpu.jpg` | WebGPU | 1280×720 | 60 | 64,487 | 43 | 0 | 16.70 ms | 119 KB | 0 |
| `j222-living-evening-webgpu.jpg` | WebGPU | 1280×720 | 60 | 64,487 | 43 | 0 | 16.67 ms | 114 KB | 0 |
| `j222-kitchen-surfaces-webgpu.jpg` | WebGPU | 1280×720 | 66 | 64,441 | 43 | 0 | 16.66 ms | 127 KB | 0 |
| `j222-upper-carpet-phone-webgl.jpg` | WebGL 2 | 844×390 | 61 | 28,770 | 43 | 0 | 16.79 ms | 39 KB | 0 |

`typecheck`: 0 · `build`: 6.12 s · `vitest` (`moHouse`, `moHouseFaces`): 2/2 files, 7/7 PASS.

## Visual Notes (Honest)

- Fixed two issues caught in the first capture pass before committing:
  1. Hardcoded red wainscoting panels overwrote Ella's gold bedroom accent wall (`#c79a3d`) — fixed to derive panel shades from `r.accent.color`.
  2. Toggling `depthWrite` mid-play caused `compiledAfterStart: 1` on WebGPU — kept `depthWrite: true` constant with a prewarmed probe mesh, bringing all 4 captures to `compiledAfterStart: 0`.
- Notice in `j222-kitchen-surfaces-webgpu.jpg`, the wooden privacy fence is visible beyond the backyard when looking north from the living room; the small window sill / doorway frames sit cleanly with zero corner stippling.
- In `j222-upper-carpet-phone-webgl.jpg`, the pink `ella` bedroom accent wall shows warm gold `#c79a3d` wainscoting while the locked storage door on the far left stays completely plain.
