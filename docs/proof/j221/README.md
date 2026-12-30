# Job 221 · Studio `cb2addd1`, Shared Ink, Look & Talk, Scooter Brake Cloth Fix

Branch: `feat/j221-ella-moves` (based on `mo-game` `0.5.0` @ `a0c0ac7`, merged `0.5.1` @ `8c1f440` cleanly keeping `HOME_VIEW`, `openView`/`setView`, black pants `0x26242b`, shorter blinks `0.022`, and `lookUp`).

## What Changed

- **Merged `0.5.1` (`8c1f440`) cleanly:** preserved `HOME_VIEW` (`up: 2.35, back: 4.8, aim: 0.8`), `openView`/`setView`, black hoodie pants (`0x26242b`), shorter blink window (`0.022`), and `lookUp(amount)` — extended `lookUp` to Levels 1–5 (`render.ts`) when Ella faces the elevated camera.
- **Imported Studio `src/people/child/` from `feat/child-moves` `cb2addd1`** (includes `46fa9f03`, `ink.ts` weighted recessed `#1d110d` ink shell, darker hair, right-shoulder braid, chin/glance match, and Look & Talk). One 1-line TS compatibility spread in `src/people/child/fabric.ts:74` (`...{ shadowEdge: 0.066 }`) matching Studio's own `model.ts:33`.
- **Single shared ink shell (`childAdapter.ts`, `mirrorGirlAdapter.ts`):** detects Studio's built-in `'Ink'` skinned mesh directly (no duplicate outline, no double dispose), keeps `'Ink'` visible and un-flaked on Mirror Girl so both girls share the exact same `#1d110d` outline.
- **Per-frame camera hook:** added `setCamera(camera)` on both `EllaActorHandle` and `MirrorGirlActorHandle` (called every frame in `MoRenderer`) ready for Studio's upcoming angle-aware head.
- **Look & Talk at home (`childAdapter.ts`, `render.ts`):** added `applyLook('look' | 'talk', side, height, elapsed, dt)` using Studio's exact `upwardGlance` + `talk` syllable cadence (zero extra meshes/materials); Ella leans gently and leads with her eyes, never throwing her head back.
- **Scooter hard-brake cloth fix (`childAdapter.ts`):** added trailing slipstream wind proportional to scooter speed plus Verlet velocity damping and pin-relative forward clamping on the `hair` and `back` cloth panels during braking (`speed < prevScooterSpeed`).

## Budgets (`moChildAdapter.test.ts`)

| Variant | Body Tris | Ink Tris | Total Tris | Limit | Draws | Mats |
|---|---:|---:|---:|---:|---:|---:|
| `dreamPlay` | 10,082 | 4,912 | **14,994** | ≤ 15,000 | 6 | 6 |
| `hoodiePlay` | 11,332 | 3,660 | **14,992** | ≤ 15,000 | 4 | 4 |
| `hoodieClose` | 24,934 | 5,004 | **29,938** | ≤ 30,000 | 4 | 4 |

New unit assertions verify `setCamera`, `applyLook` (`head.rotation.x > -0.25`, `gazeL.rotation.x < 0`), and hard scooter brake (`7.0 → 0.0` keeps `hair` and `back` cloth behind pins).

## P1000 Proof Captures (4 JPEGs, all ≤ 200 KB)

| Image | Backend | Viewport | Draws | Tris | Mats | `compiledAfterStart` | Frame | Size | Errors |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| `j221-home-look-webgpu.jpg` | WebGPU | 1280×720 | 54 | 45,049 | 43 | 0 | 16.77 ms | 67 KB | 0 |
| `j221-mirror-p1-webgpu.jpg` | WebGPU | 1280×720 | 40 | 34,768 | 43 | 0 | 16.67 ms | 120 KB | 0 |
| `j221-pond-phone-webgl.jpg` | WebGL 2 | 844×390 | 99 | 18,014 | 43 | 0 | 17.41 ms | 48 KB | 0 |
| `j221-scooter-brake-phone-webgl.jpg` | WebGL 2 | 844×390 | 65 | 23,424 | 43 | 0 | 16.66 ms | 53 KB | 0 |

Phone WebGL 2 `heroScreenFrac`: `0.246` (pond), `0.268` (river scooter brake).

## Visual Notes (Honest)

- Look & Talk at the fridge keeps Ella's chin natural with her eyes leading upward toward `đẹp` and the vowel magnets.
- On hard scooter braking (`KeyW → KeyS`), the braid stays behind her head and the back tunic panel stays un-puffed. One tiny dark triangle of the back panel corner briefly peeks slightly left of her waist during the stop (`j221-scooter-brake-phone-webgl.jpg`).
- At tight home side profile (`j221-home-look-webgpu.jpg`), a dark recessed patch still catches the hoodie zipper front fold (face cheek itself is clean).
