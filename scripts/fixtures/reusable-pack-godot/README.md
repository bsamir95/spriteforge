# Reusable inventory pack in Godot 4

Unpack a Spriteforge reusable pack, then run:

```sh
node scripts/check-reusable-pack-godot.js path/to/unpacked-pack
node scripts/check-reusable-pack-godot.js path/to/unpacked-pack path/to/inventory.png
```

The first command is headless; the second captures a live Godot viewport
using an available display or `xvfb-run` on Linux. Override the executable
with `GODOT` if needed. No editor import is required.

The fixture reads the 1–12 ordered entries in `manifest.json` and loads
each paired PNG and metadata JSON into a sprite slot. It checks image
dimensions, visible art, and native-canvas pivot placement. When capturing
it compares every source pixel against the drawn image (and every nearest
pixel block in the enlarged view), including alpha over the slot background.
The fixture is intentionally sized for inventory sprites: each sprite needs
to fit at 1×; the second view uses 2× when it fits. It does not implement
inventory gameplay or consume collision metadata.
