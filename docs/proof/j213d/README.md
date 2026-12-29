# Job 213 d — Zero Post-Start Pipeline Compiles (`14–15 → 0`)

Branched from `feat/j213c-river-look` (`4758f00`, containing `mo-game` `0.3.1`).

## Root cause
- `HouseView` created its own duplicate `DirectionalLight` and `HemisphereLight` inside `houseView.group`.
- `GamePipeline.prewarm({ includeHidden: true })` un-hides every object in the scene (including `houseView.group`), so Phase 1 compiled **every dream material under 5 lights** (3 dream + 2 house) instead of 3 lights.
- On the very first live frame (`f=5`, behind the title screen) with `houseView` hidden, all 14–15 dream pipelines recompiled under 3 lights, and entering the house later triggered another recompile (`Bamboo and leaf` at `f=94`).

## Fix (zero extra lights, zero engine edits)
- Removed the duplicate `key` and `hemi` lights from `src/house/renderer.ts`.
- `MoRenderer.setHouseMode()` now retunes the existing 3 scene lights (`hemiLight`, `keyLight`, `rimLight`) between warm daylight house lighting and dream lighting.
- Collapsed `MoRenderer.prewarm()` into a single 3-light prewarm pass covering every dream room plus both floors of the house.

## Measurements (P1000)

| Config | Backend | Start ms (`<= 4 s`) | Total Pipelines | `title` | `pond` | `street` | `classroom` | `river` | `mirror` | `house` | House Draws / Tris / Mats | Frame ms | Errors |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: | ---: |
| Desktop (`1280×720`) | WebGPU | **2,430 ms** | **59** (was 102) | **0** | **0** | **0** | **0** | **0** | **0** | **0** | 52 / 8,550 / 39 | 16.67 | 0 |
| Phone (`844×390`, touch) | WebGL 2 | **1,847 ms** | **58** (was 101) | **0** | **0** | **0** | **0** | **0** | **0** | **0** | 52 / 8,585 / 39 | 16.67 | 0 |

## Verified checks
- `npm run typecheck`: 0 errors
- `npx vitest run --maxWorkers=3 tests/moHouse.test.ts tests/moLevels.test.ts tests/moRiver.test.ts tests/moScooter.test.ts`: 4/4 files, 7/7 tests PASS
- `npm run build`: clean
- Visually inspected `j213d-house-webgpu.png` and `j213d-house-phone-webgl.png`: bright warm daylight interior, clean wall geometry, zero wall speckle, zero fight buttons on phone.
