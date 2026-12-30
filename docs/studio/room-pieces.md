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
