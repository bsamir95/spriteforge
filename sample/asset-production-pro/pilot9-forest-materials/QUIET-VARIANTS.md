# Quiet third forest material forms

Two optional third forms supplement the 2-form grass and path collections.
These are independently authored native interior revisions on copies of the
primary editable tile archives. The original four source images remain
unchanged.

- `forest-grass-c`: 368 changed pixels. Quiet open grass with two offset
  tuft pockets and subtle connected surface patches.
- `forest-rocky-path-c`: 375 changed pixels. Quiet loam and three irregular
  embedded stone fragments, offset from previous diagonal repetition.
- Both use the existing palette, are 32×32 completely opaque, have zero
  differences in the two-pixel canonical boundary band, and restore into
  an independent project byte-exact.

```sh
node scripts/fixtures/asset-production/forest-quiet-materials.js output/forest-quiet
```

The provided A/B is real legacy map renderer output (24×24 actual map,
left 2 forms per material; right 3). No seam failures in either.
For cardinal adjacent pairs entirely inside one material (each tile's 3×3
in-bounds neighborhood contains that same material), compare their native
32px RGBA bytes. Near-repeat = <=30 changed pixels. On this specific map:

- Grass: 157/522 = 30.08% → 79/522 = 15.13%.
- Rocky path: 11/42 = 26.19% → 8/42 = 19.05%.

The quieter third forms modestly reduce diagonal stone/tuft rhythm. Hard
macro boundaries are deliberately unchanged in this comparison; the newer
organic contour pipeline is independently verified. Exact boundary constraint
means some common-edge geometry necessarily repeats.
