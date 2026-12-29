# Job 216 — Level 5 · The Mirror (`mirror_stage` — *Con Nhà Người Ta*)

Branched from `feat/j213d-prewarm` (`f45e55e`, containing `mo-game` `0.3.1` + zero post-start pipeline compiles).

## What shipped
1. **Standalone Vietnamese lacquer Mirror Stage (`src/lacquer/mirror.ts` — zero rules imports, reuses `ClassroomEnv`'s `solidMat` & `glowMat` for `+0` GPU materials and `+0` shader compiles):**
   - Bright readable *sơn mài* slate-indigo & mauve dance stage (`22 × 15 m`) inlaid with concentric pale-gold rings, eggshell water-ripple arcs, and 12 sunburst strokes (south curb open toward camera so zero bar cuts across desktop bottom edge).
   - Grand arched standing mirror (`z = -8.6`) with carved cinnabar-mahogany frame, gold trim & lotus finials, soft champagne-silvered glass sheen, stepped circular glow pool spilling forward onto the floor, and branching dark-ink/vermilion cracks widening across Phases 2 & 3.
   - Eight tall *bình phong* folding lacquer screens closing the horizon (`46 m` wide) with trims rotated along exact panel normals, vertical gold stiles, vermilion hills, and painted sun/moon discs.
   - 72 drifting gold-leaf shards in ONE `InstancedMesh` draw (accelerating slightly across Phases 1 → 2 → 3).
2. **Sculpted `Mirror Girl` matching `docs/art/mirror.jpg` (`buildMirrorGirlRig`):**
   - High black ponytail projecting behind, porcelain face with subtle calm features, gold-leaf *áo dài* split over navy-indigo trousers, three cream water ripples at the front hem (same mark as Ella).
   - Segmented bamboo staff (`trúc`) held in her right hand (Phases 1–2) and shifted to her left hand (Phase 3 / `offer_hand`).
   - Vermilion lacquer flaking patches expanding across Phase 2 & Phase 3, and outstretched open right palm during `offer_hand`.
3. **HUD legibility polish (`index.html`):**
   - Subtle dark translucent pill scrims behind `.hud-tl` (`Mơ  Level 4/5` / `Level 5/5`) and `.boss-bar` (`Con Nhà Người Ta`) so labels read crisply over bright tube-house windows and the golden stage.

## Measurements (P1000)

| Shot | Backend | Draws | Tris | Mats | Compiled After Start | Frame ms | Hero Frac | Room Tag | Errors |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | --- | ---: |
| `j216-mirror-p1-webgpu.png` | WebGPU (`1280×720`) | 34 / 120 | 11,839 / 180k | 39 / 40 | **0** | 16.53 | 0.157 | `Level 5/5` | 0 |
| `j216-mirror-p2-webgpu.png` | WebGPU (`1280×720`) | 36 / 120 | 11,743 / 180k | 39 / 40 | **0** | 16.66 | 0.157 | `Level 5/5` | 0 |
| `j216-mirror-p1-phone-webgl.png` | WebGL 2 (`844×390`, touch) | **33 / 120** | 11,838 / 180k | 39 / 40 | **0** | 16.67 | **0.261** | `Level 5/5` | 0 |
| `j216-mirror-p3-offer-phone-webgl.png` | WebGL 2 (`844×390`, touch) | **33 / 120** | 11,774 / 180k | 39 / 40 | **0** | 16.66 | **0.239** | `Level 5/5` | 0 |
| `j216-river-hud-phone-webgl.png` | WebGL 2 (`844×390`, touch) | 73 / 120 | 18,005 / 180k | 39 / 40 | **0** | 16.67 | **0.247** | `Level 4/5` | 0 |

## Verified checks
- `npm run typecheck`: 0 errors
- `npx vitest run --maxWorkers=3` (full suite): **24/24 files, 44/44 tests PASS** (`100.16 s`)
- `npm run build`: clean (`5.91 s`)
- All 5 screenshots inspected visually via `read_file`: clean gold/vermilion transition, flush screen trims, clean boss pill bar, readable `Mơ Level 4/5` & `Level 5/5`.
