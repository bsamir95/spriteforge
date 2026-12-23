# Native alder family shape variations

Two original same-species tree silhouettes authored from blank with native SpriteForge SDK draw operations, not mirrored, recolored, imported or generated from external raster art. Both use five editable layers, locked 28-color palette, upper-left light, 64×80 canvas, 32px world tile, 1 native pixel density and pivot (32,70).

- Wind-swept alder: bent trunk, left-swept horizontal canopy and asymmetric right bough. Collision x26/y62/12×10.
- Twin-stem alder: two distinct stems from common root flare, taller split crown. Collision x24/y62/16×10.
- Existing Wind-bent alder is unchanged. For scene family members explicit integer-centered alternate contact footprint x26/y62/12×10 may be reviewed for original (source artwork metadata collision x26/y61/12×11 has half-pixel center, so it is not silently rounded).
- Independent art QA: wind 7.5/10, twin 7.2→7.5/10 after bounded V2 silhouette refinement. Neither is claimed premium.
- Native alpha-mask XOR pixel differences: original/wind 641, original/twin 639, wind/twin 770; mirrored comparisons 1265, 1357, 1286 respectively. True shape difference, not palette change.
- Exact binary alpha, locked palette, margins, pivot/collision, independent archive restore and whole project reopen verified. Reproduce with `node scripts/draw-alder-variants.js sample/alder-family-pro`; JSON includes actual operation recipe and native PNG SHA-256.
