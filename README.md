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

## Procedural Asset Generator

Use the **Generator Lab** to choose a subject, preview a seeded result, and save it as editable layers. **Export → Reusable asset · PNG + JSON** writes a single full-canvas image, its pixel-space pivot, recipe, bounds, palette and hashes. The optional design note is saved as metadata; it does not prompt an external model.

Bring the ZIP into another project with **Asset Library → Import → Import reusable asset ZIP**. The imported frame opens as one editable raster layer. Use **Duplicate** for a variant that leaves the imported original intact. Use a `.spriteforge` project file when layers or animation cels must travel with the art.

For several assets, use the **Export reusable asset pack ZIP** button in the Asset Library to choose up to 12. In the destination, use **Import reusable asset pack ZIP**. The entire pack is validated before any asset is saved; one undo removes the whole import.

[Single-item workflow and Godot proof](docs/PROCEDURAL-VERTICAL-SLICE.az.md) · [Generator source catalog and limits](docs/PROCEDURAL-CATALOG.md) · [72-item consistency check](docs/PROCEDURAL-ITEM-PACK.md) · [Shared Item Kit 3/4 camera](docs/ITEM-KIT-CAMERA.az.md)

## Character & Animation Studio

Build an editable pixel-art character, give it a set of game actions, and export it without flattening your source project.

![Farmer, Temple Knight, and Orc templates shown from the front, left, right, and back](docs/images/character-templates.png)

### Start with a template or draw your own

1. Open **Help → Open Character Creator**, or choose **New asset → Build your character**.
2. Choose **Start from a built-in template** for ready-to-edit artwork and clips. The modular four-view library has **24 standard clips** or **37 with Extended actions**. Try a Farmer, Temple Knight, or Orc.
3. Or create **four or eight views** from project assets, PNGs, or blank canvases of the same size. Each view has its own artwork and timeline. You provide the diagonal views; an uploaded flat PNG stays one layer. Use a matching rig template only if your own artwork is already split into layers.
4. Open **Animation** to scrub, play, or edit a clip. For a first hand-drawn loop, duplicate a frame, redraw the second pose, and set the tag and duration in **Frame settings**. Use the same tag across views for directional export. **Animation preview board** plays the views together.
5. Keep a **.spriteforge** copy for further editing. In **Export**, choose a directional sheet or an engine profile for delivery.

| Idle | Walk | Run |
| --- | --- | --- |
| ![Idle animation](docs/images/idle.gif) | ![Walk animation](docs/images/walk.gif) | ![Run animation](docs/images/run.gif) |

### Animation gallery

| Watering | Mining | Scythe |
| --- | --- | --- |
| ![Keeper waters the ground](docs/images/animation-gallery/water.gif) | ![Keeper swings a pickaxe](docs/images/animation-gallery/mine.gif) | ![Keeper swings a scythe](docs/images/animation-gallery/scythe.gif) |
| **Cast a line** | **Wait for a bite** | **Reel in** |
| ![Keeper casts a fishing line](docs/images/animation-gallery/fish-cast.gif) | ![Keeper holds the fishing rod](docs/images/animation-gallery/fish-wait.gif) | ![Keeper reels the line in](docs/images/animation-gallery/fish-reel.gif) |
| **Knight: heavy attack** | **Orc: dodge** | **Courier: carry walk** |
| ![Knight heavy attack](docs/images/animation-gallery/heavy-attack.gif) | ![Orc dodge](docs/images/animation-gallery/dodge.gif) | ![Courier walks with a load](docs/images/animation-gallery/carry-walk.gif) |

[Watch all 37 clips](docs/ANIMATION-GALLERY.md), including planting, harvest, tool swaps, digging, sprint, block, push/pull and expressions. The GIFs use actual Spriteforge frames at 4× and loop here so you can rewatch them; one-shot clips still export as one-shots.

![Copperfield Keeper, Harbor Sentinel, Ashridge Bruiser, and Lantern Courier in three views](docs/images/character-wardrobe.png)

Four editable variants built from the existing templates, with different palettes, equipment and proportions. They are examples of what the generator makes today, not hand-drawn concept art.

### Edit motion without repainting every frame

| Work on | Start here |
| --- | --- |
| Poses and foot contact | **Timeline tools**: edit bone poses and IK targets, save and reuse poses, constrain rotations, or lock a planted foot at the intended game speed. |
| Timing and transitions | Edit selected frames together, change preview speed without retiming the export, or preview a transition. **Bone curve editor** previews one FK channel over elapsed time and bakes in-between values; it does not edit the IK solution. |
| Artwork and equipment | Paint on key poses, link cel pixels while keeping motion keys independent, or restore only the original pixels. Swap compatible hair, clothing or props, or recolor just the hair. |
| Soft joins | **Layer mesh** bends one bound raster layer between two bones using nine weights. Compare it with the rigid result before saving. See [mesh setup and limits](docs/LAYER-MESH.md). |
| Game timing and checks | Use **Hitboxes and sockets** and frame events for game hooks. **Animation quality audit** checks technical issues, including a planted-foot test at the speed you specify. Its optional pixel-shift suggestions are for visual review, not an art score. |

