# Tileset Creator

In the Studio, open **Environment → Tileset Creator**. Pick the layout and seed, paint the small terrain grid, and preview. The texture preview, technical QA and export run through the same engine. Save creates a linked atlas and terrain map in one project revision. Export does not write to the project. **Import tileset ZIP** restores a validated SpriteForge package as new linked assets. Existing maps stay in their existing format.

- **32×32**, Grass + Water, orthogonal grid. Default in the editor: rounded **47-blob**, the Natural surface, locked Shore palette and seed 37. Use the surface menu to compare **Natural** (renderer revision 2) and **Original** (revision 1) on the same map. The API preserves Original when `surface` is omitted so existing calls and saved formats do not change.
- **16-edge** is available as a compatibility mode. It has no diagonal neighbors and cannot use 47-blob inner corners.
- The atlas preserves all existing grass tile IDs and coordinates. A dedicated water tile occupies the first position of an appended row; water IDs are 48 for 47-blob and 16 for 16-edge. Natural appends five extra inner-grass tiles and five extra water tiles without moving any original ID. Coordinates and seed choose from six variants for each of those two surfaces; the shape of the map does not change. Unused positions stay transparent and are not referenced by the map.
- `lookup[rawMask]` maps all 256 neighbor combinations to canonical grass tile IDs. The exported direction array defines the mask bit order: N, E, S, W, NE, SE, SW, NW.
- `map.json` has the binary material grid and the resolved row-major tile IDs. Reconstruct the map by looking up each ID's atlas column/row in `tileset.json`. The output contains PNG and RGBA hashes for the atlas and preview. The recipe freezes material ramps, palette lock, seed, style and renderer revision.
- Save or import creates the standard linked terrain layer and atlas; the existing map brush still retiles its local neighbors. An imported map retains its saved render profile. Current pilot import accepts SpriteForge packs, not arbitrary external tiles or foreign maps.
- Export checks mask identities, all valid joined grass edge pairs, pixel bounds, atlas alpha, the selected palette, and exact map recomposition. Natural checks the added variants, grass/water joins and exact map reconstruction. Edge16 has no diagonal information, so it keeps the orthogonal join at the two end pixels of a mixed edge to avoid land pinholes; Blob47 validates the complete edge. Natural rounds and subtly perturbs the shore inside tiles only; Classic edges remain on Original. The variant textures are a static starter palette, not artist approval or animated water.

## Export and replay

```js
const request = { system: 'blob47', seed: 37, preset: 'shore', edgeStyle: 'rounded', surface: 'natural' }
const { result: first } = await app.call('tileset.preview', request)
const { result: again } = await app.call('tileset.preview', { recipe: first.tileset.recipe, grid: first.map.grid })
if (first.tileset.sha256.png !== again.tileset.sha256.png) throw Error('Unexpected atlas difference')
await app.save('tileset.export', request, './grass-water.zip')
```

CLI: `printf '%s' '{"system":"blob47","seed":37}' | node cli.js tileset.export - grass-water.zip`. REST: POST `{ "tool": "tileset.preview", "args": { ... } }` to `/api/call`. MCP: discover the `tileset` namespace or use `system.invoke` in compact mode. A preview of a linked terrain map uses `assetId` instead of seed/style; only supported 32 px terrain pairs and layouts qualify. The tileset ZIP has no props or gameplay layers. To add those to a saved map, use the [Scene Editor](SCENE-EDITOR.md).

