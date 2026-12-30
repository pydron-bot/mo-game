# Job 222 b · Combined `221` + `222` on `0.5.1` (`feat/j222b-home`)

Branch: `feat/j222b-home` — single landing branch branched off `mo-game` `origin/main` (`25f0d71` = `0.5.1` + updated docs), merging `feat/j221-ella-moves` (`58a1ead`) and `feat/j222-home-2` (`083575e`), plus Studio's 5-angle head (`feat/child-model` `72905b8`) and all `e5451d5c` / `6779852a` updates.

## What Changed

1. **Strict `docs/house.json` Floors — Zero Wood Floors Anywhere (`src/house/renderer.ts`, `src/house/textures.ts`, `tests/moHouse.test.ts`):**
   - Deleted `WOOD_ROOMS` and `createWoodFloorTexture()` completely.
   - Exported `resolveHouseFloorKind(roomFloor)` mapping every room strictly to `r.floor` (`carpet`, `tile`, `concrete`, `closet`).
   - `carpet`: short soft beige carpet (living, dining, backhall, stairs, upperhall, Ella's room, parents' room, Mom's closet, guest room).
   - `tile`: **flat, smooth, low-shine laminate printed with gray-brown square stone tiles and pale lines** (front hall, kitchen, around the family table, laundry, bathrooms — zero grooves, bumps, or raised edges).
   - `closet` / `concrete`: plain carpet-toned floor / garage concrete.
   - Tile and carpet meet cleanly along straight lines at openings.
   - Added unit test in `tests/moHouse.test.ts` asserting every room in `docs/house.json` maps strictly to its own `floor` and zero wood-floor references remain in `renderer.ts` or `textures.ts`.

2. **Smooth Painted Walls & Dining Room (`src/house/renderer.ts`, `src/house/textures.ts`):**
   - Removed panels, chair rails, and crowns from accent walls (`dining` red `#b3202c` and `ella` gold `#c79a3d` are smooth painted plaster with a low white baseboard).
   - Hung one large black-framed invented **evening lake** painting (`createEveningLakePaintingTexture()`, zero people) on the smooth red dining wall.
   - Upgraded the dining room `long table`: **6 gray cushioned high-backed chairs**, **silver turned legs**, **silvery-white overhanging tablecloth**, and **round chandelier lamp of thin metal rings**.

3. **Evening Lighting, Frosty Lawn, Sightlines & Touch Prompt:**
   - Unified evening twilight light balance (`hemi` + high `key` + gentle warm `rim`) so all walls share one calm tone (no tan vs. blue split).
   - Added soft radial **warm glow pools** (`createWarmGlowPoolTexture()`) around the fireplace embers and both living-room lamps, warming the floor in Evening mode (`opacity: 0.78` vs. `0.16` morning) with zero extra dynamic lights.
   - Lightened winter lawn (`#9aa89c`, frosted morning sage).
   - Extended `foldWalls` to fade interior vertical partition walls blocking the camera→Ella ray alongside horizontal walls & tall occluders (`fridge`, `television`, `television cabinet`).
   - Kept `HOME_VIEW` (`2.35 m` up, `4.8 m` back, `aim: 0.8`), closed under/beside-stair sky gaps, omitted `"(E)"` on touch (`"Fridge magnets"`).

4. **Studio's Five-Angle Head (`feat/child-model` `72905b8`):**
   - Imported the 8 updated files from `72905b8` (`angles.ts`, `correctives.ts`, `face.ts`, `hair.ts`, `home.ts`, `ink.ts`, `model.ts`, `pattern.ts`), preserving `0.5.1`'s black pants (`0x26242b`), shorter blinks (`0.022`), `shaft` getter, and `...{ shadowEdge: 0.066 }` in `fabric.ts:74`.
   - Wired `actor.faceCamera?.(camera)` straight into `setCamera(camera)` on both `EllaActorHandle` and `MirrorGirlActorHandle`.

## Budgets & Tests

- `dreamPlay`: **`15,000`** (`10,258` + `4,742` ink `<= 15k`), `6` draws, `6` mats
- `hoodiePlay`: **`14,988`** (`10,488` + `4,500` ink `<= 15k`), `4` draws, `4` mats
- `hoodieClose`: **`29,990`** (`22,518` + `7,472` ink `<= 30k`), `4` draws, `4` mats
- `typecheck`: `0` · `build`: `6.28 s` · `vitest` (`moHouse` 5/5, `moHouseFaces` 3/3, `moChildAdapter` 1/1): **3/3 files, 9/9 PASS** (plus `moMirror` 1/1 in initial run).

## P1000 Proof Captures (4 JPEGs, all ≤ 200 KB)

| Image | Backend | Viewport | Draws | Tris | Mats | `compiledAfterStart` | Frame | Size | Errors |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| `j222b-living-evening-webgpu.jpg` | WebGPU | 1280×720 | 68 | 65,915 | 43 | 0 | 16.72 ms | 55 KB | 0 |
| `j222b-dining-morning-webgpu.jpg` | WebGPU | 1280×720 | 71 | 65,675 | 43 | 0 | 16.67 ms | 100 KB | 0 |
| `j222b-fridge-side-webgpu.jpg` | WebGPU | 1280×720 | 59 | 65,827 | 43 | 0 | 16.66 ms | 68 KB | 0 |
| `j222b-kitchen-laminate-phone-webgl.jpg` | WebGL 2 | 844×390 | 66 | 50,661 | 43 | 0 | 16.76 ms | 53 KB | 0 |

## Visual Notes (Honest)

- Studio's 5-angle head (`j222b-fridge-side-webgpu.jpg`) completely removed the cheek/jaw ink patch from the side-profile close-up; Ella reads crisp and gentle in all four shots.
- In `j222b-living-evening-webgpu.jpg`, Ella stands fully visible beside the rainbow dumpling and pink snack truck with cohesive evening wall tones; the hallway wall to the right edge (`x ≈ 5.6`, outside the `1.8 m` sightline margin) frames the right third cleanly without hiding her.
- In `j222b-dining-morning-webgpu.jpg`, the evening-lake painting is visible on the smooth red right wall alongside the 6 gray high-backed chairs, overhanging silvery cloth, metal-ring chandelier, and crisp straight carpet/laminate threshold.
