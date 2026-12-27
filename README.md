# SpriteForge

**A local 2D game asset studio.** Draw and animate editable pixel-art sprites, assemble modular assets, refine reference images, build tile maps and export playable scenes. The browser editor, CLI, JavaScript SDK, REST and MCP share the same local engine.

[Quick start](#quick-start) · [Character & animation](#character--animation-studio) · [Terrain & scenes](#tileset-creator--scene-editor) · [Reference Studio](#reference-studio) · [Automation](#use-in-a-build-pipeline) · [Roadmap](docs/ROADMAP.md) · [Architecture audit (AZ)](docs/ARCHITECTURE-SIZE-AUDIT.az.md) · [Azərbaycanca](docs/README.az.md)

> **Development status:** 0.6.0-rc.1 is a local release candidate, not a published release. The latest integrated structural-variation branch adds the new gallery below; the frozen candidate remains separate. No API key is required for the local tools.

![Variation Garden: original modular buildings, differently shaped trees, two human silhouettes and curved native paths](docs/images/native/variation-garden.png)

**Variation Garden · 768×544 native scene (1×).** Three modular buildings, four structurally different tree forms, two independently authored human body profiles and linked paths. Both body profiles were tried as the controlled actor in separate actual Godot/Phaser scene runs. [Full source evidence and remaining limits (AZ)](docs/NIGHT-VARIATION-REPORT.az.md) · [Actual Phaser runtime screenshot](docs/images/native/variation-runtime.png).

| Studio | What it does |
| --- | --- |
| Pixel editor | Draw on the native grid, edit layers/cels, selections, paths, shading, palettes and material brushes. |
| Asset constructor | Assemble reusable edited components, sockets, structural roofs/walls, and guarded local raster joins. |
| Reference Studio | Import, recover a pixel grid, reduce a shared palette, review material masks and visible surface edits. |
| Character & animation | Author directional artwork, time frame-by-frame or rigged clips, edit FK/IK channels, sockets, events and hitboxes. |
| Terrain & scenes | Paint native tile maps, build branching curved paths, preview projected Terrain World graphs, place props and author collision. |
| Pipeline | Editable projects, PNG/JSON, atlases, engine packages, optional local Python diagnostics and reviewed batch calls. |

The previews are real SpriteForge outputs or named runtime screenshots, not concept mockups. They demonstrate specific workflows and technical evidence, not premium art quality or universal content generation. [Gallery provenance](docs/images/native/GALLERY.md).

## Quick start

Use Node.js 24 with npm and a modern desktop browser. Download and extract the source ZIP or clone the repository. Open a terminal in the directory containing `package.json`. The same commands work in PowerShell on Windows and in a terminal on macOS or Linux.

```sh
npm ci
npm start
```

Open [http://127.0.0.1:4173](http://127.0.0.1:4173) and try the bundled **Woodland Tales** project. The top-bar **Help** button opens the interactive Quick Start. Choose **Draw a vector prop**, **Build a playable map**, **Make a playable character**, or **Prepare a reference sprite** for a three-step guide. Use **Draw pixel art** to open a blank raster canvas, or **Reference Studio** to work from an existing image. For two ground textures, choose **Start with your own PNGs** in Tileset Creator; each tile must be 32×32 px. In **Settings → General**, choose English, Azərbaycanca, or Русский. English is the default. Language, theme, and canvas preferences are saved in the browser.

![SpriteForge Quick Start in Chromium, showing separate pixel, reference, vector, map, and character entry points](docs/images/native/quick-start-desktop.png)

If that port is busy, set `PORT` to `0` and open the URL printed in the terminal. Stop the server with **Ctrl+C**. For a fixed alternative port, use `$env:PORT=4190` in PowerShell or `export PORT=4190` in Bash or Zsh before starting the server. Preferences belong to each browser origin, including its port.

The editor runs on a local Node.js server. GitHub Pages alone cannot run the SQLite engine. The UI adapts to narrow screens, though a keyboard and a larger canvas are recommended for detailed drawing. Local command parsing, MCP descriptions and some diagnostics use English.

Open the project menu and choose **Save editable project** to download a `.spriteforge` file. On another installation, choose **Open editable project** to create a separate copy with layers, cels, vectors, tiles, and asset references intact. The file stores the current project state. Undo history and snapshots remain in the original database. Small archives remain byte-compatible with version 1 (12 MB raw / 18 MB JSON). Larger projects automatically use version 2, with per-blob lossless raw DEFLATE and hash validation, bounded to 48 MiB decoded content and 24 MiB JSON. A native 2048×2048 RGBA layer (16 MiB) can be saved without downsampling. Version 2 requires an updated SpriteForge installation.

For a smaller editable handoff, choose **Export selected asset and dependencies** (or call `project.export_file {assetIds: [assetId]}` for 1–64 distinct roots). The complete known dependency closure is preserved, including linked directional views and map/atlas/scene references. Over-budget, unknown or ambiguous dependency selections are rejected rather than silently dropping assets. Use the UI, SDK file-save path, or CLI stdin (`-`) for large imports; for large binary MCP responses configure a 34 MiB stdio buffer. [Verified selection export and limits (AZ)](docs/SCENE-EDITABLE-CLOSURE-PRO.az.md).

| To do this | Open |
| --- | --- |
| Preview a subject in six styles using the same seed | **Create → Compare** |
| Draw, refine a selection, or retouch colors | **Studio → Layers**, then use the canvas tools |
| Create a loop or set individual poses | **Animation → Loop** or the keyframe diamond |
| Inspect an asset and check technical issues | **Properties → Quality Lab** |
| Deliver sprites to a game | **Export → Sprite sheet**, **Project atlas**, **Phaser**, or **Godot 4** |

## Procedural Asset Generator

![Six 32 px SpriteForge inventory items in a shared 3/4 view](docs/images/native/field-kit.png)

Use the **Generator Lab** to choose a subject, preview a seeded result, and save it as editable layers. **Export → Reusable asset · PNG + JSON** writes a single full-canvas image, its pixel-space pivot, recipe, bounds, palette and hashes. The optional design note is saved as metadata; it does not prompt an external model.

Bring the ZIP into another project with **Asset Library → Import → Import reusable asset ZIP**. The imported frame opens as one editable raster layer. Use **Duplicate** for a variant that leaves the imported original intact. Use a `.spriteforge` project file when layers or animation cels must travel with the art.

**Use one art direction across a project:** import the optional [Misli Meşe style profile](sample/pro-style-world-f/style-profile.json) from **Palette options → Portable style profile**, review changes, then apply. It specifies 42 colors, 18 material ramps, 32px tiles, 1px native density and a consistent lighting direction. It constrains subsequent authoring but does not redraw or automatically reproject existing art. The [independent material audit (AZ)](docs/STYLE-WORLD-F-MATERIAL-AUDIT.az.md) distinguishes shared palette membership from explicitly reviewed material roles.

For several assets, use the **Export reusable asset pack ZIP** button in the Asset Library to choose up to 12. In the destination, use **Import reusable asset pack ZIP**. The entire pack is validated before any asset is saved; one undo removes the whole import.

Bring your own PNG or JPEG into [Reference Studio](#reference-studio).

[Single-item workflow and Godot proof](docs/PROCEDURAL-VERTICAL-SLICE.az.md) · [Generator source catalog and limits](docs/PROCEDURAL-CATALOG.md) · [72-item consistency check](docs/PROCEDURAL-ITEM-PACK.md) · [Shared Item Kit 3/4 camera](docs/ITEM-KIT-CAMERA.az.md)

## Reference Studio

**0.6.0-rc.1 candidate (local, not published):** reviewed disconnected material regions, shared-color abstention, named material-mask relief planes, explicit harmonic-grid alternatives, and source-loss overlays improve conservative local editing. [Workflow completion evidence (AZ)](docs/REFERENCE-06-WORKFLOW-PRO.az.md). The [readiness evidence and remaining limitations (AZ)](docs/REFERENCE-06-GUIDED-READINESS.az.md) distinguish exact controlled restoration from automatic semantic reconstruction.

The five-stage Reference Studio landing shows up to three contextual suggested actions; all existing tools are accessible in the workflow stages or the searchable **All Reference Studio tools** catalog. [Measured simplification study (AZ)](docs/WORKFLOW-SIMPLIFICATION-PRO.az.md).

![The same 48 px wooden lantern before and after changing only its metal tones in SpriteForge, with actual-size 1× previews](docs/images/native/reference-studio-lantern.png)

1. Open **Asset Library → Reference Studio → Prepare reference image**. Preview PNG or JPEG cropping, pixel-size fitting, and palette mapping. Use a transparent PNG or remove a nearly uniform edge-connected background. Save one editable raster layer or split by palette color.
2. Select the area with the freehand lasso or rectangle. Refine it with add/subtract, **Keep selected colors**, or **Trim transparent from selection**. Save protected areas to skip them in supported adjustments.
3. Open **Material tones** to map shadow, midtone, and highlight. Pick explicit colors or use a named project material ramp. The project ramp can map all four authored source shades when you opt in. Preview, save an editable copy, then export PNG + JSON or the editable project. The source stays intact.

**Reviewed reference components:** use **Select → Saved material masks** to enter the existing mask studio directly (also discoverable through search). Seeded part separation can show shared-color islands for explicit, individual ownership review; ambiguous or mixed-material regions remain unassigned. Visible planar projection has an optional **Preserve exact silhouette and transparent gaps (no compression)** mode for isolated openwork flat faces. It preserves every native texel and enclosed opening, rejects partial alpha and topology changes, and does not infer unseen faces. [Guided segmentation evidence (AZ)](docs/REFERENCE-SHARED-ISLAND-REVIEW-G.az.md) · [Openwork projection (AZ)](docs/REFERENCE-PLANE-SILHOUETTE-G.az.md).

**Reviewed shape regions:** inside an explicit canvas selection, opt in to **Follow connected shape inside selection** to grow a safe visible silhouette from a seed without relying on one RGB family. Review the mask before accepting; connected unrelated parts may still need a hand-drawn boundary. A saved captured part can be replaced by the current selection without discarding the last valid mask if the correction fails. [ROI selection evidence (AZ)](docs/REFERENCE-ROI-SILHOUETTE-H.az.md).

### Pixel Art Refinement (local, no API key)

- **Recover native pixel grid** restores exact integer nearest-neighbor enlargement without changing visible RGBA. An explicit opt-in also inspects unequal integer X/Y enlargement; review the candidate and its native dimensions before saving. **Review approximate pixel grid** is a separate, explicitly lossy option for a strongly supported grid with sparse errors; it reports pixel and alpha changes and refuses weak evidence.
- **Inspect pixel defects** marks partial alpha, disconnected small components and possible mixed-grid/blended edges. Choose exact pixels to clean; it never removes all suspicious marks automatically. Load a PNG/JPEG or use an eligible current static raster asset.
- **Adaptive shared palette** selects 2–64 colors across unique native animation drawings, keeps explicitly pinned colors, respects a locked project palette, and preserves alpha. Layered or animated copies require an explicit raster-bake acknowledgment. Compare color-loss metrics before saving.

![Original Herbalist, two controlled test defects, protected regions, and repaired native sprite, rendered at 4×](docs/images/native/refinement-diagnostic-proof.png)

Each reviewed change creates a separate editable draft and one Undo. Existing assets are not overwritten. These tools are deterministic pixel processing, not a generative pixel-art model or automatic reconstruction of arbitrary AI images. [Refinement workflow, limits and verification (AZ)](docs/PIXEL-ART-REFINEMENT.az.md).

### Reference-to-game asset study

- **Separate marked material parts:** use 2–6 explicitly named native point groups, exact-color limits and barriers. In shared-color safety mode, review disconnected exclusive-color regions individually. Unknown and unreviewed pixels stay in an editable residual layer; the composite remains exact. [Reviewed regions and workflow evidence (AZ)](docs/REFERENCE-06-WORKFLOW-PRO.az.md).
- **Adapt full material tones:** target named project ramps, preserve explicit pins and review collapsed/reversed contrast. Optional detail mapping selects 5–12 approved tones; optional fixed-contact constraints protect strong neighboring contrast or refuse infeasible assignments. Ordered contrast restoration expands surviving 3–12 discrete tones but cannot create missing geometry. [Material shape (AZ)](docs/MATERIAL-SHAPE-RECONSTRUCTION.az.md) · [Contact contrast (AZ)](docs/MATERIAL-CONTRAST-PRO.az.md) · [Controlled reconstruction (AZ)](docs/INTELLIGENT-RECONSTRUCTION-PRO.az.md).
- **Repair and project visible geometry:** copy exact donor pixels into declared transparent damage with surviving-context checks. Project or rectify an annotated flat face using three integer anchors; review lost/duplicated texels and optionally pin thin source columns. Assemble explicitly authored front/right/top rectangles into independent layers. This does not infer hidden sides, lighting or semantic material identity. [Guided repair (AZ)](docs/GUIDED-SHAPE-RECONSTRUCTION-PRO.az.md) · [Visible surface (AZ)](docs/REFERENCE-VISIBLE-SURFACE-PRO.az.md) · [Three-face workflow (AZ)](docs/REFERENCE-MULTIFACE-PRO.az.md).
- **Inspect project style fit:** measure actual palette membership, bounds, possible integer grid factors and scale against another asset or animation frame. Camera and lighting remain explicit observations, not inferred from copied metadata. [Project Style DNA and cross-asset review (AZ)](docs/STYLE-DNA-PACK-PRO.az.md). Named material masks accept up to 256 reviewed exact RGB values; stamp/relief still has its separate 16-color input limit.

![Original authored apothecary shelf, reviewed wood layer and reviewed glass layer](docs/images/native/reference-material-parts.png)

**Reviewed material separation (3× nearest-neighbor):** an original 71×44 reference, isolated wood and isolated glass; unselected ink and other detail remain in the residual layer. The editable composite stays exact. The six-fixture study demonstrates controlled user-reviewed selection, not independent semantic material recognition.

![Original and adapted external sapling and stone shown in the same authored Willow Market scene](docs/images/native/reference-scene-ab-native.png)

The scene is a limited, attributed [external-reference QA study](sample/reference-to-game-holdouts/README.az.md), not newly generated third-party artwork. Only the two visually accepted palette adjustments enter the scene; a flat icon and detail-losing conversions are excluded. [Workflow, real engine checks and limitations (AZ)](docs/REFERENCE-TO-GAME-ASSET.az.md).

**Use manual selection as the default.** **Suggest a sprite part** is experimental: it may refuse a suggestion when adjoining materials share ink. It doesn't recognize arbitrary objects, recreate source layers, or automatically repaint proportions or camera angles. Style profiles are opt-in; not every tool uses every profile field.

**Optional Vision AI (experimental):** send a local evidence packet only after explicit confirmation; SpriteForge validates returned JSON/masks/version/protected pixels locally, with separate approval before saving an editable copy. A second reviewed pass is optional. Fixture/loopback tests are not live provider tests. Research material models are not production features; the source-only material intake still reports admission blockers and no new deployed model. [Provider configuration](docs/VISION-PROVIDER.az.md) · [Independent material intake (AZ)](docs/MATERIAL-INDEPENDENT-INTAKE.az.md).

The lantern test changed **189 metal-tone pixels** and left all **805 wood and glass pixels** unchanged after palette preparation. The exported PNG matched the Chromium preview byte for byte. Godot 4.8 checked the dimensions and pivot in headless mode. [Reference import guide](docs/REFERENCE-PNG-PILOT.md) · [Style profile limits](docs/STYLE-PROFILE-ACCEPTANCE.md)

## Character & Animation Studio

[Original four-view native character pilot (AZ)](docs/CHARACTER-ANIMATION-ORIGINAL-PRO.az.md): custom layered artwork, existing rig motion, explicit scene walk speed and authored anchor, verified held frames, actual Godot/Phaser and editable source. Visual acceptance remains separate.

Build an editable pixel-art character, give it a set of game actions, and export it without flattening your source project.

![Two original native human bodies, each shown front, left, right and back at 3×](docs/images/native/body-forms.png)

**Two new body profiles:** broad/short and slim/tall silhouettes on 32×32 px canvases, four facings each, 17 separate editable raster layers, 17 bones and four chains per view. The 104 frames / 24 clips (idle, walk and gesture) have native replay and actual Godot clip evidence. Phaser also ran both four-direction walk sets in the playable Variation Garden, separately. These bodies are independent artwork, not resized/recolored copies; the earlier 36- and 350-frame source sets remain intact. [Body anatomy, verified scope and remaining motion issues (AZ)](docs/NIGHT-CHARACTER-VARIATIONS.az.md).

| Broad/short — four facings | Slim/tall — four facings |
| --- | --- |
| ![Eight actual stout walk frames across front, left, right and back](docs/images/native/stout-walk-four-way.gif) | ![Eight actual tall walk frames across front, left, right and back](docs/images/native/tall-walk-four-way.gif) |

The side-by-side loops use authored native PNG frames at 3× nearest-neighbor, not generated video. The optional link-basis FK retarget supports compatible differently directed rest links; active IK is refused in that new mode. The standard FK/IK workflow remains available. The front/rear walk and gesture still need artistic refinement. [Actual motion-pack review dialog](docs/images/native/motion-pack-ui.png).

### Start with a template or draw your own

1. Open **Help → Open Character Creator**, or choose **New asset → Build your character**.
2. Choose **Start from a built-in template** for ready-to-edit artwork and clips. The modular four-view library has **24 standard clips** or **37 with Extended actions**. Try a Farmer, Temple Knight, or Orc.
3. Or create **four or eight views** from project assets, PNGs, or blank canvases of the same size. Each view has its own artwork and timeline. You provide the diagonal views; an uploaded flat PNG stays one layer. Use a matching rig template only if your own artwork is already split into layers.
4. Open **Animation** to scrub, play, or edit a clip. For a first hand-drawn loop, duplicate a frame, redraw the second pose, and set the tag and duration in **Frame settings**. Use the same tag across views for directional export. **Animation preview board** plays the views together.
5. Keep a **.spriteforge** copy for further editing. In **Export**, choose a directional sheet or an engine profile for delivery.

### Manual rig and reusable motion packs

- **Canvas rig edit:** drag a joint or IK target, select bones and use the precise pose dialog. Completed drags are undoable; copy/reset selected-frame pose channels, substitute a frame-local cel, or compare and restore base artwork without changing other clips. [Hybrid authoring and verification (AZ)](docs/HUMAN-HYBRID-ANIMATION-PLAN.az.md).
- **Reuse skeleton / append motion pack:** explicitly map artwork layers and select clips; preview before appending to a compatible neutral rig. Existing destination art and clips stay intact. Unbound assets and incompatible topology/facing are refused. Non-collinear link-basis FK is optional; active IK is not supported by that new mode. Review incomplete source cels/equipment/event mappings before applying. [Safe rig reuse (AZ)](docs/SKELETON-REUSE-GUARD.az.md) · [Event contract (AZ)](docs/MOTION-PACK-EVENT-CONTRACT.az.md) · [Retargeting (AZ)](docs/MOTION-RETARGET-PRO.az.md).
- **Runtime & foot-contact verification:** native boot-sole QA checks visual contact separately from joint drift and abstains when pixels are occluded. The Godot editable FK and live-IK projects are isolated pilots; production export remains baked PNG/JSON. [Manual human/animal workflow (AZ)](docs/MANUAL-ANIMATION-WORKFLOW-PRO.az.md) · [Cardinal motion and QA (AZ)](docs/HUMAN-CARDINAL-MOTION-PRO.az.md). No automatic image-to-video or arbitrary rig retargeting.

### Animation gallery

![Four existing editable template variants: orchard keeper, harbor knight, Ashridge runner and lamplight courier](docs/images/native/character-cast.png)

| Mining | Guard | Dodge | Carry |
| --- | --- | --- | --- |
| ![Keeper mining](docs/images/native/mining.gif) | ![Knight raising a guard](docs/images/native/guard.gif) | ![Orc dodging](docs/images/native/dodge.gif) | ![Courier walking with a load](docs/images/native/carry.gif) |

| Native fishing cast | Native tree chop |
| --- | --- |
| ![Actual side-view fishing cast](docs/images/native/fish-cast-native.gif) | ![Actual side-view tree chop](docs/images/native/chop-native.gif) |

These are actual SpriteForge animation frames. GIFs loop for inspection; one-shot clips still export as one-shots. [Watch all 37 extended template clips](docs/ANIMATION-GALLERY.md) in the full Git checkout (movement, combat, tools, farming and interactions). Custom rigs and authored clips remain separate from template availability; clip previews are not full gameplay mechanics.

### Edit motion without repainting every frame

| Work on | Start here |
| --- | --- |
| Poses and foot contact | **Timeline tools**: edit bone poses and IK targets, save and reuse poses, constrain rotations, or lock a planted foot at the intended game speed. |
| Timing and transitions | Edit selected frames together, change preview speed without retiming the export, or preview a transition. **Bone curve editor** previews one FK channel over elapsed time and bakes in-between values; it does not edit the IK solution. |
| Artwork and equipment | Paint on a frame in Animation mode, then use **Timeline tools → Compare frame pixels** to see that cel against the base art in the same pose. A bone-curve re-bake keeps the cel. **Restore base pixels** removes the cel without removing the pose. Swap compatible hair, clothing or props, or recolor just the hair. |
| Soft joins | **Layer mesh** bends one bound raster layer between two bones using nine weights. Compare it with the rigid result before saving. See [mesh setup and limits](docs/LAYER-MESH.md). |
| Game timing and checks | Use **Hitboxes and sockets** and frame events for game hooks. **Animation quality audit** checks technical issues, including a planted-foot test at the speed you specify. Its optional pixel-shift suggestions are for visual review, not an art score. |

### Export for a game or automate with MCP

- **Directional PNG + JSON** stores the source frame, direction, timing, loop and events for each clip. Import the sheet PNG and use **Restore sprite sheet JSON**, or call `character.import_direction_set` on the exported ZIP. Restored views keep playback and metadata but are flattened; save a **.spriteforge** project to retain the source rig and layers. **Parts atlas** keeps resolved visual parts separate and includes an offline preview.
- **Godot 4** has a SpriteFrames loader; **Phaser** and **Unity** have atlas-based profiles. Godot playback was tested; the Unity export was checked as a package, **not run in Unity Editor**.
- **MCP** works on the same projects as the editor. Start with `character.preview_direction_set`, create with `character.create_direction_set` using the returned version, and deliver with `character.export_direction_set`. Use `system.search` / `system.invoke` in compact mode. Preview before making changes.
- **Project → Backup & recovery** saves a full workspace backup; recover a project as a separate copy without overwriting work. See [backup and recovery](docs/WORKSPACE-RECOVERY.md).

A separate [new 32 px human pilot (AZ)](docs/HUMAN-NATURAL-ANATOMY-PRO.az.md) has 36 native drawings across four facings and eight clips, with actual Godot/Phaser playback. It preserves the previous 350 drawings / 60 clips; the new walk still reads briskly in front/rear views and is not accepted as premium art. [Explicit humanoid roles and proportions (AZ)](docs/HUMANOID-BODY-ROLES.az.md).

[Hybrid farmer pilot](docs/HYBRID-ANIMATION-PILOT.md) · [Detailed recipes for rigs, tool actions and layered exports](docs/CHARACTER-ANIMATION-RECIPES.md) · [Game metadata](docs/GAME-METADATA.az.md) · [Visual acceptance checklist](docs/CHARACTER-CREATOR-STANDARD.az.md)

## Tileset Creator & Scene Editor

Build a map of up to 32×32 cells using 32 px painted or imported tiles. For connected terrain, generate or assign the transitions, check compatible seams, then paint on the map. In **Scene Editor**, place props, edit collision footprints, and choose a library character or a test avatar.

### Structural asset variations

![Three original building forms with native clearance: wooden gambrel barn, stone chapel, vaulted workshop](docs/images/native/building-forms.png)

**Building Constructor:** author connected rectangular rooms and open extensions as a footprint, choose from nine roof geometries (including gambrel and barrel axes), per-room roof and façade materials, five window and three door forms. Preview and save a layered non-destructive draft and optionally validate projected doorway clearance against a body size. The illustrated barn, chapel and workshop are original structural studies; door clearance is visible façade geometry, not physical interior traversal. Hidden complete components and construction-stage authoring are still separate work. [Modular buildings (AZ)](docs/NIGHT-MODULAR-BUILDING-VARIATIONS.az.md) · [Doorway clearance and previous fixture preservation (AZ)](docs/NIGHT-BUILDING-CLEARANCE.az.md) · [Earlier footprint pilot (AZ)](docs/ASSET-PRODUCTION-PILOT15.az.md).

<details>
<summary>Building Constructor — actual Chromium review dialog</summary>

![Building Constructor showing roof/window/door choices and visible opening clearance](docs/images/native/building-clearance-ui.png)

Real desktop browser proof; cropped around the scrollable dialog for readability.

</details>

![Four original trees: willow, narrow poplar, storm snag, wind-shaped poplar, enlarged 2×](docs/images/native/tree-forms.png)

**Modular Asset Construction:** compose native multi-source components using explicit compatible sockets and independent editable output layers. The four tree silhouettes use 12 reusable modules and an optional local parent–child opaque-pixel contact guard. The guard checks selected artwork near a declared joint; it does not automatically identify branches, infer anatomy or animate wind. Previous unguarded recipes remain compatible. [Vegetation structure and tests (AZ)](docs/VEGETATION-STRUCTURAL-VARIATIONS.az.md) · [Native spans and modular assembly (AZ)](docs/MODULAR-ASSET-CONSTRUCTION.az.md) · [Earlier grounded art study (AZ)](docs/ASSET-PRODUCTION-PILOT14.az.md).

### Terrain paths, water and playable exports

**Curve Path Studio (separate raster workflow):** create pixel-perfect variable-width branching paths from your own seamless 32 px texture families, save editable ground and transparent path layers, or export PNG/JSON with pinned source textures. Link the transparent path layer into a same-size Scene Editor map above native tiles and below props, then export it separately to Godot or Phaser. It does not replace the native TileMap editor and does not automatically generate collision. [Curve Path Studio (AZ)](docs/CURVE-PATH-STUDIO.az.md) · [Scene layer + manual terrain variants (Pilot11, AZ)](docs/ASSET-PRODUCTION-PILOT11.az.md) · [Quiet distribution, material contact and prop brush (Pilot12, AZ)](docs/ASSET-PRODUCTION-PILOT12.az.md)

**Terrain-linked collision (native tilemap):** optionally select the actual binary terrain class to block and list explicit passable bridge cells, alongside manual blockers. Preview, save, export and linked tile edits share the effective blocker mask; a repaint that would invalidate an occupied spawn is rejected instead of silently changing the saved scene. [Collision workflow and actual engine proof (AZ)](docs/SCENE-TERRAIN-COLLISION.az.md).

**Terrain World graph scenes (separate):** open a reviewed saved Terrain World, select a connected spawn and place static non-colliding props on clear level-zero anchors. The original projected map, paths, elevation, routing and source recipe stay intact. Export Godot graph scenes with optional animated water, or static Phaser graph scenes. This path is not a native TileMap, freely moving custom actor, general physics collision, elevation occlusion or animated-Phaser-water workflow. [Graph-scene workflow and limits (AZ)](docs/TERRAIN-SCENE-BRIDGE-PRO.az.md).

The earlier [Caspian Fish Market scene](docs/images/native/caspian-market.png) exports a native Godot TileMapLayer and an offline Phaser project. The quay, pier, water boundaries and props remain separate from the player. A linked character plays four cardinal views; with a non-looping Dig clip in each view, **E** plays the action and emits its authored events. [Tileset Creator](docs/TILESET-CREATOR.md) · [Scene Editor](docs/SCENE-EDITOR.md) · [Reusable prop brush presets (AZ)](docs/SCENE-PROP-PRESETS.az.md)

![Projected Terrain World: curved river, bridge, lake, elevated ground and connected path](docs/images/native/terrain-world.png)

**Projected Terrain World graph pilot (1×).** Actual source projection preserved; route, bridge and level-zero décor checks are documented separately from native tilemap physics. The six-frame water animation was checked in Godot, while the graph-scene Phaser version is static.

![Winter Hearth with original snowy pines, wood lodge, shed, curved tracks and traveler](docs/images/native/winter-hearth.png)

**Winter Hearth — 0.6 practical pilot (512×384, 1×).** Original native layered sprites, four conifer silhouettes, two buildings, curved paths and a winter traveler. The 12-frame chimney smoke loop and four-direction winter traveler were tested in real Godot and Phaser playback. [Winter evidence and artistic limits (AZ)](docs/WINTER-HEARTH-PILOT-06.az.md).

| Chimney smoke | Shoreline wave study |
| --- | --- |
| ![Actual twelve-frame chimney smoke preview](docs/images/native/winter-smoke.gif) | ![Original native shoreline animation benchmark enlarged 4×](docs/images/native/shoreline-wave.gif) |

The shoreline animation is a separately authored visual study. It should not be confused with the projected Terrain World runtime's six-frame water loop.

## Drawing tools

Draw on the grid with the 1 px Pixel Perfect pencil and mirror axes, review adjacent frames with colored onion skins, or preview a contour or directional shade on a static raster layer before saving a copy. The linked Mining/Dig scene pilot also supports a local, frame-bound stone impact cue. See [Drawing and frame sounds](docs/EDITOR-DRAWING.md) for controls, MCP calls, and export limits.

**Original native drawing:** On a blank static raster layer, draw controlled polygon and compound curve shapes (including holes and tapered open strokes) with a reviewed pixel-exact preview. Alpha-lock and ordered shade-ramp ink support recoloring and shading existing pixels without changing transparency. Use the same tools through the browser, SDK, CLI, REST and MCP; the new `draw-original` MCP prompt guides original artwork instead of a fixed subject preset. [Pilot16 drawing workflow, native studies and limitations (AZ)](docs/ASSET-PRODUCTION-PILOT16.az.md).

**Material brush studio:** Build and save reusable named pixel masks from explicit visible native layers and RGB colors, then stamp your own sparse native texture crops within the activated selection, with deterministic spacing, orientation and contour protection. Edit the original component pixels, not a generated showcase. [Material brush and named masks, real native studies and limits (AZ)](docs/ASSET-PRODUCTION-PILOT17.az.md).

**Editable native contours and portable texture brushes:** Draw a native contour into its own raster layer and revise saved curve handles without replacing unrelated artwork; manually edited contour layers are protected from regeneration. Keep your native material stamp settings pinned to the exact authored crop, and carry the brush to another project as a bounded `.sfbrush.json` file. [Pilot18 real drawing and recipe workflow (AZ)](docs/ASSET-PRODUCTION-PILOT18.az.md).

**Native material relief and palette adaptation:** author a grayscale height guide and review directionally quantized material shading; refine saved material masks with native selection edits; adapt a portable custom brush to an explicitly mapped locked palette. [Pilot19 art direction, validated gameplay scale and honest constraints (AZ)](docs/ASSET-PRODUCTION-PILOT19.az.md).

**Coherent native world art study:** Compare the same playable village before and after role-aware material/color changes, exact-size native props and quiet world-ground accents. The portable scene style profile records 151 actual scene colors and eight material ramps; unlocked by design. [Pilot20 style and actual engine proof (AZ)](docs/ASSET-PRODUCTION-PILOT20.az.md).

Turn a static sprite into a resizable dialog or menu frame with [9-Slice](docs/NINE-SLICE.md). Preview fixed corners at different sizes, then export a Godot scene, Phaser WebGL module, or CSS sample using the original PNG.

## Compare styles before committing an asset

![The same quay bell in Flat, Cartoon, Color Wash, Ink, and Neon, rendered from linked geometry in SpriteForge](docs/images/native/quay-bell-styles.png)

**From a blank canvas:** open **Layer actions → Draw vector shape**, click the corners, close the shape and save the layer. **Link styles from this drawing** keeps the original and creates a linked copy. Change one contour to update five looks. In Scene Editor, select the look for the scene or override a single prop. The preview and exported prop pixels match.

**Generator Lab → Compare** is a separate workflow: it renders built-in recipes in six styles from one seed. Neither feature automatically converts an arbitrary PNG to a new style. [Linked-style workflow](docs/LINKED-STYLE-FAMILIES.az.md) · [Local generator pilot](docs/LOCAL-STYLE-PILOT.md)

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

For a separate Node.js project, run `npm pack` in the SpriteForge source directory. In the consuming project, run `npm install /path/to/generated-spriteforge.tgz`, replacing the path with the generated archive. Use `npx spriteforge serve` to launch the installed editor. The same import works from the source directory. The npm tarball is a lean runtime package (editor, CLI, MCP, SDK, documentation text, curated README visuals and bundled Woodland artwork); the full Git checkout retains visual examples and reproducible QA evidence. The source ZIP remains a separately scoped source preview, not the same installed-package artifact. It excludes bulky editable research archives and other proof files. Links to source-only evidence under `sample/` require the full Git checkout. [Runtime package checks](docs/RUNTIME-PACKAGE.md).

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

Add `"--lean"` after `"--compact"` for a smaller MCP response. It keeps asset IDs, version, QA and downloadable export data, while summarizing large character descriptors and leaving the inline preview image available. Check `structuredContent.detailOmitted` for details the profile did not include. Use `asset.inspect` for an existing asset's full editable metadata, instead of repeating the write. A client can request the normal response for a specific call by setting `_meta: {"spriteforge/responseProfile":"full"}` in that MCP call's parameters, alongside `name` and `arguments`, not inside the tool arguments. CLI, REST and SDK behavior do not change.

**Optional local Python analysis:** the Node.js runtime does not require Python. Enable the OpenCV/NumPy plugin explicitly for read-only contour, component, shared-grid, palette stability, temporal motion/contact and aligned terrain-raster diagnostics. See [setup and limits (AZ)](docs/PYTHON-ANALYSIS.az.md) and [verified nightly results (AZ)](docs/PYTHON-NIGHTLY-PRO.az.md). Research material models are not enabled by default or shipped as runtime tools.

1. Read `workspace.brief` and `style.get` to establish project context.
2. Discover operations with `system.search` and inspect arguments with `system.describe`.
3. Use `generator.preview` to inspect images or `workflow.preview` to dry-run a sequence. Batch previews list technical QA for tracked outputs; set `importantAliases` if intermediate sketches are intentionally incomplete.
4. Inspect the image separately from technical QA. For a reviewed batch, send the same steps, the preview's `reviewToken` and `expectedVersion` to `workflow.batch`. If the plan or project revision changed, preview again. The token binds the plan and revision; it is not an approval or authentication credential.
5. Use the committed asset IDs, not temporary preview IDs, when exporting with `export.asset` or an engine profile.

[Reviewed batch workflow and example](docs/WORKFLOW-REVIEW.md)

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

This source is a **local 0.6.0-rc.1 release candidate**, not a published release, npm registry package, or desktop installer. Its exact package version is recorded in `package.json`; a green local check does not authorize publication. The exact Linux RC suite passed 1,008/1,008, with optional Python and tileset route checks enabled; [final acceptance and remaining gates (AZ)](docs/RELEASE-0.6.0-RC.1.az.md). [0.5.0 preview notes](docs/RELEASE-0.5.0.md) · [Latest published source preview: 0.4.0](docs/RELEASE-0.4.0.md) · [Support matrix and roadmap](docs/ROADMAP.md)

In a complete Git checkout, run `npm test` for engine, renderer, and transport tests with their tracked fixtures. In a curated source-preview extraction, use `npm run test:source` for its supported representative fixture suite instead. GitHub Actions is configured for Windows, macOS, and Linux with Node.js 24, plus a Chromium editor check on Linux. See [Contributing](CONTRIBUTING.md) for browser tests and packaging.

Latest integrated structural variation baseline (2026-12-26, runtime code tree `6ce452f2`): **1,023/1,023** automated Node tests passed, with optional Python and Tileset transport enabled; zero failures, skips or cancellations. The later evidence-only `4000f257` also verified both authored body profiles as the controlled actor in separate actual Godot/Phaser scene runs. These checks are not added to the test count. [Structural variation report (AZ)](docs/NIGHT-VARIATION-REPORT.az.md). The earlier **1,008/1,008** release candidate remains separately frozen. The [final readiness audit (AZ)](docs/RELEASE-06-FINAL-READINESS.az.md) keeps package installation, scripted browser workflows, tool inventory, user acceptance and engine/runtime scope separate. Independent real-user first use, fresh Windows/macOS candidate testing and new remote CI have not been verified. No live-provider or learned-model generalization is claimed.

## License

SpriteForge code and documentation are available under the [MIT License](LICENSE). Third-party dependencies and explicitly attributed external sample artwork retain their own licenses; the MIT license does not relicense them. Research samples and model data are not npm runtime contents. See the [sample artwork notes](sample/PROMPTS.md) for the origin of the bundled demo images.
