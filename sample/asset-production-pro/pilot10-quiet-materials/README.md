# Quiet meadow and loam track

Six new original native 32×32 materials for the quieter look requested after
Pilot 9: three meadow versions and three soft loam track versions. Existing
Moss Ridge tiles stay unchanged. This is an original art workflow through the
actual SpriteForge SDK `draw.pixel_runs` action and editable layers, not external
bitmap import or image generation.

- Common muted Moss Ridge palette subset (13 colors).
- Fully opaque; exactly equal outer two-pixel band within each family.
- Grass: 1–2 asymmetrical tiny tuft clusters plus broad near-base shade patches.
- Track: 1–2 embedded stone faces and occasional short wear accents; no paving grid.
- Distinct native variants, 142–270 changed pixels for meadow pairs and
  134–209 for track pairs. All six archives restore into independent projects
  byte-exact, and the portable project reopens byte-exact.
- `quiet-route-comparison.png`: real same-grid 640×448 organic tilemap renderer;
  older material family left, quiet family right. Both seam checks pass.
- The fraction of grass pixels differing from the main grass color fell
  from 29.58% to 10.62%; path from 37.05% to 15.35% on this single actual map.
  These proportions describe native texture coverage, not artistic scores.
- Common material patch rhythm remains perceptible over large fields;
  the goal is quieter texture and more legible props rather than absolute
  elimination of repetition. The macro legacy tile route remains stepped.
  Continuous route geometry is a separate pipeline and must be tested independently.

```sh
node scripts/fixtures/asset-production/quiet-meadow-track.js output/quiet-materials
node scripts/fixtures/asset-production/quiet-meadow-track-polish.js output/quiet-materials
```

The bounded second pass leaves meadow A/B and track A pixels and archives unchanged;
meadow C uses open elongated tone planes (150→57 accents), track B moves the
dominant stone to the lower half (179→82 accents), track C keeps one tiny
embedded chip only (130→55 accents). See quiet-material-refinement-comparison.png
(left first quiet family, right final). All edges and archive restores remain exact.

Optional third argument: JSON file with `grid` (exactly 20×14 binary strings)
to reproduce an authored shared comparison route instead of the default.
`quiet-material-proof.json` records exact hashes, native run operations,
palette, per-tile non-base pixel counts, pairwise differences, actual map
settings and validation.
