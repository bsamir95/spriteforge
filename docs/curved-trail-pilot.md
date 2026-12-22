# Curved terrain trail pilot
An opt-in raster workflow, not a replacement for Edge16/Blob47 or existing terrain exports.
`terrain.trail.preview` takes a recipe containing canvas width/height (32–1024 px),
seed, optional palette (meadow/project), and paths containing 2–32 {x,y,width}
points with widths 6–64 px. At most 16 paths and 128 total points. Coordinates are
world pixels, not cells. Junctions render as one union of swept variable-radius
curves, with deterministic clustered material colors. It does not mutate the project.

`terrain.trail.save` creates a new pixel-editable asset with Meadow and Trail layers.
Keep the input recipe separately to regenerate curves; editing saved layers is raster
editing. It does not generate an autotile atlas, collision, navigation, UI brush, or
native scene export, nor does it paint over existing saved maps. These remain future
integration tasks. This reconstruction is not the previously inaccessible source.
Both actions are accessible through the common registry, SDK, and MCP; compact MCP
uses system.invoke.

Set `rendererRevision:2` to select the refined art (quiet clustered meadow,
subtle dirt wear, scattered pebble strokes and edge tufts). Omission or `1`
replays the original pixels exactly. Coverage and curve geometry remain identical.

Scene integration should preserve the existing linked 32px terrain atlas and map:
a separately saved world-pixel trail overlay could be placed in the environment
render order below props/player, validated against walkable terrain and included
as a separate texture in native Godot/Phaser exports. The current raster pilot does
not yet perform that operation, preserve native TileMap edits, or validate collision.
