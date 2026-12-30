# The garage

[Design sheet](art/garage-study.jpg) · [Rendered models](art/garage-models.jpg) · [Both cars inside the house](art/garage-room.jpg)

The warm paper sheet is an AI-generated design reference. The two rendered pictures come from the game geometry. The blank plates, silver paint, warm gold and blue-grey glass use the house palette. Mirrors extend 155 mm beyond each side.

| Car | Body length × width × height in metres | Triangles including trim |
| --- | --- | ---: |
| Silver three-row family car | 4.94 × 1.98 × 1.77 | 4,324 |
| Gold sedan | 4.54 × 1.76 × 1.47 | 4,258 |

The house still supplies the original positions, orientation and collision bounds, including the extra space at the sedan. The cars fold with their furniture pieces. The four wheels are stationary. Each corner lamp uses a continuous strip around the bend. Steps in the grille and rim catches are geometry. Glass and paint highlights are baked into the vertex colours in the existing opaque furniture batch. They stay put as the camera moves. There is no extra light or reflection pass.

## Check a change

Edit a window outline or lamp height in `src/house/cars.ts`. Keep the outline in metres. Positive Z points toward the front of the car before placement. Run the tests below with FRESNEL pointing at a Fresnel checkout that has Playwright and its browser installed.

```sh
npx vitest run tests/moGarage.test.ts
ROADMAP_SHOTS=/tmp/garage-gl node scripts/mo-garage.mjs "$FRESNEL" --webgl
ROADMAP_SHOTS=/tmp/garage-gpu node scripts/mo-garage.mjs "$FRESNEL"
```

Compare the corners in `garage.jpg` and the parking gap in `room.jpg`. The script uses a fixed review camera and lights with HouseView. It checks both backends separately and treats a renderer error or blank sheet as a failure. These are rendering checks, with no physical phone timing.
