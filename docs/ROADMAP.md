# Roadmap and current scope

Spriteforge covers local procedural generation, layered drawing, frame animation, autotiling, asset review, and a shared tool registry. This list tracks the major parts of the original product brief that still need work.

| Priority | Work remaining | What completion looks like |
| --- | --- | --- |
| Next | Generator breadth and art direction | More character, item, interface, agriculture and interior generators. Independently configurable camera angles, silhouettes and style constraints. |
| Next | Interoperability | Validate Phaser and Godot loaders in their actual runtimes. Add reliable round-trip import and export for common layered and tile formats. |
| Next | Accessibility and localization | Exercise the full editor under EN, AZ and RU, including narrow layouts, keyboard-only use, and complete translation of runtime diagnostics and MCP tool descriptions. |
| Next | Live provider integration | Exercise adapters with configured endpoints, example workflows and representative real responses. Add integration fixtures for errors, queued work and cancellation. |
| Later | Drawing and animation | Richer vector editing, adjustment and clipping layers, raster transforms, skeletal animation and mesh deformation. |
| Later | Environments and output | Wang and dual-grid authoring, larger scenes, plus WebP and video export. |
| Later | Automation | Granular permission profiles, cost and time budgets, asynchronous queues, visual evaluation, and multi-agent orchestration. |
| Later | Distribution and scaling | Native desktop installers, signed releases, and performance work on large projects and long timelines. |
| Later | Workspace and portability | Dockable panels, simultaneous views of one asset, and full testing with touch devices and additional browser engines. |

The Studio ships as a local browser application. The source ZIP and local npm package can be built with the [release steps](../CONTRIBUTING.md#prepare-a-release). Platform checks are configured in GitHub Actions. Verify their results for the commit you distribute. SVG export preserves supported vector paths and embeds raster layers where needed. The quality tools check technical properties. The in-app review step is for visual judgment.
