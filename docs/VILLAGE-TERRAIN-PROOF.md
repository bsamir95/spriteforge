# Riverbend village terrain proof

The fixture `scripts/fixtures/village-world.js` builds a 24 × 20-cell (768 × 640 world pixel) original Terrain World layout. A paved market square is the destination for four road approaches, instead of isolated material swatches. The north path exits toward a future district; the south path actually enters the soil parcel via a widened short access lane. The east road crosses both the bridge and the gravel forecourt, while the terrace joins the west road rather than terminating as a fifth spoke. The explicit landscape material revision joins natural layers with continuous world-space boundaries. A connected meadow terrace, pond and river crossing establish a coherent spatial hierarchy. This is **a village terrain layout**, not a populated village: buildings, placed props, crop rows, and their collisions are not supported by this canonical fixture yet.

The design applies principles from [Stardew Valley media](https://www.stardewvalley.net/media/), [SLYNYRD's top-down terrain tutorial](https://www.slynyrd.com/blog/2023/3/26/pixelblog-43-top-down-tiles-part-2), and [Kenmi's Cute Fantasy](https://kenmi-art.itch.io/cute-fantasy-rpg): coherent environments, readable material clusters, and continuous transitions. No source game graphics are copied. The existing editable recipe/renderer produces every pixel. This is an improvement in scene composition, not an artistic parity claim.

## Proof

```sh
node scripts/check-village-world.js output/village-world
godot --headless --path output/village-world/godot -- --verify
```

The first command verifies the canonical SDK preview and deterministic replay, version-bound save/open, undo, and ZIP equality; it writes original PNG and recipe plus an actual Godot export with identical image/routing pixels. The second runs the engine route verifier. The route prototype remains graph-step based rather than free movement, uses one south-facing ramp, and exports a projected raster, not an editable TileMapLayer. Browser interaction was not tested.
