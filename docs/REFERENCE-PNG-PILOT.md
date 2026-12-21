# Prepare a transparent reference PNG

Use **New asset → Prepare reference PNG** (also in the import menu). Choose an isolated subject on a transparent PNG. Choose the output grid (8–128 pixels on each side), padding, and the alpha cutoff. **Preview** shows the input and the actual output without saving. **Save editable sprite** creates a separate draft with one editable raster layer.

The deterministic local preparation removes low-alpha edge pixels, makes surviving pixels opaque, trims transparent margins, and fits the subject to the canvas without enlarging it. It uses nearest-neighbor resizing and maps visible pixels to the active project palette even when the palette is unlocked. It does not change the workspace palette or any existing art. A sufficiently thin detail can disappear at smaller sizes: preview the proposed size before saving. It is not an opaque-background remover, a style-transfer model, or a silhouette redraw. Any AI-created input can be supplied as a transparent PNG without contacting an AI provider.

MCP agents can call `reference.prepare_preview` and inspect its native image along with `metrics`. To save the exact reviewed result, pass the same inputs plus the returned `fingerprint` and `expectedVersion` to `reference.prepare_asset` (`expectedVersion` belongs on the outer `system.invoke` envelope in compact MCP). The save rejects stale project versions and output previews that no longer match.

`node --test tests/reference-import.test.js` checks determinism, no preview writes, invalid inputs, stale versions, pixel equality, editability and project reopening. `node scripts/check-reference-import.js` runs the browser and actual compact MCP, on an original synthetic lantern cutout; optional `SPRITEFORGE_CHROMIUM` selects the executable.
