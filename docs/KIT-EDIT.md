# Kit Edit v1

In the Studio, open **Library → Kit Edit**. Select 1–12 sprites, build an ordered recipe, and preview all of them. Check the before/after images, dimensions, margin and pivot in the project context. Apply the recipe once, undo the whole kit with the usual project Undo, or export the edited IDs as a reusable pack. Use **Save recipe** and **Load recipe** to replay the same operations on other selections and projects. A recipe never contains a project version or asset IDs.

**New drafts** is the default: it bakes the rendered static sprite into a new editable raster, preserving the source document and its layers. **Edit originals** requires one plain, visible, unlocked raster layer per asset. Approved assets must first be duplicated explicitly. Animated sprites, rigged art, tilesets, attached objects, and sprites with frame gameplay or nine-slice metadata are not edited in place or silently converted by this tool; explicitly export/import a reusable static frame if that is what you intend.

| Operation | Recipe fields and behavior |
| --- | --- |
| Remap | `mapping: [{from,to}]`, simultaneous exact RGB substitutions; use this for a known outline or shadow color. |
| Normalize | `palette: ["#rrggbb", ...]`, nearest RGB, with ties resolved by first palette entry. |
| Margin | `pixels`, adds this much transparent space to each side, moving existing anchors and collision geometry with the image. It does not crop. |
| Pivot | `x, y`, normalized from top left; `(0.5, 0.75)` is centered horizontally and three quarters down. |
| Resize | `scale`, integer 1–4, exact nearest-neighbor blocks; no interpolation or arbitrary downsampling. |
| Mirror | `axis: "x"` (left/right) or `"y"` (up/down), including pivot, anchor and collision. |
| Outline | `color`, adds a one-pixel four-connected contour without overwriting art. |
| Shadow | `color, dx?, dy?`, adds an offset hard silhouette without overwriting art. Defaults to (1,1). |

Outline and shadow are explicit raster effects. They do not identify, remove or reinterpret previously drawn shading. Add margin before either effect if needed. Recipe order matters. Supported outputs are binary-alpha sprites with nonempty opaque and transparent areas, no more than 256 colors, and dimensions up to 1024 pixels per side. A kit has a combined 2-megapixel output and a 32-million pixel-work budget. A locked project palette is enforced, independently of the palette entered into the recipe. Contact-sheet art approval is still a human decision.

## Use from code

The SDK, CLI, REST and MCP use the same Studio commands:

```js
const input = {
  assetIds: ['lantern-id', 'potion-id'],
  mode: 'copy',
  recipe: { version: 1, operations: [
    { type: 'margin', pixels: 2 },
    { type: 'resize', scale: 2 },
    { type: 'pivot', x: 0.5, y: 0.75 },
  ] },
}
const preview = await app.call('workflow.kit_edit_preview', input)
if (preview.result.pass) {
  const applied = await app.call('workflow.kit_edit_commit', {
    ...input, expectedVersion: preview.version,
    previewToken: preview.result.previewToken,
  })
  await app.save('export.reusable_pack', { assetIds: applied.result.assetIds }, './kit.zip')
}
```

CLI: `node cli.js workflow.kit_edit_preview - < request.json` (or pass JSON on stdin using `-`). REST: post `{ "tool": "workflow.kit_edit_preview", "args": { ... } }` to `/api/call`. With MCP, the preview additionally displays a contact sheet alongside the machine-readable item results; rows are before on the left, after on the right. Full-resolution PNGs and SHA-256 hashes are in the structured payload. You can also use `workflow.preview` with `{kitEdit: input}` and `workflow.batch` with `{expectedVersion, kitEdit: {...input, previewToken}}` instead of the dedicated tool names.

No project state is changed by preview. If a member fails QA, the version changes, or the recipe/selection no longer matches the preview, commit writes nothing. Successful apply creates one revision; output pack order follows the selection order. A pack contains the recipe and its hash in the optional edit provenance for each output, in addition to the standard PNG, dimensions, pivot, pixel bounds, alpha, palette, and hashes. Existing packages without this field still import unchanged.

## Six-item acceptance fixture

```sh
SPRITEFORGE_KIT_EDIT_ROUTE_CHECK=1 SPRITEFORGE_KIT_EDIT_OUTPUT=output/kit-edit-integration \
  node --test tests/kit-edit-integration.test.js
unzip -q output/kit-edit-integration/kit-edit-pack.zip -d output/kit-edit-integration/unpacked
node scripts/check-reusable-pack-godot.js output/kit-edit-integration/unpacked
node scripts/check-kit-edit-browser.js
```

The fixture generates a lantern, potion, chest, gem, rock, and mushroom. Edit/replay, transaction state, preview/export SHA-256 equality, and Godot import are separate checks. This fixture demonstrates interoperable pixel editing, not a claim that automated outlines or shadows replace an artist.
