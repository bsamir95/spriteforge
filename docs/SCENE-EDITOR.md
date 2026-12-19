# Scene Editor: a playable 32px map

1. In **Environment → Tileset Creator**, make or import a tileset and save its linked map. Built-in and user-authored tilesets both work.
2. Add any static PNG prop to the SpriteForge Asset Library, or use an existing one. This is not tied to any particular game's palette or samples.
3. Open **Environment → Scene Editor**. Pick the saved map. Choose the player spawn and mark blocked cells. Place, move, or remove scenery on the map.
4. For a solid prop, enable collision and set its footprint size under **Selected prop collision**. Size the footprint around the trunk or base rather than the whole sprite. The orange outline shows the physical footprint; red tiles block the entire cell. The player cannot start inside either.
5. **Save scene** creates a new stage asset; it doesn't change the terrain or input props. The stage retains links to the tileset map and prop assets, so keep these in the project. Use **Open saved scene** to continue editing. A normal .spriteforge project backup includes the linked assets.
6. **Download Godot scene ZIP**, extract it, import `project.godot` in Godot 4, and run it. Use arrow keys or WASD. Sprites sort by their feet and collide only at their footprint. The ZIP is standalone and includes a flattened terrain image, separate prop images and `scene.json`.

Tools: `scene.stage.preview`, `scene.stage.save`, `scene.stage.export`. Pass `{scene:{mapId,spawn,props,blocked}}` for a new draft or `{assetId}` for a saved scene. Spawn and blocked cells use zero-based tile coordinates. Prop anchors `x,y` and optional `collision:{width,height}` use native map pixels. Place the foot anchor at the center of the collider. The browser currently places anchors on its grid; MCP and SDK can request exact pixel positions.

This slice supports linked 32px tilemaps up to 32×32 cells and up to 32 static props. The editor does not create arbitrary collision polygons, navigation meshes, animated props, or gameplay scripts. It does not automatically interpret water or other material as blocked; use the blocking tool for that. Godot export uses the map bitmap as the background, not a native Godot terrain-editable TileMapLayer. Use the separate Tileset Creator export if you need to edit the tiles themselves in Godot or Tiled. The default player is a test character.

## Reproduce Crossroads

```sh
node scripts/fixtures/scene-editor/demo.js output/scene-editor
node scripts/check-scene-godot.js output/scene-editor/crossroads-godot.zip
```

Pass a viewport PNG path as the second argument to the checker when a display is available. The checker drives a real CharacterBody2D through movement and blockers; a graphical run also checks the drawn order with pixel samples.
