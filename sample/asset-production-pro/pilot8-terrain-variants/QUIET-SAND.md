# Optional fourth sand form · D

The deliberately quieter sand alternative is a separate native editable asset;
it does not alter the previously authored three total sand forms. Restore its
`.sfasset.zip` and append its ID to the background alternatives when testing
the real map renderer. Four-cluster design with short grains, no long interior
ripple, same fully opaque 32×32 palette and exact two-pixel canonical edge band.

- 38 of 1024 pixels differ from the canonical base tile; 29 pixels are not the
  main sand color. Archive reopening renders byte-exact.
- Reproduction: `node scripts/fixtures/asset-production/desert-sand-quiet-variant.js output/terrain-variants`.
- Real integrated replay script, with D appended to the existing variant list:
  all four map types deterministic, no seams, original scene and 15 prop
  positions preserved, project and ZIP reimport exact.
- Pure sand whole 32×32-cell map: 1984 cardinal neighboring pairs.
  Near-repeat criterion is <=30.72 changed pixels per native 32×32 tile.
  Three forms: 330/1984 pairs (16.63%); four total: 252/1984 (12.70%).
  Non-base sand coloration density goes from 4.06% to 3.76%.
- Native PNG A/B: left three forms, right four forms. Scene uses actual
  preview output, no synthetic texture collage. The crop is the same top-left
  640×480 region of the two actual 1024×1024 maps, inspected at native scale.
  Repeated common-border marks remain; no claim of complete periodicity removal.
