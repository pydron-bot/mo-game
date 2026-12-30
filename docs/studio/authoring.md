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

Mơ 0.9 includes nine room definitions, 25 room pieces, four enemies, two weapons, 14 gifts, one vocabulary and dialogue collection and four opening beats. The demo uses a subset of those rooms. The room pieces are gameplay elements such as Timber Jetty and road obstacles.

**Play here** rehearses a single document. The simulation still assembles a whole room with its built-in layout rules. To check changed obstacles and pickups, play the individual piece. Empty wave lists use the game's own encounters. The Chapel and Laughing Pavilion enter their choice states and the rehearsal has no campaign choice screens. Scene rehearsal covers text and rhythm. Editing a furnished house, directing a family performance, changing the campaign order and publishing project edits back into the game are outside this page.

## Try an edit

1. Choose **Level**, open Waves, add an enemy and move it up. Save and press **Play here**. Drag on the arena, use Dash or Attack, and return with **Studio**. Play rehearses the selected document without changing campaign progress.
2. Choose **Words**. Expand a dialogue line to see Vietnamese, English and the word being learned. Under **Scene**, select an opening beat, change the reply and play from that beat. A rhythm beat uses the spoon timing. Older projects have an **Add opening scenes** button.
3. **Save** checks the edited document and the game together. A missing enemy or dialogue link prevents the save. Fix the field or use **Undo** to discard the unsaved edit. After saving, Undo and Redo operate on project history.
4. Use **Export** before moving to another device. **Open** checks the archive and creates a separate copy if the project ID is already present. Use the project selector to switch copies.

## Designers

- **Music** opens the level's track. The first visit starts with the game's Moonlit Pond mood. Try **Write a score**, set 107 BPM, edit a bar and choose **Save score**. Return to Play and tap **Music** to listen. Levels with the same music ID share that score. Play also has a Music button on levels without a saved score.
- **Motion** lists the game moves and their lengths. Choose Dash, then **Open timeline**. The first open records a clip and graph in the project. Scrub to 0.10 s and try a transition. The preview uses Studio's standard body. The game still owns the costume, hair, props and combat timing. Saving a graph does not replace the live move function.
- **Piece art** works on one piece at a time. Try Timber Jetty. Choose **Material shelf**, tap Brick and Apply. The ball shows the finish. Choose **Effect**, try the rain preview, then Attach & save. **Play piece** shows these edits in isolation. One finish covers the piece's visible lacquer props. The effect starts at its first prop or obstacle, falling back to the piece origin. Use Original or Remove in the respective designers to clear either edit. These attachments live beside gameplay data in the project. They do not change obstacle collisions or pickup positions.

## Check the work

```sh
npm run typecheck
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
