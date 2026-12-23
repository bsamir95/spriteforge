# Ashcroft mature farmstead — native cap/span architecture (Pilot 14)

A new original farmstead family; the prior Hawthorn six building originals are unchanged. This addresses the user's concern that the previous heavy gables, large doors and uniform bold contours looked toy-like. The design uses a shallower hipped roof and quieter narrow shingle courses, taller ground-level wall, narrow neutral contact shade, real 3/4 side projection and smaller human-scale door. A functional entrance lintel/stone step and raised window recesses were added after independent visual QA. The muted palette is designed around the existing quiet grass and 32 px gameplay scale.

## Native parts / structure

13 editable registered components: shadow/wall/roof left cap, 32 px repeat span, right cap (9), oak door, recessed window, entrance shelter and chimney (4). Both variants are **actual** `modular_span.preview/apply` outputs, not assembled from externally generated assets or resized. All parts drawn via the native SpriteForge SDK `draw.stroke` using integer polygons/lines. Each continuous track validates 128 native RGBA edge pixels × 3 adjacent edge pair types, 1152 total comparisons, zero mismatches. Explicit registered left/right socket points and compatible roles; 2 or 3 spans, actual door/window/chimney overlay positions.

- Ashcroft farmstead: 144×128, pivot [72,118], entry [68,115], 2 native spans. Collision rect x8/y78/w130/h36.
- Ashcroft long farmhouse: 176×128, pivot [88,118], entry [81,115], 3 native spans. Collision rect x8/y78/w162/h36.
- All parts native pixelScale=1 and 32 logical map scale. Manual collision rectangles partitioned in JSON into ≤64 px footprints; no inferred interior traversal.

`farmstead-proof.json` contains recipes, actual registered source IDs, native strokes, measured seam validation, per-building exact rendered hashes, explicit pivots/thresholds/footprints. `farmstead-modules.spriteforge` is the source-only registered native project; `farmstead-modules-and-variants.spriteforge` includes actual assembled layered variants. `farmstead-0/1.sfasset.zip` standalone editable building archives restore pixel-identical. Independent blit equals actual SDK preview, one apply revision, Undo/Redo, standalone editable restore and portable reopen verified; source art hashes unchanged.

## Reproduce

```sh
node scripts/fixtures/asset-production/mature-farmstead.js output/pilot14-mature-buildings
```

The isolated 1× and 3× hero art was independently reviewed at each stage: late candidate 7.9/10 (earlier 7.2–7.6 against a stricter mature-art target). It is more mature than before but still rectilinear/plain and not asserted as commercial or user-approved. The sibling demonstrates genuine width changes, not a different architecture or automatic door placement. The user may compose other structures from these native modules; additional architectural families remain separate design work.

Visual principles only: Stardew Valley, Seliel the Shaper / Iconic Homestead, SLYNYRD orthographic pixel-art guidance. No third-party asset pixels.
