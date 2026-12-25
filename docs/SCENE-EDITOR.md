# Scene Editor: a playable 32px map

1. In **Environment → Tileset Creator**, make or import a tileset and save its linked map. Built-in and user-authored tilesets both work.
2. Add any static PNG prop to the SpriteForge Asset Library, or use an existing one. This is not tied to any particular game's palette or samples.
3. After saving, choose **Continue in Scene Editor** to open that exact map. You can also open **Environment → Scene Editor** and pick a saved map. Choose the player spawn and mark blocked cells. Place, move, or remove scenery on the map.
4. For a solid prop, enable collision and set its footprint size under **Selected prop collision**. Size the footprint around the trunk or base rather than the whole sprite. The orange outline shows the physical footprint; red tiles block the entire cell. The player cannot start inside either.
5. **Save scene** creates a stage for a new map draft or updates the stage you opened. **Save scene as copy** makes an independent scene layout, leaving the original intact. Both keep the original map and input props unchanged. Choosing a different map starts a new draft. The stage retains links to the tileset map and prop assets, so keep these in the project. Use **Open saved scene** to continue editing. A normal .spriteforge project backup includes the linked assets.
6. **Download Godot scene ZIP**, extract it, open `project.godot` in Godot 4.3 or newer, then press F5. Use arrow keys or WASD. Sprites sort by their feet and collide only at their footprint. Tileset Creator maps export as a real `TileMapLayer`, with atlas, original tile IDs, terrain rules, separate prop sprites, and scene metadata.

Tools: `scene.stage.preview`, `scene.stage.save`, `scene.stage.export`. Export defaults to Godot; pass `target: 'phaser'` for a standalone web game. Pass `{scene:{mapId,spawn,props,blocked}}` for a new draft or `{assetId}` for a saved scene. For an in-place save, pass the updated `scene`, `replaceAssetId` (the saved scene ID), and `expectedVersion` from the draft preview. Omitting `replaceAssetId` keeps the existing create/copy behavior. Approved scenes can only be copied. Spawn and blocked cells use zero-based tile coordinates. Prop anchors `x,y` and optional `collision:{width,height}` use native map pixels. Place the foot anchor at the center of the collider. The browser currently places anchors on its grid; MCP and SDK can request exact pixel positions.

This slice supports linked 32px tilemaps up to 32×32 cells and up to 32 static props. The editor does not create arbitrary collision polygons, navigation meshes, animated props, or gameplay scripts. It does not automatically interpret water or other material as blocked; use the blocking tool for that. Older maps from the low-level autotile tools without a Tileset Creator render profile still export with an image backdrop for compatibility. If no player is selected, the default player is a test character.

## Editing a linked terrain map

Painting or filling the saved linked tileset map updates editable Scene Editor snapshots and live previews in the same project revision. One Undo restores both. An approved, customized, or stale cached scene preview blocks the terrain edit rather than silently discarding the saved image; review and save the scene first or retain an independent copy. The existing linked refresh budget (48 scenes and 16 megapixels total) applies. This does not infer collisions from terrain materials; blocked cells are still manually authored. See [linked terrain snapshot fix (AZ)](LINKED-TERRAIN-SCENE-PREVIEW-FIX.az.md).

## Reuse a prop family

Save a named library prop family with native anchors, collision footprints and brush settings. Reuse it on another map in the same project, review the placement preview and save the scene. A saved family becomes stale when its rendered source or placement-relevant metadata changes, and missing assets must be reviewed before replay. See [Reusable prop brush presets (AZ)](SCENE-PROP-PRESETS.az.md).

## Use your own player

Choose **Scene player** in Scene Editor. The picker shows project sprites (no larger than 256×256) with one unambiguous **Idle** clip and one **Walk** clip. Clip names are case-insensitive. Idle needs 1–32 frames; Walk needs 2–32. Set both tags with Timeline before choosing a custom sprite. If you pick a member of a complete linked set, both engines play its four cardinal views and keep the last direction when idle. Single-view and incomplete sets still use the selected view. The scene does not generate missing views or play diagonal art.

Preview draws the first Idle frame at the spawn using the same foot anchor both engines use. The exports copy the original transparent full-size frame PNGs and preserve frame order and millisecond timing. They loop Idle when still, Walk while moving, and return to Idle when a solid stops movement. The radius, spawn and obstacle geometry are unchanged. Select **Test avatar** to skip the library player. Save keeps a reference to the library asset; the ZIP contains an independent snapshot.

If all four views include a non-looping `dig` clip, press **E** in the exported scene. The player stands still until the action finishes. Godot emits `player_frame_event(event_name, facing, clip, frame_index)` on the scene root. Phaser emits `spriteforge:player-event` on the active scene. Connect your game logic to the event; the demo does not change the terrain by itself.

MCP/SDK: add `player: { assetId: 'existing-animated-sprite' }` to the same scene draft sent to `scene.stage.preview/save/export`. For a single-view proof run `node scripts/fixtures/editable-terrain-scene/check-mcp.js output/playable-scene-character --player`. For the linked wardrobe-and-Dig proof run:

