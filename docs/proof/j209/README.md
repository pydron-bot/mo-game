# Job 209 · Level 1, Strong (Quadro P1000 Proof)

Standalone `mo-game` production build (`feat/j209-level1`, built against Fresnel Engine `9.0.0-rc.105` from `feat/mo` containing `bb7b08c8` + `d487128c`).

## Real GPU Numbers (NVIDIA Quadro P1000 · Vulkan WebGPU + WebGL 2)

| Config | Cold Start | Warm Start | Median ms | Slowest 1% (p99) | Max ms | Draws | Tris | Mats | Compiled After Start | Hero Frac | Errors / Warnings |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| Desktop WebGPU (`1280×720`) | 1,866 ms | 1,259 ms | 16.6 | 21.6 | 24.6 | 66 | 6,783 | 38 | 0 | 0.148 | 0 / 0 |
| Phone WebGPU (`844×390`) | 1,368 ms | 1,313 ms | 16.7 | 20.1 | 20.2 | 64 | 6,781 | 38 | 0 | 0.148 | 0 / 0 |
| Desktop WebGL 2 (`1280×720`) | 1,226 ms | 824 ms | 16.6 | 23.3 | 24.0 | 66 | 6,783 | 38 | 0 | 0.148 | 0 / 0 |
| Phone WebGL 2 (`844×390`) | 1,170 ms | 817 ms | 16.6 | 21.7 | 21.7 | 64 | 6,781 | 38 | 0 | 0.148 | 0 / 0 |

- Pond w/ all 3 school enemies + telegraphs: `73` draws, `9,504` tris, `38` mats, `0` compiles after start.
- 10-Whisper swarm (`InstancedMesh`): `65` draws, `7,141` tris, `38` mats, `0` compiles after start.
- Budgets: `<= 120` draws, `<= 180,000` tris, `<= 40` mats, `0` compiles after start, `<= 4,000 ms` start.

## Captures & Films

- `j209-pond-palette.png` — 8-year-old Ella (`1.28 m`) in pink *áo dài* + blue trousers, vermilion + gold danger telegraphs, *Phát Diệm* church, pavilion, moon, airy trees.
- `j209-notice.png` — *Để ý* ("to notice", never named in UI): `0.5×` dream slow, thin gold sight lines, floating weak-spot diamond.
- `j209-draw.png` — Weapon drawn out of light (thin gold line → pink/blue leaf fill).
- `j209-chorus.png` — Playable 4 s weapon chorus whirlwind + Vietnamese beat count (`Một`).
- `j209-swarm.png` — 10 folded-paper Whispers in 1 `InstancedMesh` draw (full-HP Whisper bars hidden for clarity).
- `j209-side-notice.png`, `j209-side-swing.png` — Side-view checks of proportions, planted feet, staff swing, and billboarded HP bars.
- `j209-phone-webgpu.png`, `j209-phone-webgl.png` — Side-by-side phone parity (`844×390`).
- `j209-film-game.webm`, `j209-film-side.webm` — 60 fps recordings of run → *Để ý* → draw → combo → dash → chorus.

## Notes

- `src/schema/` is a pure TypeScript module (`LevelDoc`, `RoomPieceDoc`, `EnemyDoc`, `WeaponDoc`, `GiftDoc`, `WordsDoc`) with zero DOM/Three.js/Node imports.
- `game/project.fresnel` holds **55** canonical sorted-key `fresnel-manifest-v1` documents (`node scripts/gen-project.mjs`).
- `mo-game/package.json` still pins `engineCommit: b07b89c9...` — owner merge of `bb7b08c8` + `d487128c` onto `fresnel-engine` `main` is needed before GitHub CI runs green.
- All Vietnamese text in `game/UI/words.mo-words.json` is marked `draft: true` for fluent reader review.
