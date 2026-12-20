# Export a 9-Slice UI panel

1. Draw or import a static panel in Studio. Open **Properties → 9-Slice panel**.
2. Set the left, top, right and bottom fixed margins, then try a narrow dialog and a wide banner in the preview. The corner pixels stay in place; the middle of each edge and the center stretch.
3. Save the margins. The original sprite pixels do not change, and one Undo restores the old margins.
4. Download the target ZIP. Every ZIP includes the original `panel.png` and `nine-slice.json`:
   - **Godot**: reusable native `panel.tscn` (`NinePatchRect`) and a sample project. The PNG and scene files should stay together.
   - **Phaser**: import the provided module with an existing Phaser 4 WebGL game, following the instructions in the ZIP. The ZIP doesn't include Phaser.
   - **CSS**: the included HTML/CSS sample uses the same region widths via `border-image`.

The supported inputs are standalone static artwork with one or more fixed pixels on all sides and at least one pixel left in the center. Preview/export dimensions must leave that center visible. This release stretches the edges and center; it does not tile them or resize the underlying asset. Legacy sprite-sheet and atlas exports still include existing `nineSlice` metadata in left, top, right, bottom order.

SDK/MCP: `nine_slice.preview` previews with optional draft margins; `nine_slice.save` stores named margins on an asset; `nine_slice.export` uses the saved margins and accepts a target of `godot`, `phaser`, or `css`.
