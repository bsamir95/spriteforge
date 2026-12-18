# Roadmap and current scope

See the [tool-by-tool quality audit and acceptance checks](QUALITY-AUDIT.az.md).
For character work, start with the [creator acceptance standard](CHARACTER-CREATOR-STANDARD.az.md).
See the [Character / Animation Studio implementation status](ANIMATION-STUDIO-STATUS.az.md) for scope and remaining verification.

Spriteforge covers local procedural generation, layered drawing, frame animation, autotiling, asset review, and a shared tool registry.

## Adoption priorities

Start with independent 2D game developers, small teams, and game jam participants who need editable sprites, animation, and tilemaps. The first complete workflow should take a developer from an editable asset to a working Godot scene. The six existing styles offer useful variety. Pixel art and cartoon are the initial focus for cohesive kits with a shared palette, scale, and perspective.

| Order | What to build | How to verify it |
| --- | --- | --- |
| 1. First usable export | A short guided workflow with a fully editable sample generated inside Spriteforge. Use the forest traveler and river clearing to show layers, animation, sprite-sheet export, and an engine preview. | First-time users make an edit and play the exported animation in a supplied Godot project. Verify sprite size, frame order, timing, transparency, and anchor in the engine. |
| 2. File portability | Import PNG sheets with frame metadata. Add a portable project file and restore flow that preserves editable layers, timelines, tiles, and references. Test representative Aseprite files and document supported fields before promising broader compatibility. | Save, close, reopen, and restore a project on a clean installation. Compare its layers, animation timing, and rendered frames before and after. |
| 3. Daily asset work | Improve frame range selection, clip preview, and reuse of drawings across frames. Extend the traveler template with visually distinct idle, walk, and run cycles. Build pixel-art and cartoon kits with shared proportions, palette, and perspective. | Edit and re-export a character and a kit. Check that poses, feet, palette, and timing remain consistent. |
| 4. Playable maps and batch updates | Add editable props and collision layers, structured Tiled export, and a runnable map example. Validate the existing Phaser bundle in Phaser. Add named export presets and repeatable batch exports through the shared tools. | Open the exported map in Tiled, place a player in the example, and walk around obstacles. Change one source asset and rebuild the pack with the same names and settings. |

## Measure adoption

The 80% goal is a target for the initial audience. Start with 15–20 developers recruited from outside the project. Ask each person to complete equivalent tasks in Spriteforge and in their usual workflow. Vary the order and record successful exports, time to first successful export, and the points where participants need help.

An initial usability target is at least 80% of participants completing the guided edit-to-engine task without facilitator help, with a median of 10 minutes or less. Track continued use separately by asking whether participants used Spriteforge for an asset in their own project within 30 days. Count everyone who started the pilot in that adoption measure. Repeat with a broader group before drawing conclusions about wider adoption.

## Original product brief

This list tracks the major parts of the original brief that still need work.

| Priority | Work remaining | What completion looks like |
| --- | --- | --- |
| Next | Generator breadth and art direction | More character, item, interface, agriculture and interior generators. Independently configurable camera angles, silhouettes and style constraints. |
| Next | Interoperability | Validate the Phaser loader in its actual runtime; keep the Godot playback regressions passing. Add reliable round-trip import and export for common layered and tile formats. |
| Next | Accessibility and localization | Exercise the full editor under EN, AZ and RU, including narrow layouts, keyboard-only use, and complete translation of runtime diagnostics and MCP tool descriptions. |
| Next | Live provider integration | Exercise adapters with configured endpoints, example workflows and representative real responses. Add integration fixtures for errors, queued work and cancellation. |
| Later | Drawing and animation | Richer vector editing, adjustment and clipping layers, raster transforms, and optional freeform mesh deformation beyond the existing two-bone grid. |
| Later | Environments and output | Wang and dual-grid authoring, larger scenes, plus WebP and video export. |
| Later | Automation | Granular permission profiles, cost and time budgets, asynchronous queues, visual evaluation, and multi-agent orchestration. |
| Later | Distribution and scaling | Native desktop installers, signed releases, and performance work on large projects and long timelines. |
| Later | Workspace and portability | Dockable panels, simultaneous views of one asset, and full testing with touch devices and additional browser engines. |

The Studio ships as a local browser application. The source ZIP and local npm package can be built with the [release steps](../CONTRIBUTING.md#prepare-a-release). Platform checks are configured in GitHub Actions. Verify their results for the commit you distribute. SVG export preserves supported vector paths and embeds raster layers where needed. The quality tools check technical properties. The in-app review step is for visual judgment.
