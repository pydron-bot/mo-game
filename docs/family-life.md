# Working at home

Day one keeps Mom by the broth. Dad types at the right end of the family desk. On day two Mom uses the opposite office chair, Nana stirs and Paps colors. Day three keeps the family by the tree, kitchen and upstairs photo. Dialogue and discovery words stay the same. Grandma remains in memories.

To change who works at the table in Studio, open **Family**, choose a visit and the first floor, then **Sit · table left** or **Sit · table right**. For Mom and Dad, **Type** and **Sit** are both available. A plain seated visit from an older project stays seated. Choose an empty chair. If both are occupied, move someone onto a free patch of floor first.

The chairs use the same two positions as the measured floor plan. The laptops and keys belong to the existing furniture batches. The hands follow the keys in chair space. Coming into a room briefly draws attention, and coming closer or talking holds it. A wall breaks the sight line. The hands ease off their work and pick up where they left off.

For a visual check, build the game and run the phone test, supplying a path to the engine checkout.

```sh
npm run build
ROADMAP_SHOTS=/tmp/home node scripts/mo-train-smoke.mjs ../fresnel-engine --phone --webgl
npx vitest run tests/moFamilyLife.test.ts tests/moHouseFamily.test.ts tests/moHouseSolid.test.ts tests/moStudioFamily.test.ts
```

Omit `--webgl` to run WebGPU. The browser uses day and position controls to reach the views. The walking tests separately check that Ella can still reach each person, touch target and object on all three days.