```sh
node scripts/fixtures/scene-editor/character-audit.js
node scripts/check-scene-godot.js output/character-audit/farm-godot.zip
node scripts/check-phaser-directional-player.js output/character-audit/farm-phaser.zip
```

## Extend the road in Godot

1. Open **terrain-editable.tscn**, select its **Terrain** TileMapLayer, and open **Terrains → Connect**. Choose the foreground (named **Foreground** for an authored texture pair). Paint on neighboring cells to extend a road or shoreline, then save. The playable **scene-main.tscn** instances this terrain scene.
2. Press **F5**. The runtime uses the edited tile layer rather than the bundled `terrain.png` reference. Existing player spawn, scenery, prop collision footprints and manual blockers retain their coordinates. They are loaded from `scene.json` when you play; terrain painting does not move them or create or erase blockers.
3. The defined map bounds remain fixed. Extend a road **inside** the exported map. Erasing terrain in Godot does not repaint the background automatically; the plain background tile is available in the atlas. Godot edits do not round-trip back into SpriteForge.

For a new user-authored terrain, choose **Build atlas from two PNG tiles** in Tileset Creator, upload two opaque seamless 32×32 textures, generate 47 roles and save the painted map. In Scene Editor choose that saved map, place props and prepare collisions as above. The same flow is available over MCP: draw with `canvas.write_region`, use `tileset.preview/save` with `baseTiles`, paint with `tilemap.paint`, then use `scene.stage.preview/save/export`. SpriteForge refuses a native export if the map bitmap has diverged from its saved grid; this avoids silently discarding paint edits that are not represented by tiles.

## Run a first-use check

Use the [first-use test in Azerbaijani](TERRAIN-FIRST-USE.az.md) with someone who has not seen these menus. Give them the two base PNGs and the prop from the Harbor Court fixture. Let them find the route without telling them which menu to open. The automated Chromium check confirms the controls work; it does not establish that a new person will find them.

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

## Export for Phaser

Choose **Download Phaser scene ZIP** for the same current scene you would export to Godot. Extract the ZIP, run `node serve.mjs` in its folder, and open the printed localhost URL. Use arrows or WASD. The package ships with its pinned Phaser runtime and needs no internet after download. Choose a library character in Scene Editor to replace the tiny test character before exporting.

Phaser uses the saved tile grid and atlas, placed sprites, per-prop collision rectangles, blocked tiles, and player spawn. It needs a 32px map saved in Tileset Creator; older bitmap-backed terrain still exports through Godot, which remains the default. Both targets use the same original scene metadata. Painting in an external editor does not sync back into SpriteForge.

The Harbor Court proof loads the same unmodified `map.json`, `tileset.json`, `atlas.png`, scene metadata and prop sprites in a standalone Phaser project. It does not load the flattened `terrain.png` to play the game. Phaser uses a real TilemapLayer and Arcade Physics to check spawn, movement, world bounds, blocked cells, prop footprints, and front/back draw order. The browser checker compares native terrain pixels to the exported reference. No Green Valley code or runtime CDN is involved.

To regenerate and verify this specific demonstration:

1. Run `npm ci` to install the pinned Phaser version.
2. Run `node scripts/fixtures/editable-terrain-scene/check-mcp.js output/phaser-export` to produce both real engine exports.
3. Verify the Phaser ZIP: `node scripts/check-phaser-scene-browser.js output/phaser-export/harbor-court-phaser-mcp.zip output/phaser-export output/phaser-export/harbor-court-mcp.zip`. Set `CHROMIUM` to the executable path if the system Chromium is not usable.
4. For the Studio export button proof, run `node scripts/check-phaser-download-browser.js` (set `SPRITEFORGE_BROWSER_PATH` for a custom Chromium binary).

Windows verification (2026-12-20, candidate `f09d753`): Microsoft Edge ran the Harbor Court proof at 30 and 60 physics FPS. Both passed movement, colliders, draw order and pixel checks, and neither run left a temporary scene directory. The browser also passed scene update, copy and Undo.

The resulting ZIP includes Phaser and the assets. Extract it and run `node serve.mjs`, then open the printed loopback URL. Move with the arrow keys or WASD. No install or internet access is needed to play that ZIP. The demo and the Scene Editor ZIP share the runtime code. This is a playable Phaser project, not an editor terrain brush or a game deployment service.

## Opt-in projected Terrain World graph scene

Open a saved Terrain World copy directly from its panel, or choose **Open projected Terrain World scenes** in Scene Editor. This explicit graph-scene mode keeps the original elevation projection, water routing, links, ramps and bridges. It is not a tilemap or free-motion scene. Choose a connected graph spawn, place static non-colliding decorative props on clear level-zero projected anchors, preview/save/reopen, and export Godot/Phaser graph runtimes. Godot optionally reuses the original six-frame water animation; Phaser graph export is static. A reviewed recipe/raster/graph/routing binding and separate native overlay are retained; stale source or saved scene export fails closed. Custom actor animation, prop collisions/animations, elevation occlusion, brush/variety, native field/carry and path overlays remain separate later work. See [Terrain World–Scene Editor scope and evidence](TERRAIN-SCENE-BRIDGE-PRO.az.md).
