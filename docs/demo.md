# The demo

[The whole plan](plan.md) · [Drawings](art/README.md)

> **New direction since December 30, 2026: the dreams are [stories, puzzles and short films](dreams.md), not fights.** Everything below about fights, enemies, weapons, gifts, waves and losing is history and is not built any further. The family, the house, the look, the faith and the Vietnamese words stay as written.

A complete small game, about fifteen minutes of dream plus a house to explore: title, a short story, learning the controls, five levels, an ending. It should look and move like a finished game, at a smooth 60 frames per second from a phone to a strong computer.

## From the first tap to the end

| | What happens |
| --- | --- |
| **Title** | Her room at night, rain on the window, the leaf hat on the bedpost. Lacquer creeps over the wall and writes **Mơ**. *Dream · Go on · Settings.* The girl is alive in the picture: she breathes, turns over, tugs at the blanket |
| **Story, about a minute** | Evening at the family table, three days before Christmas, Mom's screen still on. A spelling test beside it: 98. "And the other two?" somebody asks on the phone about somebody else's kid. Then a little picture of Grandma on the telephone, far away. The smell from the pot, and Ella is back in [Grandma's kitchen last Christmas](plan.md#christmas-at-grandmas): Grandma pushes a bowl over, says something long that Ella does not understand, then the one word she does, *beautiful*. Ella says "okay", and hates that it is all she has. Bed. The first gold line runs over the blanket. Four or five moving pictures made of the real models, a few words each. A tap goes on, holding skips it all |
| **The house** | She can be walked through it before bed: [fourteen rooms and both yards](house.md), at least 25 things to look at or touch, her hat to paint, one toy to take along. Going to bed starts the dream. [More](plan.md#the-house) |
| **Learning, inside level 1** | One thing at a time, by doing: move, dash, hit, hold for the strong hit, throw the hat and catch it, gift. Last and most important: **stand still and notice**. Each appears when it is first useful, shows the real button of the phone, keyboard or gamepad in her hands, and goes when it is done. Can be left out and seen again from Settings |
| **Five levels** | Below. After each one a gift is chosen: three offered, one taken |
| **A rest** | The chapel, between levels 3 and 4. No fight, nothing to buy |
| **Ending** | She holds out her hand to the golden girl. Christmas morning, one bell, and the telephone rings. Grandma says one sentence, and Ella understands all of it. Then the house on that day, free to walk through, with what has changed in it |
| **Losing** | She wakes up at home, on a new day. *Back to sleep* is one tap away and takes five seconds. Or she walks through the house, where what beat her has left a trace. Three different days in the demo, the last ones before Christmas. She keeps one small strength |

## Five levels

Always in this order in the demo. The rooms are put together anew each night, 40–50 × 25–32 m, as the plan says.

| | Place | New here | It should be remembered for |
| --- | --- | --- | --- |
| **1** | **The Moon Pond:** knee-deep water, the puppet stage, the stone church on the far shore | Controls · Whispers | The moon breaking on the water under her feet |
| **2** | **Christmas Eve Street:** paper stars over every gate, nativity caves in the yards, a church bell far off | The Roll Call · homemade traps to set before a wave | Round paper lanterns swinging in the wind of her blows, their light running over the walls. The stars hang above it all, untouched |
| **3** | **The Endless Classroom:** desks to the horizon, a clock without hands, chalk that writes by itself | The Perfect Score | Rows of desks folding away like paper when the stamp comes down |
| **4** | **The Motorbike River:** headlights streaming through a crossing in the rain | **On her three-wheeled scooter** · traffic to weave through, for her and against them · all three together | Hundreds of lights parting around her |
| **5** | **The Golden Stage:** the pond of level 1, turned to gold | *Con Nhà Người Ta*, the dance battle | Two girls, one song |

## Settings

Sound: music, effects, all. Picture: automatic, or phone, medium, high, ultra. Shaking and flashes: full, less, none. Help with Vietnamese: more, normal, off. *Calm:* one switch for softer sound, no flashes and fewer sparks. Text: normal, large. Controls: size and side of the buttons, vibration, help with aiming, keys and gamepad to choose. *Sleep well:* less damage after every loss. Learning again. Everything can be reached with thumb, keys and gamepad, from the title and from pause.

## Movement is the most important thing

- **Every attack has four parts:** she gathers, strikes, follows through, settles. The strike is 2–3 frames and has one clear shape that can be read as a shadow.
- **Weight.** The hips lead, the feet stay where they are put, the staff bends the wrists. Nothing slides.
- **Hair, tunic and hat follow late** and swing on. They are never stiff and never go through her.
- **From anything to anything.** Run, turn, hit, dash, land and stand flow together, also when the player changes their mind halfway. No snapping, no return to a neutral pose in between. The control answers on the next frame regardless.
- **Faces.** Brows, eyes and mouth change with the moment: set, hurt, delighted, tired.
- **Enemies act too.** Whispers gossip and startle. The Roll Call licks its pencil. The Perfect Score sulks when it misses.
- **Everything in the world gives way:** water, lanterns, paper, puddles, desks.
- **The song leads.** Strikes fall on the beat, as [the plan](plan.md#fights-that-move-like-a-song) says.

**How we check it:** films at 60 frames per second from the game's view and from the side, at full and at quarter speed, next to the list above. Pictures of single poses are not enough.

## Picture

The lacquer look of [the pond sheet](art/stage-a.jpg), Ella as close to her sheet as 3D allows (sheet B at eight years old, chosen, in pink and blue). The same picture everywhere, richer on stronger machines:

| | Phone | Medium and high | Ultra |
| --- | --- | --- | --- |
| Reflections in water and wet street | drawn | real, at half size | real, full |
| Light | baked, plus the moon and four moving lights | shadows from the moon, 16 moving lights | soft shadows, every lantern and headlight |
| Leaf, eggshell, rain, sparks | fewer | full | full, with glow and HDR |
| Limits per picture | 120 draws, 180,000 triangles | 250 draws, 600,000 | 400 draws, 1.5 million |

### Ella up close

| | Triangles of her own, with clothes, hair, hat and staff | Clothes |
| --- | --- | --- |
| **Close** (house, story, title, ending, choruses where the view comes near) | up to 30,000 | Real moving cloth: tunic panels, hood, sleeves, trouser legs, blanket. Threads, seams and stitching |
| **Fight** | 12,000–15,000 | Real moving cloth for the tunic's two panels, ribbon and hair, with fewer points. The weave fades out before it can flicker |

The ink outline comes on top. The detail goes where the eye goes: face, hands and feet, hair, hems and folds. From one to the other without a visible jump. The mirror girl has the same.

Clothes and fabric are the engine's own (`ClothSim`, worn garments, the fabric material), the same for Ella, her family and later games. Fabric is painted, not photographed: cotton of the hoodie, silk of the *áo dài*, knitted cuffs must be told apart and still belong to the lacquer picture. Cloth keeps to the beat and to the body: it never goes through her, never flutters by itself, and calms down with her.

**60 frames per second at every level,** with twenty enemies and a chorus going off. The picture gives way before the speed does. Nothing is compiled during play. First tap to title within 4 s on a fast connection.

## Everything from the engine, everything editable in Studio

1. **The game uses Fresnel Engine's public parts only.** What is missing is built in the engine, with a test and a page of its own, and then used here.
2. **What makes the game is data, not code.** `game/` is a [Studio project](https://github.com/pydron-bot/fresnel-engine/blob/main/docs/roadmap/studio-project.md) saved as a folder: `project.fresnel` and one readable file per document. Studio opens that folder, changes it, plays it and saves it back. The game reads the same files.
3. In short: *someone who cannot program can change it.*

| Document | What can be changed in Studio |
| --- | --- |
| **Level** | Which pieces, waves, places to start, things to find, light, colors, weather, music |
| **Room piece** | Its models, obstacles, things that break, where doors may be, by hand in 3D |
| **Enemy** | Health, speed, attacks, warnings, how it thinks, its model and moves |
| **Weapon and gift** | Damage, reach, timing, words, picture, effect |
| **Move** | Poses and timing on the motion editor's time line, with the moment of the hit marked |
| **Effect, material, song, sound** | In the designers Studio has already |
| **House** | The rooms, where things stand, what each says on which day and after which dream, who is where |
| **Scene** | Pictures of the story, words, pauses, camera |
| **Words** | Every line in one place, with its Vietnamese and a note for the reader. The words to learn: picture, tones, sound, where they are found and where they are needed |

**Play here** starts the game from the open document: this level, this wave, this enemy alone, this move in a loop.

The rules of the fight stay code, with tests. Their numbers are data.

## Who builds what

| | Graphics card agent | Studio agent | Main session |
| --- | --- | --- | --- |
| **1 · A strong first level** | The game on the engine's parts · the larger pond · the girl and enemies moving in the fight · fighting to the beat | The girl like her sheet · her moves, fluid · moves of the three enemies | Review, playing, putting together |
| **2 · Start and end** | Title, settings, pause, learning, levels in order, saving | The kitchen and her room, moving pictures for the story | Story and all words |
| **3 · The house** | Walking, folding walls, touching things, days that remember, notebook, two small games (golf, karaoke) | The [rooms](house.md) and their things, sitting, picking up, cooking, waking | Every thing, every line, the words to learn |
| **4 · Levels 2, 3 and 4** | The three places from pieces, lights, rain, traffic | Their models: lanterns, gates, desks, motorbikes and riders | Balance |
| **5 · Level 5 and the ending** | The golden stage, leaf flaking, the dance battle | The mirror girl and her dance | Ending |
| **6 · Everything in Studio** | The game reads documents (from step 1 on, not at the end) | The new documents and *Play here* in Studio | The project folder |
| **7 · Polish** | Speed on every machine | Movement once more, from beginning to end | Test nights, readers, publishing |

After each step there is a version to play online. The first one is step 1.

## Finished when

- Somebody who has never seen it gets from the title to the end, or loses and wants to try again, on a phone, without help.
- 60 frames per second on the owner's iPhone and laptop, by their own report. We cannot measure either ourselves.
- Someone who only wants the story finds a reason to look round the house on the second day.
- Every document above can be changed in Studio, played there and saved, and the game shows the change.
- The films pass the movement list, and nothing on screen is a gray shape.
- A child who knew no Vietnamese can say ten of the words the next day, and what *Bà thương con* means.
- Vietnamese-American readers, Catholics among them, have read every line.
