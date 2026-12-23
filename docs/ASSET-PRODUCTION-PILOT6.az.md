# SpriteForge — altıncı pilot: təkrar istifadə edilən prop ailələri

## Niyə?

Beşinci pilotun prop fırçası yalnız səhnədə əvvəlcədən yerləşdirilmiş nümunələrdən üzv seçirdi. Bu pilot eyni ağac/qaya kolleksiyasını istifadəçinin kitabxanasından hazırlayıb müxtəlif xəritələrdə təkrar işlətməyə imkan verir. Daha çox hazır sprite əlavə etmək deyil, artıq çəkilən orijinal sprite-ların istehsal axınını yaxşılaşdırmaqdır.

## Müqavilə

- Layihədə ən çox 32 adlı preset, hər birində 1–8 fərqli statik prop. Native anchor və açıq collision metadata, radius, məsafə, say, seed, yaxın variant məsafəsi, istəyə bağlı grid sinfi.
- Adlı preset-i saxla, siyahıdan seç, yenilə, sil. Saxlama və silmə bir revision və bir Undo-dur. Köhnə layihə arxivləri dəyişikliksiz açılır.
- Asset-in cari native görüntüsü və uyğun metadata izlənilir. Ad və selection dəyişiklikləri səbəbsiz stale yaratmır; dəyişən görüntü/pivot və ya silinən üzv aşkar olunur. Köhnəlmiş preset serverdə birbaşa replay edilmir, açıq yenidən baxış tələb olunur.
- Mövcud fırça nüvəsi istifadə edilir: yeni raster və ya yerləşdirmə alqoritmi yazılmayıb; köhnə tool və səhnə formatı qorunur.
- Preset və bütün əlaqəli asset-lər layihə arxivində saxlanır. Ayrı layihədən asset avtomatik remapping və ya ümumi marketplace preset formatı hələ yoxdur.

## İki xəritədə real yoxlama

| Xəritə | Native ölçü | Yol hüceyrələri | Yeni obyektlər |
|---|---:|---:|---:|
| Alder Meadow | 512×384 | 35 | 7 ağac + 6 qaya |
| Slate Crossing | 640×480 | 34 | 7 ağac + 6 qaya |

Hər iki xəritə əvvəlcədən prop yerləşdirilmədən yaradıldı. İki preset bir dəfə yaradılıb eyni layihə arxivindən yenidən açıldı və eyni parametrlərlə hər iki xəritədə tətbiq edildi. 26/26 yerləşdirmə, bütün native PNG, anchor/collider metadata, minimum məsafə və bağlı yol hüceyrələri yoxlanılıb. Eyni seed və birbaşa fırça ilə nəticə PNG/plan səviyyəsində dəqiq eynidir. Həqiqi scene save, bir Undo/Redo və yenidən açılış sınaqlanıb. Müstəqil QA fırçanın öz kodundan istifadə etmədən məsafə, fırça dəhlizi, terrain, spawn və collider yoxlamalarını keçirdi.

Godot 4.8 headless: 192 və 300 native TileMapLayer hüceyrəsi, hər xəritədə 13 prop, faktiki CharacterBody2D hərəkəti, collision və Y-sort. Phaser real Chromium: hər xəritədə 13 prop, 52 faktiki ekran pikseli SDK ilə eyni, klaviatura hərəkəti və konsolda xəta yoxdur. Godot qrafik pəncərəsi bu mühitdə yoxlanılmayıb.

**Vizual qiymət:** sprite-ların native ölçüsü, palitrası və əvvəlki formaları qorunub. İki xəritə iş axınının funksional sübutudur; mükəmməl peşəkar xəritə deyil. Qaya qrupu bir-birinə yaxın görünür, bəzi ağaclar sıra təəssüratı yaradır, mövcud torlu yollar bu mərhələdə dəyişdirilməyib. Yeni vizual bal uydurulmur.

## Təkrar icra

```sh
node scripts/fixtures/asset-production/replay-brush-presets.js output/pilot6
node scripts/check-scene-godot.js output/pilot6/alder-meadow-godot.zip
node scripts/check-scene-godot.js output/pilot6/slate-crossing-godot.zip
CHROMIUM=/path/to/chromium node scripts/fixtures/asset-production/check-pilot-phaser.js output/pilot6 alder-meadow
CHROMIUM=/path/to/chromium node scripts/fixtures/asset-production/check-pilot-phaser.js output/pilot6 slate-crossing
node --test tests/prop-brush-presets.test.js tests/scene-prop-brush-preset-adversarial.test.js tests/native-prop-preset-pilot.test.js
```

Real native müqayisə şəkilləri, runtime kadrları, planlar və redaktə olunan layihə: `sample/asset-production-pro/pilot6-presets/`. [Alət və istifadə qaydası](SCENE-PROP-PRESETS.az.md).

## İnterfeys və MCP sürəti

- Desktop 1440 və Azərbaycan dili mobil 390: kitabxanadan props seçimi, faktiki native ölçü, anchor və pivot göstəriciləri, toqquşma metadata-sı, açıq baxış, başqa səhnəyə keçid, əvvəlcədən yerləşdirilməmiş üzvlər, mouse drag və touch, tam eyni SDK PNG/scene nəticəsi, saxla və bir Undo. Təkcə preset silinməsi də geri alına bilir. Forma parametrlərinin dəyişməsi stale üzvü bypass etmir.
- Tək ölçülü collision sahəsinin mərkəzi yarım pikselə düşürsə, UI ən yaxın tam piksel offset-i təklif edir və baxış tələb etdiyini göstərir; bu, əvvəlki collision sahəsinin avtomatik dəqiq ekvivalenti deyil. Asset-in orijinal pivot/collision məlumatı dəyişdirilmir.
- SDK/CLI/REST/compact lean MCP-də eyni preset replay və PNG. Mənbə şəkillər dəyişəndə, üzv itəndə və ya arxiv metadata-sı yararsız olduqda düzgün rədd davranışına dair müstəqil testlər mövcuddur.
- Konkret stress sınağı: 32 preset × eyni 8 256×256 asset. Yalnız cari siyahı sorğusu daxilində eyni member fingerprint hesablaması təkrar istifadə olundu. Beş ölçmədə median 907,6 ms → 23,1 ms. Bu ortaq üzvlü konkret yük üçündür; bütün MCP sorğuları üçün 39× sürət zəmanəti deyil. Ayrı sorğuda cache saxlanmır, köhnəlmiş məlumat aşkarlanır.
- UI sınağını yenidən icra etmək: `node scripts/check-scene-brush-presets-browser.js`. Mövcud exemplar fırçası sınağı da qorunur: `node scripts/check-scene-prop-brush-browser.js`.
- Müstəqil həndəsi plan yoxlaması: `tests/fixtures/native-prop-presets-qa/` və əvvəlki `tests/fixtures/native-prop-brush-qa/check-plan.py`.
