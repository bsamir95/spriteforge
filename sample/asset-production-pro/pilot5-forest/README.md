# Alder Grove — native prop brush proof

This is a placement workflow study, not new tree art or a terrain quality benchmark. Existing original 64×80 alder variants, 40×40 dwarf juniper, 32px game world, locked-style palette and native pixel density are preserved. The previously saved variant-families project is imported independently, original assets and source project bytes remain unchanged.

Three deliberate brush paths on either bank of a winding grid dirt trail use `scene.prop_brush.preview` (core milestone fe3366a): 8 northern trees, 6 southern trees, 6 low verge shrubs. All 20 requested new props placed successfully, plus one fixed broadleaf exemplar. Three authored alder varieties occur 5/4/5 times. Seeded placement is exact deterministic replay; another seed generates different positions. Native source/geometry untouched. All foot collision rectangles are inside grass-only cells, pairwise disjoint, with a connected 40-cell path and clear spawn. Negative brushes over path/spawn place zero. Preview is read-only; final scene save is one revision; Undo/Redo, independent reopen, source preservation and exact PNG checks pass.

First brush settings (24 new props) were visually too row-like and crowded at the southern edge. Bounded change to radius/spacing/requested counts, same paths and seeds, reduced it to 20 and improved offsets and breathing room; independent visual QA retained V2. Not a controlled anti-repetition benchmark: counts differ, no claim of automatic professional composition. Canopy overhang/occlusion is deliberately independent from foot collider validity; one shrub partially behind a tree remains readable as depth. The current terrain still has square-grid path steps; no claim this fixture improves autotile art.

Reproduce after prop brush core is integrated:
`node scripts/fixtures/asset-production/forest-grove-brush.js sample/asset-production-pro/pilot5-forest`.

- `forest-before.png`: fixed exemplar only; `forest-after-native.png`: final actual native render.
- `forest-first-brush.png`: alternative pre-refinement actual brush result.
- `forest-comparison.png`: side-by-side before and after, no scaling.
- `forest-plan.json`: exact brush parameters, seeds, metrics, and scene props.
- `forest-grove.spriteforge`: editable project including both pre-brush and final scenes.
