# Character and animation recipes

Practical recipes for the bundled Traveler and Orchard Keeper studies. For the newer template and custom-art entry points, see the [Character & Animation Studio](../README.md#character--animation-studio).

## One traveler, 17 layers, three actions

Open **Generate → More generators → Character Creator** and choose **All cycles** for idle, walk and run or **Farming set** for idle, walk and water. Choose a side, front or back view, or **All four directions**. The four-direction farming set has 88 frames and 12 tagged clips. For a sprite sheet with one direction per row, use 22 columns, turn off trimming and set padding and extrusion to 0. Rows are front, left, right and back. Select **Solo selected layer** to inspect a glove, boot, or scarf while it moves.

In Character Creator, choose the outfit and hair colors, short or long hair, and the backpack, feather, and scarf. To explore another combination, select a generated traveler and open **Properties → Create character variant**. A variant is a new asset generated from the original settings. Hand-painted edits remain on the original asset.

For a swing, select **Animation → Timeline tools → Rotate layers together**, choose the arm and equipment layers, and enter their shared pivot, source frame, frame range and angles. The tool writes editable raster cels into those frames and clips pixels outside the canvas. It does not create a persistent skeletal constraint. Undo restores the previous frames.

For a persistent shared joint, use **Animation → Timeline tools → Bind layers to joint** and select the layers that share a pivot. **Pose joint** stores angles in the timeline, so later edits to the underlying layers follow those angles. When painting a rotated pose, account for the unrotated layer coordinates.

To make a tool follow a hand, select the tool layer and use **Animation → Timeline tools → Attach layer**. The **socket** is a point on the hand layer and the **grip** is a point on the tool layer. Use **Edit keyframe** for a placement adjustment and **Frame layer order** to draw the tool behind or in front of another layer in the current frame. In **Farming set**, the watering can follows the glove and changes drawing order during the pour. Parts Atlas writes resolved placements in drawing order and renders rotated cels into the atlas. Each part can still be toggled independently in the exported preview.

Choose **Skeletal walk and water** in Character Creator for the side-facing 16-bone Traveler. **Show skeleton** overlays the solved hierarchy. Use **Timeline tools → Edit bone pose** for local keys and **Edit IK target** to pin a hand or foot in canvas coordinates. Uncheck **Pin to target** to use FK for that chain. The walk advances 8 native pixels per 760 ms cycle at its authored pace. Use 8 columns and zero padding for the walk and water sheet. The editable project retains the rig and targets. Sprite sheets and Parts Atlas contain the rendered poses. Via MCP or the SDK, generate the example with `motion: "rig-study"`.

Choose **Skeletal tool study** to add one-shot `equip-axe`, `chop` and `equip-can` clips to the same rig. The near hand carries the axe and the far hand follows its second grip. In **Edit IK target**, choose **Follow bone** to place a target in another bone's local coordinates and optionally follow its angle. The chop plays preparation, contact and recovery, with a single `contact` marker. Play `water → equip-axe → chop → equip-can → water` to review the transitions. Use `motion: "tool-study"` from MCP or the SDK.

Under **Rig character**, choose **Orchard Keeper** for a work cap and long coat on the same 16 body bones. Four additional bones animate the braid and coat in two segments each. Choose the long hairstyle to show the braid. The accessory keys return to the same pose at tool-clip boundaries so the effects continue smoothly between actions. **Facing** selects an editable left or right study. The left study reflects the art, bone hierarchy, hand and foot targets, and grip offsets around the same pixel axis.

For custom artwork, split the character into editable layers. In **Animation → Timeline tools**, choose **Add bone** to create a root and child bones, **Edit rest offset** to set proportions, **Bind layer to bone** to set source pivots, and **Add IK chain** to connect three consecutive joints. You can also select an asset on the same canvas size and choose **Reuse skeleton**. That creates a copy with the template's bones, IK targets and clip timings. Unambiguous matching layer names bind automatically. Bind any other layers manually. The new character uses its own base artwork, so equipment graphics and changing equipment cels can be authored for that character separately.

From the repository root, run `node scripts/check-godot-animation.js path/to/godot` with Godot 4.5 to verify both characters and both side views in the engine. The check imports the generated atlas and plays the tool, carry and farming animations in `AnimatedSprite2D`. It checks one-shot completion, loop behavior, marker timing and pixels at the transitions. Logs and the generated projects are written to the ignored `output/` directory.

Choose **Skeletal farming set** to add `pick-up → carry-idle → carry-walk → put-down` on either character. The basket follows the near hand and the far hand tracks the other grip. Start and stop carrying on the first frame of `carry-walk` to match the standing and put-down poses. The `grab` and `release` markers tell the game when to swap between its world item and the carried sprite. The carried walk travels eight native pixels per cycle, like the normal walk. Export the sequence as separate tagged clips or use `motion: "farm-study"` from MCP or the SDK.

The same set adds one-shot `till`, `plant` and `harvest` clips. The second hand follows the hoe grip until the blade reaches the ground at `till_soil`. At `plant_seed`, the seeds leave the hand. At `harvest_crop`, the uprooted beet appears on the hand layer. Games can use these markers to update the crop tile and inventory at the visible point of interaction.

## Modular character appearance

Choose **Modular character study** (`motion: "modular-study"`) in Character Creator. Both Forest Traveler and Orchard Keeper use the same 16 body bone names and five accessory bones in all four directions. Choose front (`down`), back (`up`), right or left to create a separately editable view with its own source artwork, binding pivots and drawing order. All views include 143 poses across 24 clips: idle, walk, run, jump, sword attack, hurt, KO, watering, chopping, tool changes, carrying, tilling, planting, harvesting, mining, scythe cutting, fishing casts, waiting and reeling, and digging. The modular arms use two four-pixel segments, with bent elbows and narrower forearms. A two-handed tool positions both grips within the character's actual arm reach. A lantern or parcel may be carried during locomotion and jump. Farming actions use their own tool layers. The front-facing hoe reaches the ground line, and the back-facing swing and water spray project toward the tile above the character. Run loops with two foot contacts and airborne poses; jump emits `takeoff` and `land`, attack emits `impact`, hurt emits `hurt`, and KO holds the final down pose after `down`.

Generate a base character and an appearance source at the same scale and facing. Choose **Properties → Duplicate asset** to retain an editable master, then use **Swap appearance** on the duplicate. Hair (including the braid), outfit (including sleeves and coat), headwear, trousers, footwear, scarf, backpack, hand prop and weapon can be transferred independently. Each slot reuses the existing source pivots and bone bindings. The receiving character keeps its pose timeline, clip durations, events and layer order. **Map hair colors** applies explicit RGB mappings to the hair and braid, including separately painted cels, with alpha preserved. The other artwork keeps its original source data. Undo is available for these operations.

Via MCP or the SDK, inspect the character with `asset.inspect`, swap a slot with `character.swap_attachment` (`assetId`, `sourceAssetId`, `slot`), or recolor selected raster layers with `palette.map_layers` (`assetId`, `layerIds`, `mapping: [{ from, to }]`). For review, use `workflow.preview` with the desired steps and apply the same steps with `workflow.batch` and `expectedVersion`. The slot swap requires compatible bindings and static source artwork. If the target slot contains separately painted cels, explicitly set `replaceCels: true` to replace them. Export a flattened sheet or Parts Atlas for independent runtime layers. Run the Godot check above to verify the modular variant in `idle → walk → idle` alongside the farming actions.

**Body proportions** offers Standard, Compact and Slender presets across all four directions. From a standard master, choose **Properties → Create body variant**, or use `character.retarget_body` with `shape: "compact"` or `"slender"`. The new asset retargets its own body artwork, skeleton offsets, per-frame IK targets and equipment pivots while retaining the original face, clip timing, contact markers and ground anchor. The compact preset lowers the body; slender narrows the torso and limbs. Compatible clothing sources use the same body profile. For an import and playback check of both profiles, run `node scripts/check-godot-animation.js path/to/godot --body-profiles`.

**Properties → Secondary motion** adjusts braid, coat and scarf response independently from 0–150%. The keys use authored clip timing, torso rotation and body movement, with a delayed response for the braid tip and coat hem. Loop starts and action boundaries settle into compatible poses, so changing accessories does not alter hand grips or planted feet. The KO pose includes a folded coat correction. The resulting keys stay editable in the normal bone pose editor and project file. Existing modular assets can gain the scarf bone through this tool. Use `character.secondary_motion` with `hair`, `coat` and `scarf` percentages from MCP or the SDK.

Choose **All four directions** with Modular character study to create one linked set of four editable assets. Each view keeps its own rest artwork, skeleton and timeline. **Properties → Duplicate all directions** makes a new independent character set. **Swap appearance in all directions** applies the chosen slot from another compatible set in one operation. Hair color mapping, body variants and secondary motion can also apply to all views together. The matching MCP operations are `character.duplicate_direction_set`, `character.swap_direction_set`, `character.map_hair_direction_set`, `character.retarget_direction_set` and `character.secondary_direction_set`. A failed view rolls back the complete set edit.

In Export Center, **Four-direction sprite sheet** downloads aligned PNG cells and `animations.json` for every view. Choose a clip or all frames, and choose the column count. Rows are grouped front, left, right and back. The manifest records each frame rectangle, duration, event, direction, source index and clip playback order. Each view keeps its own timing, playback order and events; shorter views leave transparent cells. Via MCP, `character.export_direction_set` also accepts an ordered `tags` array to export several clips in one sheet. **Godot 4 · all four directions** exports the complete linked set as a runtime atlas.

We use the [Mana Seed Farmer Sprite System](https://seliel-the-shaper.itch.io/farmer-base) as a reference for action coverage and layered outfits. The current Spriteforge examples cover locomotion, watering, chopping, equipment changes, item carrying, planting and harvesting with original artwork.

To separate part of a drawing, select an area on the canvas, select its raster layer and click the scissors in the Layers panel. **Separate selected pixels** moves the selected pixels into a new layer across the timeline. It uses the selection's position in each frame and applies a 50% threshold to soft selections. Vector layers and layers with masks must first be converted or handled separately.

| Idle | Walk | Run |
| --- | --- | --- |
| ![Breathing and blinking](images/idle.gif) | ![Walking](images/walk.gif) | ![Running](images/run.gif) |

**Export → Parts atlas** saves a transparent texture, a JSON animation manifest and an offline `preview.html`. Open the preview to toggle equipment, switch actions and scrub through frames. This works with layered assets. An imported flat PNG starts as one layer.

In **Animation**, select a tagged frame and open **Clip settings** to set the facing direction and choose **Loop** or **One-shot**. Leave the frame order blank to follow the timeline, or enter its frame numbers in playback order. Repeat a number to reuse its drawing with the same duration and event. Direction describes the facing of the artwork. The **Farming set** traveler includes looping `idle` and `walk` clips and a one-shot `water` clip with a `pour` marker. From MCP or the SDK, use `motion: "farming"` and `timeline.clip`, which takes zero-based indices.

The Godot 4 export builds `SpriteFrames` with each clip’s playback order, duration and loop flag. Use the generated loader’s `load_animations()` method to read facing direction and frame events from the same bundle. Entries in `clip.frames` follow playback order and correspond to `AnimatedSprite2D.frame`.

To restore a Spriteforge sprite sheet, import its PNG, select it, open Commands with Ctrl+K and choose **Restore sprite sheet JSON**. Select the accompanying JSON file. Frame pixels, durations, tags, events, anchor and pivot are restored to a new single-layer animation. The sheet export is flattened, so its original layers and editing history are not included.

For a game runtime, read `parts.json` in drawing order. For each visible part, crop `rects[part.cel]` from `parts.png` as `[x,y,width,height]` and draw it at `part.x, part.y` on a canvas of `size` pixels. Apply the part opacity and layer blend mode. Frames use milliseconds and carry action tags. The traveler marks foot contact with `step_near` and `step_far`. With MCP or the SDK, use `generator.create_character` with `motion: "set"`, then `export.asset` with `format: "parts"` and the returned asset ID.

![Eight walking frames exported as a sheet](images/walk-sheet.png)

For field tools, `mine`, `scythe` and `dig` are one-shot clips. Listen for `mine_impact`, `cut_grass`, `dig_ground` and `lift_soil` at the contact poses. Drive fishing as `fish-cast` → `fish-wait` (loop) → `fish-reel` (one-shot). `cast_line`, `line_land`, `reel_pull` and `line_clear` are animation cues, not gameplay decisions. The local line and float are editable preview cels; use a game-side line if the target can be outside the character cell.

## Build a four-direction character from your artwork

Choose **New asset → Build your character**. For each of front, left, right and back, select a project asset, upload a PNG, or choose a blank canvas and paint it after creating the set. The views need matching canvas dimensions. **Preview four views** validates the selection without saving. **Create editable set** saves independent copies together; it does not overwrite their sources.

To transfer idle and walk onto static layered drawings, choose an optional linked **Rig template** and map each artwork layer to a bound template slot, or match by name. The preview lists unbound layers. It does not automatically split a flat drawing or copy the template’s animated tool cels. Choose **Keep existing animation** to preserve hand-authored frames and their existing rig.

Use **Properties** to switch directions and **Export Center → Four-direction sprite sheet** for PNG+JSON, or **Godot 4 → all four directions**. Use matching clip tags across views. For MCP, call `character.preview_direction_set` and then `character.create_direction_set` with the preview’s `expectedVersion`; `character.export_direction_set` accepts any member of the new set. In compact MCP mode, call the export through `system.invoke`.
## Check an edited animation against an approved master

Use `quality.audit_animation` on a draft before applying corrections. With compact MCP, call
`system.invoke` with tool `quality.audit_animation` and the arguments below.

```json
{
  "assetId": "candidate-orc-right",
  "tags": ["walk"],
  "palette": {
    "source": { "kind": "master", "assetId": "master-orc-right", "frames": [8, 9, 10, 11] },
    "extraColors": ["#ceac61"]
  },
  "anchors": [
    {
      "frame": { "tag": "walk", "position": 2 },
      "reference": { "assetId": "master-orc-right", "index": 10 },
      "expectedOffset": [0, 0]
    }
  ],
  "preview": { "tag": "walk", "positions": [1, 2, 3], "cellSize": 64 }
}
```

- **Palette:** master frame indices refer to the original asset timeline, not playback order.
  Choose approved frames that cover the intended materials, or provide
  `{"kind":"colors","colors":["#231c27","#ceac61"]}`. Add approved equipment colors explicitly.
  An unapproved visible RGB color fails the check. Evidence gives the clip, direction, zero-based
  playback position and original frame index, plus the first canvas coordinate and pixel count for
  each reported color. Transparent pixels are ignored. Counts include all evaluated positions;
  examples show at most 24 frames and eight colors per frame.
- **Anchor:** compare the same pose on equally sized canvases. `drift: [2,0]` means two pixels
  right of the expected offset. A redrawn, clipped, or differently sized pose is **not comparable**,
  not measured drift. For a planted foot through changing poses, use `contacts` with authored bone
  ranges and world velocity. For isolated exact translations among identical poses, use `jitter`.
- These checks are read-only: they do not recolor, move, or approve assets. The PNG contact sheet
  still needs a visual review.

## Preview and save a palette/equipment matrix

Choose a linked four-view skeletal character. Give `character.preview_variants` one to three
named palettes and one or two named equipment presets. Each palette maps RGB values on named raster
layers, including painted cels. Equipment presets show or hide named layers already authored in the
master; they do not invent geometry or import gear artwork.

```json
{
  "assetId": "orc-front",
  "name": "Ridge Orc",
  "tag": "walk",
  "position": 2,
  "palettes": [
    { "name": "Tide", "layers": ["Tunic"], "mapping": [{"from":"#846240","to":"#40748c"}] },
    { "name": "Ember", "layers": ["Tunic"], "mapping": [{"from":"#846240","to":"#ae4c40"}] }
  ],
  "equipment": [
    { "name": "Scout", "layers": [{"name":"Orc pauldrons","visible":false},{"name":"Backpack","visible":true}] },
    { "name": "Guard", "layers": [{"name":"Orc pauldrons","visible":true},{"name":"Backpack","visible":false}] }
  ]
}
```

Rows are variants in palette-then-equipment order. Columns are front, left, right and back at the
original pixel size. The preview checks all frames of the selected clip for unwanted colors, blank or
edge-touching art, and duplicate appearances per direction. It also checks that the copy retains the
master's timeline, rig, and clip gameplay metadata. The master is never modified.

Pass the same recipe, `reviewToken`, and `expectedVersion` (the preview's top-level response version)
to `character.create_variants`. For compact MCP, call `system.invoke` with that tool name, the recipe
and token in `args`, and `expectedVersion` beside `args`. If the project changed, preview again. All
copies are saved in one revision or none are saved; one Undo removes exactly those copies. The
technical checks do not approve the art or certify unreviewed clips.
