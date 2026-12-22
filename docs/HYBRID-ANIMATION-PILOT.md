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

## Retarget the same edited walk

In the selected Farmer's **Properties → Custom body proportions**, make a separate variant from the same rig and clips. The original stays untouched. With (0.82 × 0.82), ordinary nearest-neighbor sampling can miss a whole painted or erased pixel. Retargeting keeps that edit at its nearest projected pixel if no already-sampled edit occupies it. When several discarded pixels map to one cell, the closest wins. Canvas cropping, heavy compression or an unrelated rig can still need hand correction.

Run `node scripts/check-hybrid-retarget.js` with the same Chromium and Godot setup. The proof uses a compact farmer (0.82 × 0.82) from the browser and a taller farmer (0.94 × 1.04) from MCP. It exercises only the right-facing Walk clip, preserving its duration, step markers, canvas anchor and manually edited cel. The four-direction and other-action coverage is in the regression tests, not a visual-quality promise.
The wider, 8%-taller trial touched the 32px canvas edge in several Walk frames; the chosen profile retains at least a one-pixel margin in this clip.

## Reuse skeletal motion on a different character

Create a Farmer and an Orc facing the same direction with the same bone geometry. On the Orc, open its **Walk** clip, then **Timeline tools → Copy skeletal motion**. Select the Farmer, inspect the Orc shown in both preview rows (current motion on top, proposed motion below), then apply. This changes only the destination's bone and IK keys. Art, painted cels, attachments, frame order, timings, events and gameplay metadata remain the Orc's. Review painted silhouettes and any manually positioned gameplay boxes in the new poses.

The default frame-index mode requires matching rig, canvas, facing and frame count. The optional **Match playback time (held poses)** mode maps each destination frame start to the same normalized playback position in the donor, including authored donor holds and unequal frame durations/counts. It copies the active donor pose rather than interpolating invented IK keys. A destination frame cannot appear twice in playback order because it could receive conflicting poses. The result reports sampled source indices. It does not transfer raw layers, create missing clips, retime the animation, or retarget arbitrary bone geometry. The **Custom body proportions** workflow above is a separate operation. An out-of-reach donor contact blocks the write; the preview flags canvas edge contact in its sampled frames.

For MCP, use `timeline.preview_clip_motion` with `assetId`, `sourceAssetId`, and `tag`. Call `timeline.apply_clip_motion` with the same arguments and the returned `reviewedVersion` as the top-level `expectedVersion` in `system.invoke`. Repeat the preview if the project changes. Undo restores the previous motion in one step.

Run `node scripts/check-clip-motion.js` for the Farmer-to-Orc browser, compact MCP preview and Godot playback proof.

Run `node scripts/check-time-sampled-motion.js` for the native PNG, portable project, and Godot playback proof of an eight-frame donor applied to a four-frame destination. Browser interaction is not covered by that script.

## Independent numeric-body acceptance

Run `node scripts/check-custom-body-acceptance.js` to create a numeric 0.88 × 0.91 Orc copy in four authored directions. The source, pivot, clip order, timing and events are unchanged. The audit checks every IK contact in all 143 frames per direction and renders three sampled poses from each of 13 actions. It tests rigid equipment and boots with the renderer's inverse sampling outside the 32 px canvas (within a 16 px surround), so harmless edge contact is not misreported as clipping. The native contact sheet and JSON report go to `output/custom-body-acceptance`. This is a focused acceptance proof, not artwork ranking or arbitrary-rig support; unsampled visual details, native browser interaction and runtime for this particular body are not certified.
