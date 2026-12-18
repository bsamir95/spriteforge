# Godot procedural export smoke test

Run from the repository:

```sh
node scripts/check-procedural-godot.js output/procedural-pilot
node scripts/check-procedural-godot.js output/procedural-pilot output/procedural-pilot/godot-viewport.png
```

The input directory needs the raw `asset.png` and `asset.json` from the export
(unzip the bundle if needed). Metadata schema 1 requires native integer width,
height and pivot coordinates relative to the image's top-left corner. A
fully transparent PNG cannot be verified. This small demo is for sprite-sized
assets, up to 200×216 px, not complete atlases.

The first command runs Godot headlessly and tests loading and pivot placement.
The second uses the real Godot viewport, tests every source pixel at 1×
and the corresponding nearest-neighbor blocks, then saves the PNG. It uses
the current display or `xvfb-run` on Linux when DISPLAY is unset. Set the
optional `GODOT` environment variable when the binary is not named `godot`.
No editor import, texture conversion, source edits, or Godot add-on required.
