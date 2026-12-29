# Job 213 — Level 4: Motorbike River (`motorbike_river`)

Captured on real NVIDIA Quadro P1000 GPU (Vulkan WebGPU + WebGL 2) from `npm run build` static bundle (`zero` console/page errors).

## Phase A — Gray-box feel & 23.2 s phone film FIRST
- `src/rules/scooterRiver.ts` — pure TS kick-scooter physics (momentum, carving drag, lateral cross-product lean banking, snappy bunny hop `jumpY` clearing low bumpers above `0.34 m`, speed-scaled passing-strike bonus `1.0–1.45×`) and two-way traffic streams that gently part laterally around Ella.
- Recorded **`docs/proof/j213/j213-gray-phone-film.webm`** (`23.2 s`, `2.85 MB`, `844×390` WebGL 2):
  - **Every sampled beat ran at `16.66–16.73 ms` (`60 fps` solid!)**, `28–36 / 120` draws, `9.1–9.7 k / 180k` tris, `0` errors.
  - Caught & fixed two gray-box bugs before dressing in lacquer: hid legacy red `laneMeshes` boxes when `MotorbikeRiverEnv` is active, and moved lean roll from `playerGroup` onto `moGirl.group` + `scooterGroup` so the ground beat ring stays flat on the road during bunny hops.

## Phase B — Vietnamese lacquer rain & golden headlights
- `src/lacquer/river.ts` (`grayMode = false`):
  - `84 m` wide wet charcoal-indigo street with shimmering amber streetlamp reflection pools and warm shophouse facades (awnings, tiled eaves, glowing windows, zero real brands/IP).
  - **110 falling diagonal rain streaks** in **ONE `InstancedMesh` draw**.
  - Pooled motorbikes (pastel helmets, raincoats) sweeping **additive golden headlight cones** forward and **ruby tail-light streaks** behind.
  - Ella's **pink deck, blue stem, gold handlebar kick scooter** with longer fluttering pink & blue ribbons.
  - All three school enemies (`whisper`, `roll_call`, `perfect_score`) confirmed together in both WebGPU and phone WebGL 2 captures.

## Measurements (P1000)

| Artifact | Backend | Draws | Tris | Mats | Compiled After Start | Frame ms | Hero Frac | Errors |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `j213-gray-phone-film.webm` (`23.2 s`, `2.85 MB`) | WebGL 2 (`844×390`, touch) | 28–36 / 120 | 9.1–9.7k / 180k | 39 / 40 | — | 16.66–16.73 | 0.144 | 0 |
| `j213-river-lacquer-webgpu.png` | WebGPU (`1280×720`) | 53 / 120 | 11,576 / 180k | 39 / 40 | 22 | 16.80 | 0.144 | 0 |
| `j213-river-lacquer-phone-webgl.png` | WebGL 2 (`844×390`, touch) | 64 / 120 | 12,043 / 180k | 39 / 40 | 20 | 16.75 | 0.144 | 0 |

## Honest open note
- `compiledAfterStart: 20–22` still fires once on first switch into `motorbike_river` (`0` thereafter); next up is a dedicated prewarming pass across all rooms (`house`, `street`, `classroom`, `river`) to drive it to `0`.
