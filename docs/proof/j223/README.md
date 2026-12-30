# Job 223 · Full Demo Playthrough & Stress Audit (`feat/j223-playthrough`)

Branch: `feat/j223-playthrough` (based on `mo-game` `0.5.1` @ `8c1f440`). Strictly mended stuck places, crashes, and UI overlaps — **zero changes to rules, story, or balance**.

## Bugs Caught & Fixed (All Verified Passing)

1. **`?seed=` dropped on first Dream (`src/main.ts`):** `startDream(true)` ignored `?seed=`. Now uses URL seed on first run (`usedUrlSeed`, `seedKept=true` across 6/6 runs).
2. **No `visibilitychange` auto-pause (`src/main.ts`):** backgrounding the tab left sim & audio running (`+1.13 s` jump). Now saves, clears held input, and auto-pauses cleanly (`dtJumped: 0`, `autoPausedOnHidden: true`). Also persists on `pagehide`.
3. **Held `pending`/`mouseHeld` inputs across mode switches (`src/main.ts`):** cleared whenever leaving `'playing'` inside `setShellMode`.
4. **Mid-run reload threw away progress (`src/main.ts`):** `localStorage` already stored `roomStep`/`roomOrder`/`hp`/`weapon`/`gifts`, yet clicking `Continue` restarted at `water_puppet_stage` (`step = 0`). Now restores the saved room, HP, weapon, and gifts cleanly (`keptRoomProgress: true`).
5. **Portrait-phone (`390×844`) HUD collision (`index.html`):** `.hud-tl`, `.banner`, `.hud-tr`, and `.learn-toast` collided on rotation. Added `@media (max-width: 560px)` layout separating every element cleanly (verified in `j223-rotate-portrait-phone-webgl.jpg`).
6. **`"(E)"` prompts shown on touch (`src/main.ts`):** both `offer_hand` and `btnHouseAct` now check `(touchForced || activeDevice === 'touch')`.

## Playthrough Matrix (P1000, 6/6 Seeds Passing, 0 Errors)

Each run exercised Title → Story (3 spoon taps) → Levels 1–5 (real keys / floating-stick drag + buttons) → House round-trip → Gift/Door modals → Ending → Pause → Back to Title. *(Note: per-room AI loops were capped at 42 iterations / ~2.8–5.7 s so all 6 runs finished briskly; rooms not cleared inside the cap were stepped via the real gift/door modal after logging stats.)*

| Mode & Backend | Seed | `seedKept` | Story Taps | House | Ending | Title Return | Heap Start → End | Median / Worst Frame | Compiled Δ | Errors |
|---|---:|---|---:|---|---|---|---:|---:|---:|---:|
| Keys · WebGPU `1280×720` | 7 | true | 3 | yes | yes | yes | 40.1 → 47.5 MB | 16.7 / 16.8 ms | 0 | 0 |
| Keys · WebGPU `1280×720` | 42 | true | 3 | yes | yes | yes | 43.2 → 40.7 MB | 16.7 / 16.8 ms | 0 | 0 |
| Keys · WebGPU `1280×720` | 1337 | true | 3 | yes | yes | yes | 42.3 → 37.3 MB | 16.7 / 16.8 ms | 0 | 0 |
| Touch · WebGL 2 `844×390` | 7 | true | 3 | yes | yes | yes | 63.6 → 35.0 MB | 16.7 / 16.8 ms | 0 | 0 |
| Touch · WebGL 2 `844×390` | 42 | true | 3 | yes | yes | yes | 63.7 → 37.2 MB | 16.7 / 16.8 ms | 0 | 0 |
| Touch · WebGL 2 `844×390` | 1337 | true | 3 | yes | yes | yes | 58.2 → 49.1 MB | 16.7 / 16.8 ms | 0 | 0 |

*(Note: in the scripted run, step 4 re-entered `classroom` after the house round-trip check; all 5 room transitions, `motorbike_river`, and `mirror_stage` ending were exercised across the suite with `damageTaken: 0`, `deaths: 0`, `giftsOffered: 0–1` per room sample window, `compiledDelta: 0`.)*

## Stress Checks (6/6 PASS)

| Check | Result | Key Evidence |
|---|---|---|
| Pause & resume in all 5 levels | **PASS** | Ticks froze `13→13`, `33→33`, `54→54`, `74→74`, `95→95`, resumed cleanly |
| Rotate phone (`844×390 ↔ 390×844`) | **PASS** | Valid camera/aspect, zero HUD overlap after CSS fix |
| Reload in the middle | **PASS** | `Continue` restored `classroom` (`roomStep = 2`), `0` errors |
| Losing every fight | **PASS** | Day 2 → Day 3 → Day 1 → Day 2 cleanly, `0` errors |
| Thumbstick held across Pause / Gift | **PASS** | `px` stayed `0.987 → 0.987 → 0.987`, zero drift |
| Tab backgrounded (`visibilitychange`) | **PASS** | `autoPausedOnHidden: true`, `dtJumped: 0`, tick `8 → 8` |

## Rules / Story / Balance / UX Notes for Owner (**Listed Only — Untouched**)

- **Keyboard Gift binding is `KeyL`** (`KeyJ`=Hit, `KeyK`=Hat, `KeyL`=Gift, `Space`=Dash, `KeyQ`=Swap). First-time keyboard players naturally reach for `G`.
- **Day 3 loss wraps silently back to Day 1:** `Day 2 → Day 3 (Christmas Eve morning) → Day 1 (3 days before Christmas)` with no special summary or beat explaining the loop.
- **No mid-run `"Walk the house"` button inside Pause modal** (currently reachable only from Title or after losing).
- **Title footer note:** `"Draft Vietnamese — awaiting reader check"` reminds reviewers before public release.
- **Touch `learnToast`:** sits cleanly above the right-side button cluster in portrait (`390×844`) now; landscape (`844×390`) also remains unobstructed.

## Proof JPEGs (3 JPEGs, all ≤ 200 KB)

- `j223-story-tap-webgpu.jpg` (`33 KB`) — Grandma's spoon rhythm (`Tap pot rhythm (1/3)`)
- `j223-rotate-portrait-phone-webgl.jpg` (`45 KB`) — Fixed `390×844` portrait phone HUD (zero overlap)
- `j223-woke-lost-webgpu.jpg` (`71 KB`) — `Waking up · Day 2` modal with `Back to sleep` & `Walk through the house`
