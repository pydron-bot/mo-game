# Job 220 b · Studio Weighted Ink Outline Drop-In (`feat/j220b-ink`)

Branch: `feat/j220b-ink` (based on `feat/j220-mirror` @ `598a9bb`, additive drop-in — does not alter `feat/j218-ella`, `feat/j219-home`, or `feat/j220-mirror`).

## What Changed

- Dropped in Studio's `src/people/child/` from `origin/feat/child-moves` @ `90543d0` (which already contains `origin/feat/child-model` @ `46fa9f0`: `ink.ts` weighted recessed `#1d110d` ink shell, darker hair, right-shoulder braid, chin/glance match, plus refreshed 60 fps moves).
  - One 1-line TS compatibility edit in `src/people/child/fabric.ts:74` matching Studio's own `model.ts:33` (`...{ shadowEdge: 0.066 }`) so `tsc --noEmit` passes against `engineCommit` `6b3b8806` with zero engine bump.
- Updated `src/people/childAdapter.ts`: detects Studio's built-in `'Ink'` skinned mesh directly (no duplicate shell, no double dispose).
- Updated `src/people/mirrorGirlAdapter.ts`: keeps `'Ink'` visible and skips flaking shader on `'Ink'` / `'Mơ ink'` so **both Ella and Mirror Girl share the exact same weighted `#1d110d` ink shell** (honoring `wip/tether-notes` `6b861c0e`).

## Budgets (`moChildAdapter.test.ts`)

| Variant | Body Tris | Ink Tris | Total Tris | Budget | Draws | Mats |
|---|---:|---:|---:|---:|---:|---:|
| `dreamPlay` | 10,082 | 4,912 | **14,994** | ≤ 15,000 | 6 | 6 |
| `hoodiePlay` | 11,332 | 3,660 | **14,992** | ≤ 15,000 | 4 | 4 |
| `hoodieClose` | 24,934 | 5,004 | **29,938** | ≤ 30,000 | 4 | 4 |

## P1000 Proof Captures (4 JPEGs, all ≤ 200 KB)

| Image | Backend | Viewport | Draws | Tris | Mats | `compiledAfterStart` | Frame | Size | Errors |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| `j220b-home-fridge-webgpu.jpg` | WebGPU | 1280×720 | 46 | 44,949 | 43 | 0 | 16.71 ms | 60 KB | 0 |
| `j220b-mirror-p1-webgpu.jpg` | WebGPU | 1280×720 | 40 | 34,768 | 43 | 0 | 16.67 ms | 120 KB | 0 |
| `j220b-pond-phone-webgl.jpg` | WebGL 2 | 844×390 | 101 | 18,038 | 43 | 0 | 17.05 ms | 48 KB | 0 |
| `j220b-mirror-p3-phone-webgl.jpg` | WebGL 2 | 844×390 | 38 | 34,880 | 43 | 0 | 16.70 ms | 57 KB | 0 |

Phone WebGL 2 `heroScreenFrac`: `0.246` (pond), `0.258` (Mirror P3).

## Visual Notes (Honest)

- Both Ella (dream + home hoodie + pond play) and Mirror Girl (gold P1 → vermilion offer P3) read crisply with matching weighted `#1d110d` ink lines across WebGPU and Phone WebGL 2.
- At tight side profile (`j220b-home-fridge-webgpu.jpg`), a thick dark recessed patch still catches the far side of her nose/chin edge and chest zipper seam (worth noting for Studio's next pass, though the face cheek itself is completely clean!).
