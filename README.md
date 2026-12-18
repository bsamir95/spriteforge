![Spriteforge · Local 2D asset studio](docs/images/banner.png)

[![MIT License](https://img.shields.io/badge/license-MIT-8664e6)](LICENSE)
[![Node.js 24+](https://img.shields.io/badge/Node.js-24%2B-43853d)](#quick-start)
[Azərbaycanca](docs/README.az.md)

**A local 2D asset studio for creating, editing, animating, and exporting game art.** Generate layered assets from reproducible recipes, refine them on the canvas, and use the same engine through the browser, CLI, JavaScript SDK, REST, or MCP.

## Made with Spriteforge

These examples were generated locally with Spriteforge's procedural tools. You can reproduce them with the [showcase scripts](CONTRIBUTING.md).

### One subject, six styles

The same cottage, oak, elixir, and mushrooms in Pixel art, Flat vector, Cartoon, Watercolor, Pen & ink, and Neon.

![Four objects rendered in all six built-in styles](docs/images/styles.png)

### One traveler, 17 layers, three actions

Open **Generate → More generators → Character Creator** and choose **All cycles** for idle, walk and run or **Farming set** for idle, walk and water. Choose a side, front or back view, or **All four directions**. The four-direction farming set has 88 frames and 12 tagged clips. For a sprite sheet with one direction per row, use 22 columns, turn off trimming and set padding and extrusion to 0. Rows are front, left, right and back. Select **Solo selected layer** to inspect a glove, boot, or scarf while it moves.

In Character Creator, choose the outfit and hair colors, short or long hair, and the backpack, feather, and scarf. To explore another combination, select a generated traveler and open **Properties → Create character variant**. A variant is a new asset generated from the original settings. Hand-painted edits remain on the original asset.

For a swing, select **Animation → Timeline tools → Rotate layers together**, choose the arm and equipment layers, and enter their shared pivot, source frame, frame range and angles. The tool writes editable raster cels into those frames and clips pixels outside the canvas. It does not create a persistent skeletal constraint. Undo restores the previous frames.

For a persistent shared joint, use **Animation → Timeline tools → Bind layers to joint** and select the layers that share a pivot. **Pose joint** stores angles in the timeline, so later edits to the underlying layers follow those angles. When painting a rotated pose, account for the unrotated layer coordinates.

To make a tool follow a hand, select the tool layer and use **Animation → Timeline tools → Attach layer**. The **socket** is a point on the hand layer and the **grip** is a point on the tool layer. Use **Edit keyframe** for a placement adjustment and **Frame layer order** to draw the tool behind or in front of another layer in the current frame. In **Farming set**, the watering can follows the glove and changes drawing order during the pour. Parts Atlas writes resolved placements in drawing order and renders rotated cels into the atlas. Each part can still be toggled independently in the exported preview.

Choose **Skeletal walk and water** in Character Creator for the side-facing 16-bone Traveler. **Show skeleton** overlays the solved hierarchy. Use **Timeline tools → Edit bone pose** for local keys and **Edit IK target** to pin a hand or foot in canvas coordinates. Uncheck **Pin to target** to use FK for that chain. The walk advances 8 native pixels per 760 ms cycle at its authored pace. Use 8 columns and zero padding for the walk and water sheet. The editable project retains the rig and targets. Sprite sheets and Parts Atlas contain the rendered poses. Via MCP or the SDK, generate the example with `motion: "rig-study"`.

Choose **Skeletal tool study** to add one-shot `equip-axe`, `chop` and `equip-can` clips to the same rig. The near hand carries the axe and the far hand follows its second grip. In **Edit IK target**, choose **Follow bone** to place a target in another bone's local coordinates and optionally follow its angle. The chop plays preparation, contact and recovery, with a single `contact` marker. Play `water → equip-axe → chop → equip-can → water` to review the transitions. Use `motion: "tool-study"` from MCP or the SDK.

Under **Rig character**, choose **Orchard Keeper** for a work cap and long coat on the same 16 body bones. Four additional bones animate the braid and coat in two segments each. Choose the long hairstyle to show the braid. The accessory keys return to the same pose at tool-clip boundaries so the effects continue smoothly between actions. **Facing** selects an editable left or right study. The left study reflects the art, bone hierarchy, hand and foot targets, and grip offsets around the same pixel axis.

For custom artwork, split the character into editable layers. In **Animation → Timeline tools**, choose **Add bone** to create a root and child bones, **Edit rest offset** to set proportions, **Bind layer to bone** to set source pivots, and **Add IK chain** to connect three consecutive joints. You can also select an asset on the same canvas size and choose **Reuse skeleton**. That creates a copy with the template's bones, IK targets and clip timings. Unambiguous matching layer names bind automatically. Bind any other layers manually. The new character uses its own base artwork, so equipment graphics and changing equipment cels can be authored for that character separately.

Run `node scripts/check-godot-animation.js path/to/godot` with Godot 4.5 to verify both characters and both side views in the engine. The check imports the generated atlas and plays the tool, carry and farming animations in `AnimatedSprite2D`. It checks one-shot completion, loop behavior, marker timing and pixels at the transitions. Logs and the generated projects are written to the ignored `output/` directory.

Choose **Skeletal farming set** to add `pick-up → carry-idle → carry-walk → put-down` on either character. The basket follows the near hand and the far hand tracks the other grip. Start and stop carrying on the first frame of `carry-walk` to match the standing and put-down poses. The `grab` and `release` markers tell the game when to swap between its world item and the carried sprite. The carried walk travels eight native pixels per cycle, like the normal walk. Export the sequence as separate tagged clips or use `motion: "farm-study"` from MCP or the SDK.

The same set adds one-shot `till`, `plant` and `harvest` clips. The second hand follows the hoe grip until the blade reaches the ground at `till_soil`. At `plant_seed`, the seeds leave the hand. At `harvest_crop`, the uprooted beet appears on the hand layer. Games can use these markers to update the crop tile and inventory at the visible point of interaction.

### Modular character appearance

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
| ![Breathing and blinking](docs/images/idle.gif) | ![Walking](docs/images/walk.gif) | ![Running](docs/images/run.gif) |

**Export → Parts atlas** saves a transparent texture, a JSON animation manifest and an offline `preview.html`. Open the preview to toggle equipment, switch actions and scrub through frames. This works with layered assets. An imported flat PNG starts as one layer.

In **Animation**, select a tagged frame and open **Clip settings** to set the facing direction and choose **Loop** or **One-shot**. Leave the frame order blank to follow the timeline, or enter its frame numbers in playback order. Repeat a number to reuse its drawing with the same duration and event. Direction describes the facing of the artwork. The **Farming set** traveler includes looping `idle` and `walk` clips and a one-shot `water` clip with a `pour` marker. From MCP or the SDK, use `motion: "farming"` and `timeline.clip`, which takes zero-based indices.

The Godot 4 export builds `SpriteFrames` with each clip’s playback order, duration and loop flag. Use the generated loader’s `load_animations()` method to read facing direction and frame events from the same bundle. Entries in `clip.frames` follow playback order and correspond to `AnimatedSprite2D.frame`.

To restore a Spriteforge sprite sheet, import its PNG, select it, open Commands with Ctrl+K and choose **Restore sprite sheet JSON**. Select the accompanying JSON file. Frame pixels, durations, tags, events, anchor and pivot are restored to a new single-layer animation. The sheet export is flattened, so its original layers and editing history are not included.

For a game runtime, read `parts.json` in drawing order. For each visible part, crop `rects[part.cel]` from `parts.png` as `[x,y,width,height]` and draw it at `part.x, part.y` on a canvas of `size` pixels. Apply the part opacity and layer blend mode. Frames use milliseconds and carry action tags. The traveler marks foot contact with `step_near` and `step_far`. With MCP or the SDK, use `generator.create_character` with `motion: "set"`, then `export.asset` with `format: "parts"` and the returned asset ID.

![Eight walking frames exported as a sheet](docs/images/walk-sheet.png)

For field tools, `mine`, `scythe` and `dig` are one-shot clips. Listen for `mine_impact`, `cut_grass`, `dig_ground` and `lift_soil` at the contact poses. Drive fishing as `fish-cast` → `fish-wait` (loop) → `fish-reel` (one-shot). `cast_line`, `line_land`, `reel_pull` and `line_clear` are animation cues, not gameplay decisions. The local line and float are editable preview cels; use a game-side line if the target can be outside the character cell.

### Build a four-direction character from your artwork

Choose **New asset → Build your character**. For each of front, left, right and back, select a project asset, upload a PNG, or choose a blank canvas and paint it after creating the set. The views need matching canvas dimensions. **Preview four views** validates the selection without saving. **Create editable set** saves independent copies together; it does not overwrite their sources.

To transfer idle and walk onto static layered drawings, choose an optional linked **Rig template** and map each artwork layer to a bound template slot, or match by name. The preview lists unbound layers. It does not automatically split a flat drawing or copy the template’s animated tool cels. Choose **Keep existing animation** to preserve hand-authored frames and their existing rig.

Use **Properties** to switch directions and **Export Center → Four-direction sprite sheet** for PNG+JSON, or **Godot 4 → all four directions**. Use matching clip tags across views. For MCP, call `character.preview_direction_set` and then `character.create_direction_set` with the preview’s `expectedVersion`; `character.export_direction_set` accepts any member of the new set. In compact MCP mode, call the export through `system.invoke`.

### A generated environment

This river clearing uses a grass-and-water tile grid with editable terrain and vegetation layers. In **Environment**, choose rounded or classic edges. Paint foreground with the left mouse button and background with the right. The brush connects fast strokes and updates nearby tiles, including inner corners. The atlas validator checks compatible neighbor pairs for 16, 47 and 256 tile layouts.

![Generated tile-based clearing with a river, trees, bushes and mushrooms](docs/images/environment-scaled.png)

See the [pixel art collection](docs/images/pixel-collection.png) and [cartoon collection](docs/images/cartoon-collection.png) for more local generator output.

The editor screenshot below shows the bundled starter project. Its detailed cottage and other starter artwork were made with an image generator, as documented in [sample artwork notes](sample/PROMPTS.md).

![Spriteforge editor with an AI-generated sample cottage, editable layers, and palette](docs/images/editor.png)

## Quick start

Use Node.js 24 with npm and a modern desktop browser. Download and extract the source ZIP or clone the repository. Open a terminal in the directory containing `package.json`. The same commands work in PowerShell on Windows and in a terminal on macOS or Linux.

```sh
npm ci
npm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173) and try the bundled **Woodland Tales** project. The top-bar **Help** button opens the interactive quick start. In **Settings → General**, choose English, Azərbaycanca, or Русский. English is the default. Language, theme, and canvas preferences are saved in the browser.

If that port is busy, set `PORT` to `0` and open the URL printed in the terminal. Stop the server with **Ctrl+C**. For a fixed alternative port, use `$env:PORT=4190` in PowerShell or `export PORT=4190` in Bash or Zsh before starting the server. Preferences belong to each browser origin, including its port.

The editor runs on a local Node.js server. GitHub Pages alone cannot run the SQLite engine. The UI adapts to narrow screens, though a keyboard and a larger canvas are recommended for detailed drawing. Local command parsing, MCP descriptions and some diagnostics use English.

Open the project menu and choose **Save editable project** to download a `.spriteforge` file. On another installation, choose **Open editable project** to create a separate copy with layers, cels, vectors, tiles, and asset references intact. The file stores the current project state. Undo history and snapshots remain in the original database. The current format supports up to 12 MB of uncompressed blob data.

| To do this | Open |
| --- | --- |
| Preview a subject in six styles using the same seed | **Create → Compare** |
| Draw, refine a selection, or retouch colors | **Studio → Layers**, then use the canvas tools |
| Create a loop or set individual poses | **Animation → Loop** or the keyframe diamond |
| Inspect an asset and check technical issues | **Properties → Quality Lab** |
| Deliver sprites to a game | **Export → Sprite sheet**, **Project atlas**, **Phaser**, or **Godot 4** |

## Compare styles before committing an asset

The same cottage is rendered with one seed in Pixel art, Flat vector, Cartoon, Watercolor, Pen & ink, and Neon. Click a version to inspect it, use **Generate** to save it as editable layers, or export the group as a ZIP.

![Generator Lab showing the same cottage in six styles side by side](docs/images/compare.png)

| Output | Best fit |
| --- | --- |
| Pixel art PNG | Grid-aligned sprites and icons. Compare edges at native resolution before scaling. |
| Flat vector, Cartoon, Pen & ink, or Neon SVG | Paths that can scale and be edited in a vector editor. SVG export embeds raster edits when needed. |
| Watercolor PNG | Painterly sprites with continuous tones and alpha. |
| Sprite sheet or atlas ZIP | Groups of sprites or animated frames with metadata. Check frame order and crop bounds before import. |

The [style contact sheet](docs/images/styles.png) also compares an oak, potion, and mushroom across all six styles.

<details>
<summary>In-app guide and settings screenshots</summary>

![Quick start with links to creation, drawing, animation, and delivery tools](docs/images/guide.png)

![Settings with interface language, theme, and canvas defaults](docs/images/settings.png)

</details>

## Use in a build pipeline

### CLI

```sh
node cli.js make cottage --style watercolor --seed 59 --size 256 --out cottage.png
node cli.js make oak,pine,tower --style cartoon --seed 221 --out woodland.zip
node cli.js make lantern --style flat --out lantern.svg
node cli.js help generator.create
```

A generator pack includes individual PNGs, eligible SVGs, an atlas, and a manifest. CLI exports fail if the output file already exists. Use a new path or explicitly replace the file in your build script.

### JavaScript SDK

For a separate Node.js project, run `npm pack` in the Spriteforge source directory. In the consuming project, run `npm install /path/to/spriteforge-0.3.1.tgz`, replacing the path with the generated archive. Use `npx spriteforge serve` to launch the installed editor. The same import works from the source directory.

```js
import { writeFile } from 'node:fs/promises'
import { render } from 'spriteforge'

const { png, recipe } = render({
  kind: 'cottage',
  style: 'cartoon',
  width: 256,
  height: 256,
  seed: 59,
  revision: 2,
})

await writeFile('cottage.png', png)
await writeFile('cottage.recipe.json', JSON.stringify(recipe, null, 2))
```

`renderPack(recipes)` returns ZIP bytes. `studio({ database, projectId })` lets scripts work with saved projects. Call `close()` when you finish using a studio handle. Treat the recipe and renderer revision as production inputs when reproducing earlier artwork.

### MCP and REST

For Codex, add a stdio server entry and update the path for your checkout.

```toml
[mcp_servers.spriteforge]
command = "node"
args = ["/absolute/path/to/spriteforge/mcp.js", "--compact"]
```

In other stdio clients use `node` as the command and the same two arguments. Omit `--compact` to list all tools directly.

1. Read `workspace.brief` and `style.get` to establish project context.
2. Discover operations with `system.search` and inspect arguments with `system.describe`.
3. Use `generator.preview` to inspect images or `workflow.preview` to dry-run a sequence.
4. Commit with `generator.create` or `workflow.batch`. Send `expectedVersion` from the last read when concurrent changes are possible.
5. Inspect the preview and `quality.validate_asset` before exporting or approving.

For REST, run the Studio server. `GET /api/tools` returns the tool schemas. Call `POST /api/call` with JSON in the form `{"tool":"workspace.brief","args":{"projectId":"woodland"}}`. Paths, tool names and argument values are shared across locales.

## Local data and providers

The server binds to `127.0.0.1` and is intended for a trusted local user. Keep it local. Connect only trusted MCP clients. Tools can modify projects and configured providers may transmit images.

| Installation | Default project database |
| --- | --- |
| Source checkout or extracted source ZIP | `data/studio.sqlite` in that directory |
| Package installed under `node_modules` | `.spriteforge/studio.sqlite` in your home directory |

Set `SPRITEFORGE_DB` to the same absolute file path for the server, CLI and MCP if they should share a database across installations. To move projects with their full editing history, stop all writers, copy the database directory to a new location and point the new installation at the copied file. Project ZIP exports contain rendered images and metadata. Keep the database for editable history.

Local procedural workflows use no paid services or API keys. OpenAI, ComfyUI, and compatible Images API endpoints are optional. The setup variables are in the [provider guide](docs/PROVIDERS.md).

## Development and checks

Run `npm test` for engine, renderer and transport tests. GitHub Actions is configured for Windows, macOS and Linux with Node.js 24, plus a Chromium editor check on Linux. See [Contributing](CONTRIBUTING.md) for browser tests and packaging, the [roadmap](docs/ROADMAP.md) for outstanding features and the [research notes](docs/RESEARCH.md) for design references.

## License

Spriteforge code and documentation are available under the [MIT License](LICENSE). Third-party dependencies retain their own licenses. See the [sample artwork notes](sample/PROMPTS.md) for the origin of the bundled demo images.
