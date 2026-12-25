# SpriteForge — yeni insan anatomiyası və Terrain World əlaqəsi

25 dekabr 2026. Samir köhnə insanın baş-boyun, ayaq və duruşunun qeyri-təbii olduğunu bildirdi. Kiçik rəng/piksel dəyişiklikləri deyil, ayrı native anatomik pilot və ayrıca xəritə inteqrasiyası aparıldı. Əvvəlki 999/999 inteqrasiya bazası `03856ce8` qorunub, main/push/release edilməyib.

## İnsan: `work/human-art-rebuild-pro` / `dc87161f`
- 32×32 native 4 istiqamətli neutral və 4×8 yerimə, 36 kadr/8 klip, 16 anatomik raster layı, 17 sümük/4 chain. Baş-boyun, çiyin, çanaq və ayaq topologiyası hand-authored native piksel formaları ilə qurulub; köhnə personajın məcburi scale/recolor-u deyil. Əvvəlki 350/350 raster hash və 60 klip dəyişməyib.
- Müstəqil Python Pillow native proof: bütün 36 PNG hər istiqamətdə 9/9 fərqli, alpha 0/255, bir bağlı siluet, kəsilmə yoxdur. Bu, bədii keyfiyyət balı deyil. Agentin daha sərt 4-connectivity yoxlaması ayrıca keçib. 8 dayaq intervalı ×3 görünən nümunə max .016px world sole drift; native neutral IK edit və Undo/Redo; 36/36 portable reopen exact.
- Real Godot4.8 və Phaser4 generic 8/36 playback; Willow Market 120 cell / 12 prop, dörd istiqamət 8/8 kadr, 24px/s, quyu collision, Phaser opaque framebuffer exact. 16/16 fokus.
- Müstəqil bədii baxış: baş və boyun birləşməsi, dik duruş, yan ayaq və çəkmələr daha təbii. İlk boyun dayağına bənzəyən namizəd rədd olunub, düzəlişdən sonra ikinci pilot qəbul edilə bilən sınaqdır. Ön/arxa brisk yüksək addım, qolların kvadrat görünüşü qalıb. Premium/user acceptance yoxdur. Köhnə 350 action klipi yenidən çəkilməyib. Əvvəl yeni neutral/walk üçün visual approval, sonra əlavə action/heyvan rig.
- `docs/HUMAN-NATURAL-ANATOMY-PRO.az.md`, `sample/human-natural-anatomy-pro/proof`: native comparison, editable project, engine packs, actual screenshot.

## Terrain: `work/terrain-scene-bridge-pro` / `2bfad297`
- `f61b17ec` scene.stage mövcud preview/save/export alətlərinə könüllü `worldGraph` yolu; `a6d5c8c1` əlavə portable/dependency yoxlaması; `2bfad297` compact MCP description. Terrain World-un orijinal projected 640×520, originY72, 403 graph links, körpü/rampa, per-pixel routing və source raster hash exact. Yeni source binding terrain/recipe/graph/routing hashes; tampered/stale source və edited prop ilə saxlanmış preview export-u reject, fresh review/save mümkündür.
- Mövcud graph runtime templateləri structured `startNode/overlay` ilə reuse edilir, köhnə standalone Godot/Phaser/Tiled/motion bütün file hash-ları byte exact. UI EN1440/AZ390 real, source-preserving static decor, connected spawn, save/reopen/export. Godot 6 su kadrı/724ms actual loop, 806 graph steps/123 blocked edges/1 ramp/308 bridge steps. Phaser 564/564 opaque overlay native exact, 154 keyboard bridge steps. 51/51 fokus (42+9 fərqli testlər).
- Bu yeni yol hələ graph test marker uses, native free movement/custom actor, elevated prop occlusion, physical collision, dynamic props və Phaser animated water yoxdur. Heç bir flatten-to-binary tilemap və yeni bədii terrain claim yoxdur. Köhnə rampaya toxunulmayıb. `docs/TERRAIN-SCENE-BRIDGE-PRO.az.md`, `sample/terrain-scene-bridge-pro`.

## Birləşdirilmiş real QA
- Ayrı `work/combined-third-milestone`: əvvəlki `03856ce8` + iki yeni branch, code tree `a18079a7`. Document conflict hər iki ledger saxlanılaraq, optional schema normalizasiyası ayrıca birləşdirilib; full/compact prior oracle eyni saxlanıb. İlk focus 31/32: scene MCP wire 7818 B, köhnə budget 6169+1600=7769, 49 B aşma. Schema və assertion dəyişmədən tool description qısaldıldı (7818→7680), 10/10 focused retest. Orijinal full schema və structured response qorunub.
- Yekun **1003/1003**, 0 fail/skip/cancelled. Linux Node24.24.0, optional Python3.12 NumPy2.5.5/OpenCV5.1.0, Tileset route aktiv, concurrency=4, 606349.056ms. Full log və əvvəlki qəsdən saxlanan fail evidence `sample/third-milestone-qa/`. Focus sayları full ilə toplanmır. Python material modelində yeni fit/deployment yoxdur, əvvəlki 93 data/gate 31 blocker statusu dəyişməyib.
- 19 branch ayrı qorunur, main/remote/release dəyişməyib. GitHub CI, real creator acceptance və başqa OS testləri qalıb. Versiya provisional 0.5.0.

## Növbəti
1. İstifadə olunacaq insan üslubuna görə bədii neutral/walk feedback, sonra daha rahat front/rear ağırlıq transferi; bütün kliplər üçün avtomatik replace yox.
2. Yeni map graph route-a explicit custom player (native 4-dir), sərbəst world-pixel collision/elevation və Phaser animated water yalnız real runtime parity ilə. Mövcud grid və graph workflow-larını qorumaq.
3. Separate quadruped/avian topology and optional Python QA, daha müxtəlif licensed material data. Eyni assetlərin sonsuz rəng dəyişiklikləri yox.
