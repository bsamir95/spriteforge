# İnsan hibrid animasiya redaktoru — 18 bəndlik plan

Məqsəd: istifadəçi öz rəsmini laylara ayırıb skelet qurur, hazır hərəkət paketini götürür, FK/IK və çəkilmiş kadrları bir-birinə zərər vermədən dəyişir, oyun üçün native PNG/JSON çıxarır. Yeni generator və ya Spine klonu deyil.

İstinadlar: [Spine JSON formatı](https://esotericsoftware.com/spine-json-format), [Godot 2D Skeleton](https://docs.godotengine.org/en/stable/tutorials/animation/2d_skeletons.html), [Godot cutout](https://docs.godotengine.org/en/stable/tutorials/animation/cutout_animation.html), [Bone2D API](https://docs.godotengine.org/en/stable/classes/class_bone2d.html), [Polygon2D API](https://docs.godotengine.org/en/stable/classes/class_polygon2d.html). Spine-dan konseptual olaraq bazadan nisbi pozalar, müstəqil kanal, slot/attachment, zaman və event, qat sırası; Godot-dan rest transform, hierarchy/pivot, mesh yalnız tələb olunan sahədə, frame-by-frame + cutout hibridi. 4.8 tutorial yenilənməmiş ola bilər; actual engine sınağı əsasdır. Heç bir Spine runtime və ya müəllif rəsmi daxil edilmir. [Lisenziya](https://us.esotericsoftware.com/spine-editor-license).

## Audit və qəbul meyarları (baza c086514)

| № | İş | Mövcud vəziyyət, qəbul |
|---|---|---|
| 1 | Native insan rig auditi | 95 unikal kadr, 16 klip, 97 playback occurrence olan sağ native insan; əvvəlki 420 human frame/64 klip və 8 istiqamət dəlili mövcuddur. Köhnə sprite-sheet və source qorunur. |
| 2 | Baza poza / anatomik nisbət | skeleton.rest_pose, skeleton.retarget_dimensions, optional Python anatomy var. Rest offset və pivot native canvas müqaviləsi qorunur; universal proporsiya və növ tanınması deyil. |
| 3 | Kanvas FK fırlatma | Numeric pose işləyirdi, kanvasda yalnız translation var idi. Görünən handle, finite local rotation, gəzən/pan/Undo/cancel və active IK guard. |
| 4 | Kanvas IK hədəfi | Numeric target və lock_contact mövcuddur. İndi world/bone-relative hədəfi vizual sürükləmək, məhdudiyyətləri və digər zəncirləri qorumaq. |
| 5 | Pivot / məhdudiyyət | bind_layer, rotation_limits və editable part art var. Yeni gizli transform yaratma; rotation clamp və IK contact/angle test. Sonrakı mərhələdə birbaşa pivot drag ayrıca yalnız ehtiyac varsa. |
| 6 | Pose library və reset | Save/apply poses var, timeline copy bütün pose payload-u kopyalayırdı. Selected reset/yalnız seçilmiş FK kanalı və ya IK zənciri. |
| 7 | Seçilmiş kadrın redaktəsi | Cel overrides, selection, per-frame painter və linked cels mövcuddur. Scope əməliyyatı başqa kadrları və base artı dəyişməməlidir. |
| 8 | Müstəqil kanallar | x/y/degree, IK, legacy rig per-key, timeline selection üçün seçici copy/reset. Əl/qol düzəlişi ilə baş/ayaq/vaxt/rastr dəyişməməlidir. |
| 9 | Stepped/linear, hold | Mövcud ordered clip playback/repeated holds və elapsed-time Bezier timeline.ease_bone/ease_layer. New continuous runtime generator lazım deyil; stepped native frame hold və linear curve endpoint test. |
| 10 | Qat sırası | frame.layerOrder, timeline layer ordering var; manual slot changes bu sıraya toxunmamalıdır. |
| 11 | Geyim/əşya slotları | character.swap_attachment var, amma global hardcoded slot və donor frame art limitli idi. Custom explicit layer pairs + seçilmiş frame, local pixels, allow overwrite; compatible rig və layer transform. |
| 12 | Hibrid FK + kadr | Native human real frame overrides, export metadata, pose and paint. Yeni seçici workflow ilə bir clip üzərində manual edit/undo/portable sübut. |
| 13 | Ayaq və əl təması | lock_contact, target residual, existing game metadata, motion-retarget .01 limits. Selected pose/drag yeni IK qüsuru yaratmamalıdır. Real visible sole/grip ayrıca; bütün animasiya fiziki gameplay deyil. |
| 14 | Python anatomik QA | Optional NumPy/OpenCV explicit bone and pixel part review, motion phase, Pillow diagnostic mövcuddur. Lazım gələrsə yeni dəlil üçün istifadə et, runtime dependency artırma. |
| 15 | 4 istiqamət | Native mövcud insan view-larında seçilmiş düzəlişləri sına; 4 istiqamətin bütün yeni action klipləri scope-dan asılı ayrıca işdir. |
| 16 | İş sürətinin ölçülməsi | Seçilmiş 2+ kadrın tək transaction, mənbə və digər kanallar exact; canvas drag bir Undo. Əvvəlki manual click/işləmə vaxtı ölçülməyibsə x qat sürət iddiası vermə. |
| 17 | Redaktə olunan Godot rig | Mövcud export.engine baked atlasdır. Ayrı original native rig pilotunda Bone2D hierarchy, transform, layer ordering, texture/pixel parity; tam uyğunluq yoxdursa production export əlavə etmə. |
| 18 | Qəbul/ixrac | 55/55 əvvəlki mərhələ fokus, yeni dəyişikliklər ayrıca focus, desktop EN/mobile AZ, source/portable, engine actual, texniki nəticə ≠ premium art. Tam yeni branch regresiya və real istifadəçi sınağı release öncəsi qalıb. |

## İcra siyasəti

1. Hər mərhələni ayrı test et, əvvəlki işlək mexanizmləri təkrar yazma. 18 maddə iş inventarıdır; mövcud təsdiqlənmiş işləri yenidən yaratmaq tapşırığı deyil.
2. UI, core, CLI, SDK, MCP bir məntiqi istifadə etsin; yeni ID-lər yalnız zərurət varsa.
3. Sümük hərəkəti dəyişəndə rastr avtomatik dünya ilə sinxronlaşmış sayılmır; gizli bədən detalı və əşya üçün real cel redaktəsi.
4. Pixel-art 1×, nearest, override və hold; rezinvari mesh/AA default deyil. Məqsədsiz səs-küy və yeni generatorlar yoxdur.
5. Hər stable milestone ayrıca commit, DEVELOPMENT-STATE yenilə, bundle bərpası sına; təsdiqsiz main/push/release yoxdur. 8.5 bədii hədəf, skor uydurma.

## 2026-12-25 — Faktiki ilk icra yekunu

- 3–5: Canvas Rig-də Move / Rotate FK / Drag IK target. Mövcud rest/pivot/rotation core qorundu. EN1440 mouse, AZ390 real CDP touch, 4 tək transaction hər viewport: +30° parent, 5°→25° limitli local FK, canvas point və bone-relative align; max təmas qalığı 4e−15 px. Invalid/escape/Undo, desktop stale, source exact. Rəsm release-də yenilənir; guide drag zamanı görünür. Aktiv IK varsa FK rotation qəsdən bloklanır; numeric fallback seçilmiş zənciri açır. Köhnə Move, pan, pencil testi yenidən EN/AZ keçdi. Birbaşa rest/pivot sürükləmə hələ qalıb.
- 6–8: `timeline.selection` optional poseScope və reset-pose. 4 original cardinal Walk view, 8 mövcud seçilmiş kadrın near-forearm kanalı dəyişdi; 232 seçilməmiş kadr və 112 digər bound layer RGBA exact, portable və Undo. Python/Pillow: 195 dəyişmiş RGBA pikseli, 8/8 tək component, 0 yeni blank/edge/disconnected, 0 partial alpha. Bu tam yeni dörd istiqamətli action pack deyil. Lean MCP qısa risk xülasəsi, structuredContent dəqiq qalır.
- 11–12: `character.swap_attachment` seçilmiş kadr və açıq layer pair; base/pixel, celLink, pozalar/IK, vaxt, qat sırası qorunur. Native human artist source-a headband və qutu etiketi çəkildi, 7+4 kadrda iki əməliyyat. 84 untouched exact, 11/11 alpha mask exact, 0 yeni detached/kənar/partial alpha. Godot/Phaser actual **16 klip /97 occurrence**. UI EN1440/AZ390: scoped pose copy/reset iki kadr, ayrı iki kadr qutu dəyişimi, explicit overwrite guard, 91 untouched frame, portable reopen. İlk UI-də 26 boş dropdown var idi; 1 pair + Add layer pair kompakt idarəyə çevrildi, real browser təkrar keçdi.
- 9–10: Mövcud bone curve, hold, draw order, hybrid cel və layer mesh saxlandı; uyğun testlər keçdi. Mesh istehsalında universal genişlənmə yoxdur.
- 13–16: Yeni qüsur salmamaq üçün FK/IK guard və Python native dəlili; həqiqi sol/əl dünyadakı sürüşməsini tam gait üçün ayrıca ölçmək lazımdır. İki kadrı ayrı yazmaq əvəzinə bir scoped transaction; 4 istiqamətdə 8 frame üçün 4 bulk copy əməliyyatı. 10x sürət və ya premium 8.5 iddiası yoxdur.
- 17: **Müstəqil Godot editable FK pilotu** — 16 Bone2D, 26 Sprite2D, 132 native cel PNG, 6 klip/31 unique/33 occurrence. Real X11/llvmpipe OpenGL Godot4.8 render, 33/33 RGBA byte-exact (33 792 piksel), 528 joint max2.70e−6 px; 6 loop/end, live +25° arm edit 53 dəyişmiş piksel, draw order variant 16 piksel SpriteForge exact; geri qaytarma exact. Python ayrıca 31 native PNG hash. FK-only, 32px right; IK/mesh/other 10 clips/roundtrip gövdə ixracı hələ production deyil. [Pilotun hesabatı](../sample/human-hybrid-godot-pilot/README.az.md).
- 18: **69/69 unikal fokus:** 58 main related +11 existing tools, 0 fail/skip; əlavə 4 scope lean rerun pass (eyni testlər). İnkişaf zamanı bir compact dispatch testində expectedVersion yanlış səviyyədə verilmişdi; düzəlişdən sonra SDK/CLI/REST/MCP parity və bütün fokus keçdi. Default 374 ID,19 compact qorundu, yeni ID yoxdur. Tam yeni branch full regressiya, real köməksiz istifadəçi və premium vizual qəbul release öncəsi qalıb. 0.5.0 saxlanır. Main/push/release yoxdur.
- Godot pilotun ayrıca ZIP-i təzə qovluqda tam açılıb yenidən import edildi. 33/33 render, 6/6 klip, Python 31/31 və eyni proof JSON; CRC keçdi. ZIP 204 278 B. Heç bir binary/çıxış default npm paketinə daxil edilmir.
