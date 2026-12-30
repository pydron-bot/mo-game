# Job 219 — The House Looks Like a Home (`feat/j219-home`)

Branched from `feat/j218-ella` (`2e631e8`), answering `origin/wip/tether-notes` (`8140e589`).

## What shipped
1. **Crisp white walls, bright morning light & ZERO stippled corners:**
   - **Root cause of stippled corners found:** `tier: 'high'` left `contactShadows` enabled in `GamePipeline` (`src/render.ts`). Setting `contactShadows: false` and removing `polygonOffset` from `solidMat`/`wallMat` eliminated 100% of wall-corner, cabinet, and fridge stippling.
   - Walls lifted to warm crisp white (`#f6f4ef`), floors lightened, and `setHouseMode(true)` retunes the existing 3 scene lights to bright morning bay-window daylight (`hemi 1.92`, `key 2.05`, `rim 1.15` — zero extra shaders).
2. **Real handcrafted furniture shapes (`src/house/renderer.ts`):**
   - **Pink snack truck:** cab nose facing street (`+z`), windshield, headlights, chrome bumper, roof sign, right-side serving window with pink/cream striped awning, and 4 round rubber wheels with cream rims.
   - **Sofa:** plush backrest cushions, seat cushions, and throw pillows (`faces`-driven).
   - **Television cabinet:** paneled gray doors, brass handles, and 3 framed family pictures on top.
   - **Fireplace:** carved white mantel, glowing firebox, 4 plain white stockings, and wide silver-framed mirror above.
   - **Kitchen island & cabinets:** thick cream stone overhang, paneled dark island base, upper dark cabinets with green Christmas wreaths & red bows, slim-legged tables & chairs, beds with pillows & turned-down blankets, glowing stacked fish tanks, gingerbread bear in red hat, table lamps, and ornamented Christmas trees.
3. **Child-sized `rainbow dumpling` (~1.0 m across):** plump stacked pastel rainbow dome, **two long fluffy arms**, and **two long fluffy legs hanging over the edge of the sofa seat** (not an octopus!), calm happy face facing `front`, zero collider.
4. **Dynamic CanvasTextures (`src/house/textures.ts`):**
   - **Fridge magnets:** colorful **letters** spelling the Vietnamese words Ella has learned (starting with **`đẹp`**, plus `đ ă â ê ô ơ ư` vowel/tone magnets on the freezer drawer).
   - **Living room TV:** soft animated **gecko family** (three green geckos slipping & leaping around a golden mango beneath drifting clouds, updated at ~12 Hz).
5. **Ella steps aside during close-up views (`src/house/faces.ts`, `src/render.ts`):** `kitchen_fridge`, `living_tv`, and `plant_table` place Ella cleanly to the side facing the object so she never blocks the fridge letters or TV screen.

## Measurements (P1000, WebGPU `1280×720`)

| Proof JPEG (`<= 200 KB`, 4 total) | Size | Draws | Tris | Mats | Compiled After Start | Frame ms | Errors |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `j219-living-room.jpg` | 85.7 KB | 54 / 120 | 45,079 / 180k | 43 | **0** | 16.90 | 0 |
| `j219-fridge-letters.jpg` | 61.4 KB | 46 / 120 | 44,869 / 180k | 43 | **0** | 16.69 | 0 |
| `j219-tv-geckos.jpg` | 41.8 KB | 42 / 120 | 44,699 / 180k | 43 | **0** | 16.67 | 0 |
| `j219-kitchen-wreaths.jpg` | 80.4 KB | 52 / 120 | 44,831 / 180k | 43 | **0** | 16.66 | 0 |

## Verified checks & honest open note
- `npm run typecheck`: 0 errors
- `npx vitest run --maxWorkers=3 tests/moHouseFaces.test.ts tests/moHouse.test.ts tests/moChildAdapter.test.ts`: **3/3 files, 8/8 tests PASS**
- `npm run build`: clean (`6.93 s`)
- All 4 JPEG proof shots visually inspected via `read_file`.
- **Honest note:** At extreme side close-up (`j219-fridge-letters.jpg`), one thin dark stroke from the drop-in hair/hood hull outline falls across Ella's cheek; Studio's next outline pass (per-vertex weights, `wip/studio-notes`) replaces our temporary shell automatically.
