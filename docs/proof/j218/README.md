# Job 218 — Studio's New 8-Year-Old Ella (`feat/j218-ella`)

Branched from `mo-game` `origin/main` (`034cda6`, `0.4.0`), answering `origin/wip/tether-notes` (`8140e589`, `6b861c0e`).

## Engine & Studio sources (read-only drops)
- Engine commit: `6b3b8806d05e50d1bda9ec180dd28618e2597d62` on `pydron-bot/fresnel-engine` `feat/mo-engine-218` (`feat/overhead-view` `95ac8802` + pure `src/experimental/cloth/*` from `feat/worn-cloth` `e2fe3cbb` + `57dbbf0c`).
- Studio model: `src/people/child/*` from `feat/child-model` **`a126fff7`** (1-line `shaft` getter from `25d8b68c` so `perform.ts` compiles cleanly).
- Studio moves: `choreography.ts`, `perform.ts`, `quiet.ts`, `ride.ts`, `score.ts` from `feat/child-moves` **`25d8b68c`** (+ `export` on `Pose`/`blend`/`action` in `src/people/moves.ts`).

## External adapter (`src/people/childAdapter.ts`)
- Keeps Studio's files untouched so upcoming hair/braid/outline drops plug straight in.
- Attaches a single shared double-sided **16 mm depth-pushed ink-outline shell** (`0x1d110d`, signed-volume outward normals per connected component, screen-scaled width `>= 1 px` and `<= 3.7 mm` on Ella). Skips automatically if `body.userData.hasFullOutline === true` so Studio's future built-in outline never double-draws.
- Drives dream combat/idle/walk/run/dash/3-hit/throw/catch/hit/beaten/offer moves via `performer(actor)` (`0.088–0.14 s` blends, planted feet, live `WornClothRig` hair/braid/tunic movement, bow stays put), home `walk`/`ready`/`sit` in her unicorn hoodie (`close = true` on desktop, `false` on phone), and scooter riding on top of `river.ts`'s existing three-wheeled scooter (no duplicate scooter mesh, `Hat and staff` hidden while riding).

## Budgets & P1000 measurements

| Variant | Body Tris | Ink Outline Tris | Total Tris (Limit) | Draws | Mats |
| --- | ---: | ---: | ---: | ---: | ---: |
| `dreamPlay` (`close = false`) | 10,034 | 2,498 | **12,532** (`<= 15,000`) | 6 | 6 |
| `hoodiePlay` (phone, `close = false`) | 11,284 | 3,098 | **14,382** (`<= 15,000`) | 4 | 4 |
| `hoodieClose` (desktop, `close = true`) | 24,758 | 5,100 | **29,858** (`<= 30,000`) | 4 | 4 |

| Proof JPEG (`<= 200 KB`, 4 total) | Size | Backend | Start ms | Compiled After Start | Draws | Frame ms | Hero Frac | Errors |
| --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `j218-home-closeup.jpg` | 77.8 KB | WebGPU (`1280×720`) | 2,960 | **0** | 54 / 120 | 17.31 | 0.178 | 0 |
| `j218-side-by-side.jpg` | 73.4 KB | WebGPU vs `a126fff7` | — | — | — | — | — | 0 |
| `j218-play-phone.jpg` | 48.5 KB | WebGL 2 (`844×390`) | 1,794 | **0** | 99 / 120 | 17.75 | **0.246** | 0 |
| `j218-scooter-river.jpg` | 49.6 KB | WebGL 2 (`844×390`) | — | **0** | 78 / 120 | 16.78 | **0.239** | 0 |

## Verified checks & honest open notes
- `npm run typecheck`: 0 errors
- `npx vitest run --maxWorkers=3 tests/moChildAdapter.test.ts tests/moScooter.test.ts tests/moMirror.test.ts tests/moHouseFaces.test.ts tests/moLevels.test.ts`: **5/5 files, 7/7 tests PASS**
- `npm run build`: clean (`7.26 s`)
- All 4 JPEG proof shots visually inspected via `read_file`.
- **Honest notes:**
  - Total allocated GPU materials is `43` (up from `39` because Studio's `dream` carries `6` materials incl. `WornClothRig` front/back panels & shared `fresnel-ella-ink-outline`; active rooms outside Moon Pond draw well under `40`).
  - On `j218-scooter-river.jpg`, after an abrupt foot-brake stop from a 10-tick input burst, `WornClothRig` inertia briefly pitches the braid forward and puffs the back panel; tune damping/velocity clamp during the next braid revision.
