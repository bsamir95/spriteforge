# Caravan courtyard terrain — pilot 7

Two original native 32×32 base tiles were authored through SpriteForge's editable layer and `draw.pixel_runs` SDK operations. The 26-color project palette is locked; actual sand/flagstone textures use 3 colors. The source backgrounds are fully opaque, native 1px/world scale 1. Both opposite border pairs are identical by construction, not repaired after rendering. Periodic coordinates wrap at index 31 so the first and last pixel samples match the base-tile atlas contract.

- Sun-baked sand: three layers — flat warm ground, subdued wind ripples, sparse grit.
- Worn sandstone flagstones: four layers — recessed mortar, 4 broad uneven slab faces, directional bevels, wear chips. Narrow shadows remain around slabs; broad mortar cavities were lightly softened.

The 20×15, 640×480 map is a proof of custom authored ground/transition rendering; it is **not** the integrated caravan scene. Existing Blob47 generation produced all 47 roles and 6 optional variants; all 416 seam checks passed, 18 distinct tile IDs were used. Same inputs give exact map PNG and plan; source editable archives, tileset ZIP and full project reopened byte-exact in SDK. No engine modification, imported third-party art, or external PNG source was used.

Visual limits remain. The restrained sand is a supportive background, although its repeated 32px ripple is still visible over a bare expansive map. Larger worn slabs improve readability compared to the initial pebble-like geometry; their repetition and clipped transition boundaries can still be visible on large open areas. The current custom-base pipeline has only one background tile, and its foreground variants do not synthesize unlimited slab layouts. This is a new reusable native material proof, not an assertion of premium-quality terrain or automatic style generation. The integrated map will add actual props and evaluate the combined scale and palette.

Reproduce: `node scripts/fixtures/asset-production/desert-terrain.js output/pilot7-terrain`.
