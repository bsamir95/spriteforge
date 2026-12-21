# Prepare a reference PNG

Use **New asset → Prepare reference PNG** (also in the import menu). Choose an isolated subject on a transparent PNG, or a subject on a nearly uniform solid color with **Remove solid edge color**. Choose the output grid (8–128 pixels on each side), padding, and the alpha cutoff. **Preview** shows the input and the actual output without saving. **Save editable sprite** creates a separate draft with either one editable raster layer or one layer per palette color.

The deterministic local preparation removes low-alpha edge pixels, makes surviving pixels opaque, trims transparent margins, and fits the subject to the canvas without enlarging it. It uses nearest-neighbor resizing and maps visible pixels to the active project palette even when the palette is unlocked. It does not change the workspace palette or any existing art. A sufficiently thin detail can disappear at smaller sizes: preview the proposed size before saving. It is not a style-transfer model or a silhouette redraw. The workflow runs locally; it does not send an imported AI-generated PNG to any provider.

### Remove a simple solid background

Opt in via **Background → Remove solid edge color**. The tool requires all corners and at least 95% of the image border to match the same color within the tolerance. It then clears only matching pixels connected to the border by horizontal or vertical adjacency. An enclosed area that happens to have the same color remains intact. Subjects touching the background in the same color can lose matching pixels; review the preview and use a lower tolerance or a transparent cutout. Patterned/photo backgrounds and segmentation are outside this tool's scope. A fully removed or nonuniform image is rejected without saving.

### Edit one color without touching the others

Choose **Layer layout → Separate by palette color** before previewing. Spriteforge creates one layer per used color (up to 24) and keeps every pixel in exactly one layer, so a flattened export stays identical to the single-layer preview. Layers named `Source #rrggbb` refer to the imported color; rename them as you start editing. This groups equal colors, not semantic parts: a highlight used in two materials can share a layer.

Select the color layer, then **Layer actions → Replace a color in this layer**. The change uses a project palette color and changes only matching pixels on the selected layer. Use the color picker to identify the current color if you have already edited that layer. Save a native `.spriteforge` file to retain the layers; PNG export flattens them as usual.

For a static sprite, use **Select** to draw a rectangle (or choose another selection shape) over the area you want to recolor. The layer dialog defaults to **Limit to the canvas selection** when available. The command matches both the chosen color and the selection, so a cap sharing the glass color stays untouched when only the glass is selected. Clear the checkbox to recolor the whole layer. One Undo restores the prior pixels. This does not recognize objects or animate recoloring.

For MCP, make a mask with `selection.create_mask` and set `selectionOnly: true` in `palette.map_layers`. Pin the project version after creating the mask when applying a reviewed edit. The scope supports static raster sprites without a rig or attached layers; the whole-layer mode still handles animation cels as before. An empty or nonmatching selection cannot create a revision.

MCP agents can call `reference.prepare_preview` and inspect its native image along with `metrics`. To save the exact reviewed result, pass the same inputs plus the returned `fingerprint` and `expectedVersion` to `reference.prepare_asset` (`expectedVersion` belongs on the outer `system.invoke` envelope in compact MCP). The save rejects stale project versions and output previews that no longer match.

`node --test tests/reference-import.test.js` checks determinism, no preview writes, invalid inputs, stale versions, pixel equality, editability and project reopening. `node scripts/check-reference-import.js` runs the browser and actual compact MCP, on an original synthetic lantern cutout; pass `--flat-edge` to repeat the proof on a synthetic potion with a solid background, and use `SPRITEFORGE_CHROMIUM` to select the executable. Pass `--by-color` to also create palette layers and recolor one via the browser, verifying the untouched pixels and saving a native project.

Pass `--selection` for the shared-swatch example. It checks an 80-pixel body edit, 12 untouched same-color cap pixels, exact Undo, and byte-identical PNG output through compact MCP.

### Preview a material finish in a selected area

Choose a visible, unlocked raster layer, then use **Select** to mark the pixels you want to treat as one material. Open **Layer actions → Material finish**, choose **Wood**, **Glass** or **Metal**, set light direction and strength, then **Preview finish**. The preview uses the whole composited sprite (including any layers covering the selection), and writes no project revision. Only **Save as editable copy** creates an asset. One Undo removes that copy. A slot without matching visible pixels cannot create a copy.

The finish reads only matching selected-layer pixels and preserves their original alpha. A locked palette stays locked. The three material options change how the light and edge highlight are applied; they do not detect material, separate objects or redraw geometry. It is intended for standalone raster sprites up to 256×256, not rigged/animated sprites or masked/offset target layers. Use smaller selections or separate layers when the same area includes mixed materials. A tight palette can cause a no-op; try another strength or adjust your palette.

For SDK/MCP: use `selection.create_mask`, then `material_finish.preview` with `assetId`, `layerId`, `material`, `light` and `strength`. Inspect the two native images. To save, pass the same inputs and the returned `fingerprint` to `material_finish.apply`, with the preview version in `expectedVersion` (at the outer `system.invoke` level in compact MCP). The saved copy records the material, light, strength and painted bounds as provenance. The source asset stays unchanged. This is one material operation per copy, not a batch or a semantic material map.

### Suggest areas before choosing a material

On an editable static raster asset, choose a layer and open **Layer actions → Suggest material areas**. **Find areas** previews groups of adjacent pixels. Pick one proposal to see its mask in isolation before **Use as canvas selection**. This only changes the selection, never the artwork. Use **Select → Selection controls → Selection brush: add/remove pixels** to correct a mask at single-pixel precision. Then open **Material finish** to choose the material and preview the lighting.

Connected-shape grouping separates islands across transparency; color-family grouping can separate vivid regions inside an opaque image. Near-identical hues, very dark details, tiny islands and touching shapes can be missed or grouped together. Only the 16 largest suggestions of at least three visible pixels are listed, with the count of omitted pixels. Material is **Unknown** on a flattened or unlabelled layer. Explicit prefixes such as `Glass | Bottles` supply a hint from the *layer name*; they are not pixel-level classification. Do not treat a hint as a confident AI label.

For MCP, call `material_regions.preview` with `assetId`, `layerId`, optional `mode` (`auto`, `connected`, or `color-family`) and optional `regionId` to inspect a single proposed mask. Accept using `material_regions.select` with the exact mode, ID, version and fingerprint. Use `selection.paint_mask` (`mode: add | subtract`, `points: [[x, y], ...]`) for reviewed one-pixel corrections. The resulting selection works with the existing material preview. See `scripts/check-material-regions.js` for the browser/MCP proof on the unlabelled potion shelf and its labelled glass layer.
