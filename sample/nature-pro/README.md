# Meadow broadleaf and granite — native SpriteForge originals

Two original editable pixel props authored from blank canvases **only** through SpriteForge SDK project/asset/layer/draw operations. No image generation, external raster, image.import, canvas.write_region or vector rendering. `scripts/draw-nature-pro.js` replays the native brush recipe; its emitted JSON records every stroke, layer order, dimensions, pivot and collision.

- Tree: 64×80, 5 layers (ground shadow, trunk, canopy silhouette, crown planes, leaf details), 108 native strokes, pivot (32,70), collision (27,61,11,10), 11 exact shared palette colors.
- Rock: 40×32, 4 layers (ground shadow, silhouette, facets, local cracks/moss), 41 native strokes, pivot (20,25), collision (6,14,29,12), 10 exact shared palette colors.
- 32px world tile size, 1px native lattice, upper-left light, separate down-right ground shadow.
- `tree.sfasset.zip` and `rock.sfasset.zip` are individual native editable exports; `nature-tree-rock.spriteforge` is the combined project.
- Native PNGs, layer previews, baseline and first-pass examples, 1×/3× nearest-neighbor review sheets are included. The review sheets combine the unedited native PNGs against a neutral meadow background for inspection; not source assets.

Verified: binary alpha, positive transparent margins, locked palette, individual archive native preview + restore into another project, whole-project native reopen, fresh native replay PNG SHA256 exact. Project/asset IDs vary on fresh replay; the raster SHA256 does not.
- Tree: bc1d546023aaeef0f4cea4f154aaaafb37d461edb3ca1bc5fb3ea28fdda17c43
- Rock: 2eb3ba9adf42482f7b3f097d2773c374a63442830e4524ac5cdd0327c7b43609

Independent visual review (subjective, scoped, not a professional certification): tree first 7.5 → final 7.8/10; rock 6.9 → 7.2/10. Tree has clearer combined canopy shade and asymmetric root contact; still stylized broad geometric leaf groups. Rock reads as a boulder with angular fractured facet; small highlights somewhat uniform and moss dark. Both are modest usable kit candidates, **not 8.5/10 premium assets**. Stopped after the bounded iteration, rather than inventing a score or copying another artist's pixels.
