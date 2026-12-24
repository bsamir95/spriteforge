# Pilot 17 — Material fırçası və saxlanılan ağıllı maskalar

## Məqsəd

Əvvəlki Pilot16-nın sərbəst native rəsm alətlərindən sonra əsas iş material detallarını əl ilə seçilmiş sahədə təhlükəsiz təkrar istifadə etməkdir. Bu mərhələ hazır ev, ağac və ya prop generatoru deyil. Qat, işıq, siluet, material və üslub qərarları rəssama/agentə aiddir. Materialın avtomatik semantik tanınması və ya öyrədilmiş AI modeli elan edilmir.

## Audit və yeni ortaq mühərrik

Mövcud draw.material_courses (daş/taxta tikişləri), draw.stone_facets, draw.foliage_clusters, material_finish və material_ramp saxlanılır. Yeni alətlər əvvəlkilərin yerinə yazılmayıb.

### Pozitiv material maskası

- `material_masks.preview`: eyni kətan ölçülü bir və ya bir neçə qatdan dəqiq görünən tam qeyri-şəffaf RGB rənglərini, istəyə görə 4-qonşulu başlanğıc nöqtələrini seçir. Mövcud seçimlə əvəzlə/birləşdir/çıxart/kəsişmə; qorunan sahə kənarda. Eyni rəngli alt qatın üstü örtüldükdə ehtiyatlı davranır və qeyri-müəyyən pikselləri buraxa bilər.
- `material_masks.save`: baxılmış overlay/fingerprint/revision əsasında adı olan maskanı saxlayır, kətanın piksellərinə və cari seçiminə toxunmur. `material_masks.activate` maskanı cari seçimə çevirir, yeni qorunan piksellər çıxılır. `list/remove` də mövcuddur. Hər yazı bir Undo yaradır.
- Saxlanılan maska **kətan koordinatlarıdır**, canlı material tanıma deyil. Eyni ölçüdə rəngləmə zamanı istifadə edilə bilər; kətanı yenidən ölçmək üçün əvvəl maskaları silmək lazımdır. Pilot17-də maksimum 8 maska, 48 rəng, 16 başlanğıc nöqtəsi; 24 dekabrda exact mask rəng həddi 256-ya yüksəldilib ([real sınaq](REFERENCE-VISIBLE-SURFACE-PRO.az.md)), möhür/relyef alətləri ayrıca 16 rəngdə qalır; 256×256 statik rastr. Layihə və .sfasset.zip arxivində bərpa edilir.

### Yerli material ştampı

- `material_brush.preview/apply`: müəllifin seçilmiş source asset/qatından 1–32px düzbucaqlı native şəffaf/opaque ştamp, istifadəçinin kətan üzərindəki yolu, aralıq, 90° addımlarla dönmə, toxumla deterministik optional güzgü, 0–3px kontur məsafəsi.
- Yalnız aktiv seçim ∩ dəqiq verilmiş tam opaque baza rəngləri ∩ görünən/örtülməmiş piksellər ∩ kontur daxili; təsdiqlənmiş qoruma, altdakı/yuxarıdakı digər qat, deşik, kənar, şəffaf piksel, ayrı source asset dəyişmir. Ştamp ölçülmür, resample edilmir. Eyni qat source seçilərsə ilkin crop snapshot istifadə olunur, əməliyyat öz-özünə feedback yaratmır.
- Mənbədə hər piksel 0 və ya 255 alpha olmalıdır. Kilidli palitrada material və ştampın bütün rəngləri palitrada olmalıdır. Native şəffaf alpha sabitdir. Bir preview read-only; Apply dəqiq fingerprint və expectedVersion ilə bir Undo; dəyişiklik yoxdursa rədd edilir.
- UI **Material brush studio** (Properties/layer menyusu/Commands) daxilində maska və ştamp bölmələri; native preview 1×/2×/4×. UI-də source crop, maska yaratma/aktivləşdirmə və path nöqtələri real əməliyyatdır. Saxlama, aktivləşdirmə və material fırçası şüurlu ayrı dəyişikliklərdir. MCP preview təsvirləri binary image bloklarında göndərilir, lazımsız base64 JSON təkrarı yoxdur.
- Material brush hazırda statik aligned raster üçündür. Avtomatik texture tiling, real vaxtda sərbəst fırça təzyiqi, mürəkkəb animasiya maskaları, source brush recipe saxlanması və universal material recognition bu pilotun tamamlanmış hissələri deyil.

## Real native nümunələr

[1× native board](../sample/asset-production-pro/pilot17-bellows/material-native-board.png) · [3× board](../sample/asset-production-pro/pilot17-bellows/material-native-board-3x.png).

| Obyekt | Maskanın sahəsi | Native fırçanın dəyişdirdiyi piksel | Bədii nəticə |
| --- | ---: | ---: | --- |
| Oyma daş nişanı (48×56) | 390 | 29 | 7.2→7.5 |
| İsti kətan çadırı (64×56) | 225 | 21 | 7.2→7.5; artım əsasən əl ilə isti rəng və qırış səthindən yaranıb |
| Taxta/dəri dəmir körük (56×44) | ağac 279, dəri 180 | ağac 16, dəri 9 | 7.2→7.5; sakit ağac default, iki materiallı variant texniki sübutdur |

Bütün rəsmlər şəffaf boş kətandan SpriteForge-un native draw.stroke əməliyyatları ilə çəkilib; heç bir kənar PNG/preset və AI şəkil generatoru yoxdur. Ayrı şəffaf ştampları müəllif özü çəkib. Daşın işarəsi, çadırın qaranlıq girişi, körüyün metal ucu dəyişməyib. Daş və çadır üçün maskanı saxla→seçimi təmizlə→aktivləşdir→brush preview/apply→Undo/Redo→bərpa real işlədilib. Körükdə iki qatda ayrı maska/ştamplar, dəyişən rəngli piksellər müstəqil RGBA müqayisəsində yalnız seçilmiş maska daxilindədir; birinci ştampla 38 ağac pikseli işlənmiş sıx variant da yoxlanıldı, lakin daha sakit 16 piksel seçildi. Nümunələr keyfiyyətli alət sübutudur, premium və ya vahid oyun kiti iddiası deyil.

İstinad: [SLYNYRD — teksturanı idarə etmək](https://www.slynyrd.com/blog/2018/2/15/pixelblog-2-texture), [Plant Life](https://www.slynyrd.com/blog/2019/3/7/pixelblog-15-plant-life). Materialı oxunaqlı edən iri rəng müstəviləri və az sayda təbii piksel qrupları, təsadüfi səs-küy yox.

## Təkrar sınaq

- `node scripts/fixtures/asset-production/draw-native-material-studies.js /tmp/material --warm-side` → `node scripts/fixtures/asset-production/apply-native-material-named-masks.js /tmp/material`
- `node scripts/fixtures/asset-production/replay-pilot17-bellows.js /tmp/bellows` → `node scripts/fixtures/asset-production/apply-pilot17-bellows-material.js /tmp/bellows`
- `node --test tests/material-brush.test.js tests/material-masks.test.js tests/pilot17-independent-qa.test.js`
- `CHROMIUM=/tmp/chromium node scripts/check-material-brush-studio-browser.js /tmp/material-browser`

Növbəti əsas boşluq: rəssamın native ştampı resept kimi ayrıca qeyd etməsi, müxtəlif rəng rampalarına uyğun təkrar istifadəsi, maskanın səhv yerlərini rahat fırça ilə düzəldib yenidən saxlaması. Sonra sərbəst forma/geometriya redaktəsinə və kompleks obyekt sınağına keçmək.
