# Edit Mơ in Fresnel Studio

Use Node 22 or newer. In the neighbouring Fresnel checkout use the engine revision listed in the game’s `package.json`. Run these commands from the game checkout.

```sh
(cd ../fresnel-engine && npm ci)
npm run engine -- ../fresnel-engine
npm ci
node scripts/mo-desk.mjs ../fresnel-engine
```

Open the local URL the script prints. Keep using the same address and port to see the same IndexedDB projects. The server binds to loopback. The document page at `/src/studio/index.html` also runs with the game's normal Vite server. Use the authoring server above to include the source designers and motion graph validator. They stay out of the production game bundle.

## Open the current game

The first visit creates a versioned copy of the bundled Mơ data and opens its entry level, Moon Pond. Later visits resume your saved project. After updating the game, choose **New from game** to save any valid pending edit and open a separate copy of the updated defaults. Switch back with **Project**. A failed validation keeps you in the current document. Use **Open** for a Studio ZIP.

Mơ 0.10 includes nine room definitions, 25 room pieces, four enemies, two weapons, 14 gifts, one vocabulary and dialogue collection, four opening beats and ten family visits over three days. The demo uses a subset of those rooms. The room pieces are gameplay elements such as Timber Jetty and road obstacles.

**Play here** rehearses a single document. The simulation still assembles a whole room with its built-in layout rules. To check changed obstacles and pickups, play the individual piece. Empty wave lists use the game's own encounters. The Chapel and Laughing Pavilion enter their choice states and the rehearsal has no campaign choice screens. Scene rehearsal shares the game’s 3D performances, text and rhythm. Editing a furnished house, changing the campaign order and publishing project edits back into the game are outside this page.

## Try an edit

1. Choose **Level**, open Waves, add an enemy and move it up. Save and press **Play here**. Drag on the arena, use Dash or Attack, and return with **Studio**. Play rehearses the selected document without changing campaign progress.
2. Choose **Words**. Expand a dialogue line to see Vietnamese, English and the word being learned. Under **Scene**, select an opening beat, change the reply and play from that beat. A rhythm beat uses the spoon timing. Older projects have an **Add opening scenes** button.
3. **Save** checks the edited document and the game together. A missing enemy or dialogue link prevents the save. Fix the field or use **Undo** to discard the unsaved edit. After saving, Undo and Redo operate on project history.
4. Use **Export** before moving to another device. **Open** checks the archive and creates a separate copy if the project ID is already present. Use the project selector to switch copies.

## Rehearse a visit

1. Choose **Family**. Use **Add family** in an older project to bring in the visits. This keeps its dictionary and skips teaching links to words that no longer match.
2. Pick Mom on day one. Tap open floor to move her, or enter X and Z in metres and press **Place at X, Z**. The floor selector changes the view. The tap sets the room. Use a **Sit** button for a seat and tap open floor to stand up again. Changing posture clears incompatible gestures.
3. The mint marker shows the selected person and their facing direction. Gold shows a spot where Ella can start the talk. Studio walks the house in 10 cm steps on both floors. An invalid placement leaves the earlier one in place. Every person and usable object must stay reachable, and over 93% of the original accessible floor must remain.
4. Change the everyday move or give the speaker a gesture on one line. Try typing `Here is *nước*.` and choosing the matching entry under **Teach a word**. Keep an Ella line and a separate **On return** reply. Each line takes up to 92 characters.
5. Choose **Play here**, then **Next**. The game draws the visit with its own conversation camera. **Visit again** shows the shorter return reply. **Restart** starts the first conversation over.
6. Changing a day swaps visits if that person already has a place on the new day. Mom and Dad appear every day. Inviting Nana or Paps copies a visit including its location, so make room there first. Save before trying another variation to keep an undo point.

## Direct the opening

Choose **Scene** and open the third beat, the Christmas kitchen. On a project created before this release, use **Add performance** to attach a fresh take. Each take holds two character tracks and a camera. The first key of each track stays at zero.

1. Pick Ella’s first key, then **Insert after**. Select **smile** for Gesture and **partner** for Look at. Type a short line under **Silent line**. It controls mouth timing. Captions and teaching links are separate fields.
2. Set the camera’s last key to a slightly different X. Scene positions and aim points use metres. Heading and field of view use degrees. Transitions start at the selected key. **cut** holds until the next key. Keep keys in increasing time order and within Duration.
3. Press **Play here**. Scrub **Scene time** to 5.10 seconds to see Grandma and Ella touch hands. Put **touch** on both tracks together and keep the shoulders within arm’s reach. The arm solver respects each model’s proportions. A faraway hand will reach toward the mark without stretching.
4. Play the memory in the game. Grandma taps the pot, Ella taps back on the table and Grandma answers. Any three taps complete the exchange. The bed scene echoes the rhythm. Continue and hold-to-skip still work. The phone scene shows Grandma in a separate frame.

For animation work, start the authoring server, open **Motion**, pick **Ella** and **notice**, then **Open timeline**. Pause, drag the time slider, orbit the actor, and save the graph. Try Grandma’s **fold**, Mom’s **mug**, Dad’s **neck**, Nana’s **stir** or Paps’s **sign**. These graphs store body rotations and root and hip offsets. The model supplies facial and wardrobe details at preview time. Graphs remain inside the project. They do not replace campaign animation code.

## Designers

- **Music** opens the level's track. The first visit starts with the game's Moonlit Pond mood. Try **Write a score**, set 107 BPM, edit a bar and choose **Save score**. Return to Play and tap **Music** to listen. Levels with the same music ID share that score. Only project tracks get the Music button in this rehearsal.
- **Motion** lists the game moves and their lengths. Choose Dash, then **Open timeline**. The first open records a clip and graph in the project. Scrub to 0.10 s and try a transition. Select **Character** first for an Ella or family graph. A standard graph keeps Studio’s standard body. The six cast previews load their game rigs. The game still owns the costume, hair, props and combat timing. Saving a graph does not replace the live move function.
- **Piece art** works on one piece at a time. Try Timber Jetty. Choose **Material shelf**, tap Brick and Apply. The ball shows the finish. Choose **Effect**, try the rain preview, then Attach & save. **Play piece** shows these edits in isolation. One finish covers the piece's visible lacquer props. The effect starts at its first prop or obstacle, falling back to the piece origin. Use Original or Remove in the respective designers to clear either edit. These attachments live beside gameplay data in the project. They do not change obstacle collisions or pickup positions.

## Check the work

```sh
npm run typecheck
npm test -- tests/moActing.test.ts tests/moHouseFamily.test.ts tests/moInteractions.test.ts
node scripts/mo-acting.mjs ../fresnel-engine --phone --webgl
node scripts/mo-acting.mjs ../fresnel-engine
npm test -- tests/moStudio*.test.ts tests/moSchema.test.ts
node scripts/mo-studio.mjs ../fresnel-engine --webgl
node scripts/mo-studio.mjs ../fresnel-engine
node scripts/mo-designers.mjs ../fresnel-engine --webgl
node scripts/mo-designers.mjs ../fresnel-engine
```

The browser scripts use the checkout's Playwright launcher. Set `ROADMAP_SHOTS` to a local output directory for screenshots. The checks use synthetic touch input. They do not measure phone performance.
