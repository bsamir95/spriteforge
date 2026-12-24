# Character Animation Catalog — 24 dekabr, 2026

Baza 6d44887, branch work/character-animation-catalog-audit. İstifadəçi bütün animasiyaların yoxlanmasını istədi. Köhnə generatorun tam kataloqu və son native master-lər fərqli məhsul imkanlarıdır; mövcud kliplər saxlanır.

## Əhatə və nəticələr (yoxlanmış baza)
| Dəst | Klip | Kadr |
|---|---:|---:|
| Legacy fermer, cəngavər, ork, qadın courier — 37 tag ×4 istiqamət ×4 tip | 592 | 3296 |
| Native 32px insan/cəngavər/ork/qadın + 16px compact — Idle, Walk ×8 | 80 | 328 |
| 32px/16px ayrıca ön IK grip — Idle, Walk, crate-lift | 6 | 24 |
| Tarixi original/V3 4-way — Idle, Walk, Run, Water | 32 | 208 |
| **Cəmi** | **710** | **3856** |

- 13 ayrı actual Godot 4.8 və Phaser 4 paketi. Hər iki mühərrik 710/3856 real playback (Godot fixed-fps actual AnimatedSprite2D, Phaser default timeline loops/one-shots / indeks; test harness-də release sprite callback-dən sonra). Exact atlas visible RGBA, metadata/order/timing/frame events ixracı; event metadata gameplay implementasiyası deyil. Phaser texture region/duration exact. SDK source/PNG/engine parity, editable portable reopens exact. Native 560 kadr + legacy3296 qeyri-boş, yarımşəffaf alpha yoxdur. Unity runtime yoxlanılmayıb.
- Legacy 13,184 solved IK residual checks max 7.16e-15, 44,496 explicit equipment active/placed checks; müəyyən olunan tool/sword leak və gözlənən tool missing 0. 48 block frame qəsdən unarmed. Actual IK residual visual grip və art-quality score deyil.
- Native 0 8-connected split; 2 köhnə original left Water frame 4-connected qopma (8-connected bütöv), actual V3 daha yaxşı. 16 existing bottom-edge frame (4 hər 32px current master: down-left 1/2, down-right5/6), crop sübutu deyil. Legacy 8 edge-contact: fermer/courier death side 2+2, ork KO down/up4. 66 8-connected candidate: 40 water (drops FX), 26 fishing line; fragment sayı avtomatik defect deyil. Actual legacy vizual review 2884 frames (3 preset ×4 views ×37, courier ×2 views ×37); bütün exporter/runtime dörd view.
- Fishing actual diagnostic 108 active samples (3×4×9): local line all connected; after inverse nearest rotation 46 isolated line components, rod+line union26, final composite21; all visible splits no line pixel occlusion. Native stroke connectivity real problem. Baza evidence preserved.
- Native current art: Idle single pose, deyil breathing animation; side/diagonal forearm/boots occlusion, torso/hip motion stiffness; 32/16 crate lift front only, supported lift not floor pickup, no game UI for action. New 8-way masters only 2 of 37 tags. 35 legacy tags not implemented for this family (including Run/Sprint, Jump, Dig/Water/Harvest, Attack/Block/Hurt/KO/Death). Historical 4-way 4 tags not equal new native eight-way suite.
- Legacy bədii: front/back gait largely bobbing and knees/boots weak, pick-up/put-down small knee/torso displacement, plant gesture near identical, KO posture not convincing grounded. No blanket premium score. Native latest body art was preferred; old generator preserved.

## Növbəti real prioritet
1. 32 native Idle dövrəsi + Run, individual phase, contact/foot/perspective gate.
2. Bədənin əyilməsi ilə floor pickup, carry-idle/carry-walk/put-down; existing rig IK grip reusable.
3. Dig, Water, Plant, Harvest, ardından attack/hurt/KO/death (one-shot semantics, depth). Hər yeni motion əvvəl bir body, sonra 8 istiqamət, sonra variant/body retarget; köhnə 37 klipi kor-koranə yeni bədənə köçürmə.
4. Legacy edge-risk marker art və hərəkət redesign yalnız ayrıca qəbul; Orc anatomy Samir tərəfindən təxirə salınmışdır.

## Sübutlar
sample/character-animation-catalog-audit/{native,legacy,visual-legacy,engine,ui}. 9 native və4 legacy actual pack, engine runtime-proof JSON, per-tag sprite boards, independent comparison, exact read-only inventories. Baza audit checkpoint d4a54f7; heç bir original master üzərinə yazılmayıb.

## Məqsədli düzəlişlər və final təsdiq
- Fishing line: core/field-tools.js native line sampling-də yalnız disconnected komponenti birləşdirən minimal source texel; mövcud point/rod/line IK binding və palette saxlanır, global dilation/renderer deyil. core/motion.js generator-only post-retarget native32 correction. Archived masters toxunulmaz, 3296 frame state exact except 32 Fishing line overrides, 34 newly authored local pixels, 0 previous source texel removed/recolored. Actual 144 active frames ×4 preset/4 dir: visible whole 26→0, isolated rod/line union 32→3 (3 body-connected, no apparent disconnected silhouette); edge 0. Representative scale2 farmer36 zero visible/union split. No arbitrary future pose, higher-density post-retarget, or new universal guarantees. Final focused1/1 after defensive clone and archived comparison repeated. Actual post-fix 37 clip ×2 view (farmer right, orc down) =74 clips/412 frames replayed in BOTH Godot/Phaser, exact exported metadata. Original 710/3856 baseline audit retained separately. No full regression rerun after these bounded changes; 36/36 related tests passed, before this branch full suite 753/0/1skip.
- UI actual catalog: farmer all37 timeline and board; other 3 actual presets full37 options + six representative each; new native eight-view only2. 57 timeline selections, 936 per-view seek samples, 24 direction toggles, 5 duration edits+Undo exact, no error/overflow. AZ/RU 33 previously raw tags fixed via scoped animation label keys, EN/custom/API IDs unchanged and water material unaffected; actual 222 label checks. Loop ruler synced equal-duration repeating views was pinned at max during playback (15 before samples); bounded fix shows current phase, 18 actual samples/6 wraps/0 pin. Manual max seek retained, unequal/mixed loop timings left as before. Caption duration display can be clearer later.
- Bədii ground/carry/leg quality, nonhuman anatomy və yeni 8-way 35 missing tag remain real work. No push/main/release.
