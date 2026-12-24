# Dəmir mühafizəçi — native 32×32

Bu, mövcud canonical 16-joint yeriş personajının rəngini sadəcə dəyişmək deyil. Orijinal dəmir helmet və visor, qabarıq pauldron, sinə zirehi və qızılı nişan, red undercloth, gauntlet, vambrace, cuisse, greave, sabaton və qalxan ayrı native raster komponentləri kimi əlavə olunub. 16 orijinal lay qorunur; 15 yeni lay, cəmi 31 lay/binding. Helmet və Shield görünürlüğü ayrıca deaktiv edilə bilər. Tam helmet altında mənbə head/hair pikselləri görüntüyə sızmır.

`node replay.mjs`: actual 8 bağlı istiqamət, 64 Walk +8 Idle, 72 kadr. Original 1152 layer-frame RGBA, 16 solved joint, anchor, timeline, source və portable reopen exact. Heç bir yeni sərhəd pikseli və qopmuş kompozit yoxdur. Qalxan fiziki sol əl, isolated grip actual 72/72, görünən 63, təbii occluded 9. `python presentation.py`: actual PNG-dən nearest-neighbor vizual board, GIF decoded 8×100ms exact.

Final 8 view helmet rim qalan 0–4 saç pikseli və 1 baş pikselini örtəcək şəkildə lokal düzəlib. Orijinal mənbə dəyişməyib. Arxa və arxa-diaqonal qalxanlarda eyni ön nişan təkrarlanmır: tünd daxili səth, dəri tutacaq və kənar metal rim; eyni native mask/pivot.

- `knight.spriteforge`: editable master.
- `knight-directional.zip`, `knight-godot.zip`: actual export.
- `knight-proof.json`: solved pose, hər kadr və yeni layın rəqəmsal hash-i.
- `knight-labelled-4x.png`, `knight-compare-1x.png`, `knight-walk-8way-4x.gif`: vizual sübut.

Bu hələ ayrı knight biomechanics, hücum animasiyası, gameplay qalxan mexanikası deyil. Profil yana dönəndə hələ dar, 32px badge sadələşdirilib. Art keyfiyyəti ayrıca müstəqil baxış/istifadəçi təsdiqi tələb edir. Root faktiki oyun mühərriki yoxlamasını ayrıca aparır.
