# Job 213 c — Motorbike River Wet Reflections, 3 Real Bike Shapes, Tube Houses & 4-Level Phone Comparison

Branched from `feat/j213b-look` (`6f2784d`), merged `mo-game` `0.3.0` (`c413908`, fixing `roomTag` so Level 4 reads `"Level 4/5"`), and completed all five items from `wip/tether-notes` (`228d1d3d`).

## What shipped
1. **Wet rain-slick reflections (`src/lacquer/river.ts`):** rain-ripple-broken vertical reflection `CanvasTexture`s (`AdditiveBlending`, `depthWrite: false`) cast stretched upside-down reflections beneath every lit shopfront window, doorway, motorbike headlight, and ruby taillight (tail reflection oriented straight behind the bike along `-x`).
2. **Three handcrafted step-through motorbike silhouettes (`buildMotorbikeGeos`, ZERO blocks, ZERO brands):**
   - Variant 0: solo rider in flared rain poncho, pastel helmet & visor, round glowing headlight bezel, cream leg shield, spoked wheels, mirrors.
   - Variant 1: parent in rain poncho with a smaller child tucked behind (pink poncho & yellow helmet).
   - Variant 2: flower seller with twin woven bamboo side baskets heaped with marigold, pink lotus & cream blossoms.
3. **14 narrow tall Vietnamese tube houses (*nhà ống*):** varied widths (`4.4–6.4 m`), heights (`5.4–9.0 m`), muted dusk palette, rooftop water tanks, corrugated rolled shutters, awnings, projecting wrought-iron balconies with tiny potted plants, mixed lit & dark windows, utility poles, and sagging overhead cables.
4. **Warm golden headlight rim on Ella (`src/render.ts`):** shifts the existing `rimLight` color/intensity dynamically (`0xffd27a`, `1.62`) inside `motorbike_river` (zero extra lights / shader recompiles).
5. **Hint fade & HUD legibility (`index.html`, `src/main.ts`):** fades desktop keyboard `.hint` line smoothly after `5 s` of play; adds crisp text shadows on `.hero-name` and `.room-tag`.

## Side-by-side `844×390` comparison sheets (`BEFORE | AFTER`)
- `compare-l1-pond.png` (vs `docs/proof/j209/j209-phone-webgl.png`)
- `compare-l2-street.png` (vs `docs/proof/j211/j211-street-phone-webgl.png`)
- `compare-l3-classroom.png` (vs `docs/proof/j212/j212-classroom-phone-webgl.png`)
- `compare-l4-river.png` (vs `docs/proof/j213/j213-river-lacquer-phone-webgl.png`)

## Measurements (P1000)

| Shot | Backend | Draws | Tris | Mats | Compiled After Start | Frame ms | Hero Frac | Errors |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `j213c-river-webgpu.png` | WebGPU (`1280×720`) | 73 / 120 | 15,918 / 180k | 39 / 40 | 15 | 18.58 | 0.144 | 0 |
| `j213c-l1-pond-phone.png` | WebGL 2 (`844×390`, touch) | 97 / 120 | 8,954 / 180k | 39 / 40 | 14 | 16.74 | **0.246** | 0 |
| `j213c-l2-street-phone.png` | WebGL 2 (`844×390`, touch) | 60 / 120 | 12,232 / 180k | 39 / 40 | **14 (+0)** | 16.67 | **0.256** | 0 |
| `j213c-l3-classroom-phone.png` | WebGL 2 (`844×390`, touch) | 37 / 120 | 17,183 / 180k | 39 / 40 | **14 (+0)** | 17.80 | **0.256** | 0 |
| `j213c-l4-river-phone.png` (`Level 4/5`) | WebGL 2 (`844×390`, touch) | 72 / 120 | 15,929 / 180k | 39 / 40 | **14 (+0)** | 17.18 | **0.239** | 0 |

## Honest open note
- All four level switches on phone WebGL 2 incur **`0` extra pipeline compiles** (`14 → 14 → 14 → 14`). The remaining constant `14–15` pipelines fire once on the first live frame after `markWarm()` (`MeshBasicNodeMaterial@Mesh` entries in `GamePipeline`'s post chain) — slated for the dedicated prewarm pass before Level 5.
