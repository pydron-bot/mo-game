# Job 213 b — Brighter Color-Keyed Look, `1/4` Phone Framing, Grandma Reference, Words, House Dimming & 2-Phase Prewarm

Merged `mo-game` `0.2.0` (`e84d87b`) into `feat/j213-river` (`888079d`) with all four affected test suites passing (`moRiver`, `moNotice`, `moBalance1`, `moBalance2`), then branched `feat/j213b-look` to address all seven items from `wip/tether-notes` (`30a1d8a7`).

## What changed
1. **Brighter color-keyed lighting (Ella brightest on screen):**
   - `src/render.ts`: boosted `hemi` (`1.68`), `key` (`1.92`), `rim` (`1.28`), and Ella's `silhouetteRimFeature` (`0xffffff, 1.08`).
   - `src/lacquer/street.ts`: deep cobalt-indigo winter sky (`0x1b2c4e`), readable wet slate-blue cobblestones, soft drifted snow banks along curbs/corners, brighter warm amber lantern pools (`0.40`).
   - `src/lacquer/classroom.ts`: cold silver-blue moonlight sky/windows/floor beams (`0x1c2f4c`, `0.30` beam glow) contrasting warm honey-oak desks & floorboards.
   - `src/lacquer/river.ts`: cool rain-lit slate-indigo street, brighter amber puddles, golden headlights, and pink/blue scooter.
   - Ella's head/face untouched (`72 g` handles the remake).
2. **Bigger on a phone (`~1/4` height):** `isPhone` (`innerHeight < 500`) scales `OverheadCameraRig` `{ height, offsetZ }` by `0.62` → measured **`heroScreenFrac: 0.258`** on `844×390`!
3. **Grandma reference in memory (`src/shell/memoryView.ts`):** matches `docs/reference/grandma.jpg` (soft wavy chin-length silver bob, **no bun**, brown glasses, pearl earrings, burgundy mandarin-collar jacket with black front trim), Mom & Dad near softly blurred.
4. **Vietnamese words (`src/schema/defaults.ts`, `src/house/ui.ts`, `src/main.ts`, `game/project.fresnel`):**
   - Added `lam` (`lắm`, `sac`) to `DEFAULT_WORDS.learnWords` and gated `lắm.` on `grandma_beautiful` so initially **only `đẹp` shows English** (`Con _____ · đẹp beautiful · lắm. _____`). Regenerated `game/project.fresnel` (`55` docs, `0` issues).
   - Picture Dictionary now renders accented tone labels (`ngang, huyền, sắc, hỏi, ngã, nặng`) via `TONE_BY_ID[w.tone].label`.
   - Ending card shows a tiny off-stroke SVG tone curve beside the correctly spelled **`Con thương bà.`**.
5. **House polish (`src/house/renderer.ts`):**
   - Added per-room translucent dim veils so **only Ella's active room renders at full brightness**; inactive floor stays hidden.
   - Offset dining accent wall clear of coplanar wall plane + `polygonOffset` on `solidMat` / `wallMat` → zero wall speckles.
   - Verified zero combat TouchControls buttons appear on `j213b-house-phone-webgl.png`.
6. **2-phase behind-title `prewarm()` (`src/render.ts`):**
   - Phase 1 warms ALL dream rooms (`pond`, `street` + all 4 traps, `classroom`, `river` + scooter/bike), pools, and `InstancedMesh`es under the exact `3`-light dream rig.
   - Phase 2 warms both `houseView` floors separately under the `5`-light house rig, avoiding shader-count thrashing.

## Measurements (P1000)

| Shot | Backend | Draws | Tris | Mats | Compiled After Start | Frame ms | Hero Frac | Errors |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `j213b-street-webgpu.png` | WebGPU (`1280×720`) | 59 / 120 | 12,249 / 180k | 39 / 40 | 15 | 17.77 | 0.155 | 0 |
| `j213b-classroom-webgpu.png` | WebGPU (`1280×720`) | 40 / 120 | 17,224 / 180k | 39 / 40 | **15 (+0)** | 16.72 | 0.155 | 0 |
| `j213b-river-webgpu.png` | WebGPU (`1280×720`) | 61 / 120 | 11,876 / 180k | 39 / 40 | **15 (+0)** | 16.67 | 0.144 | 0 |
| `j213b-street-phone-webgl.png` | WebGL 2 (`844×390`, touch) | 76 / 120 | 12,402 / 180k | 39 / 40 | 14 | 16.90 | **0.258** | 0 |
| `j213b-house-phone-webgl.png` | WebGL 2 (`844×390`, touch) | 51 / 120 | 8,761 / 180k | 39 / 40 | **15 (+1)** | 16.83 | 0.258 | 0 |
| `j213b-memory-grandma.png` | 2D pre-blurred canvas | — | — | — | — | — | — | 0 |

## Honest open note on `compiledAfterStart`
- Splitting `prewarm()` eliminated **100% of room-switch compiles on WebGPU** (`street → classroom → river`: `15 → 15 → 15`) and cut the house switch to `+1` (`14 → 15` on WebGL 2).
- The remaining constant `14–15` fires once on the very first live frame right after `markWarm()` (`MeshBasicNodeMaterial@Mesh` entries in `perfProbe.compileLog` — likely `GamePipeline`'s internal post-chain quad passes or deferred first-frame sync). Follow-up: investigate inside `GamePipeline.prewarm` if needed.
