# Job 220 · The Mirror Stage & Mirror Girl (P1000 Proof)

Branch: `feat/j220-mirror` (based on `feat/j219-home` @ `5a89349`).

## What Changed

1. **Studio-craft Mirror Girl (`src/people/mirrorGirlAdapter.ts`):**
   - Uses Studio's `createChild('dream', false, 'rest')` so Mirror Girl matches Ella's exact 8-year-old age, height, braid, and cloth physics.
   - Hides Studio's separate hull outline per `wip/tether-notes` `6b861c0e` so both girls receive the upcoming weighted outline pass together.
   - Gold-leaf → vermilion lacquer flaking TSL shader (`mat.vertexColors = false`, reading `attribute('color', 'vec3')` luminance for antique-gold hair/trousers vs. bright gold-leaf *áo dài*): P1 renders pure burnished gold leaf, P2 flakes raggedly into vermilion lacquer (`0xb82d1f`) as HP drops, and P3 caps at `0.80` so gleaming gold-leaf patches cling to the vermilion lacquer.
   - Drives Studio's `performer(actor)` `offer` gesture at `frac = 0.96` so her hat is gone, staff stays tucked cleanly beside her, and her free left hand lifts open toward Ella.

2. **Mirror Stage Polish (`src/lacquer/mirror.ts`, `src/render.ts`, `src/main.ts`):**
   - Added low *sơn mài* stage props (`y <= 0.62 m`, clear sightlines): 2 lotus lantern plinths with floating candles, 2 carved cinnabar/gold benches, and 4 eggshell stepping stones.
   - Expanded `flakesIM` from `72` to `100` (`28` pooled hit-burst flakes triggered via `spawnHitFlakes(x, z, count)` when Mirror Girl takes damage).
   - Added a soft misty Ella reflection `CanvasTexture` inside the grand arched mirror glass that tracks `state.px` horizontally (zero live render target; 1×1 `DataTexture` fallback when `document` is absent in Node tests).

## P1000 Proof Captures (4 JPEGs, all ≤ 200 KB)

| Image | Backend | Viewport | Draws | Tris | Mats | `compiledAfterStart` | Frame | Size | Errors |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| `j220-p1-webgpu.jpg` | WebGPU | 1280×720 | 39 | 27,346 | 43 | 0 | 16.60 ms | 120 KB | 0 |
| `j220-p2-flakes-webgpu.jpg` | WebGPU | 1280×720 | 43 | 27,424 | 43 | 0 | 16.64 ms | 127 KB | 0 |
| `j220-p1-phone-webgl.jpg` | WebGL 2 | 844×390 | 39 | 27,346 | 43 | 0 | 16.83 ms | 63 KB | 0 |
| `j220-p3-offer-phone-webgl.jpg` | WebGL 2 | 844×390 | 37 | 27,458 | 43 | 0 | 16.69 ms | 57 KB | 0 |

Phone WebGL 2 `heroScreenFrac`: `0.261` (P1), `0.250` (P3).

## Visual Notes (Honest)

- Both girls share Studio's exact proportions and move craft; Mirror Girl transitions cleanly from pure burnished gold leaf (P1) → bursting gold flakes over vermilion-chipped lacquer (P2) → vermilion lacquer with clinging gold-leaf remnants while lifting her open free left palm toward Ella (P3).
- Outlines await Studio's weighted outline pass (`6b861c0e`).
- At 1280×720, the top edge of the grand arched mirror still clips slightly above the frame (unchanged from `j216`).
- In `j220-p2-flakes-webgpu.jpg` (`hp = 42%`), the flaking shader reads gold-flecked vermilion on the chest; progression across all three phases is unmistakably readable.
