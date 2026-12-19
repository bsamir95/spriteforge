# Local style pilot: source and visual review

## What generated each visible asset?

| Surface | Origin | How to check |
| --- | --- | --- |
| Woodland Tales detailed starter cottage and woodland set | AI-generated originals, imported as demo artwork. They are not current procedural outputs. | `sample/cottage.png`, `sample/woodland.png`, `sample/PROMPTS.md`; asset Properties identifies the demo. |
| Generator Lab → Create → Compare (cottage, oak, potion) | New procedural renders. Same input recipe, seed, profile and size; the style is changed for each run. | `generator.compare` in the empty test project; asset Properties identifies a saved procedural illustration. |
| README Style Atlas art cells | Procedural contact sheet; the labels and backgrounds are presentation. | Run `node scripts/showcase.js` for `output/release/Styles.png`. The local fonts can change header pixels. |
| Uploaded illustration | Imported artwork, not automatically part of either route. | Check asset Properties. The Compare button is not an arbitrary PNG restyler. |

## Reproduce

```sh
node scripts/check-local-style-pilot.js
SPRITEFORGE_STYLE_BASELINE=output/style-pilot/style-pilot-report.json node scripts/check-style-compare-browser.js
```

The browser script supports `SPRITEFORGE_BROWSER_PATH` and restricts browser requests to the local test server. The core script creates a throwaway empty project, clears optional external-image provider variables and disables fetch in SDK, CLI and MCP test processes. No source images are taken from the bundled demo. It writes 18 128×128 originals and 18 native-size renders to `output/style-pilot/raw`. The two labeled boards use the same neutral background for all styles. Native: cottage and oak 64×64, potion 32×32; the native board shows them at 2× nearest-neighbor for readability.

Recipe: seed 221; summer, left lighting, day, shadow on, detail 1, same project profile. All six hashes differ within each subject. Across SDK, CLI and MCP the matching 128×128 comparison sheets matched every RGBA pixel; the Chromium test also checks exact SDK recipes and PNG bytes for a chosen asset. Preview and download do not alter the project. Generate creates only the chosen asset and its layers remain editable. These are technical checks, not a human visual approval.

## Observations and next three decisions

1. **Fix the source ambiguity first.** Imported AI demo and procedural assets used similar subject names. Properties now distinguishes them; the README makes the boundary explicit. Stored source/provenance and asset images did not change.
2. **Prioritize the small potion and cottage for Flat vs Cartoon.** At 128px the potion has 94.1% opaque silhouette overlap; 33.6% of pixels inside the silhouette union change. At 32px the difference reads mainly as a heavier contour, not a clearly different rendering of glass. On the cottage, Cartoon adds material/roof detail but preserves almost the same silhouette, which is intentional. The tree is already a stronger Flat/Cartoon example; keep it as a regression check.
3. **Restore watercolor material at 32–64px, without global blur.** It reads as a wash on the 128px tree but becomes a softened Cartoon on the small potion and cottage. Work on intentional color pools and readable glass/roof boundaries; don't create another style label or use a single texture/blur filter as the fix. Ink and Neon are easier to identify in this sample. Do not call every style production-ready, replace the published gallery, or change the renderer until before/after and multi-seed human review confirm the gain.

Overlap is measured at alpha ≥128 on the same canvas, and the pixel-difference rate counts exact RGBA changes only inside the union. High overlap is expected for a shared recipe. Neither measure says whether a style looks distinct or attractive.
