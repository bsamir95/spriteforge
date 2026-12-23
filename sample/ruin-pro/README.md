# Mosswake ruined arch — native SpriteForge art

Original 64×64 ruin, painted from a blank SpriteForge raster using project/asset/layer/draw SDK operations only (190 strokes). Six editable layers: ground shadow; rear depth; front ring; carved masonry courses; chips/fissures; moss/growth. Shared 28-color palette, 32px world tile scale, 1px lattice. Upper-left light and separate down-right contact shadows.

`scripts/draw-mossy-ruin.js` replays exactly the source recipe. `ruin-recipe.json` records native brush operations and exact PNG hash. Native PNG, layer PNGs, original editable project and individual `ruin.sfasset.zip` verified through local archive preview/restore and project export/reopen. Fresh native replay yields exactly the same PNG bytes. Binary alpha, locked palette, positive transparent margins, exact anchor/pivot (32,55), open passage x25–39 inclusive y33–55 inclusive tested. Final pixel bounds [3,4]–[59,60] inclusive.

A single rectangular asset collision would block the opening, so collision remains unset. Suggested separate game-scene blockers, **not collision runtime tested here**: left x3–25, y50–58 (relative to anchor center dx=-18,dy=-1,width22,height8); right x41–59,y50–58 (dx=18,dy=-1,width18,height8). Scene integration needs actual character-size passage testing.

Independent subjective art QA progression: first 7.2 → masonry refinement 7.5 → asymmetric broken buttress 7.8/10. Visible block construction, interrupted radial joints, chipped silhouette and left ruin remnant improve the initial smooth portal. Not a premium 8.5 result; stopped after bounded refinement. No image generation or third-party artwork.
