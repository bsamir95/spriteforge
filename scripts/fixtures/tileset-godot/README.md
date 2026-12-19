# Tileset Creator Godot proof

The product ZIP is a self-contained Godot 4 project. Extract it and open
`project.godot`; the scene constructs a real `TileMapLayer` and atlas source
from the PNG and the row-major map data at runtime. The preview PNG is not
used as a scene texture, and no editor import step is required.

The acceptance fixture can check that same ZIP directly:

```sh
node scripts/check-tileset-godot.js path/to/pack.zip
node scripts/check-tileset-godot.js path/to/pack.zip path/to/godot-map.png
```

The first command validates the live node's source ID and atlas coordinates
for every cell headlessly. The second captures the native-pixel viewport
and compares every rendered RGBA byte with `preview.png`. Capture needs a
display (or `xvfb-run` on Linux); `GODOT` overrides the executable. This pilot
does not attach collisions or implement map gameplay.
