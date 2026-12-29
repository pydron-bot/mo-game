# Job 210 · Complete Demo Shell (Quadro P1000 Proof)

Built on `feat/j210-shell` (`feat/j209-level1` @ `da04d81` + `origin/main` @ `3da1a8d`).

## What Shipped

1. **Live Title Screen (`Mơ`):** creeping lacquer gradient typography over the living moonlit pond (`Dream · Continue · Settings · Story`), responsive landscape phone layout (`844×390`), keyboard/gamepad/touch navigation, `?play=1` bypass preserved for automated captures.
2. **Playable Story & Pre-Blurred Close-Up Memory (`src/shell/story.ts`, `src/shell/memoryView.ts`):**
   - 4-beat opening story: *Three days before Christmas* (spelling test `98` + phone call), *Telephone* (Grandma lives far away), **Close-up memory of last Christmas at Grandma's**, and *Bedtime* (first gold line creeps over the blanket).
   - Zero live blur / zero room walking: warm Christmas home background & round lamp bokeh baked **once** to an offscreen canvas (`640×360`), holding a steady 60 fps on phone.
   - **Spoon-on-pot rhythm echo** (`108 BPM`, matching Level 1's beat, generous for an 8-year-old) replaces the old air-vent knock.
   - `enterMemory(id)` / `exitMemory()` switching hooks ready for Job 214's house.
3. **Word-ID Gap-Filling System & Bilingual UI (`src/shell/words.ts`):**
   - Full Vietnamese lines rendered against `learnedWords` with `more` / `normal` / `off` help modes (`Con đẹp lắm.` shows `beautiful` filled + `_____` gap at start).
   - Optional **Full Vietnamese menu** toggle (`VI_UI_DRAFT`, **all strings marked `draft: true`** awaiting fluent Vietnamese-American reader review).
4. **One-at-a-time Level 1 Learning (`src/shell/tutorial.ts`):**
   - 7 contextual steps (`move → attack → dash → charge → hat → gift → notice`), auto-completing by doing, displaying the **real active device button** (`touch`, `keyboard`, or `gamepad`), with `Hide hint` and Settings `Show hints again`.
5. **Fixed Demo Order (`DEMO_ROOM_ORDER`), Versioned Saves (`SaveStore` v2 w/ v1 migration), Full Settings & Pause:**
   - 5 levels with the Chapel rest between 3 and 4 (`water_puppet_stage → lantern_street → classroom → chapel → motorbike_river → mirror_stage`); roguelite `generateRoomOrder` kept intact for existing balance tests.
   - Full Settings drawer (music/sfx/mute, picture tier, shake & flashes, Vietnamese help + full Vietnamese menu, Calm, larger text, button size/side, vibration, aim help, Sleep well, Brave mode, Show hints again).
   - **Losing = Waking** 3-day arc naming the source trouble with one-tap **`Back to sleep`**, plus **Christmas Morning ending** unlocking **`Bà thương con.`** whole (`ba_grandma`, `thuong`, `con`) and Ella answering **`Con thương bà.`**.

## Real GPU Numbers (NVIDIA Quadro P1000 · Vulkan WebGPU + WebGL 2)

| Shot / State | Backend | Frame ms | Draws | Tris | Mats | Compiles After Start | Errors |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `j210-title-webgpu.png` (`1280×720`) | WebGPU | 16.7 | 107 | 9,635 | 39 | 0 | 0 |
| `j210-end-state` (`woke_won`) | WebGPU | 16.7 | 112 | 9,523 | 39 | 0 | 0 |
| `j210-phone-webgl` (`844×390`, touch) | WebGL 2 | 16.8 | 99 | 8,994 | 39 | 0 | 0 |

## Verification

- `npm run typecheck`: exit `0`
- `npm run build`: clean (`5.88 s`)
- `npx vitest run tests/moShell.test.ts tests/moRules.test.ts tests/moSchema.test.ts tests/moNotice.test.ts`: **4/4 files, 17/17 tests PASS** (`moNotice`: `winsNoNotice: 8/8`, `winsWithNotice: 8/8`, `dmgNoNotice: 131.31 → dmgWithNotice: 85.32`).
- Visually inspected all 9 screenshots (`j210-title-webgpu.png`, `j210-title-phone-webgl.png`, `j210-story-table.png`, `j210-memory-pot.png`, `j210-memory-vietnamese-gap.png`, `j210-playing-tutorial-phone.png`, `j210-settings-vi.png`, `j210-waking-day2.png`, `j210-ending-morning.png`).
