# Hawthorn village: reusable native building components (Pilot 13)

Thirteen independent original modular 128×112 native raster assets. Native placement is 1:1, 32 px logical terrain scale, warm muted palette and upper-left light. Each source component has an editable archive and a named layer, not an extracted/generated external image. Three real original building silhouettes (cottage gable, barn gambrel, shop hipped). The cottage and shop reuse the plaster wall shell; all reuse contact shade, and independent doors/window/roof/trim are composable. No claims of arbitrary proportion changes with this first family.

- Native pivot [64,100]. Reviewed building collision rectangle x20/y66, 92×28; split as needed into engine footprint rectangles.
- Door ground thresholds in manifest: cottage/barn [58,94], shop [66,94].
- `building-modules.spriteforge`: source-only project with the exact reusable IDs and native modules.
- `building-modules-with-compositions.spriteforge`: source project plus three actual modular assemblies.
- `module-proof.json`: original module IDs, native SDK strokes and complete recipes, exact PNG hashes, assembly validation, editable archive restore and metadata.
- `composition-0/1/2.sfasset.zip`: independent editable assembled outputs. Render exact after standalone restore, save/Undo/Redo and portable reopen. Native preview equals independently blitted source layers, not a flattened hand-painted preset.

Native SDK fixture `node scripts/fixtures/asset-production/modular-village-components.js output/pilot13-modular-village`. User-authored part assembly works at 1×; export PNG and editable artifacts, no scaling or automatic collision inference. The scene proof uses explicit footprint partitioning and paths. Independent visual QA of native and 3× sheets: 8.4/10 for this family, up from initial 8.1 after fixing shop door/awning overlap, barn gable seam and excess contact shade. Artistic limitations: first family fixed wall footprint and upright front profile; variable compounds need independent geometry.

References for art direction (no copied pixels): Stardew Valley official media, Kenmi Cute Fantasy RPG village overhaul, Seliel the Shaper Iconic Homestead.
