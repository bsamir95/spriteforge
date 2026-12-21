# Roadmap and current scope

SpriteForge is a local 2D asset studio. The next milestone is a reliable edit-to-engine workflow, not a bigger list of tools. Use the [quality audit](QUALITY-AUDIT.az.md) for feature-specific checks and the [first-use scorecard](TERRAIN-FIRST-USE.az.md) for usability evidence.

## What exists today

| Area | Supported workflow | Current boundary |
| --- | --- | --- |
| Asset generation and editing | Seeded procedural assets, layers, PNG/SVG, reusable assets and packs. Kit Edit applies a shared recipe to 1–12 assets with a preview and whole-kit Undo. | Built-in recipes are not an arbitrary prompt-to-image generator. |
| Reference Studio | Local PNG/JPEG preparation, manual selection and color filtering, protected regions, reviewed material-tone edits, editable copies, and PNG + JSON export. | Assisted part selection is experimental; shared inks can force it to abstain. No automatic material recognition, camera conversion, or recovery of original layers from a flattened image. |
| Project style profiles | Portable profiles; opt-in material ramps, light/contour effects, and Item Kit camera/pixel scale. | Only supported fields drive each named tool; no blanket enforcement or reprojection of arbitrary raster art. |
| Character & animation | Layered template/custom views, timeline, rigs, clips, sockets and game exports. | Godot playback has been tested. Unity package checks are not Unity Editor playback. |
| Linked styles | Draw closed vector contours, link five looks, choose a scene look or per-object override, then export matching prop images. | Raster PNGs do not automatically gain linked geometry. The vector drawing tool draws straight segments. |
| Tileset Creator | 32 px terrain, Edge16 and Blob47, custom two-texture generation, authored atlas PNG, map brush, Tiled/Godot exports. | 32×32 map cells; custom authoring is Blob47. No full 256/Wang authoring, animated water, arbitrary external Tiled/Wang import, or multi-material brush. |
| Scene Editor | Place props, set blockers/prop collision and a player start, save a scene, export a native Godot TileMapLayer or standalone Phaser project. | Up to 32 placed props. Collision is manual; no navigation-layer authoring here. Editing a Godot or Tiled export does not sync back to SpriteForge. |
| Portability | Editable project files, backups, reusable assets/packs, and round-trip of SpriteForge's own supported tileset ZIPs. | This does not imply general external source or engine round-trip compatibility. |

## Next, in order

1. **Keep the supported workflows stable.** Run the native browser suites and engine checks against the exact candidate. Native Tiled raster and re-save parity, a real Terrain Brush road extension, and the Windows Phaser runtime and cleanup have passed on the candidate. Recheck them for future changes to these routes. Keep tests that exercise real engine exports separate from the default headless test count.
2. **Run a real first-use terrain trial.** Give a newcomer two texture PNGs and a decoration PNG. Have them create a terrain, place a prop and collision, export to Godot, play the scene and extend the path in 10–15 minutes. Record the first place they get stuck, fix that, and repeat with a different newcomer. Scripted browser runs do not count. Repeat with a separate first-time creator who brings their own character art; check that starting a draft, keeping the editable project, and exporting gameplay files are clearly distinct.
3. **Measure daily workflow friction and MCP response sizes.** Scene updates and saving a separate copy now have distinct controls and tests for reopen and Undo. Prioritize fewer unnecessary calls, scoped metadata and focused previews before adding more tools. Compare bytes and calls for the same finished result, and keep technical QA, engine acceptance and human visual approval separate.
4. **Keep source distribution in sync.** 0.4.0 is the last published source preview. The 0.5.0 development branch does not yet replace that download. Verify a candidate ZIP against its exact source before tagging or publishing. Follow the [release checklist](../CONTRIBUTING.md#prepare-a-release).

## Deferred until users need them

Larger scenes, custom tile sizes, full Wang/256 authoring, animated water, advanced terrain collision/navigation, and external-editor round-trips. Treat them as separate design decisions rather than extending the current MVP quietly. Live providers, desktop installers, and broader generator catalogs are also not release gates for the current local workflows.
