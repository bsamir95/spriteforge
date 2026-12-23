# Quiet material extensions · stone, gravel, sand, soil

Eight original, editable native 32×32 material tiles: two intentionally
different forms of each of four materials. Existing quiet meadow and track
assets are untouched. These tiles are drawn with the actual SpriteForge
SDK `draw.pixel_runs`; all original native runs and editable layers are
reproducible from the source fixture. No external bitmap or image generation.

- Stone: gray-green worn rock with broad irregular elongated planes and
  a sparse fracture, not a rectangular paving grid.
- Gravel: warm neutral compact aggregate with 1–2 small embedded clusters.
- Sand: pale sand with short interrupted wind creases and quiet open areas.
- Soil: warmer compact loam with restrained subdued surface planes/clod marks.
- Four separate material colors allow readability at native scale without
  strong outlines between adjacent marks. Only the interiors vary; the
  entire outer two-pixel band is exactly the modal base color.
- Initial art was iterated once: isolated round patches were replaced by
  elongated irregular planes and quieter alternate grit marks. Residual
  tile-phase repetition remains, especially in very large open expanses.

## Measured native tile characteristics

RGB Euclidean distance from modal base <=15 defines a near-base/quiet pixel,
>25 a high-detail pixel. Neighbor edge figures measure 4-connected RGB
distances >25. These are concrete texture metrics, not art-quality scores.

| Pair | Pixels different between forms | Quiet native pixel fraction | High-detail |
|---|---:|---:|---:|
| stone | 239/1024 | 92.77–94.04% | ≤2.15% |
| gravel | 112/1024 | 95.51–96.48% | ≤1.08% |
| sand | 94/1024 | 99.71–99.80% | ≤0.30% |
| soil | 166/1024 | 95.90–96.09% | ≤0.30% |

Neighbor high-contrast edges are <=2.58% on all eight tiles.
All eight are fully opaque, palette-exact; each archive restores byte-exact
into an independent project and all eight reopen byte-exact in the portable
project. No original project or prior art is modified.

## Actual native map tests

`stone-gravel` and `soil-sand` are rendered independently through the real
Blob47 organic boundary tools on a 32×32-cell map (1024×1024 native pixels).
All 400 checked joins per material pair pass with zero seams. Same-material
cardinal adjacent tile pair near-repetition <=30 changed RGBA pixels in
pure material interiors (each tile's in-bounds 3×3 neighborhood all one class):

- Background: 1085/1085 primary-only → 298/1085 with authored alternatives.
- Foreground: 90/92 primary-only → 27/92 with authored alternatives.

Both pairs use the same deterministic layout and variant count; these
identical counts do not mean identical physical appearances. Full route
comparison also uses the exact Pilot10 continuous path geometry (640×448)
without varying control points or mask. Two native material appearances
on each comparison: primary-only left, both authored forms right.
Path alpha is byte-identical on each pair (comparison of actual exported
path.png). This proof is about quiet material reuse, not new geometry.

```sh
node scripts/fixtures/asset-production/quiet-material-extensions.js output/quiet-extension
```

The native proof JSON includes palette, all drawing runs, every PNG hash,
per-tile quiet/contrast metrics, pairwise differences, map repeat counts and
validation. The full project is separately supplied for editing and reuse.

Design references for readable forms and subdued ground (not copied pixels):
[Kenmi Cute Fantasy RPG](https://kenmi-art.itch.io/cute-fantasy-rpg),
[Fields of Mistria official press kit](https://www.fieldsofmistria.com/presskit),
[Stardew Valley official media](https://www.stardewvalley.net/media/);
cozy world readability, clear ground/material identity, and related scales.
