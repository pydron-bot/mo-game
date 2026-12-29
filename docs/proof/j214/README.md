# Jobs 214 & 215 · Measured Two-Floor House & Vietnamese Words (Quadro P1000 Proof)

Built on `feat/j214-house` (`feat/j210-shell` @ `9adebc4`).

## What Shipped

1. **Measured two-floor house built strictly from `docs/house.json` (`src/house/data.ts`, `src/house/geometry.ts`, `src/house/renderer.ts`):**
   - Exact wall lengths, door/window/glassdoor/slidingdoor openings, railings, L-shaped stairs (`lower -> landing 1.85 m -> upper 2.75 m`), furniture, Christmas trees, accent walls (dining deep red, Ella warm gold), front porch, driveway, herb bed, and frosted backyard lawn.
   - **Locked storage room** (`lockeddoor` between parents' room and Ella's room) stays strictly sealed forever (`resolveHousePosition` solid wall + hard frame-spike guard).
   - Shared scene toggle inside `MoRenderer`: climbing into Ella's bed jumps **instantly** into Level 1 with zero second GPU context.
   - Smooth south-wall folding down to `0.12 m` baseboards, glowing gold highlight ring under the nearest interactive thing, **27 interactive things** (`>= 25`), **10-item Winter List**, and `ScooterLapTracker` around the central stair ring.
2. **Job 215 Vietnamese learning engine (`src/words/engine.ts`, `src/words/danBau.ts`, `src/house/ui.ts`):**
   - **Steamed hall-bathroom mirror:** draw all 6 Vietnamese tone strokes (`ngang, huyền, sắc, hỏi, ngã, nặng`) with finger/mouse/stick, generous recognizer (`recognizeTone`), zero failure penalty.
   - **Procedural *đàn bầu* gliding sound:** Web Audio monochord synthesizer gliding along each tone's exact pitch contour with soft vibrato.
   - **Fridge letter & separate tone-accent magnets:** spell words (`đẹp, bà, con, đèn, mở, nước, hồng, thương`) to fill gaps in Grandma's memories everywhere.
   - **Picture Dictionary notebook** (all words, tone contours, *đàn bầu* listen button, draft VI notice), **word door** (`mở`), **backyard coffee-cup putt**, **108 BPM snack-truck karaoke**, **leaf hat painting** (saved), and **3-toy choice** (saved).
   - Fixed missing space typo (`Ella’s hoodie & áo dài ribbon`) and regenerated `game/project.fresnel` (55 docs, 0 validation issues).

## Real GPU Numbers (NVIDIA Quadro P1000 · Vulkan WebGPU + WebGL 2)

| Shot / State | Backend | Frame ms | Draws | Tris | Mats | Compiles After Start | Errors |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `j214-first-kitchen-webgpu.png` (`1280×720`) | WebGPU | 17.7 | 37 | 8,710 | 39 | 16 (one-time switch) | 0 |
| `j214-upper-ella-room-webgpu.png` (`1280×720`) | WebGPU | 16.7 | 35 | 8,459 | 39 | 16 (0 new on floor switch) | 0 |
| `j214-phone-webgl.png` (`844×390`, touch) | WebGL 2 | 16.8 | 37 | 8,721 | 39 | 17 (one-time switch) | 0 |

- Budget: **`<= 120` draws (`35–37`), `<= 180,000` tris (`8.5–8.7 k`), `<= 40` mats (`39`).**

## Known Small Follow-Ups (Honest Notes)

- `compiledAfterStart: 16` occurs once on the first switch into house lighting (`0` additional compiles moving between rooms/floors).
- In `j214-phone-webgl.png`, Fresnel's right-side combat `TouchControls` buttons remained visible inside the house; will hide action buttons cleanly while keeping the floating stick on the next polish pass.

## Verification

- `npm run typecheck`: exit `0`
- `npm run build`: clean (`5.38 s`)
- `npx vitest run --maxWorkers=4 tests/moSchema.test.ts tests/moHouse.test.ts tests/moShell.test.ts tests/moRules.test.ts`: **4/4 files, 18/18 tests PASS**.
- Visually inspected all 8 captures (`j214-first-kitchen-webgpu.png`, `j214-first-living-webgpu.png`, `j214-first-dining-altar-webgpu.png`, `j214-upper-ella-room-webgpu.png`, `j214-fridge-magnets.png`, `j214-mirror-tones.png`, `j214-picture-dictionary.png`, `j214-phone-webgl.png`).
