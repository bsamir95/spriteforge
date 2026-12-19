# Tileset Creator: Grass + Water pilot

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

CLI: `printf '%s' '{"system":"blob47","seed":37}' | node cli.js tileset.export - grass-water.zip`. REST: POST `{ "tool": "tileset.preview", "args": { ... } }` to `/api/call`. MCP: discover the `tileset` namespace or use `system.invoke` in compact mode. A preview of a linked terrain map uses `assetId` instead of seed/style; only 32 px Grass + Water linked maps in the supported layouts qualify. Props and gameplay layers are not exported by this pilot.

The package contains `atlas.png`, `tileset.json`, `map.json`, and reference `preview.png`. Extract the whole package and open its `project.godot` with Godot 4.3+. The demo uses a real `TileMapLayer` and atlas source; it does not display the reference image as a sprite. To open the same resolved terrain in Tiled, open `tiled.tmj` next to `atlas.png`. This is a native JSON map with an embedded tileset, not a Wang ruleset or a Tiled-to-SpriteForge map importer ([Tiled JSON reference](https://doc.mapeditor.org/en/stable/reference/json-map-format/)).

## Verification

```sh
SPRITEFORGE_TILESET_ROUTE_CHECK=1 node --test tests/tileset-pilot.test.js tests/natural-shore.test.js
node scripts/check-tileset-creator-browser.js
node scripts/check-tileset-godot.js ./grass-water.zip
node scripts/check-tileset-godot.js ./grass-water.zip ./godot-viewport.png
node scripts/check-tileset-tiled.js ./grass-water.zip
```

The optional Godot screenshot needs a working graphical display and compares each rendered pixel against `preview.png`. Set `TILED_RASTERIZER` to a native `tmxrasterizer` executable to also verify Tiled's raster output; set `QT_QPA_PLATFORM=xcb` if that release needs a graphical display. The pilot viewport matched pixel-for-pixel in Godot 4.8 and the native Tiled 1.12.2 rasterizer. Use this along with a visual check of a wide lake, isolated island, interior corners and a narrow passage. Atlas source tile editing and derived-variant regeneration, collision/navigation, decorative props, animated water, other terrain pairs, and Wang terrain authoring are outside this pilot.

## Grass + Mossy Stone path

Choose **Grass + Mossy Stone** under Terrain pair for the second pilot. Grass is the ground (grid `0`) and stone is the brush material (grid `1`). The starter map includes narrow paths, bends, junctions and a wider paved area. Use Blank map to start from grass, then drag the terrain brush or eraser. It fills any grid cells skipped during a fast stroke and refreshes the authoritative autotile preview on release; Undo restores one whole stroke. This mode uses rounded Blob47, renderer revision 3, a curated olive/taupe preset by default, and six deterministic alternatives per base material. Stone edges use chipped transitions and locally grouped moss, not a solid green outline. The existing Grass + Water pair and old recipes are unchanged.

For commands, pass `{ "materialPair": "grass-stone", "seed": 37 }` to `tileset.preview`, `tileset.save`, or `tileset.export`. The exported `backgroundTileId` identifies the first grass background tile; the resolved `map.cells` includes alternative IDs. Existing water packages still use their original `waterTileId`. Every map cell is resolved using the same mask and variant rules in the preview, saved terrain, ZIP, Godot and Tiled. Tiled gets a native map with painted cells; it does not yet get a re-editable Wang terrain set.

### Art references and acceptance

- [SLYNYRD: Top Down Tiles, Part 2](https://www.slynyrd.com/blog/2023/3/26/pixelblog-43-top-down-tiles-part-2) and [Jason Perry: Tiling Tiles](https://finalbossblues.com/tiling-tiles/) explain grouped pixels and keeping texture from competing with the foreground. The pilot places grass texture in clusters and keeps its contrast below the raised stone faces.
- [SLYNYRD: Bricks, Walls, Doors, and More](https://www.slynyrd.com/blog/2023/7/26/pixelblog-45-bricks-walls-doors-and-more) is a visual reference for stone shape, joint cues and a consistent light direction. The renderer makes its own pixel shapes.
- [Stonebit Studio’s 32×32 exterior](https://stonebit-studio.itch.io/medieval-village-exterior-3232) and [wildyard’s Medieval Village](https://wildyard.itch.io/medieval-village-top-down-pixel-art-tileset-32x32) are scope and composition references: vary the paving, carry the palette across materials, and handle edges and both corner classes. No marketplace tiles were imported, sampled as assets, or distributed.
- [Tiled’s terrain reference](https://doc.mapeditor.org/en/stable/manual/terrain/) documents weighted alternatives; the current SpriteForge pilot instead picks deterministic alternatives by seed and map position, so repainting a neighbor does not shuffle the rest of the map.

Visual acceptance is separate from technical acceptance. Inspect the actual map at 1×: the path should stay readable as stone at a bend, a crossing, and a larger clearing; moss should feel local, not form a uniform outline; nearby grass should stay quieter than the road. Technical tests separately check compatible borders, stable IDs, ZIP round-trip, local repaint and engine pixel parity. This is one material pair, not a full village asset pack or general-purpose scene editor.
