# Job 211 — Level 2: Christmas Eve Street (`lantern_street`)

Captured on real NVIDIA Quadro P1000 GPU (Vulkan WebGPU + WebGL 2) from `npm run build` static bundle (`zero` console/page errors).

## What shipped
- `src/rules/traps.ts` — pure TypeScript rules for the four funny, child-safe homemade traps (`marbles`, `light_string`, `paint_bucket`, `sled`), seeded exclusively on `lantern_street`. Sacred items (paper stars, nativity caves, church bell tower) are never traps, targets, or weapons.
- `src/lacquer/street.ts` — standalone `LanternStreetEnv` spanning `78 m` edge-to-edge: brick yard walls with arched gates, extruded 5-point Vietnamese paper stars (*đèn ông sao*) hanging untouched at `y = 3.25 m+`, warm nativity alcoves, distant church bell tower, damped-pendulum round paper lanterns on a continuous cord throwing warm radial light pools across both the wet cobblestones and the brick walls behind them, rolling pink snack truck (round wheels, awning, counter), and pre-built trap geometries.
- `src/render.ts` — heroic 3/4 street camera framing (`height: 4.15, offsetZ: 9.6, lookY: 1.82`, `heroScreenFrac: 0.155` ≈ 1/6 viewport height), lantern gusts driven by Ella's blows/dashes/chorus, midnight sky tint without per-frame allocations.
- `index.html` — fixed Fresnel `TouchControls` selectors (`.fe-touch-root`, `.fe-act-btn`, `.fe-actions-cluster`, `.fe-stick-base`) so button size, button side, lacquer blue/pink tinting, and `body.in-house` action-button hiding all take effect.
- `tests/moStreet.test.ts` — verifies trap seeding, `paint_bucket` noticing mark + slow + windup cancel, `sled` slide knockback, and end-to-end `MoSim` entry into `lantern_street`.

## Measurements (P1000)

| Shot | Backend | Draws | Tris | Mats | Compiled After Start | Frame ms | Hero Frac | Errors |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `j211-street-webgpu.png` | WebGPU (`1280×720`) | 55 / 120 | 11,905 / 180k | 39 / 40 | 22 | 18.38 | 0.155 | 0 |
| `j211-street-phone-webgl.png` | WebGL 2 (`844×390`, touch) | 64 / 120 | 12,444 / 180k | 39 / 40 | 19 | 16.96 | 0.155 | 0 |

## Honest open notes
- `compiledAfterStart: 19–22` still fires once on the first transition into `lantern_street` (0 compiles thereafter). Likely caused by `GamePipeline` counting newly visible enemy/particle/trap-instance pipelines after `markWarm()`; follow-up prewarming pass will drive this to `0`.
- `docs/proof/j211/j211-street-lantern-swing.png` confirms far-west dashes stay surrounded by continuous walls, gates, stars, lanterns, and rolling snack truck without wall-end clipping.