### Export for a game or automate with MCP

- **Directional PNG + JSON** stores the source frame, direction, timing, loop and events for each clip. **Parts atlas** keeps resolved visual parts separate and includes an offline preview.
- **Godot 4** has a SpriteFrames loader; **Phaser** and **Unity** have atlas-based profiles. Godot playback was tested; the Unity export was checked as a package, **not run in Unity Editor**.
- **MCP** works on the same projects as the editor. Start with `character.preview_direction_set`, create with `character.create_direction_set` using the returned version, and deliver with `character.export_direction_set`. Use `system.search` / `system.invoke` in compact mode. Preview before making changes.
- **Project → Backup & recovery** saves a full workspace backup; recover a project as a separate copy without overwriting work. See [backup and recovery](docs/WORKSPACE-RECOVERY.md).

[Detailed recipes for rigs, tool actions and layered exports](docs/CHARACTER-ANIMATION-RECIPES.md) · [Game metadata](docs/GAME-METADATA.az.md) · [Visual acceptance checklist](docs/CHARACTER-CREATOR-STANDARD.az.md)

## A generated environment

This river clearing uses a grass-and-water tile grid with editable terrain and vegetation layers. In **Environment**, choose rounded or classic edges. Paint foreground with the left mouse button and background with the right. The brush connects fast strokes and updates nearby tiles, including inner corners. The atlas validator checks compatible neighbor pairs for 16, 47 and 256 tile layouts. Use **Environment → Tileset Creator** for the 32×32 Grass + Water, Mossy Stone, and user-authored Blob47 PNG pilots in the [terrain atlas, Tiled and Godot workflow](docs/TILESET-CREATOR.md).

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

The same **local cottage recipe** is rendered with one seed in Pixel art, Flat vector, Cartoon, Watercolor, Pen & ink, and Neon. This is separate from the imported AI-generated starter cottage in Woodland Tales. Compare does not restyle the starter PNG or other uploaded images. Click a version to inspect it, use **Generate** to save it as editable layers, or export the group as a ZIP.

![Generator Lab showing the same cottage in six styles side by side](docs/images/compare.png)

| Output | Best fit |
| --- | --- |
| Pixel art PNG | Grid-aligned sprites and icons. Compare edges at native resolution before scaling. |
| Flat vector, Cartoon, Pen & ink, or Neon SVG | Paths that can scale and be edited in a vector editor. SVG export embeds raster edits when needed. |
| Watercolor PNG | Painterly sprites with continuous tones and alpha. |
| Sprite sheet or atlas ZIP | Groups of sprites or animated frames with metadata. Check frame order and crop bounds before import. |

The [style contact sheet](docs/images/styles.png) also compares an oak, potion, and mushroom across all six styles. To rerender this procedural showcase, run `node scripts/showcase.js`. To check a fresh project, a neutral backdrop, and PNG pixel parity across interfaces, see [Local style pilot](docs/LOCAL-STYLE-PILOT.md).

**Linked styles for your own drawings.** Unlike Generator Lab's recipe gallery, [Style Family](docs/LINKED-STYLE-FAMILIES.az.md) starts from your own compatible vector shapes. Move or reshape a part once and preview it in five styles, keep the original drawing, and export any look as PNG or SVG. This is not an automatic PNG restyle feature.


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

### Kit Edit

Preview and apply one reusable edit recipe to 1–12 static sprites, with per-asset QA and one whole-kit Undo. See the [Kit Edit workflow and API](docs/KIT-EDIT.md).

## Local data and providers

The server binds to `127.0.0.1` and is intended for a trusted local user. Keep it local. Connect only trusted MCP clients. Tools can modify projects and configured providers may transmit images.

| Installation | Default project database |
| --- | --- |
| Source checkout or extracted source ZIP | `data/studio.sqlite` in that directory |
| Package installed under `node_modules` | `.spriteforge/studio.sqlite` in your home directory |

Set `SPRITEFORGE_DB` to the same absolute file path for the server, CLI and MCP if they should share a database across installations. For a workspace copy with full history, use [Backup & recovery](docs/WORKSPACE-RECOVERY.md). Project ZIP exports contain rendered images and metadata. Keep the database for editable history.

Local procedural workflows use no paid services or API keys. OpenAI, ComfyUI, and compatible Images API endpoints are optional. The setup variables are in the [provider guide](docs/PROVIDERS.md).

## Development and checks

Run `npm test` for engine, renderer and transport tests. GitHub Actions is configured for Windows, macOS and Linux with Node.js 24, plus a Chromium editor check on Linux. See [Contributing](CONTRIBUTING.md) for browser tests and packaging, the [roadmap](docs/ROADMAP.md) for outstanding features and the [research notes](docs/RESEARCH.md) for design references.

## License

Spriteforge code and documentation are available under the [MIT License](LICENSE). Third-party dependencies retain their own licenses. See the [sample artwork notes](sample/PROMPTS.md) for the origin of the bundled demo images.
