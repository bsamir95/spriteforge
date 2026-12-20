# Drawing and frame sounds

Start with a blank raster canvas in Studio. The canvas is still the source of truth: guides, onion ghosts, and sound previews do not change PNG pixels.

| Tool | Try it | Scope |
| --- | --- | --- |
| Pixel Perfect | Select the Pencil, enable **Pixel Perfect**, and draw a small elbow. The extra corner in that stroke is skipped. | Solid 1 px pencil; previously painted pixels, larger brushes and eraser strokes are preserved. |
| Mirror drawing | Choose left/right, top/bottom, or both. Drag the X or Y handle at the canvas edge, or enter a coordinate in its field. With a handle focused, arrows move half a pixel, Shift+arrow moves one pixel, and Enter returns to the layer center. | Whole- or half-pixel coordinates on unposed raster layers. Off-canvas reflections are clipped. Moving a guide does not edit the artwork. |
| Onion Skin | In Animation, turn **Onion skin** on and open **Onion skin settings**. | Up to three frames each way, previous in red and next in blue. Opacity is adjustable. Ghosts follow playback order, stop at clip boundaries, and are not exported. |
| Pixel effects | On a static raster layer, open Properties → **Pixel effects**. Try 1 px contour, offset shadow, or interior shade. Preview, then create an editable copy. | Effects preserve the source. Interior shade uses an explicit light direction, depth, shade color and optional dithering. Requires standalone static artwork and, for outside effects, sufficient transparent margin. |

## Reference, clip cleanup and Idle Bounce

- **Reference image** opens a local image next to the canvas. Move the panel, zoom in and sample a source pixel; the color goes to the pencil, not automatically to the project palette. The reference stays out of project files and exports.
- **Animation → Timeline tools → Batch cleanup** previews one crop for the entire tagged clip. Alpha cleanup is off by default. Setting a threshold removes all visible pixels at or under it, including intentional translucency; check the preview before committing. The tool creates a separate editable raster clip and bakes the source's visible layers and rig. It preserves clip timing and relative anchor, pivot and gameplay geometry. One Undo removes the copy.
- **Animation → Timeline tools → Idle bounce** adds a one- or two-pixel rise to a looping `Idle` clip with at least three distinct frames. Preview first, then apply and play the clip. It edits existing placement keys without redrawing pixels or changing frame timing, events or endpoints. It rejects placements that would clip the art and unsupported rigs/frames rather than applying a partial change. This is an additive edit, not raster morphing or smear.

Batch cleanup and Idle Bounce use the same core commands from the UI and MCP: `clip_cleanup.preview`, `clip_cleanup.create_copy`, `timeline.preview_idle_bounce`, and `timeline.idle_bounce`.

## Mining sound pilot

Pick the authored contact frame in the `mine` clip of a linked character. Open **Frame sound**, generate the stone impact WAV preview, listen, then assign it to the frame. Editing the sound keeps the existing event name unless you change it. Removing audio leaves the gameplay event intact.

Playable Godot and Phaser **Scene Editor** ZIPs include the WAV and trigger it on that frame. Use **Q** for mining or **E** for digging. This pilot plays sound on linked `mine` and `dig` action clips. Other assignments are preserved in an editable project but are not played by the scene runtime. Standalone sprite sheets and Unity packages are not part of this audio export. No network service or audio asset download is required.

MCP: use `draw.stroke` (`pixelPerfect`, `mirror`, `mirrorX`, `mirrorY`), `pixel_effect.preview` / `pixel_effect.apply`, or `sfx.preview` / `sfx.assign_frame` / `sfx.clear_frame`. In compact MCP use `system.invoke` for tools not advertised in its shortlist. The frame index is zero-based. Palette-locked projects still require permitted colors. Onion Skin is an editor view setting, not an asset edit.

## Verification

```sh
npm test
node scripts/check-editor-drawing-browser.js
node scripts/check-editor-qol-browser.js output/playwright/editor-qol
mkdir -p output/frame-sfx-proof
node scripts/check-scene-frame-sfx.js output/frame-sfx-proof
node scripts/check-scene-godot.js output/frame-sfx-proof/godot.zip
node scripts/check-phaser-scene-browser.js output/frame-sfx-proof/phaser.zip output/frame-sfx-proof output/frame-sfx-proof/godot.zip
```

The browser smoke uses a hand-drawn blank canvas, checks saved pixels and subsequent copies, and verifies the sound preview on the selected frame. The runtime proofs verify the same authored WAV bytes and a single cue at the intended mining frame. Chromium and Godot must be installed for their corresponding checks.
