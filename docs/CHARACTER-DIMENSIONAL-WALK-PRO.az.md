# Vahid anatomik rig — ilk real yerimə pilotu

Baza 7dc0e86, work/character-dimensional-walk-pro. User 24 dekabr 16:29 düzgün rig istiqamətini qəbul edib davam etməyi istədi. B art və əvvəlki 288 animation frame unchanged. Vahid 32×32 canonical skelet və fiziki tərəf identity saxlanılır; bu yeni art B-nin bədii əvəzi deyil.

## Fiziki gait
- 8 faza ×100ms, 800ms/cycle, step5 world unit, 10 unit cycle, physical forward +Y 12.5 px-equivalent/s. Root→hips ground control, qalan 14 anatomical links exact, two-link knee IK, hip bob, arm opposition, physical left/right no swap, planted sole fixed 3D world, 8 yaw. motion/walk-proof.json, actual 64 marker frames ×16 =1024 solved joints, max native solve error 0, source neutral unchanged/portable exact; 6/6 tests. Projected screen speed cardinal x=12.5,y=6.25, diagonal projected vector, generic unequal speed necessary.
- Actual Blender4.3.2 armature sampled keyed action 8×8, 1024 projected joint comparisons, max physical error 2.37e-6 units, projected 2.39e-5 px; blend and proof. Optional authoring check, not dependency, not sprite image generator.
- Continuous projected world sole drift ~4e-15 px. Quantized mathematical sole max adjacent 1.0453 px diagonal, not visible raster contact.

## Art and actual motion
- art/styled-neutral.spriteforge 8 native neutral views, volumetric body, shared head landmarks/colours. Still stylized low-detail skin, side thickness weak. styled-walk.spriteforge actual 4 linked cardinal ×(1 Idle+8 Walk), 16 editable layers/bindings, actual per-frame pose + pixel cels + depth occlusion. 32 exact connected art rasters, no cropped sample in cardinal. Diagonal walk preflight rejected after boot extends (16,32),(17,32) in phase4; normal 32×32 anchor unchanged, no claim diagonal walk exported.
- Actual PNG+JSON 36 frame SDK/CLI/REST/MCP parity. Real pixel face markers exact, 30/40 owned visible planted sole markers, 10 unknown/not matched; all 40 planted boots have some visible pixels, not fully visible sole. Measured raster onset visible drift down .875 px (target .5 NOT met), up .375, near side .5, far side only one known sample each (drift unknown). No fake zero. See qa/art-contact-proof.json, art/foot-visibility-proof.json.
- Independent art reviewer 7.5/10 subjective WALK appearance; B neutral8.1, new arm/body silhouette still flat and near hand contour, contact/passing art and side boot pose need work. Not premium. 
- Actual EN/AZ editor animation board 4-cardinal seek/play all8, 800ms, no writes, no errors; neutral project and earlier art protected.

## Product gap fixed: optional projected walk
- Schema scene.player.walkProjectionY optional multiplier .25–1 only with explicit walkSpeed; horizontal speed = ground projected native X, vertical scaled AFTER input normalization. Diagonal movement vector projected, scene sprite direction selection remains cardinal by design. User can enable numeric optional EN/AZ UI control; blank preserves old behavior. Low speeds actual movement threshold adjusted opt-in only (no animation while blocked). No new MCP tool. 7 existing schema hashes explicitly reviewed; full startup +441B, compact unchanged 369 tools. Legacy and explicit unprojected speed export program bytes exact against frozen base.
- Independent actual runtime walkSpeed6/projection.5: Godot4.8 and Phaser4 x6,y3, diagonal x4.2426,y2.1213, actual Walk vs Idle and collision. EN1440/AZ390 actual editor input, invalid validation, save/reopen, preview and engine manifests; 8/8 focused. Root affected scene+discovery suite 44/44; no blanket full regression claim.
- Actual generated Willow Market Godot and Phaser playable cardinal scene, 120 tiles/12 props original unchanged, source/import/export pixels+timing+anchor exact, measured x12.5/y6.25, four directions all8 walk frame indices, actual collision y193. Phaser native framebuffer exact, generic Godot AnimatedSprite2D 8 clips/36 frames. No audio or new soundtrack. Native 32×32 asset with selected anchor [16,29]. Engine scene import is flattened playback, original editable projects retain rig/cels.

## Next
Do not expand to 104 frame pack yet. Evaluate shorter physical step, motion art readability and raster sole locking separately; diagonal cropping must never be hidden. Source branch/rig/B protected, no push/main/release.
