# Authoring a night in Mơ

In the Studio sidebar open **Night route**. Choose a teaching room first. Keep one rest
at the chapel or pavilion and four different fights, then face Mirror Girl. Select an
existing room to swap two stops. Replace a fight with the kitchen or market to bring one
of those levels into the night. **Default** restores the original order in the dialog.
**Save route** records one undo step. **Cancel** leaves the project alone.

Export the editable ZIP and follow [installation](authoring.md). A new run uses the saved
order. A checkpoint continues only if its complete route still matches. Old projects
without a route keep the original sequence. Play here still rehearses the selected room.

## Gaps found in 0.12.0

- The order came from a constant even though all nine rooms were in Studio.
- Choosing weather saved a word in a document without changing what was drawn.
- The chapel and pavilion had fixed scenery and colliders. The boss had a fixed start.
- The designers rehearsed motion graphs, effects and materials separately. Importing an
  arbitrary replacement character, binding its skeleton, creating weather shaders and
  writing boss behavior still require source changes.

## Staging and atmosphere

Pick **Level** and the desired room. In the chapel and pavilion, **Stage** contains the
centrepiece coordinates and full width and depth in metres. X runs across the floor and
Z runs toward the player. Leave one metre to the walls, keep both dimensions at least
half a metre and give Ella clearance. Movement and collision use the same rectangle.
In **The Golden Stage**, X and Z move Mirror Girl's starting point. Keep four metres
between her and Ella. The encounter rules stay intact.

For example, try X 2 and Z −3 on the Golden Stage. Select **Rain** under Weather, set
**Wind** to −1.4 and **Weather strength** to 0.9. Save and tap **Play here**. Rain
travels left. Strength runs from 0 to 1 and wind from −3 to 3 metres per second. Steam
rises, chalk drifts and clear switches the effect off. All levels share a pool of up to
128 particles drawn in one batch. Calm mode slows the movement and reduces density and
opacity. These settings are visual and leave combat and the random seed alone.

Older projects get the original centrepiece and boss positions. The new controls adjust
the existing shapes. They do not replace a character mesh, edit its rig or change the
Mirror Girl's moves. Studio continues to use the separate designers for those studies.
