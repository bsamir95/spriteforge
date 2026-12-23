# Silk Road — ceramic merchant and grouped amphorae

Two original editable native props authored via SpriteForge SDK `draw.stroke` in `workflow.batch`; no reference PNG, vector, or image generator was used. Palette is the shared Sun-baked Silk Road 26-color project palette, 32px tile, native 1px, three-quarter perspective and upper-left lighting.

- Merchant stand: 84×74 native, six named editable layers, 162 native strokes, anchor/pivot [39,65], collision `{x:12,y:53,width:64,height:14}`. Hand-cut alternating cream/teal canopy, weathered wood counter, embroidered clay-colored hanging cloth, visible ceramic wares and ground pitcher. The underside is open and renders the background. Outer right/top canopy edges selectively warmed/lightened in visual review.
- Amphorae: 48×42, four editable layers, 50 native strokes, anchor/pivot [24,35], collision `{x:7,y:26,width:34,height:10}`. Tall terracotta amphora, low sandy jar and blue-green jug have distinct shapes, handles, rims and shading rather than recolored copies.

Native rendering, palette membership, unclipped bounds, separate partial-alpha contact shadow (all other pixels fully opaque), exact editable ZIP preview/restore including layer names and pivot/anchor/collision metadata, and exact full project import were asserted successfully. Reproduce with `node scripts/check-native-desert-market.js <output-directory>`. Source recipe: `scripts/fixtures/native-desert-market-art.js`. These are artist-authored SDK strokes, not evidence of automatic generative artistry.
