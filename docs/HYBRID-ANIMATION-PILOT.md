# Hybrid animation pilot: Farmer walk

This pilot uses the existing right-facing Farmer rig and its eight-frame Walk clip. It proves a bounded workflow, not a new animation generator or approval of the artwork.

1. Create a Farmer from the Character Builder and select the right-facing **Walk** clip in **Animation**.
2. Select the **Tunic** layer and paint on one frame. Painting in Animation mode makes a cel for that frame rather than changing the shared source layer.
3. Edit the final Walk frame's torso angle. In **Timeline tools → Bone curve editor**, choose the Walk endpoints and bake the angle between them, opting to replace middle angle keys if desired.
4. On the painted frame, use **Timeline tools → Compare frame pixels**. Both panels have the same current pose; only the selected layer's cel is replaced by base art in the right panel. **Restore base pixels** removes the selected cel's pixel override without stripping the motion keys.
5. Keep a native `.spriteforge` copy to preserve layers, rig and edited cels. **Export → Godot 4** delivers flattened runtime pixels and animation metadata, not an editable rig.

A cel is stored in a layer's local space, so it moves with that layer. It is not a screen-space paint layer or a guarantee that a drastic pose change will still look good. This pilot re-bakes one FK channel over existing frames. It does not try to migrate edits to a different number of frames or retarget to a different rig.

## Repeat the proof

With Playwright Chromium and Godot 4 installed, run `node scripts/check-hybrid-pilot.js` from the repository root. Set `SPRITEFORGE_CHROMIUM` to a Chromium executable and `GODOT` to the Godot executable if needed. The script uses an isolated temporary workspace under `output/`; it does not use the live studio database.
