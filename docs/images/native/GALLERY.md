# Native README gallery provenance

These are small documentation copies of existing verified original SpriteForge outputs, not newly synthesized or third-party art. Source assets, uncompressed/native proof rasters, editable projects, and test records remain unchanged in the full Git checkout. Paths below beginning with sample/ refer to that complete checkout; the installed package and curated source preview contain these compact gallery images, not the complete proof archive.

## Current structural-variation checkpoint

| Gallery file | Source, relative to the repository | Presentation |
| --- | --- | --- |
| variation-garden.png | sample/night-variation-integration/proof/scene-native.png | Native 768×544, exact RGBA |
| variation-runtime.png | sample/night-variation-integration/proof/phaser-live.png | Actual browser runtime screenshot |
| building-forms.png | sample/night-building-clearance/board-1x.png | Original native three-building board, exact RGBA |
| building-clearance-ui.png | sample/night-building-clearance/preview-1440.png | Actual Chromium screenshot cropped to (305,55)-(1136,906), no retouching |
| tree-forms.png | sample/night-vegetation-variations/board-native.png | Same exact board enlarged 2× nearest-neighbor |
| body-forms.png | sample/night-character-variations/proof/neutral-1x.png | Same exact four-view/two-body board enlarged 3× nearest-neighbor |
| stout-walk-four-way.gif | sample/night-character-variations/proof/stout-{down,left,right,up}-walk-{0..7}.png | Explicit front/left/right/back order; 32 original frames, eight display frames, 3× nearest-neighbor |
| tall-walk-four-way.gif | sample/night-character-variations/proof/tall-{down,left,right,up}-walk-{0..7}.png | Same assembly, independently authored slim/tall body |
| motion-pack-ui.png | sample/night-character-variations/proof/ui/preview-1440.png | Actual motion-pack dialog screenshot |

The two GIF boards show each direction concurrently; their cell positions are constant. Each native RGBA frame is composited onto a neutral backdrop, then enlarged 3× with nearest-neighbor only. A fixed palette containing all displayed colors is used (no quantization loss or dithering). The decoded RGB of all eight GIF frames per body equals its source-derived board exactly. The authored duration per stout drawing is 105 ms: GIF delays alternate 100 and 110 ms to represent exactly 840 ms per loop within GIF centisecond timing. The tall loop uses eight 100 ms frames. These are inspection loops, not new clips or new artwork.

[Integrated structural variation report (AZ)](../../NIGHT-VARIATION-REPORT.az.md) · [Character scope (AZ)](../../NIGHT-CHARACTER-VARIATIONS.az.md) · [Building clearance (AZ)](../../NIGHT-BUILDING-CLEARANCE.az.md) · [Vegetation structure (AZ)](../../VEGETATION-STRUCTURAL-VARIATIONS.az.md)

## Earlier verified pilot excerpts

| Gallery file | Source, relative to the repository | Presentation |
| --- | --- | --- |
| terrain-world.png | sample/terrain-scene-bridge-pro/scene-native.png | Exact native 640×520 projected scene |
| reference-material-parts.png | sample/reference-06-workflow/heldout-materials/apothecary-shelf-{source,reviewed-part-0,reviewed-part-1}.png | Source, wood and glass masks; exact native art on a neutral board enlarged 3× |
| winter-smoke.gif | sample/release-06-winter-pilot/proof/smoke-preview.gif | Original 12-frame proof GIF, byte-identical copy |
| shoreline-wave.gif | sample/blank-asset-benchmark/environment/shoreline-wave/preview-4x.gif | Original shoreline-wave study, byte-identical copy |
| fish-cast-native.gif | sample/character-native-interaction-pro/fish-right/fish-4x.gif | Original authored fishing-cast proof, byte-identical copy |
| chop-native.gif | sample/character-native-interaction-pro/chop-right/chop-4x.gif | Original authored chopping proof, byte-identical copy |

[Terrain graph scope (AZ)](../../TERRAIN-SCENE-BRIDGE-PRO.az.md) · [Reference workflow (AZ)](../../REFERENCE-06-WORKFLOW-PRO.az.md) · [Winter pilot (AZ)](../../WINTER-HEARTH-PILOT-06.az.md) · [Existing extended template gallery](../../ANIMATION-GALLERY.md) (its larger media is a full Git checkout feature)

The prior 11 PNG documentation images were losslessly re-encoded; file-level PNG hashes may differ, but decoded RGBA and dimensions are unchanged. All previous gallery GIFs and the original source proof files remain byte-identical. New gallery files and the old optimized copies are intentionally packaged by the existing docs/images/native PNG/GIF allowlist; no research archives are added to the runtime package.

The images demonstrate specific authored workflows and verified pilot scope. Technical correctness and illustrative images do not establish premium art quality, autonomous recognition, automatic building interiors, unrelated rig retargeting, dynamic lighting, or live-provider verification.
