# Manual insan hərəkət redaktoru — 25 dekabr 2026

Bu sınaq animasiya generatoru deyil. Mövcud redaktorun istifadəçi əməliyyatlarından istifadə edərək əvvəlcə bir native 32×32 editable rig üzərində sağ tərəfdən animasiya düzəldilib, sonra həmin əl ilə daxil edilmiş pozalar uyğun master personajda təkrar işlənib.

## 1. Həqiqi Chromium redaktəsi
Mənbə: `sample/character-dimensional-rig-pro/native-skin/canonical-skin.spriteforge`, sağ görünüş `8e38f427-fe4`. Əvvəlcə bir Idle kadrı, 16 sümük və 16 qat var. Playwright 1440×1040 Chromium istifadəçinin görəcəyi düymələri basıb, editable layihəni açıb, Properties → Duplicate asset edib, Animation bölməsində 10 neytral kadrın surətini yaradıb.

- Hücum (silahsız zərbə), tullanma, yıxılma/ölüm: müvafiq 3, 4, 3 yeni native kadr, hamısı fərqli; əvvəlki Idle pikselləri byte-exact.
- 33 dəfə Rig → Edit bone pose modalında dəqiq sümük və rəqəmli X/Y/bucaq daxil edilib.
- Kadr müddətləri, tag, event; hücum və tullanma kliplərində qəsdən təkrarlanan kadr saxlanması (hold); üçü də bir dəfə oynadılır və bitən kadrda dayanır.
- Hücum kadrındakı Torso layına bir görünən piksel qələmlə dəyişdirildi. Başqa 10 kadr dəyişmədi. Undo və Redo faktiki piksellərlə yoxlanıldı.
- Engine ixracında klip sırası, millisaniyə, event və loop yoxlandı. Editable project faylı UI-dan endirilib yenidən açıldı; 11 native kompozit, skelet və kliplər eynidir.
- Mənfi məqam: skelet örtüyü ilkin sınaq zamanı passiv görüntü idi; pozanı qurmaq üçün bir sümüyün ayrı modal pəncərəsini açmaq lazımdır. Bu, praktik olaraq işləyir, amma sürətli rəssam axını deyil. Redaktorun birbaşa kanvas redaktəsi ayrıca işdir.
- Vizual 4× nearest-neighbor yoxlanıldı: sadə silahsız zərbə, qalxan-tullanma və mərhələli yıxılma oxunur. Bu ilk UI eskizində 11 kadrın 10-u kənara toxunur; bunların bəzisində qəsdən hündürlük dəyişikliyi fonunda raster clipping var. Bu təlim axınının sübutudur, son asset deyil. Bədii premium təsdiqi, model öyrədilməsi, fiziki 3D və səkkiz istiqamət iddiası YOXDUR.

Təkrar:
```sh
SPRITEFORGE_BROWSER_PATH=/path/to/chromium node scripts/check-manual-human-animation.js
```

## 2. Mövcud master üzərində eyni əl ilə müəlliflik məlumatı
Mənbə: `sample/scene-native-cultivation-pro/evidence/scene-cultivation-combined.spriteforge`, sağ istiqamət `d4b969d8-c34`. Burada əvvəlki 85 kadr/13 klip (Run, Walk, götürmə/qoyma, daşıma, Dig/Water, balıq tutmanın cast/wait/reel hissələri və Chop). Köhnə master müqayisədə 15 uşaq sümüyünün istirahət ofsetləri tam eynidir, root yalnız Y üzrə 1 px fərqli, 4 IK chain var; neytral kadrın hədəfi yoxdur.

Yuxarıdakı UI-dan endirilmiş editable müəlliflik məlumatı SDK vasitəsilə yeni draft master surətində işlənib. Sadəcə `asset.duplicate`, `timeline.frame`, `skeleton.pose`, `timeline.clip`, `workflow.batch` alətləri işləyir: əvvəlki 85 kadrın native RGBA, tam frame descriptor-u, skeleti və 13 klip sırası byte-exact. Donorun bir rənglə redaktə edilən Torso pikseli qəsdən köçürülməyib, master öz rəsm/paletini saxlayır.

İlk master renderində 10 yeni kadrdan 7-də kənar pikselləri tapıldı: tullanmanın iki kadrında yuxarıya, yıxılmanın iki kadrında sağa clipping. Bu variant qəbul edilmədi. Müəllifin 12 konkret target-fit poza düzəlişi (daha güclü diz bükülməsi, native kanvasa sığan root və yıxılma koordinatları) ayrıca SDK əmri kimi tətbiq edildi. Bütün 10 yeni kadr **0 kənar visible piksel, 0 qismən alpha, 1 əlaqəli komponent** ilə keçdi; yeni master faylı human-master-fitted/, əvvəlki diaqnostik nüsxə saxlanıldı. Tullanmanın oyun dünyasındakı şaquli trayektoriyası ayrıca engine/gameplay məsuliyyətidir; bu 32×32 clip-də yalnız native piksel hərəkəti müəllif tərəfindən düzəldilib.

Nəticə: **95 unikal kadr, 16 klip**, təkrar hold-lar daxil **97 playback occurrence**. Bütün üç yeni klip non-loop. Godot/Phaser ZIP metadata, atlasın bütün clip frame rect/RGBA, müddət/event, portable reopening 95/95 eyni. İlk və target-fit düzəlişli son variant üçün Godot4.8 və Phaser4 ayrıca faktiki 16 clip/97 frame occurrence playback, timing, event və frame mapping yoxlamalarını keçdi. Orijinal arxiv dəyişməyib. Ayrı sağ görünüşlü diaqnostik pilot, bütün istiqamətlər və premium bədii qəbul deyil.

```sh
node sample/manual-animation-workflow-pro/human-master-replay.mjs
```
