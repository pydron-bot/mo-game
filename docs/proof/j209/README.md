# Job 209 b · Level 1, Strong (Quadro P1000 Proof)

Standalone `mo-game` production build (`feat/j209-level1`, merged with `origin/main` `b90ce5e`, pinned to Fresnel Engine `feat/overhead-view` @ `95ac8802b0156afb6dff73c0212c19950a515c31`).

## Real GPU Numbers (NVIDIA Quadro P1000 · Vulkan WebGPU + WebGL 2)

| Config | Cold Start | Warm Start | Median ms | Slowest 1% (p99) | Max ms | Draws | Tris | Mats | Compiled After Start | Hero Frac | Errors / Warnings |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Desktop WebGPU (`1280×720`) | 1,906 ms | 1,568 ms | 16.7 | 20.4 | 21.4 | 99 | 8,959 | 39 | 0 | 0.148 | 0 / 0 |
| Phone WebGPU (`844×390`) | 1,816 ms | 1,493 ms | 16.6 | 21.0 | 21.7 | 100 | 9,006 | 39 | 0 | 0.148 | 0 / 0 |
| Desktop WebGL 2 (`1280×720`) | 1,198 ms | 799 ms | 16.6 | 22.9 | 27.9 | 99 | 8,959 | 39 | 0 | 0.148 | 0 / 0 |
| Phone WebGL 2 (`844×390`) | 1,229 ms | 858 ms | 16.8 | 19.8 | 21.3 | 100 | 9,006 | 39 | 0 | 0.148 | 0 / 0 |

- Pond w/ all 3 school enemies + telegraphs: `100` draws, `11,930` tris, `39` mats, `0` compiles after start.
- 10-Whisper swarm (`InstancedMesh`): `93` draws, `10,577` tris, `39` mats, `0` compiles after start.
- Budgets: `<= 120` draws, `<= 180,000` tris, `<= 40` mats, `0` compiles after start, `<= 4,000 ms` start.

## What Changed in Job 209 b

1. ***Để ý* ("to notice") room-persistent weak spots:** Every enemy kind within sight gets marked for the rest of the room (`noticedKinds` + gold weak-spot diamonds). Hitting a weak spot deals `3.0×` damage (`weakCooldown = 2.4 s`), cancels the target's and nearby attackers' wind-ups, pushes nearby enemies back to open a gap, and grants `0.45 s` step-out grace.
2. **Parallel, fast test suite (zero fewer checks):**
   - Zero-alloc `MoSim.step` + `2.0 m` `0`-margin `FlowFieldGrid` throttled every 24 ticks (`moRooms` dropped to **`0.0681 ms/step`**, `moNotice` dropped from `39.6 s` → **`4.3 s`**).
   - Shared `tests/helpers/giftBaseSetup.ts` `globalSetup` runs the 100-seed baseline once instead of redundantly across workers.
   - Split long simulations into `moBalance1.test.ts`, `moBalance2.test.ts`, and `moGifts1..7.test.ts` (2 gifts each, fixed seeds).
3. **Pond atmosphere matching `docs/art/stage-a.jpg`:**
   - Warm lantern glow inside the puppet-house bamboo blinds + localized golden ripple pool on the pond right below the bays.
   - Thin drifting moonlit mist veil near the far shore.
   - Fine `1024×512` gold-leaf & eggshell lacquer sky dust thinned cleanly around the moon halo.
   - 3 floating round paper lanterns with delicate concentric golden ripple rings.
   - Cool silver-blue rim light (`0xa8caff` / `0xdbeeff` / `0xaed0ff`) lifting Ella and school enemies off the dark water.
4. **Tight water contact & ripples:** Enemy contact ovals sit directly underneath their bodies with subtle pale expanding ripple rings.
5. **Thin lacquer HP strokes:** Razor-thin vermilion strokes with dark umber hairline backing, hidden until the first hit on all enemies.
6. **Warm lacquer title fade-in for films:** Eliminated black warm-up frames (`j209-film-game.webm`: `21.53 s, 1,189 frames ~55.2 fps`; `j209-film-side.webm`: `21.51 s, 1,199 frames ~55.8 fps`).
7. **Braid hook:** Added `braidAnchor` (`ella-braid-anchor`) on `playerGroup` for the Studio agent's upcoming long dark brown braid with ribbon (leaving current ponytail untouched).
8. **Engine tests:** Added `tests/overheadView.test.ts` on `feat/overhead-view` (`95ac8802`) covering level horizon, small/large room clamping, behind-camera edge projection, and `FlowFieldGrid.distanceAt` / `isReachable`.
9. **Timing-driven `Brave`:** Same damage/meter/heal economy as `Normal`; `Brave` raises difficulty via `0.65×` enemy cooldowns, `0.65 / 0.88 s` recovery, and `2.0 s` wave breath.

## Notes

- All Vietnamese text in `game/UI/words.mo-words.json` is marked `draft: true` for fluent reader review.
- `game/project.fresnel` holds **55** canonical sorted-key `fresnel-manifest-v1` documents (`node scripts/gen-project.mjs`).
