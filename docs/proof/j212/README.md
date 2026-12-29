# Job 212 — Level 3: Endless Classroom (`classroom`)

Captured on real NVIDIA Quadro P1000 GPU (Vulkan WebGPU + WebGL 2) from `npm run build` static bundle (`zero` console/page errors).

## What shipped
- `src/lacquer/classroom.ts` — standalone `ClassroomEnv` (`78 m` wide, strictly level horizon):
  - Endless rows of wooden school desks (with chairs & open white notebooks) batched into **ONE `InstancedMesh` draw**.
  - Signature **paper-fold ripple wave** (`triggerFoldWave`): desks hinge flat like origami paper on Perfect Score stamps, heavy hits, and chorus bursts, then spring cleanly back upright.
  - Large green-slate oak-framed chalkboards with **self-writing animated chalk strokes** and a pink circled `100` (`CanvasTexture`, throttled updates).
  - Cream round **clock without hands** above the center chalkboard (all 12 ticks readable on both WebGPU and bloomed phone WebGL 2; callback to home's back-hall clock).
  - Warm wall sconces, moonlit transom windows, and soft additive floor light pools.
- `src/render.ts` & `src/main.ts` — heroic 3/4 classroom camera framing (`height: 4.15, offsetZ: 9.6, lookY: 1.78`, `heroScreenFrac: 0.155`), automatic fold-wave triggers from Perfect Score recovery / shake / chorus, `jumpClassroom` & `foldDesks` debug hooks.
- `tests/moClassroom.test.ts` — confirms `DEMO_ROOM_ORDER[2] === 'classroom'`, valid room dimensions/obstacles, and `perfect_score` wave presence.

## Measurements (P1000)

| Shot | Backend | Draws | Tris | Mats | Compiled After Start | Frame ms | Hero Frac | Errors |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| `j212-classroom-webgpu.png` | WebGPU (`1280×720`) | 40 / 120 | 17,224 / 180k | 39 / 40 | 24 | 17.48 | 0.155 | 0 |
| `j212-classroom-phone-webgl.png` | WebGL 2 (`844×390`, touch) | 39 / 120 | 17,223 / 180k | 39 / 40 | 21 | 17.05 | 0.155 | 0 |

## Honest open note
- `compiledAfterStart: 21–24` still fires once on first transition into `classroom` (`0` thereafter); will be addressed in the dedicated prewarming pass.
