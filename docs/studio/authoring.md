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

Mơ 0.11 includes nine room definitions, 25 room pieces, four enemies, two weapons, 14 gifts, one vocabulary and dialogue collection, four opening beats and ten family visits over three days. The demo uses a subset of those rooms. The room pieces are gameplay elements such as Timber Jetty and road obstacles.

**Play here** rehearses a single document. A level uses the campaign assembler with the project’s piece list, anchors, obstacles, props and pickups. Open a single piece for an isolated view. Empty wave lists use the game's own encounters. The Chapel and Laughing Pavilion enter their choice states and the rehearsal has no campaign choice screens. Scene rehearsal shares the game’s 3D performances, text and rhythm. The order of the campaign and the furnished house geometry remain in the game.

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
## Preview the two lights

Open **Family → Two lights**. Try setting the pearl’s circle radius to 0.74 m and sparks to 8. Choose **Play here → Evening**. Wait for the lights to arrive and watch a whole round. **Resume visit** returns to the same line. This preview changes neither the saved time of day nor the story.

- **Star lantern** controls size, height, forward and sideways offsets, follow rate and swing.
- **Pearl** controls size, circle radius, height, rise and fall, speed, spring, damping and sparks. Zero turns off the trail. The maximum is 22.
- **Timing** sets the fade and five idle intervals. Without a nearby object, the pearl circles during the object visit.
- **Reset lights** restores the game defaults. Save to keep a change or use Undo after saving. The settings travel with the Family document in project archives. Older projects use the defaults.

## Designers

- **Motion** lists the game moves and their lengths. Choose Dash, then **Open timeline**. The first open records a clip and graph in the project. Scrub to 0.10 s and try a transition. Select **Character** first for an Ella or family graph. A standard graph keeps Studio’s standard body. The six cast previews load their game rigs. The game still owns the costume, hair, props and combat timing. Saving a graph does not replace the live move function.
- **Music** opens the level's track. The first visit starts with the game's Moonlit Pond mood. Try **Write a score**, set 107 BPM, edit a bar and choose **Save score**. Return to Play and tap **Music** to listen. Levels with the same music ID share that score. Play also has a Music button on levels without a saved score.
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

## Put a cue on a beat

Open **Level → Moon Pond → Music cues**. **Christmas Eve Street** is the Lantern Street room. The two start at 108 BPM with different cue patterns. They share a background mood. The cue grid belongs to the level.

1. Tap **Listen** for the repeating bar. In Play, Ella taps four beats before the instruments join. The grid starts after that count-in.
2. Each group of four pads is one beat. Swipe across the grid on a phone. Tap the second Light pad twice for a strong accent. A third tap clears it. Set Tempo to 120 and Root to F. These settings drive the cue clock and pitched hits. A separately written background score retains its own notes.
3. Tap **Để ý** to slow the playhead, soften the room and leave the finger taps and a single bending note clear. Tap again to come back. **Stop** ends the preview.
4. **Save** and **Play here**. Tap **Music**. Drum strokes move rings around the paper boats, Light changes the candle glow or the street lanterns, Gesture nods Ella's head in her ready pose and Chime places little pitched replies. In combat an impact starts at once. Only the pitched accent can wait for a nearby subdivision, by up to 35 ms. A missed beat costs nothing.
5. Return to Studio, undo, or export the project. Earlier projects without cues get a starting pattern without changing their saved data.

The game feeds world seconds to Fresnel’s MusicClock. The reactive notes, movement and warnings share the same time during a slowdown. Authoring a tempo changes where enemies can line up their attack warnings. Their minimum warning times still apply. The phone drops the chime overtone. The water and lamp effects reuse the existing materials.

Run `node scripts/mo-music-world.mjs ../fresnel-engine` and repeat with `--webgl` for the touch, audio, save and Play checks.

## Install the edited campaign

**Export** the Studio ZIP. In the game checkout, after the normal engine and dependency setup, run the following command with the actual ZIP path.

```sh
npm run ship -- ./morning.zip
```

The installer reads the project with Studio’s own reader. It validates the cross-references and tries 32 seeds per modular room to check the court, clearance, reachable cells, piece count and starting position. It builds an isolated candidate and runs the game's complete test suite on it, including the 300-seed room check. Only a passing candidate replaces `src/campaign.json`. The installer refuses to overwrite that file if another edit landed while it was checking. Add `--check` at the end for a dry run. The checkout’s existing `dist` stays untouched. Commit the campaign file to include it in the next build. To play a new local build run `npm run build` and `npm run preview`.

The campaign carries level names, entrances, layouts, lighting color edits, level music, words, family schedules, companion light settings, the four opening scenes and the combat settings used in rehearsal. The existing balance curve stays in charge of untouched encounters. An edited nonempty wave table overrides that room's sequence. The editor and campaign use the same seeded piece placement, mirrored positions and clearance checks. An individual random night can pick different pieces from a rehearsal. Reopen with **New from game** to work on the installed version.

Use [Night route, staging and atmosphere](room-pieces.md) for the order, chapel and pavilion centrepieces, boss entrance and room weather. Character models, move code, new weather algorithms and the renderer still come from source. Motion graphs and piece art are designer previews. Keep the original ZIP. A project containing document kinds unavailable to the local reader needs a compatible export before installation. Installing a ZIP does not publish a site or change a save.

### Try it in a disposable game checkout

```sh
node_modules/.bin/esbuild scripts/ship-example.ts --bundle --platform=node --packages=external --format=esm --outfile=node_modules/.ship-example.mjs
node node_modules/.ship-example.mjs star.zip
npm run ship -- star.zip
npm run build
node scripts/ship-smoke.mjs ../fresnel-engine --webgl --phone
node scripts/ship-smoke.mjs ../fresnel-engine
```

The example changes the jetty width, renames Lantern Street to **Morning star** and adds a cool rim light. It sets the pearl’s radius to 0.74 m and the trail to eight sparks. The smoke test reads both settings from the installed game. The browser test opens the production build, jumps to the street, checks the edited label and color and counts pipelines created after warmup.
