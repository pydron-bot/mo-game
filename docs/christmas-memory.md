# Christmas with Grandma

In the opening, advance through the table and the phone call. Watch Grandma's spoon, tap the pot rhythm three times and let the answer play. Studio's scene timeline can also seek directly to the memory. No dialogue has changed.

The shot stays close to two live rigs. The spoon follows the tap until Grandma sets it across the rim just before the Director's first touch key. Her other hand holds the right handle. Ella answers on the left, then the two palms meet. Seek backwards to repeat. Calm mode locks the first camera.

Mom and Dad are part of a soft-focus background in an unnamed home. The lights and both parents are rendered once offline, so the phone draws one background plane. They cannot move independently. This is a flashback only. Grandma does not appear in the present-day household.

To rebuild after a set change, point the script at a Fresnel checkout with the browser launcher. Review the result before committing because rasterization can vary by machine.

```sh
node scripts/bake-christmas.mjs ../fresnel-engine
npx vitest run tests/moActing.test.ts tests/moStudioScenes.test.ts tests/moShell.test.ts
node scripts/mo-acting.mjs ../fresnel-engine --phone
node scripts/mo-acting.mjs ../fresnel-engine --phone --webgl
```

Set ROADMAP_SHOTS to a local directory for captures. The browser run checks both orientations, captions and late pipelines. The unit tests check reach and framing on the authored take. Moving the actors far from the pot in Studio can put it beyond arm's length.
