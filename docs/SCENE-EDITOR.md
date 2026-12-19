# Scene Editor: a playable 32px map

1. In **Environment → Tileset Creator**, make or import a tileset and save its linked map. Built-in and user-authored tilesets both work.
2. Add any static PNG prop to the SpriteForge Asset Library, or use an existing one. This is not tied to any particular game's palette or samples.
3. After saving, choose **Continue in Scene Editor** to open that exact map. You can also open **Environment → Scene Editor** and pick a saved map. Choose the player spawn and mark blocked cells. Place, move, or remove scenery on the map.
4. For a solid prop, enable collision and set its footprint size under **Selected prop collision**. Size the footprint around the trunk or base rather than the whole sprite. The orange outline shows the physical footprint; red tiles block the entire cell. The player cannot start inside either.
5. **Save scene** creates a new stage asset; it doesn't change the terrain or input props. The stage retains links to the tileset map and prop assets, so keep these in the project. Use **Open saved scene** to continue editing. A normal .spriteforge project backup includes the linked assets.
6. **Download Godot scene ZIP**, extract it, open `project.godot` in Godot 4.3 or newer, then press F5. Use arrow keys or WASD. Sprites sort by their feet and collide only at their footprint. Tileset Creator maps export as a real `TileMapLayer`, with atlas, original tile IDs, terrain rules, separate prop sprites, and scene metadata.

Tools: `scene.stage.preview`, `scene.stage.save`, `scene.stage.export`. Pass `{scene:{mapId,spawn,props,blocked}}` for a new draft or `{assetId}` for a saved scene. Spawn and blocked cells use zero-based tile coordinates. Prop anchors `x,y` and optional `collision:{width,height}` use native map pixels. Place the foot anchor at the center of the collider. The browser currently places anchors on its grid; MCP and SDK can request exact pixel positions.

This slice supports linked 32px tilemaps up to 32×32 cells and up to 32 static props. The editor does not create arbitrary collision polygons, navigation meshes, animated props, or gameplay scripts. It does not automatically interpret water or other material as blocked; use the blocking tool for that. Older maps from the low-level autotile tools without a Tileset Creator render profile still export with an image backdrop for compatibility. The default player is a test character.

## Extend the road in Godot

1. Open **terrain-editable.tscn**, select its **Terrain** TileMapLayer, and open **Terrains → Connect**. Choose the foreground (named **Foreground** for an authored texture pair). Paint on neighboring cells to extend a road or shoreline, then save. The playable **scene-main.tscn** instances this terrain scene.
2. Press **F5**. The runtime uses the edited tile layer rather than the bundled `terrain.png` reference. Existing player spawn, scenery, prop collision footprints and manual blockers retain their coordinates. They are loaded from `scene.json` when you play; terrain painting does not move them or create or erase blockers.
3. The defined map bounds remain fixed. Extend a road **inside** the exported map. Erasing terrain in Godot does not repaint the background automatically; the plain background tile is available in the atlas. Godot edits do not round-trip back into SpriteForge.

For a new user-authored terrain, choose **Build atlas from two PNG tiles** in Tileset Creator, upload two opaque seamless 32×32 textures, generate 47 roles and save the painted map. In Scene Editor choose that saved map, place props and prepare collisions as above. The same flow is available over MCP: draw with `canvas.write_region`, use `tileset.preview/save` with `baseTiles`, paint with `tilemap.paint`, then use `scene.stage.preview/save/export`. SpriteForge refuses a native export if the map bitmap has diverged from its saved grid; this avoids silently discarding paint edits that are not represented by tiles.

## Reproduce Harbor Court

```sh
node scripts/check-editable-terrain-scene-browser.js
node scripts/fixtures/editable-terrain-scene/check-mcp.js
node scripts/check-scene-godot.js output/editable-terrain-scene/harbor-court-mcp.zip
```

Both proofs start with the original terracotta and slate texture pair, not a built-in preset. The native Godot check repaints, saves and reloads terrain, then checks that the original spawn, props and collisions remain intact.

## Reproduce Crossroads

```sh
node scripts/fixtures/scene-editor/demo.js output/scene-editor
node scripts/check-scene-godot.js output/scene-editor/crossroads-godot.zip
```

Pass a viewport PNG path as the second argument to the checker when a display is available. The checker drives a real CharacterBody2D through movement and blockers; a graphical run also checks the drawn order with pixel samples.