The package contains `atlas.png`, `tileset.json`, `map.json`, and reference `preview.png`. Extract the whole package and open its `project.godot` with Godot 4.3+. The demo uses a real `TileMapLayer` and atlas source; it does not display the reference image as a sprite. To open the same resolved terrain in Tiled, open `tiled.tmj` next to `atlas.png`. This is a native JSON map and embedded Wang tileset ([Tiled JSON reference](https://doc.mapeditor.org/en/stable/reference/json-map-format/)). See the engine painting instructions below.

## Verification

```sh
SPRITEFORGE_TILESET_ROUTE_CHECK=1 node --test tests/tileset-pilot.test.js tests/natural-shore.test.js
node scripts/check-tileset-creator-browser.js
node scripts/check-tileset-godot.js ./grass-water.zip
node scripts/check-tileset-godot.js ./grass-water.zip ./godot-viewport.png
node scripts/check-tileset-tiled.js ./grass-water.zip
```

The optional Godot screenshot needs a working graphical display and compares each rendered pixel against `preview.png`. Set `TILED_RASTERIZER` to a native `tmxrasterizer` executable to also verify Tiled's raster output; set `QT_QPA_PLATFORM=xcb` if that release needs a graphical display. The pilot viewport matched pixel-for-pixel in Godot 4.8 and the native Tiled 1.12.2 rasterizer. Use this along with a visual check of a wide lake, isolated island, interior corners and a narrow passage. Collision/navigation, animated water and full Wang ruleset authoring are outside this workflow.

## Grass + Mossy Stone path

Choose **Grass + Mossy Stone** under Terrain pair for the second pilot. Grass is the ground (grid `0`) and stone is the brush material (grid `1`). The starter map includes narrow paths, bends, junctions and a wider paved area. Use Blank map to start from grass, then drag the terrain brush or eraser. It fills any grid cells skipped during a fast stroke and refreshes the authoritative autotile preview on release; Undo restores one whole stroke. This mode uses rounded Blob47, renderer revision 5, a curated olive/taupe preset by default, and six deterministic alternatives per base material. Stone edges use chipped transitions and locally grouped moss, not a solid green outline. Each of the four straight edge roles now has two appended alternatives with pixel-identical joining borders. The seed and cell coordinates select a variant; canonical IDs and corners are unchanged. Existing revision 3 maps and Grass + Water recipes retain their original pixels.

For commands, pass `{ "materialPair": "grass-stone", "seed": 37 }` to `tileset.preview`, `tileset.save`, or `tileset.export`. The exported `backgroundTileId` identifies the first grass background tile; the resolved `map.cells` includes alternative IDs. Existing water packages still use their original `waterTileId`. Every map cell is resolved using the same mask and variant rules in the preview, saved terrain, ZIP, Godot and Tiled. Tiled preserves the placed cells and includes the built-in Wang rules.

## Weathered flagstone and worn soil trails

Select **Weathered flagstone path** (renderer 6) or **Worn soil path** (renderer 7). Each 32×32 rounded Blob47 pack has five grass and five full-path graphics plus two art alternates for each of the four straight edges. Both share the same grass when seed and palette match. Flagstone has irregular slab spacing, material value, local moss, and two deliberately cracked versions; soil uses dispersed footworn patches and a restrained warm ramp. Old Mossy Stone and Natural Shore files keep their original art and IDs. Variations are chosen by seed and position; every shared edge matches the canonical role. These are two separate terrain pairs; use separate layers if using both in one world, rather than expecting a three-material brush.

Use `{ "materialPair": "grass-flagstone", "seed": 271 }` or `{ "materialPair": "grass-soil", "seed": 271 }` through SDK, CLI, HTTP or MCP. Generate both example ZIPs and wide-map previews with `node scripts/fixtures/terrain-variety.js`.

## Paint after exporting

- **Godot 4.3+:** import `project.godot`, let textures import, and open **terrain-editable.tscn**. Select the Terrain TileMapLayer, then **Terrains → Connect** for the foreground. The resource already has the side/corner rules. The foreground can be extended with automatic joins. The grass/water background is a regular atlas tile: paint it manually or on a lower layer for new map space; erasing a terrain cell does not restore a background graphic. Run the default project scene (F5) to see the exact exported preview. Godot painting may pick different allowed variants than SpriteForge's position-based seed.
- **Tiled:** open **tiled.tmj** and select the terrain set in the Terrain Sets panel. Edge16 exports edge rules; Blob47 exports mixed edge/corner rules. Existing GIDs are unchanged. Use the Terrain Brush on patterns the atlas covers. The isolated foreground tile (mask 0) deliberately stays a manual stamp, because its outer edge/corner signature is identical to plain background. For unsupported combinations, place tiles manually. Tiled is free to choose a different art variant while editing.
- SpriteForge imports its own complete ZIP, not a foreign editor's mutated map or Godot resource. Re-importing this ZIP uses its verified manifests and PNGs; it never executes its bundled engine files.

Native verification: `node scripts/check-native-godot-terrain.js ./grass-flagstone.zip` exercises Connect against every canonical role. For native Tiled raster and re-save, set `TILED_EDITOR` and `TILED_RASTERIZER` to installed binaries, then run `node scripts/check-tiled-terrain-brush.js`.

### Interactive Tiled proof · 2026-12-20

A fresh 10 × 8 Grass + Flagstone export was opened in Tiled 1.11.0. In **Terrain Sets → Flagstone / Grass**, selecting **Flagstone** and sending two pointer clicks to the real Terrain Brush in whole-tile mode (Ctrl) extended the two-cell-wide road into cells (6,4) and (6,5), zero-based. The clicks changed 12 cells in and around the extension. After saving and reopening in Tiled, all 80 cell IDs were unchanged from the saved result, both new road cells had eight Flagstone values, and all 142 horizontal and vertical joins agreed. This was a native UI automation check, not a new-user trial or a SpriteForge re-import.

### Art references and acceptance

- [SLYNYRD: Top Down Tiles, Part 2](https://www.slynyrd.com/blog/2023/3/26/pixelblog-43-top-down-tiles-part-2) and [Jason Perry: Tiling Tiles](https://finalbossblues.com/tiling-tiles/) explain grouped pixels and keeping texture from competing with the foreground. The pilot places grass texture in clusters and keeps its contrast below the raised stone faces.
- [SLYNYRD: Bricks, Walls, Doors, and More](https://www.slynyrd.com/blog/2023/7/26/pixelblog-45-bricks-walls-doors-and-more) is a visual reference for stone shape, joint cues and a consistent light direction. The renderer makes its own pixel shapes.
- [Stonebit Studio’s 32×32 exterior](https://stonebit-studio.itch.io/medieval-village-exterior-3232) and [wildyard’s Medieval Village](https://wildyard.itch.io/medieval-village-top-down-pixel-art-tileset-32x32) are scope and composition references: vary the paving, carry the palette across materials, and handle edges and both corner classes. No marketplace tiles were imported, sampled as assets, or distributed.
- [Tiled’s terrain reference](https://doc.mapeditor.org/en/stable/manual/terrain/) documents weighted alternatives; SpriteForge’s own editor picks deterministic alternatives by seed and map position, so repainting a neighbor does not shuffle the rest of the map.

Visual acceptance is separate from technical acceptance. Inspect the actual map at 1×: the path should stay readable as stone at a bend, a crossing, and a larger clearing; moss should feel local, not form a uniform outline; nearby grass should stay quieter than the road. Technical tests separately check compatible borders, stable IDs, ZIP round-trip, local repaint and engine pixel parity. This is one material pair, not a full village asset pack or general-purpose scene editor.

## Bring your own PNG (Authored Blob47)

In **Environment → Tileset Creator → Import own atlas PNG**, select a **256×224 PNG**: eight columns by seven rows, 32 pixels per cell. Use a non-interlaced RGB, RGBA or indexed PNG. Numbered source cells are zero-based and read left to right, top to bottom. The pilot expects Blob47 roles in SpriteForge's default order in source slots **0–46**, and the repeatable background in slot **48**. Slots **47 and 49–55** may hold optional alternates. The source atlas need not be generated by SpriteForge.

Select a role (such as **NW Inner corner**, mask 127) and then a cell. The source tile number can change; the actual tile ID used by maps stays canonical. Edges, full interior, outer/inner corner masks and background are available. Assigning an occupied source cell swaps its roles; using a spare cell frees the previously assigned source cell. Missing/transparent active cells, duplicate assignments, partial alpha, incompatible grass/path joins and a non-repeating background block save and export. The MVP requires opaque active tiles, at most 64 active colors, and respects a locked project palette without silently recoloring imported art. If edge validation fails, open the mismatch list and select a row to jump to the affected source slot and see its neighboring slot, side, and edge pixel.

Draw on the map, erase, and undo a stroke as with generated terrain. **Save editable tileset** makes a new linked map and atlas in one revision. Use **Use selected tilemap layout** to reopen a saved map; its source PNG and assignments return to the editor. Updating roles works on the draft, preserves the current grid, and saves as a new copy. It does not mutate the original atlas or its existing maps. Later map painting changes local terrain cells, not the user's source art.

```js
const { result } = await app.call('tileset.preview', {
  authored: { png: sourceBytes.toString('base64'), assignments: [{ mask: 127, tileId: 49 }] },
  grid: ['000000', '101110', '111110', '111110', '000000'],
})
```

Use the same authored payload with `tileset.save` and `tileset.export`; use `assetId` alone after saving. Authored ZIPs include `source-atlas.png`, with the imported pixels faithfully re-encoded, and the canonical `atlas.png` with the resolved assignments for Godot/Tiled. The recorded hash is of the PNG in the package; it is not a guarantee of preserving the original PNG's compression or ancillary chunks. An import verifies the source art, canonical atlas, assignments, cell IDs and preview before creating either asset. Reusable old ZIPs still import unchanged. This does not guess an arbitrary atlas layout or provide a general-purpose Tiled Wang importer.

Make the independent Rust Clay + Moss Grass sample using `node scripts/fixtures/authored-atlas/make-fixture.js`. Generate the default and changed-role Godot/Tiled ZIPs using `node scripts/fixtures/authored-atlas/export-demo.js`. For the browser check, run `node scripts/check-authored-atlas-browser.js`. The fixture was authored independently of the built-in terrain renderer and has one compatible alternate in slot 49.

## Generate Blob47 from two base tiles

Use **Start with your own PNGs** inside Tileset Creator to open **Build atlas from two PNG tiles**. Upload one foreground tile (e.g. brick) and one background tile (e.g. earth). Each must be an opaque 32×32 PNG and must repeat exactly: north must match south and east must match west. The two images may differ from each other at the edges. Use at most 64 colors across both, and honor the active palette if the project has it locked. Each file reports its own dimensions or format error before generation. The generator reports an incompatible side and pixel instead of silently repairing or recoloring it by default.

Select **Generate 47-tile atlas**. SpriteForge applies the 47 different outer-edge and corner masks to the original pixels, adds the background slot and opens the result as an editable authored atlas. The existing map grid stays in place. Paint and erase on the map, assign alternative source slots if available, then save or export the PNG, manifests, and runnable Godot project. A saved atlas is a snapshot: later edits to the two input assets do not change it. The generator composites the supplied artwork; it does not draw new materials.

With MCP, use existing assets in the current project:

```json
{
  "baseTiles": {
    "foregroundAssetId": "brick",
    "backgroundAssetId": "earth"
  }
}
```

Pass the object to `tileset.preview`, `tileset.save` or `tileset.export`. The base images can be created with `asset.create` and drawn with existing canvas tools. For standalone PNG input, use `baseTiles: { foregroundPng, backgroundPng }`, where both values are raw base64. The UI, REST, SDK, CLI and MCP use the same generator. Reproduce the MCP-to-Godot proof with `node scripts/fixtures/base-tiles/check-mcp.js output/base-tiles` followed by `node scripts/check-tileset-godot.js output/base-tiles/brick-and-earth.zip`.

### Optional repair and variants

- **Preview edge repair** copies the north edge onto the south and the west edge onto the east, resolving all four corners to the north-west pixel. It shows before/after and the count of pixels changed per input. It changes at most 63 border pixels per tile, never touches interior pixels or the original asset, and cannot repair inconsistent shapes or transparency. It is off by default.
- **Generate visual variants** adds one alternate for each of the four straight edges and up to two distinct interior alternatives. It keeps every canonical tile ID and RGB color. Adjacent cells still have identical joining pixels, and position picks a repeatable variant. Featureless interior art may yield no distinct alternatives. Corners do not get variants. The result retains the sparse source-variant assignments through save, reopen, painting and ZIP import/export.

Pass `repairEdges: true` and/or `variants: true` inside `baseTiles` in MCP. Review the returned `baseTileRepair` before saving with the same options. To keep generated variations while assigning roles, pass `tileset.authored.variants` in the `authored` request along with the source and role assignments; do not reuse an alternate slot as a canonical slot.
### Use your own texture families to reduce repetition

Open **Build atlas from two PNG tiles → Reduce repeated textures**. Select up to three additional opaque 32px PNGs for each material. Each alternate must be different from the primary and every other alternate of that material; its four outer edges must match its primary exactly. The source dimensions, binary opacity, shared 64-color limit and complete Blob47 seam validation are enforced. The original sources remain editable and unchanged. Edge repair is still explicit: it repairs the two primary tiles; it does not silently rewrite an incompatible alternate.

For API use, add `foregroundVariantAssetIds` and/or `backgroundVariantAssetIds` to the existing asset-ID pair, or `foregroundVariantPngs` and/or `backgroundVariantPngs` to the PNG pair. Each optional array has at most three entries. Example:

```json
{
  "baseTiles": {
    "foregroundAssetId": "flagstone",
    "backgroundAssetId": "sand",
    "foregroundVariantAssetIds": ["flagstone-b", "flagstone-c"],
    "backgroundVariantAssetIds": ["sand-b", "sand-c"],
    "variants": true
  }
}
```

There are seven alternate source slots in the existing 8×7 atlas. User artwork gets priority. With `variants: true`, spare slots receive straight-transition artwork composited from the compatible variants. No new corner topology is implied. The base 47 mask assignments and primary background remain unchanged. The generated authored contract sets `distribution: "neighbor"`; preserve it with the role list when replaying `authored` requests. Background alternates have `mask: null`, foreground-interior alternates have `mask: 255`, and a straight transition has its canonical mask. Preview, save, painting, recolor, undo, exported map cells and reopened project use the same coordinate-stable selection. Omitting the additional arrays preserves the earlier renderer and its exact output.

The deterministic local shuffle reduces immediate repeated textures without forcing a globally periodic checkerboard. Repetition is still possible: a finite set of variants and the shared border constrain diversity. External Godot and Tiled editors display the exported placement; painting there does not replicate SpriteForge's specific local distribution. For Godot, background cells remain directly placeable atlas tiles; Terrain Connect supports the foreground masks. Visual quality must be checked at native scale, not inferred from seam counts.

Native artwork and reproducible example: `sample/asset-production-pro/pilot8-terrain-variants/`. Run `node scripts/fixtures/asset-production/replay-terrain-variations.js sample/asset-production-pro/pilot8-terrain-variants output/pilot8-proof` for three 32×32 stress maps and the existing playable courtyard, including ZIP and editable project roundtrips.

### Natural material boundaries (opt-in)

In **Build atlas from two PNG tiles → Natural material boundary**, select a strength of 1 (subtle), 2 (natural), or 3 (strong), and a deterministic seed. **Original boundary** is the default and reproduces the previous atlas. Optional guide colors bias the contour around clusters in the corresponding material. Enter only distinct six-digit HEX colors already present in that material (up to eight). A contact accent is an optional, sparse, one-pixel detail using an existing color from its chosen material.

The same contract is available via SDK, CLI, REST and MCP:

```json
{
  "baseTiles": {
    "foregroundAssetId": "rocky-path-a",
    "backgroundAssetId": "forest-grass-a",
    "foregroundVariantAssetIds": ["rocky-path-b", "rocky-path-c"],
    "backgroundVariantAssetIds": ["forest-grass-b", "forest-grass-c"],
    "variants": true,
    "boundary": {
      "mode": "organic",
      "strength": 2,
      "seed": 97,
      "foregroundGuideColors": ["#9a9180", "#7d7c6b"],
      "backgroundGuideColors": ["#506f4f", "#7c9765"],
      "contact": { "side": "foreground", "color": "#94775c" }
    }
  }
}
```

Omit `boundary` to keep the previous exact output. All 47 masks keep identical outermost join pixels and material connectivity. Full material artwork is not changed. The generated atlas includes normalized `authored.boundary` provenance; include it when replaying the baked source PNG and its assignments. This is metadata for a baked atlas, not a recovery or authentication of the original guide textures. Linked recolor can change baked artwork without regenerating the original recipe.

This is **local contour shaping inside 32px tiles**. It is not a continuous world-space spline renderer, and it does not remove the larger tile-grid steps. Prefer the lowest strength that improves the material; higher strength is not always visually better. The original tile sources remain editable. Inspect actual scale and the seams before accepting.

### Radius brush and connected fill

Use the map brush to draw/erase with a 1-, 3-, or 5-cell diamond footprint, or fill/erase a four-connected area; diagonal-only cells are not connected. A continuous stroke is one Undo. Inspect the actual resolved tile ID and mask after preview, including automatically selected material variations. This is read-only inspection, not a per-cell manual variant override.

For a saved native tilemap, call `tilemap.paint` with `assetId`, `points`, `terrain: 0|1`, optional `radius: 0|1|2`, and `continuous: true` for a drag. For filling, pass exactly one seed point and `mode: "fill"`; radius is not used. UI and shared core use identical footprint/fill geometry. Existing point-only calls retain their behavior. Save and export the reviewed grid through the usual workflow.

## Update a linked atlas without rebuilding the map

In **Tileset Creator → Recolor a linked atlas**, choose a saved authored Blob 47 atlas. Enter the source and replacement HEX colors. For one tile, enter its original source slot (0–55): its outer pixel border is not touched. Leave the slot empty to replace the color across all assigned artwork, including shared edges. Preview first; the editor lists the linked maps and scenes that would change. The same checks for compatible seams, role mapping, and palette still apply.

Click **Apply to linked scenes** to update the source, dependent map composites, and scene previews in one undoable save. Tile IDs, layout, props, collisions, and the spawn remain the same. An open Scene Editor refreshes on the next version check without replacing its unsaved draft. Approved assets and custom-painted map composites are not overwritten. The first version supports authored 32 px Blob 47 only; existing downloads are snapshots, so re-export your Godot/Tiled/Phaser package after editing.

MCP/SDK: call `tileset.preview_recolor_linked` with the atlas asset ID, `from`, `to`, and optional `sourceTile`. Pass its response version as `expectedVersion` and its review token as `review` to `tileset.recolor_linked` with the same inputs.

### Sandy shoreline (opt-in renderer 8)
Choose Grass and water, Blob 47, Rounded edges and **Sandy shoreline**. For SDK, CLI, REST or MCP, pass `{"surface":"sandy","system":"blob47"}` to the usual tileset preview/save/export. It uses a separate grass lip, sand strip, wet bank, shallow water and deeper shelf with seeded internal contour variation. The preset keeps the six dry and six water variations and two alternatives for each straight shore. Shared borders never vary. Existing natural and original recipes are unchanged. The layout is still a binary tile grid, not freeform waterways or animation; long angular terrain remains bounded by the authored grid. Project palettes may collapse similar depth bands.

### Organic soil surface (experimental alternative)

Choose **Organic soil path** or pass `materialPair: 'grass-soil-organic'`.
Renderer revision 9 adds five alternative grass surfaces and five soil
surfaces, each with common seam pixels and distinct clustered interior marks.
It preserves the legacy worn soil recipe (revision 7) and flagstone recipe
(revision 6). It is still a two-material, 32px Blob47 set; it does not author
curved world-space trails or arbitrary multi-material terrain. Large field
repetition remains possible due to the fixed finite tile vocabulary.
### Freeform waterway pilot (standalone raster)
The opt-in `terrain.waterway.preview` / `terrain.waterway.export` tools use the same deterministic core through SDK, CLI, REST and MCP. The recipe accepts `width` and `height` (128–768 pixels), a seed, up to four `rivers` of 2–16 anchors `[x,y,width]` (width 16–180 pixels), and up to three `lakes` of 3–16 anchors `[x,y]`. River branches and lake shapes merge by their signed water fields, then receive world-coordinate organic banks and two water-depth bands. Call without a recipe for the confluence example. Export provides `waterway.png`, `waterway.json` with editable control points, and an opaque black/white `water-mask.png` (white water, black dry). This is currently a standalone raster workflow, not a native TileMapLayer or an engine collision/navigation or animated water authoring system. Browser authoring is not yet supported here.

Optional timber crossing: add `bridges: [{ "from":[238,137], "to":[238,237], "width":24 }]` to the default freeform recipe (or supply your own valid endpoints). Bridges are axis-aligned, 12–32 px wide, and 24–221 px long. Both landings must have six pixels of dry grass across the entire deck; every lane must cross one continuous water run of at least 12 pixels. Overlaps, diagonal endpoints, dry-only spans and islands inside crossings are rejected before drawing. Bridge footprints and short contact shadows over actual water are the only changed artwork; dry banks outside the deck and the original water mask remain exact. The ZIP adds `bridge-mask.png` for the deck footprint and `routing-mask.png` (white blocked water or rails, black clear deck or dry terrain). JSON records each crossing's bounds, clear width and landings. Routing is a pixel mask, not a verified native game-engine collision scene.

#### Optional waterway art revision 2
Set `recipe.artRevision:2` on the freeform waterway. Its grass, bank and water use deterministic world-space clusters instead of repeated base patches, with a quiet ground value range and restrained short ripples. Geometry and crossing masks are unchanged; revision 1 remains the default. Original art was informed by the [Stardew Valley media screenshot](https://www.stardewvalley.net/media/), [SLYNYRD texture balance and wall/shore design principles](https://www.slynyrd.com/blog/2023/3/26/pixelblog-43-top-down-tiles-part-2), and [Kenmi's cohesive top-down material sets](https://kenmi-art.itch.io/cute-fantasy-rpg); no art was copied. This remains a procedural pilot, not a matched commercial tileset.
